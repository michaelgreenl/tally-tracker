import Darwin
import Foundation

struct WidgetCounter: Codable, Identifiable, Equatable {
  let id: String
  let title: String
  var count: Double
  let increment: Double
  let metric: String?
  var goal: Double? = nil
  var resetInterval: String? = nil
  var resetZone: String? = nil
  // The day that starts a weekly period: 1 is Sunday and 7 is Saturday. nil is Monday.
  var resetWeekday: Int? = nil
  // Epoch milliseconds. The start of the period that count belongs to.
  var periodStart: Double? = nil
}

struct WidgetTap: Codable {
  let id: String
  let owner: String
  let counterId: String
  let amount: Double
  // Epoch milliseconds. A tap saved by an older build has no time.
  var at: Double?
}

struct WidgetState: Codable {
  var owner: String?
  var counters: [WidgetCounter] = []
  var taps: [WidgetTap] = []
}

enum WidgetStoreError: Error {
  case unavailable, invalidCounter
}

// Both processes use this file. Never replace it with an unlocked UserDefaults read/write.
// ponytail: whole-file journal; use SQLite if long offline queues make writes slow.
struct WidgetStore {
  static let group = "group.com.tallytracker.app"
  static let scale = 1_000_000.0
  static let maximum = 999_999_999.999999
  let directory: URL

  static func shared() throws -> WidgetStore {
    guard
      let directory = FileManager.default.containerURL(
        forSecurityApplicationGroupIdentifier: group
      )
    else { throw WidgetStoreError.unavailable }
    return WidgetStore(directory: directory)
  }

  private func access<T>(write: Bool = false, _ operation: (inout WidgetState) throws -> T) throws
    -> T
  {
    try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
    let lock = open(
      directory.appendingPathComponent("widgets.lock").path, O_CREAT | O_RDWR, S_IRUSR | S_IWUSR)
    guard lock >= 0 else { throw WidgetStoreError.unavailable }
    defer { close(lock) }
    while flock(lock, LOCK_EX) != 0 {
      if errno != EINTR { throw WidgetStoreError.unavailable }
    }
    defer { flock(lock, LOCK_UN) }
    let url = directory.appendingPathComponent("widgets.json")
    var state: WidgetState
    do {
      state = try JSONDecoder().decode(WidgetState.self, from: Data(contentsOf: url))
    } catch let error as CocoaError where error.code == .fileReadNoSuchFile {
      state = WidgetState()
    }
    let result = try operation(&state)
    if write {
      var options: Data.WritingOptions = [.atomic]
      #if os(iOS)
        options.insert(.completeFileProtectionUntilFirstUserAuthentication)
      #endif
      try JSONEncoder().encode(state).write(to: url, options: options)
    }
    return result
  }

  func read() throws -> WidgetState { try access { $0 } }

  static func valid(_ value: Double) -> Bool {
    value.isFinite && abs(value) <= maximum && value == (value * scale).rounded() / scale
  }

  static func adding(_ value: Double, _ amount: Double) throws -> Double {
    guard valid(value), valid(amount) else { throw WidgetStoreError.invalidCounter }
    let next = ((value * scale).rounded() + (amount * scale).rounded()) / scale
    guard valid(next) else { throw WidgetStoreError.invalidCounter }
    return next
  }

  func publish(owner: String, counters: [WidgetCounter], applied: Set<String>) throws {
    guard !owner.isEmpty, Set(counters.map(\.id)).count == counters.count,
      counters.allSatisfy({
        !$0.id.isEmpty && !$0.title.isEmpty && Self.valid($0.count)
          && Self.valid($0.increment) && $0.increment > 0
      })
    else { throw WidgetStoreError.invalidCounter }
    try access(write: true) { state in
      var next = counters
      for tap in state.taps where tap.owner == owner && !applied.contains(tap.id) {
        if let index = next.firstIndex(where: { $0.id == tap.counterId }) {
          // A tap from an ended period stays in the journal for the history, but not in the count.
          if let start = next[index].periodStart, let at = tap.at, at < start { continue }
          if let count = try? Self.adding(next[index].count, tap.amount) {
            next[index].count = count
          } else {
            // A remote change can exhaust the range. Keep the tap and open Tally to resolve it.
            next.remove(at: index)
          }
        }
      }
      state.owner = owner
      state.counters = next
    }
  }

