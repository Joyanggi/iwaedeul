import ActivityKit
import SwiftUI
import WidgetKit

/// 운동 중 잠금 화면·다이나믹 아일랜드. 쉬는 중이면 남은 휴식(강조색), 휴식이 끝나면 초과 시간(+),
/// 아니면 운동 경과 시간을 세고, 아래에는 늘 다음에 할 세트를 적는다.
/// 색은 앱 팔레트(src/ui/tokens.ts)와 같다 — 잠금 화면은 밝게/어둡게 따라가고, 아일랜드는 늘 어두운 쪽을 쓴다.
/// 글자는 앱과 같은 나눔스퀘어라운드(PLAN v2.9 23.3 RF2): 굵은 글(.semibold·.headline 자리)은 B, 나머지는 R.
/// 크기는 그 글 모양의 기본 크기이고 글자 크기 설정을 따른다. 아이콘(SF Symbols)은 시스템 글꼴 그대로.
/// 확장은 앱 묶음의 글꼴을 못 써서 plugins/with-rest-widget.cjs가 R·B 두 파일을 이 확장에 넣는다(UIAppFonts).
/// 볼드체 텍스트가 켜지면 R 자리만 B로 올린다(RegularFace) — EB 파일은 넣지 않아 B 자리는 그대로(#152 지휘자 결정).
@main
struct WorkoutRestWidget: Widget {
  // accent.text(밝게 #1F55D6 / 어둡게 #8CB2FF) — 흰 바탕·검은 아일랜드 모두에서 읽히는 파랑
  private let accent = adaptive(0x1F55D6, 0x8CB2FF)
  // bgCard / textPrimary
  private let surface = adaptive(0xFFFFFF, 0x1A1B21)
  private let ink = adaptive(0x14161B, 0xF4F5F8)
  private let workoutURL = URL(string: "iwaedeul://workout")

  var body: some WidgetConfiguration {
    ActivityConfiguration(for: WorkoutRestAttributes.self) { context in
      HStack(alignment: .center, spacing: 16) {
        icon(context)
          .font(.title2)
          .accessibilityHidden(true)
        next(context)
        Spacer(minLength: 4)
        VStack(alignment: .trailing, spacing: 2) {
          Text(status(context))
            .font(.custom("NanumSquareRoundOTFB", size: 12, relativeTo: .caption))
            .foregroundStyle(tint(context))
          clock(context)
            .font(.custom("NanumSquareRoundOTFB", size: 22, relativeTo: .title2))
            .multilineTextAlignment(.trailing)
            .frame(maxWidth: 112, alignment: .trailing)
        }
      }
      .padding(16)
      .foregroundStyle(ink)
      .activityBackgroundTint(surface)
      .activitySystemActionForegroundColor(ink)
      .widgetURL(workoutURL)
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          icon(context).font(.title3).padding(.leading, 4)
        }
        DynamicIslandExpandedRegion(.trailing) {
          VStack(alignment: .trailing, spacing: 0) {
            Text(status(context))
              .font(.custom("NanumSquareRoundOTFB", size: 11, relativeTo: .caption2))
              .foregroundStyle(tint(context))
            clock(context)
              .font(.custom("NanumSquareRoundOTFB", size: 20, relativeTo: .title3))
              .multilineTextAlignment(.trailing)
              .frame(maxWidth: 104, alignment: .trailing)
          }
        }
        DynamicIslandExpandedRegion(.bottom) {
          next(context)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 4)
        }
      } compactLeading: {
        icon(context)
      } compactTrailing: {
        clock(context)
          .font(.custom("NanumSquareRoundOTFB", size: 12, relativeTo: .caption))
          .multilineTextAlignment(.trailing)
          .frame(width: 48, alignment: .trailing)
      } minimal: {
        // 다른 라이브 액티비티와 같이 뜨면 이 작은 칸만 보이므로 아이콘보다 시간을 보여 준다(번핏과 같은 선택)
        clock(context)
          .font(.custom("NanumSquareRoundOTFB", size: 11, relativeTo: .caption2))
          .multilineTextAlignment(.center)
      }
      .widgetURL(workoutURL)
      .keylineTint(accent)
    }
  }

  private enum Phase { case resting, restOver, working }

  private func phase(_ context: ActivityViewContext<WorkoutRestAttributes>) -> Phase {
    guard let end = context.state.restEnd else { return .working }
    return context.isStale || end <= .now ? .restOver : .resting
  }

  private func status(_ context: ActivityViewContext<WorkoutRestAttributes>) -> String {
    switch phase(context) {
    case .resting: return "휴식"
    case .restOver: return "휴식 끝"
    case .working: return "운동 중"
    }
  }

  private func tint(_ context: ActivityViewContext<WorkoutRestAttributes>) -> Color {
    phase(context) == .working ? .secondary : accent
  }

  private func icon(_ context: ActivityViewContext<WorkoutRestAttributes>) -> some View {
    Image(systemName: phase(context) == .working ? "figure.strengthtraining.traditional" : "timer")
      .foregroundStyle(accent)
  }

  private func next(_ context: ActivityViewContext<WorkoutRestAttributes>) -> some View {
    VStack(alignment: .leading, spacing: 3) {
      Text(context.state.title)
        .font(.custom("NanumSquareRoundOTFB", size: 17, relativeTo: .headline))
        .lineLimit(1)
      Text(phase(context) == .working ? context.state.detail : "다음 · \(context.state.detail)")
        .modifier(RegularFace(size: 12, style: .caption))
        .foregroundStyle(.secondary)
        .lineLimit(1)
    }
  }

  @ViewBuilder
  private func clock(_ context: ActivityViewContext<WorkoutRestAttributes>) -> some View {
    switch phase(context) {
    case .resting:
      if let end = context.state.restEnd {
        Text(timerInterval: min(.now, end)...end, countsDown: true)
          .monospacedDigit()
          .lineLimit(1)
          .minimumScaleFactor(0.65)
          .foregroundStyle(accent)
          .accessibilityLabel("휴식 남은 시간")
      }
    case .restOver:
      // 지난 시각을 .timer로 그리면 그때부터 흐른 시간을 센다
      (Text("+") + Text(context.state.restEnd ?? .now, style: .timer))
        .monospacedDigit()
        .lineLimit(1)
        .minimumScaleFactor(0.65)
        .foregroundStyle(accent)
        .accessibilityLabel("휴식이 끝난 뒤 지난 시간")
    case .working:
      Text(context.state.started, style: .timer)
        .monospacedDigit()
        .lineLimit(1)
        .minimumScaleFactor(0.65)
        .accessibilityLabel("운동 경과 시간")
    }
  }
}

/// R 자리 글: 글꼴을 이름으로 고르면 볼드체 텍스트가 저절로 걸리지 않아 legibilityWeight를 직접 본다
private struct RegularFace: ViewModifier {
  @Environment(\.legibilityWeight) private var legibility
  let size: CGFloat
  let style: Font.TextStyle

  func body(content: Content) -> some View {
    content.font(.custom(legibility == .bold ? "NanumSquareRoundOTFB" : "NanumSquareRoundOTFR", size: size, relativeTo: style))
  }
}

private func adaptive(_ light: UInt32, _ dark: UInt32) -> Color {
  func rgb(_ hex: UInt32) -> UIColor {
    UIColor(red: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255, alpha: 1)
  }
  return Color(uiColor: UIColor { $0.userInterfaceStyle == .dark ? rgb(dark) : rgb(light) })
}
