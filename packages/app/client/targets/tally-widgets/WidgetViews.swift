import SwiftUI
import UIKit
import WidgetKit

private let tallyURL = URL(string: "tally://home")!
private let accent = Color(red: 15 / 255, green: 120 / 255, blue: 153 / 255)
private let goalReached = Color(red: 74 / 255, green: 222 / 255, blue: 128 / 255)
private let periods = ["DAILY": "today", "WEEKLY": "this week", "MONTHLY": "this month"]

// The line below the count, for example "of 4 today". The app card uses the same text.
private struct Progress {
  let goal: String?
  // A short form of the goal, for example "10K", for narrow spaces.
  let compactGoal: String?
  let period: String?
  let reached: Bool
  var caption: String { [goal.map { "of \($0)" }, period].compactMap { $0 }.joined(separator: " ") }
}

// Same marks as the app logo (src/components/shared/tally-logo.tsx) in its -180 0 1200 740 viewBox.
struct TallyMark: Shape {
  func path(in rect: CGRect) -> Path {
    let scale = min(rect.width / 1200, rect.height / 740)
    let origin = CGPoint(x: rect.midX - 420 * scale, y: rect.midY - 370 * scale)
    func point(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
      CGPoint(x: origin.x + x * scale, y: origin.y + y * scale)
    }
    var path = Path()
    for x in [60.0, 300.0, 540.0, 780.0] {
      path.move(to: point(x, 60))
      path.addLine(to: point(x, 680))
    }
    path.move(to: point(-120, 600))
    path.addLine(to: point(960, 140))
    return path.strokedPath(StrokeStyle(lineWidth: 120 * scale, lineCap: .round))
  }
}

struct CounterWidgetView: View {
  let entry: CounterEntry
  @Environment(\.widgetFamily) private var family
  @Environment(\.widgetRenderingMode) private var renderingMode
  @Environment(\.widgetContentMargins) private var contentMargins
  @Environment(\.locale) private var locale
  @Environment(\.dynamicTypeSize) private var dynamicTypeSize
  @ScaledMetric(relativeTo: .headline) private var titleFontSize = 17.0
  @ScaledMetric(relativeTo: .largeTitle) private var countFontSize = 34.0
  @ScaledMetric(relativeTo: .largeTitle) private var lockScreenCountFontSize = 42.0

  private var isLockScreen: Bool {
    family == .accessoryCircular || family == .accessoryRectangular
  }

