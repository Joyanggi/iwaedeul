import ActivityKit
import SwiftUI
import WidgetKit

@main
struct WorkoutRestWidget: Widget {
  private let accent = Color(red: 1, green: 0.59, blue: 0.29)
  private let workoutURL = URL(string: "iwaedeul://workout")

  var body: some WidgetConfiguration {
    ActivityConfiguration(for: WorkoutRestAttributes.self) { context in
      HStack(spacing: 16) {
        Image(systemName: "timer")
          .font(.title2)
          .foregroundStyle(accent)
          .accessibilityHidden(true)
        exercise(context)
        Spacer(minLength: 4)
        countdown(context)
          .font(.title2.weight(.semibold))
          .multilineTextAlignment(.trailing)
          .frame(maxWidth: 104, alignment: .trailing)
      }
      .padding(16)
      .foregroundStyle(.white)
      .activityBackgroundTint(Color(red: 0.15, green: 0.12, blue: 0.10))
      .activitySystemActionForegroundColor(.white)
      .widgetURL(workoutURL)
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Image(systemName: "timer").foregroundStyle(accent)
        }
        DynamicIslandExpandedRegion(.trailing) {
          countdown(context)
            .font(.headline)
            .multilineTextAlignment(.trailing)
            .frame(maxWidth: 82, alignment: .trailing)
        }
        DynamicIslandExpandedRegion(.bottom) {
          exercise(context)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
      } compactLeading: {
        Image(systemName: "timer").foregroundStyle(accent)
      } compactTrailing: {
        countdown(context, compact: true)
          .font(.caption.weight(.semibold))
          .multilineTextAlignment(.trailing)
          .frame(width: 43, alignment: .trailing)
      } minimal: {
        Image(systemName: "timer").foregroundStyle(accent)
          .accessibilityLabel("운동 휴식")
      }
      .widgetURL(workoutURL)
      .keylineTint(accent)
    }
  }

  private func exercise(_ context: ActivityViewContext<WorkoutRestAttributes>) -> some View {
    VStack(alignment: .leading, spacing: 3) {
      Text(context.state.exercise)
        .font(.headline)
        .lineLimit(1)
      if let remaining = context.state.remaining, let total = context.state.total {
        Text("남은 세트 \(remaining)/\(total)")
          .font(.caption)
          .foregroundStyle(.secondary)
      }
    }
  }

  @ViewBuilder
  private func countdown(_ context: ActivityViewContext<WorkoutRestAttributes>, compact: Bool = false) -> some View {
    if context.isStale || context.state.end <= .now {
      Text(compact ? "종료" : "휴식 끝")
    } else {
      Text(timerInterval: min(.now, context.state.end)...context.state.end, countsDown: true)
        .monospacedDigit()
        .lineLimit(1)
        .minimumScaleFactor(0.65)
        .accessibilityLabel("휴식 남은 시간")
    }
  }
}
