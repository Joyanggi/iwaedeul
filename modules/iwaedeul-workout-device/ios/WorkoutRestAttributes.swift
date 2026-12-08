import ActivityKit
import Foundation

/// 운동 내내 띄우는 라이브 액티비티(이름은 휴식 전용이던 때의 것을 그대로 쓴다 — 위젯 대상 파일 이름과 맞물려 있다)
struct WorkoutRestAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    /// 다음에 할 종목(다 끝났으면 "모든 세트 완료")
    var title: String
    /// 다음 세트 내용 — "세트 2 · 60kg × 8회"
    var detail: String
    /// 운동 시작 시각 — 쉬지 않을 때는 경과 시간을 센다
    var started: Date
    /// 휴식이 끝나는 시각. 지나면 초과 시간을 센다
    var restEnd: Date?
  }

  var sessionId: String
}
