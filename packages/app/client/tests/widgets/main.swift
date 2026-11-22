import Foundation

func require(_ condition: @autoclosure () throws -> Bool, _ message: String) throws {
  if try !condition() { fatalError(message) }
}

let arguments = CommandLine.arguments
if arguments.count > 1 {
  let store = WidgetStore(directory: URL(fileURLWithPath: arguments[2]))
  for _ in 0..<40 {
    if arguments[1] == "tap" {
      try store.adjust(owner: "alice", counterId: "water", increase: true)
    } else {
      try store.publish(
        owner: "alice",
        counters: [
          WidgetCounter(id: "water", title: "Water", count: 0, increment: 0.1, metric: "bottle")
        ], applied: [])
    }
  }
  exit(0)
}

let directory = FileManager.default.temporaryDirectory.appendingPathComponent(
  "tally-widget-check-\(UUID())")
defer { try? FileManager.default.removeItem(at: directory) }
let store = WidgetStore(directory: directory)
let water = WidgetCounter(id: "water", title: "Water", count: 0, increment: 0.1, metric: "bottle")
try store.publish(owner: "alice", counters: [water], applied: [])

// Separate processes exercise the same file lock used by the app and widget extension.
let children = try (0..<5).map { index -> Process in
  let process = Process()
  process.executableURL = URL(fileURLWithPath: arguments[0])
  process.arguments = [index == 4 ? "publish" : "tap", directory.path]
  try process.run()
  return process
}
for child in children {
  child.waitUntilExit()
  try require(child.terminationStatus == 0, "A concurrent widget writer failed")
}
var state = try store.read()
try require(
  state.counters[0].count == 16 && state.taps.count == 160,
  "Concurrent taps were lost or applied twice")
try require(Set(state.taps.map(\.id)).count == 160, "Each tap needs its own retry identity")

let applied = Set(state.taps.map(\.id))
try store.publish(
  owner: "alice",
  counters: [
    WidgetCounter(id: "water", title: "Water", count: 16, increment: 0.1, metric: "bottle")
  ], applied: applied)
try store.adjust(
  owner: "alice", counterId: "water", increase: false, at: Date(timeIntervalSince1970: 1_767_602_400))
try store.acknowledge(applied)
state = try WidgetStore(directory: directory).read()
try require(
  state.counters[0].count == 15.9 && state.taps.count == 1, "A tap during acknowledgement was lost")
try require(state.taps[0].at == 1_767_602_400_000, "A tap lost the time it was made")

try store.hide()
do {
  try store.adjust(owner: "alice", counterId: "water", increase: true)
  fatalError("A signed-out widget changed a counter")
} catch WidgetStoreError.invalidCounter {}
try store.publish(owner: "bob", counters: [water], applied: [])
try require(store.read().counters[0].count == 0, "Another account received Alice's taps")
try require(store.read().taps.count == 1, "Logout lost an unsent tap")
try store.removeAccount("alice")
try require(
  store.read().taps.isEmpty && store.read().owner == "bob",
  "Account deletion cleared the wrong account")

try store.publish(
  owner: "bob",
  counters: [
    WidgetCounter(
      id: "limit", title: "Limit", count: WidgetStore.maximum, increment: 1, metric: nil)
  ], applied: [])
do {
  try store.adjust(owner: "bob", counterId: "limit", increase: true)
  fatalError("An overflowing tap was accepted")
} catch WidgetStoreError.invalidCounter {}
try require(store.read().taps.isEmpty, "A failed tap entered the journal")
try store.publish(owner: "bob", counters: [water], applied: [])
try store.adjust(owner: "bob", counterId: "water", increase: true)
try store.publish(
  owner: "bob",
  counters: [
    WidgetCounter(
      id: "water", title: "Water", count: WidgetStore.maximum, increment: 0.1, metric: nil)
  ], applied: [])
try require(
  store.read().counters.isEmpty && store.read().taps.count == 1,
  "A range conflict must hide the widget without erasing its pending tap")
try store.publish(owner: "bob", counters: [water], applied: [])
try require(store.read().counters[0].count == 0.1, "A corrected range conflict lost its tap")
// A reset that is due applies before a tap. A tap from an ended period stays out of the count.
let dayOne = Date(timeIntervalSince1970: 1_767_225_600)  // 2026-01-01T00:00:00Z
func steps(_ count: Double, day: Double) -> WidgetCounter {
  WidgetCounter(
    id: "steps", title: "Steps", count: count, increment: 1, metric: nil, resetInterval: "DAILY",
    resetZone: "UTC", periodStart: (dayOne.timeIntervalSince1970 + day * 86_400) * 1000)
}
let stepsCount: () throws -> Double = { try store.read().counters.first { $0.id == "steps" }!.count }
try store.publish(owner: "bob", counters: [steps(5, day: 0)], applied: [])
try store.adjust(
  owner: "bob", counterId: "steps", increase: true, at: dayOne.addingTimeInterval(43_200))
try store.publish(owner: "bob", counters: [steps(3, day: 1)], applied: [])
try require(
  stepsCount() == 3 && store.read().taps.filter { $0.counterId == "steps" }.count == 1,
  "A tap from an ended period changed the new count or left the journal")
try store.adjust(
  owner: "bob", counterId: "steps", increase: true,
  at: dayOne.addingTimeInterval(2 * 86_400 + 60))
try require(stepsCount() == 1, "A tap after midnight kept the old count")
try require(
  steps(0, day: 0).nextReset(after: dayOne.addingTimeInterval(60))
    == dayOne.addingTimeInterval(86_400),
  "The next reset must be the next midnight")
// 2026-01-01 is a Thursday. A week that starts on Wednesday (4) ends six days later.
try require(
  WidgetCounter(
    id: "week", title: "Week", count: 0, increment: 1, metric: nil, resetInterval: "WEEKLY",
    resetZone: "UTC", resetWeekday: 4, periodStart: dayOne.timeIntervalSince1970 * 1000
  ).nextReset(after: dayOne.addingTimeInterval(60)) == dayOne.addingTimeInterval(6 * 86_400),
  "A weekly reset must start on the chosen day")
// Day 31 at 10:00. February has no day 31, so the period after January 31 starts on February 28.
try require(
  WidgetCounter(
    id: "month", title: "Month", count: 0, increment: 1, metric: nil, resetInterval: "MONTHLY",
    resetZone: "UTC", resetMonthDay: 31, resetMinute: 600,
    periodStart: dayOne.timeIntervalSince1970 * 1000
  ).nextReset(after: dayOne.addingTimeInterval(31 * 86_400))
    == dayOne.addingTimeInterval(58 * 86_400 + 36_000),
  "A monthly reset must use the chosen day and time, and the last day of a shorter month")
try Data("broken".utf8).write(to: directory.appendingPathComponent("widgets.json"))
do {
  _ = try store.read()
  fatalError("Corrupt storage silently erased pending work")
} catch is DecodingError {}
print(
  "Widget store checks passed: cross-process taps, retry handoff, account isolation, limits, resets, corrupt storage."
)
