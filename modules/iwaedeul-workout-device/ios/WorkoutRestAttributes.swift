import ActivityKit
import Foundation

struct WorkoutRestAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    var exercise: String
    var end: Date
    var remaining: Int?
    var total: Int?
  }

  var sessionId: String
}