  func adjust(owner: String, counterId: String, increase: Bool, at: Date = Date()) throws {
    try access(write: true) { state in
      // Old timelines and an old account's widgets cannot change the current account.
      guard state.owner == owner,
        let index = state.counters.firstIndex(where: { $0.id == counterId })
      else { throw WidgetStoreError.invalidCounter }
      // A reset that is due applies before the tap.
      var counter = state.counters[index].rolled(at: at)
      let amount = counter.increment * (increase ? 1 : -1)
      counter.count = try Self.adding(counter.count, amount)
      state.counters[index] = counter
      state.taps.append(
        WidgetTap(
          id: UUID().uuidString, owner: owner, counterId: counterId, amount: amount,
          at: (at.timeIntervalSince1970 * 1000).rounded()))
    }
  }

  func acknowledge(_ ids: Set<String>) throws {
    try access(write: true) { $0.taps.removeAll { ids.contains($0.id) } }
  }

  func hide() throws {
    try access(write: true) { state in
      state.owner = nil
      state.counters = []
    }
  }

  func removeAccount(_ owner: String) throws {
    try access(write: true) { state in
      state.taps.removeAll { $0.owner == owner }
      if state.owner == owner {
        state.owner = nil
        state.counters = []
      }
    }
  }
}

// The same rule as packages/core/src/utils/reset.ts. Times are epoch seconds.
// `weekStart` is a Calendar weekday: 1 is Sunday and 7 is Saturday.
enum ResetPeriod {
  static let monday = 2

  private static let utc: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "UTC")!
    return calendar
  }()

  // The wall clock time in the zone, written as if it were UTC.
  private static func wallTime(_ zone: TimeZone, _ at: Double) -> Double {
    at + Double(zone.secondsFromGMT(for: Date(timeIntervalSince1970: at)))
  }

  private static func startOfDay(_ zone: TimeZone, _ year: Int, _ month: Int, _ day: Int) -> Double {
    let midnight = utc.date(from: DateComponents(year: year, month: month, day: day))!
      .timeIntervalSince1970
    // A zone is at most 12 hours behind UTC and 14 hours ahead. Read its offset at both ends of that range.
    let candidates = [midnight - 14 * 3600, midnight + 12 * 3600].map {
      midnight - (wallTime(zone, $0) - $0)
    }
    // Some zones skip midnight when clocks go forward. That day starts at the clock change.
    return candidates.filter { wallTime(zone, $0) == midnight }.min() ?? candidates.max()!
  }

  private static func date(_ zone: TimeZone, _ at: Double) -> DateComponents {
    utc.dateComponents(
      [.year, .month, .day, .weekday], from: Date(timeIntervalSince1970: wallTime(zone, at)))
  }

  static func start(
    _ interval: String, _ zone: TimeZone, _ at: Double, weekStart: Int = monday
  ) -> Double {
    let day = date(zone, at)
    switch interval {
    case "MONTHLY": return startOfDay(zone, day.year!, day.month!, 1)
    case "WEEKLY":
      return startOfDay(
        zone, day.year!, day.month!, day.day! - (day.weekday! - weekStart + 7) % 7)
    default: return startOfDay(zone, day.year!, day.month!, day.day!)
    }
  }

  static func next(
    _ interval: String, _ zone: TimeZone, _ at: Double, weekStart: Int = monday
  ) -> Double {
    let day = date(zone, start(interval, zone, at, weekStart: weekStart))
    if interval == "MONTHLY" { return startOfDay(zone, day.year!, day.month! + 1, 1) }
    return startOfDay(zone, day.year!, day.month!, day.day! + (interval == "WEEKLY" ? 7 : 1))
  }
}

extension WidgetCounter {
  // The same rule as rollCounter in packages/core/src/utils/reset.ts.
  func rolled(at date: Date) -> WidgetCounter {
    guard let interval = resetInterval, let zone = resetZone.flatMap(TimeZone.init(identifier:)),
      let periodStart
    else { return self }
    let start =
      ResetPeriod.start(
        interval, zone, date.timeIntervalSince1970,
        weekStart: resetWeekday ?? ResetPeriod.monday) * 1000
    guard periodStart < start else { return self }
    var counter = self
    counter.count = 0
    counter.periodStart = start
    return counter
  }

  func nextReset(after date: Date) -> Date? {
    guard let interval = resetInterval, let zone = resetZone.flatMap(TimeZone.init(identifier:))
    else { return nil }
    return Date(
      timeIntervalSince1970: ResetPeriod.next(
        interval, zone, date.timeIntervalSince1970,
        weekStart: resetWeekday ?? ResetPeriod.monday))
  }
}