  var body: some View {
    Group {
      if let counter = entry.counter, let owner = entry.owner {
        Group {
          if family == .systemMedium {
            GeometryReader { geometry in
              VStack(spacing: 0) {
                HStack(alignment: .counterTextTop, spacing: 8) {
                  nameAndMetric(counter)
                    .frame(width: geometry.size.width / 4, alignment: .leading)
                  Spacer(minLength: 0)
                  incrementLabel(counter)
                }
                Spacer(minLength: 4)
                controls(counter, owner: owner)
                  .frame(width: geometry.size.width * 3 / 4)
                Spacer(minLength: 4)
                ZStack {
                  TallyMark().frame(width: 22, height: 22).accessibilityHidden(true)
                    .frame(maxWidth: .infinity, alignment: .leading)
                  if let progress = progress(counter) {
                    progressLabel(progress).frame(maxWidth: geometry.size.width / 2)
                  }
                }
              }
              .frame(width: geometry.size.width, height: geometry.size.height)
            }
          } else if family == .accessoryRectangular {
            header(counter)
          } else if family == .accessoryCircular {
            // The name and count take the height that the goal bar leaves.
            GeometryReader { geometry in
              let size = geometry.size.height
              let goal = counter.goal.flatMap { $0 > 0 ? $0 : nil }
              // The circle is narrow at the bottom, so the bar is half of its width.
              let inset = size * 0.13
              VStack(spacing: 0) {
                Text(counter.title)
                  .font(.system(size: size * (goal == nil ? 0.19 : 0.17), weight: .semibold))
                  .lineLimit(1)
                  .minimumScaleFactor(0.5)
                value(counter, size: size * (goal == nil ? 0.46 : 0.37))
              }
              .padding(.horizontal, 3)
              .padding(.bottom, goal == nil ? 0 : inset + 7)
              .frame(width: size, height: size)
              .overlay(alignment: .bottom) {
                if let goal {
                  goalBar(counter, goal: goal, height: 4)
                    .frame(width: size / 2)
                    .padding(.bottom, inset)
                }
              }
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(
              [counter.title, counter.count.formatted(), counter.goal.map { "of \($0.formatted())" }]
                .compactMap { $0 }.joined(separator: ", "))
          } else {
            smallCounter(counter, owner: owner)
          }
        }
        .privacySensitive()
      } else if family == .accessoryCircular {
        TallyMark().frame(width: 32, height: 32)
          .accessibilityLabel("Open Tally to choose a counter")
      } else {
        VStack(spacing: 8) {
          TallyMark().frame(width: 32, height: 32)
          Text("Open Tally")
            .font(family == .systemSmall ? .system(size: 19, weight: .semibold) : .headline)
          if family != .accessoryRectangular {
            Text("Add or choose a counter.")
              .font(family == .systemSmall ? .system(size: 14) : .caption)
              .multilineTextAlignment(.center)
          }
        }
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .padding(
      family == .systemSmall && entry.counter != nil && entry.owner != nil
        ? EdgeInsets(top: 16, leading: 18, bottom: 12, trailing: 12) : contentMargins
    )
    .dynamicTypeSize(
      family == .systemSmall || family == .accessoryCircular ? .large : dynamicTypeSize
    )
    .foregroundStyle(isLockScreen ? Color.primary : .white)
    .widgetURL(tallyURL)
    .containerBackground(
      isLockScreen ? Color.clear : Color(red: 37 / 255, green: 41 / 255, blue: 46 / 255),
      for: .widget)
  }

  private func smallCounter(_ counter: WidgetCounter, owner: String) -> some View {
    GeometryReader { geometry in
      let buttonSize = min(60, (geometry.size.height - 24) / 2)
      HStack(spacing: 8) {
        VStack(spacing: 0) {
          nameAndMetric(counter).frame(maxWidth: .infinity, alignment: .leading)
          Spacer(minLength: 4)
          value(counter).frame(maxWidth: .infinity)
          Spacer(minLength: 4)
          // A goal or reset replaces the increment. The buttons still describe the increment.
          Group {
            if let progress = progress(counter) {
              progressLabel(progress)
            } else {
              incrementLabel(counter)
            }
          }
          .frame(maxWidth: .infinity, alignment: .leading)
        }
        .frame(
          width: geometry.size.width - buttonSize - 8, height: geometry.size.height,
          alignment: .leading)
        VStack(spacing: 0) {
          Spacer(minLength: 8)
          control(counter, owner: owner, increase: true)
            .frame(width: buttonSize, height: buttonSize)
          Spacer(minLength: 8)
          control(counter, owner: owner, increase: false)
            .frame(width: buttonSize, height: buttonSize)
          Spacer(minLength: 8)
        }
        .frame(width: buttonSize, height: geometry.size.height)
      }
    }
  }

  private func nameAndMetric(_ counter: WidgetCounter) -> some View {
    let metric = counter.metric.flatMap { $0.isEmpty ? nil : $0 }
    // A Lock Screen name with no line below it can be larger.
    let nameOnly = family == .accessoryRectangular && metric == nil
    let nameSize =
      family == .accessoryRectangular
      ? titleFontSize * (nameOnly ? 1.5 : 1.2) : titleFontSize
    return VStack(alignment: .leading, spacing: 2) {
      counterText(
        counter.title,
        font: .systemFont(ofSize: family == .systemSmall ? 24 : nameSize, weight: .semibold),
        minimumScale: family == .systemSmall ? 0.6 : (family == .accessoryRectangular ? 0.4 : 0.85),
        alignLeading: family == .systemSmall
      )
      if let metric {
        if family == .systemSmall {
          Text(metric)
            .font(.system(size: 14, weight: .semibold))
            .foregroundStyle(Color(white: 181 / 255))
            .lineLimit(1)
            .minimumScaleFactor(0.85)
        } else {
          Text(metric)
            .font(family == .accessoryRectangular ? .subheadline : .caption)
            .foregroundStyle(.secondary).lineLimit(1)
            .minimumScaleFactor(family == .accessoryRectangular ? 0.5 : 1)
        }
      }
    }
  }

  // The Lock Screen shows a goal as a bar, so only a reset with no goal has a text line.
  private func lockScreenLine(_ counter: WidgetCounter) -> Progress? {
    (counter.goal ?? 0) > 0 ? nil : progress(counter)
  }

  // The Lock Screen draws in one tint, so the track is a dimmer fill.
  private func goalBar(_ counter: WidgetCounter, goal: Double, height: CGFloat) -> some View {
    let fraction = min(max(counter.count / goal, 0), 1)
    return Capsule().fill(Color.primary.opacity(0.25))
      .overlay(alignment: .leading) {
        GeometryReader { geometry in
          if fraction > 0 {
            Capsule().frame(width: max(height, geometry.size.width * fraction))
          }
        }
      }
      .frame(height: height)
  }

  private func header(_ counter: WidgetCounter) -> some View {
    VStack(spacing: 4) {
      lockScreenRow(counter)
      if let goal = counter.goal, goal > 0, let progress = progress(counter) {
        goalBar(counter, goal: goal, height: 5)
          .accessibilityElement()
          .accessibilityLabel(
            progress.reached ? "\(progress.caption), goal reached" : progress.caption)
      }
    }
    .padding(.horizontal, 8)
    .padding(.bottom, counter.goal == nil ? 0 : 3)
  }

  private func lockScreenRow(_ counter: WidgetCounter) -> some View {
    GeometryReader { geometry in
      HStack(alignment: .counterTextCenter, spacing: 8) {
        nameAndMetric(counter)
          .frame(maxWidth: .infinity, alignment: .leading)
          .alignmentGuide(.counterTextCenter) { $0[VerticalAlignment.center] }
        Group {
          if let line = lockScreenLine(counter) {
            // The reset period goes below a smaller count.
            VStack(alignment: .trailing, spacing: 0) {
              value(counter, size: lockScreenCountFontSize * 0.8)
              progressLabel(line)
            }
            .alignmentGuide(.counterTextCenter) { $0[VerticalAlignment.center] }
          } else {
            value(counter)
          }
        }
        .frame(maxWidth: geometry.size.width * 0.62)
        .fixedSize(horizontal: true, vertical: false)
        .layoutPriority(1)
      }
      .frame(width: geometry.size.width, height: geometry.size.height, alignment: .leading)
    }
  }

  private func incrementLabel(_ counter: WidgetCounter) -> some View {
    counterText(
      "± \(counter.increment.formatted(.number.precision(.fractionLength(0...6)).locale(locale)))",
      font: .monospacedDigitSystemFont(ofSize: 16, weight: .semibold), minimumScale: 0.6,
      alignLeading: false
    )
    .foregroundStyle(Color(red: 112 / 255, green: 200 / 255, blue: 227 / 255))
    .accessibilityLabel("Increment \(counter.increment.formatted())")
  }

  private func progress(_ counter: WidgetCounter) -> Progress? {
    let period = counter.resetInterval.flatMap { periods[$0] }
    guard counter.goal != nil || period != nil else { return nil }
    return Progress(
      goal: counter.goal?.formatted(.number.precision(.fractionLength(0...6)).locale(locale)),
      compactGoal: counter.goal?.formatted(.number.notation(.compactName).locale(locale)),
      period: period, reached: counter.goal.map { counter.count >= $0 } ?? false)
  }

  private func progressLabel(_ progress: Progress) -> some View {
    // Lock Screen text follows the system text size, as the name and metric do.
    let font: Font = isLockScreen ? .footnote.weight(.semibold) : .system(size: 16, weight: .semibold)
    let checkFont: Font = isLockScreen ? .caption2.weight(.bold) : .system(size: 14, weight: .bold)
    let line = { (caption: String) in
      HStack(spacing: 3) {
        if progress.reached {
          Image(systemName: "checkmark").font(checkFont)
        }
        Text(caption).font(font).lineLimit(1)
      }
    }
    // A narrow widget drops the period, then shortens the goal, before it makes the text smaller.
    let short = progress.goal.map { "of \($0)" } ?? progress.caption
    let shortest = progress.compactGoal.map { "of \($0)" } ?? short
    return ViewThatFits(in: .horizontal) {
      line(progress.caption)
      if short != progress.caption { line(short) }
      if shortest != short { line(shortest) }
      line(shortest).minimumScaleFactor(isLockScreen ? 0.4 : 0.6)
    }
    .foregroundStyle(progressStyle(progress))
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(progress.reached ? "\(progress.caption), goal reached" : progress.caption)
  }

  // The Lock Screen draws in one tint, so a reached goal shows the check at full brightness.
  private func progressStyle(_ progress: Progress) -> AnyShapeStyle {
    if isLockScreen {
      return AnyShapeStyle(progress.reached ? HierarchicalShapeStyle.primary : .secondary)
    }
    return AnyShapeStyle(progress.reached ? goalReached : Color(white: 181 / 255))
  }

  private func value(_ counter: WidgetCounter, size custom: CGFloat? = nil) -> some View {
    var size: CGFloat
    switch family {
    case .systemSmall: size = 64
    case .accessoryCircular: size = 28
    case .accessoryRectangular: size = lockScreenCountFontSize
    default: size = countFontSize
    }
    if let custom { size = custom }
    let baseFont = UIFont.monospacedDigitSystemFont(
      ofSize: size, weight: family == .systemSmall ? .semibold : .bold)
    let font = UIFont(
      descriptor: baseFont.fontDescriptor.withDesign(.rounded) ?? baseFont.fontDescriptor,
      size: size)
    let text = counter.count.formatted(.number.precision(.fractionLength(0...6)).locale(locale))
    return counterText(
      text, font: font, minimumScale: family == .systemSmall ? 0.1 : 0.35,
      alignLeading: family == .systemSmall
    )
    .contentTransition(.numericText(value: counter.count))
  }

  private func controls(_ counter: WidgetCounter, owner: String) -> some View {
    HStack(spacing: 0) {
      Spacer(minLength: 8)
      control(counter, owner: owner, increase: false)
      Spacer(minLength: 8)
      if family == .systemMedium {
        value(counter)
        Spacer(minLength: 8)
      }
      control(counter, owner: owner, increase: true)
      Spacer(minLength: 8)
    }
  }

  private func control(_ counter: WidgetCounter, owner: String, increase: Bool) -> some View {
    Button(intent: ChangeCounter(owner: owner, counterId: counter.id, increase: increase)) {
      Circle()
        .fill(accent.opacity(renderingMode == .fullColor ? 1 : 0.2))
        .widgetAccentable()
        .overlay {
          Image(systemName: increase ? "plus" : "minus")
            .font(.system(size: 26, weight: .semibold))
        }
        .frame(minWidth: 44, maxWidth: 64, minHeight: 44, maxHeight: 64)
        .aspectRatio(1, contentMode: .fit)
    }
    .buttonStyle(.plain)
    .disabled(
      (try? WidgetStore.adding(counter.count, counter.increment * (increase ? 1 : -1))) == nil
    )
    .accessibilityLabel(increase ? "Increase \(counter.title)" : "Decrease \(counter.title)")
    .accessibilityHint("By \(counter.increment.formatted()). Syncs when Tally opens.")
  }
}

struct ShortcutView: View {
  @Environment(\.widgetFamily) private var family
  var body: some View {
    Group {
      if family == .accessoryCircular {
        // The logo fills its width, so inset it to keep the slash ends inside the circle.
        TallyMark().padding(6)
      } else {
        HStack(spacing: 8) {
          TallyMark().frame(width: 44, height: 44)
          Text("Tally").font(.headline)
        }
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .accessibilityLabel("Open Tally")
    .widgetURL(tallyURL)
    .containerBackground(.clear, for: .widget)
  }
}
