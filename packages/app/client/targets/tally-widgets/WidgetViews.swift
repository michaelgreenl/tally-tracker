import SwiftUI
import UIKit
import WidgetKit

private let tallyURL = URL(string: "tally://home")!
private let accent = Color(red: 15 / 255, green: 120 / 255, blue: 153 / 255)
private let goalReached = Color(red: 74 / 255, green: 222 / 255, blue: 128 / 255)
private let periods = ["DAILY": "today", "WEEKLY": "this week", "MONTHLY": "this month"]

// The line below the count, for example "of 4 today". The app card uses the same words. The widget shows
// numbers in the format of the locale, for example "1,500". The app card shows "1500".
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
  @ScaledMetric(relativeTo: .caption) private var metricFontSize = 12.0
  @ScaledMetric(relativeTo: .largeTitle) private var countFontSize = 46.0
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
              let line = progress(counter)
              let nameHeight =
                UIFont.systemFont(ofSize: titleFontSize, weight: .semibold).lineHeight
              // From the name to the bottom of the letters of the metric.
              let metricHeight =
                (counter.metric ?? "").isEmpty
                ? 0 : 2 + UIFont.systemFont(ofSize: metricFontSize).ascender
              ZStack(alignment: .bottomLeading) {
                HStack(alignment: .counterTextTop, spacing: 8) {
                  nameAndMetric(counter)
                    .frame(width: geometry.size.width / 4, alignment: .leading)
                  Spacer(minLength: 0)
                  incrementLabel(counter)
                }
                .frame(maxHeight: .infinity, alignment: .top)
                TallyMark().frame(width: 22, height: 22).accessibilityHidden(true)
                // The controls and the goal line are one group, in the center of the space
                // below the name. A metric does not move the group, unless a large text size
                // puts its letters below the top of the buttons. The goal line can use the
                // height of the logo, because the logo is at the left.
                VStack(spacing: 0) {
                  Spacer(minLength: metricHeight)
                  VStack(spacing: 20) {
                    controls(counter, owner: owner, width: geometry.size.width * 3 / 4)
                    if let line {
                      progressLabel(line).frame(maxWidth: geometry.size.width / 2)
                    }
                  }
                  Spacer(minLength: 0)
                }
                .padding(.top, nameHeight)
                .padding(.bottom, line == nil ? 22 : 0)
                .frame(width: geometry.size.width, height: geometry.size.height)
              }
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
      let width = geometry.size.width - buttonSize - 8
      let column = smallColumn(counter, width: width, height: geometry.size.height)
      HStack(spacing: 8) {
        VStack(spacing: 0) {
          nameAndMetric(counter, small: column).frame(maxWidth: .infinity, alignment: .leading)
          smallCount(counter, column: column)
          if column.showsIncrement {
            incrementLabel(counter).frame(maxWidth: .infinity, alignment: .leading)
          }
        }
        // Without the increment, the column ends at the bottom of the minus button.
        .padding(.bottom, column.showsIncrement ? 0 : 8)
        .frame(width: width, height: geometry.size.height, alignment: .leading)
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

  // The lines of the left column of the small widget, and their sizes.
  private struct SmallColumn {
    let nameSize: CGFloat
    let countText: String
    // The size of the count when only the width of the column limits it. 1 is the full size.
    let countScale: CGFloat
    let progress: Progress?
    let progressLines: CGFloat
    let progressFont: UIFont
    let showsMetric: Bool
    let showsIncrement: Bool
  }

  private var smallMetricFont: UIFont { .systemFont(ofSize: 14, weight: .semibold) }
  private var incrementFont: UIFont { .monospacedDigitSystemFont(ofSize: 16, weight: .semibold) }

  private func smallColumn(_ counter: WidgetCounter, width: CGFloat, height: CGFloat)
    -> SmallColumn
  {
    func textWidth(_ text: String, _ font: UIFont) -> CGFloat {
      (text as NSString).size(withAttributes: [.font: font]).width
    }
    // The small widget gives a long name its final size. A name that the view makes
    // smaller keeps the height of its full size, which leaves empty space below it.
    let nameFont = UIFont.systemFont(ofSize: 24, weight: .semibold)
    let nameSize = 24 * max(0.6, min(1, width / textWidth(counter.title, nameFont)))
    let text = countText(counter)
    let digits = countFont(64, weight: .semibold)
    let countScale = min(1, width / textWidth(text, digits))
    let line = progress(counter)
    let lines = CGFloat((line?.goal == nil ? 0 : 1) + (line?.period == nil ? 0 : 1))
    // The goal lines stay smaller than the digits, also below a long count.
    let progressFont = UIFont.systemFont(
      ofSize: min(16, 64 * countScale * 0.68), weight: .semibold)
    let hasMetric = !(counter.metric ?? "").isEmpty
    let name = nameFont.withSize(nameSize).lineHeight
    let group = digits.capHeight * countScale + lines * progressFont.lineHeight
    // Two goal lines below large digits leave no room for more lines: with another line,
    // less than 12 points stay above and below the count.
    let crowded = { (other: CGFloat) in
      lines == 2 && (height - name - group - other) / 2 < 12
    }
    // With a metric and a goal line, the column has no line for the increment.
    let showsIncrement =
      (!hasMetric || line == nil) && !crowded(6 + incrementFont.lineHeight)
    // Without the increment, the column is 8 points shorter.
    let showsMetric =
      hasMetric && (showsIncrement || !crowded(8 + 2 + smallMetricFont.lineHeight))
    return SmallColumn(
      nameSize: nameSize, countText: text, countScale: countScale, progress: line,
      progressLines: lines, progressFont: progressFont, showsMetric: showsMetric,
      showsIncrement: showsIncrement)
  }

  // With the increment, the count and the goal lines are one group, in the center of the
  // space that the other lines leave. Without it, the goal lines are at the bottom, and
  // the count is in the center of the space above them.
  private func smallCount(_ counter: WidgetCounter, column: SmallColumn) -> some View {
    GeometryReader { geometry in
      let font = countFont(64, weight: .semibold)
      let progressFont = column.progressFont
      let grouped = column.showsIncrement
      // The lines are nearer to the small digits of a long count.
      let gap = grouped ? min(6, font.capHeight * column.countScale / 3) : 0
      let below =
        column.progressLines == 0 ? 0 : column.progressLines * progressFont.lineHeight + gap
      // The digits must fit the height. The line box of the font is taller than the digits.
      let scale = max(
        0.1, min(column.countScale, (geometry.size.height - below - 8) / font.capHeight))
      VStack(spacing: gap) {
        if !grouped { Spacer(minLength: 0) }
        Text(column.countText)
          .font(Font(countFont(64 * scale, weight: .semibold)))
          .lineLimit(1)
          .minimumScaleFactor(0.8)
          .fixedSize(horizontal: false, vertical: true)
          // The digits are below the center of the line box of the font.
          .offset(y: (font.lineHeight / 2 - font.ascender + font.capHeight / 2) * scale)
          .frame(height: font.capHeight * scale)
          // The first goal line has space above its letters. Half of that space goes
          // above the digits, so the digits look centered.
          .offset(y: grouped ? 0 : (progressFont.ascender - progressFont.capHeight) / 2)
          .contentTransition(.numericText(value: counter.count))
        if !grouped { Spacer(minLength: 0) }
        // The lines can be a little wider than the column, so "this month" keeps its size.
        if let line = column.progress {
          smallProgress(line, font: progressFont).padding(.horizontal, -4)
        }
      }
      // The last goal line has space below its letters. Half of that space goes above
      // the group, so the group looks centered.
      .offset(y: grouped && column.progressLines > 0 ? -progressFont.descender / 2 : 0)
      .frame(width: geometry.size.width, height: geometry.size.height)
    }
  }

  // The small widget shows the goal and the period on two lines. The two lines are one
  // text, so all of it has one size.
  private func smallProgress(_ progress: Progress, font: UIFont) -> some View {
    let lines = { (goal: String?) -> Text in
      let caption = [goal.map { "of \($0)" }, progress.period].compactMap { $0 }
        .joined(separator: "\n")
      return progress.reached
        ? Text("\(Image(systemName: "checkmark")) \(caption)") : Text(caption)
    }
    // A long goal gets its short form, for example "of 10K", before the text gets smaller.
    return ViewThatFits(in: .horizontal) {
      lines(progress.goal)
      if progress.compactGoal != progress.goal { lines(progress.compactGoal) }
      lines(progress.compactGoal).minimumScaleFactor(0.6)
    }
    .font(Font(font))
    .lineLimit(2)
    .multilineTextAlignment(.center)
    .foregroundStyle(progressStyle(progress))
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(progress.reached ? "\(progress.caption), goal reached" : progress.caption)
  }

  private func nameAndMetric(_ counter: WidgetCounter, small: SmallColumn? = nil) -> some View {
    let metric = counter.metric.flatMap { $0.isEmpty || small?.showsMetric == false ? nil : $0 }
    // A Lock Screen name with no line below it can be larger.
    let nameOnly = family == .accessoryRectangular && metric == nil
    let nameSize: CGFloat =
      family == .accessoryRectangular
      ? titleFontSize * (nameOnly ? 1.5 : 1.2) : titleFontSize
    return VStack(alignment: .leading, spacing: 2) {
      counterText(
        counter.title,
        font: .systemFont(ofSize: small?.nameSize ?? nameSize, weight: .semibold),
        minimumScale: (small?.nameSize).map { max(0.9, 14.4 / $0) }
          ?? (family == .accessoryRectangular ? 0.4 : 0.85),
        alignLeading: family == .systemSmall
      )
      if let metric {
        if family == .systemSmall {
          Text(metric)
            .font(Font(smallMetricFont))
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
      font: incrementFont, minimumScale: 0.6, alignLeading: false
    )
    .foregroundStyle(Color(red: 112 / 255, green: 200 / 255, blue: 227 / 255))
    .accessibilityLabel("Increment \(counter.increment.formatted())")
  }

  private func progress(_ counter: WidgetCounter) -> Progress? {
    let period = counter.resetInterval.flatMap { periods[$0] }
    guard counter.goal != nil || period != nil else { return nil }
    let goal = counter.goal?.formatted(.number.precision(.fractionLength(0...6)).locale(locale))
    // The short form shows the exact goal, for example 12.5K. A rounded form such as 1.8K for
    // 1,750 is a different goal. A goal with no shorter exact form keeps its full form.
    let exact = counter.goal?.formatted(
      .number.notation(.compactName).precision(.significantDigits(1...15)).locale(locale))
    return Progress(
      goal: goal,
      compactGoal: exact.flatMap { short in goal.map { short.count < $0.count ? short : $0 } },
      period: period, reached: counter.goal.map { counter.count >= $0 } ?? false)
  }

  private func progressLabel(_ progress: Progress) -> some View {
    // Lock Screen text follows the system text size, as the name and metric do.
    let font: Font = isLockScreen ? .footnote.weight(.semibold) : .system(size: 18, weight: .semibold)
    let checkFont: Font = isLockScreen ? .caption2.weight(.bold) : .system(size: 16, weight: .bold)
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
    case .accessoryCircular: size = 28
    case .accessoryRectangular: size = lockScreenCountFontSize
    default: size = countFontSize
    }
    if let custom { size = custom }
    return counterText(
      countText(counter), font: countFont(size, weight: .bold), minimumScale: 0.35,
      alignLeading: false
    )
    .contentTransition(.numericText(value: counter.count))
  }

  private func countText(_ counter: WidgetCounter) -> String {
    counter.count.formatted(.number.precision(.fractionLength(0...6)).locale(locale))
  }

  private func countFont(_ size: CGFloat, weight: UIFont.Weight) -> UIFont {
    let font = UIFont.monospacedDigitSystemFont(ofSize: size, weight: weight)
    return UIFont(
      descriptor: font.fontDescriptor.withDesign(.rounded) ?? font.fontDescriptor, size: size)
  }

  // The controls of the medium widget. The buttons stay in place while the count has one
  // or two digits. A longer count moves them apart. Then the count gets smaller.
  private func controls(_ counter: WidgetCounter, owner: String, width: CGFloat) -> some View {
    let font = countFont(countFontSize, weight: .bold)
    let textWidth = { (text: String) in
      (text as NSString).size(withAttributes: [.font: font]).width
    }
    let fit = min(1, (width - 2 * (50 + 8)) / textWidth(countText(counter)))
    return HStack(spacing: 8) {
      control(counter, owner: owner, increase: false).frame(width: 50, height: 50)
      value(counter, size: countFontSize * fit)
        // The line box of the font is taller than the buttons.
        .fixedSize(horizontal: false, vertical: true)
        .frame(minWidth: textWidth("00"))
        .frame(height: 50)
      control(counter, owner: owner, increase: true).frame(width: 50, height: 50)
    }
    .frame(width: width)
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
