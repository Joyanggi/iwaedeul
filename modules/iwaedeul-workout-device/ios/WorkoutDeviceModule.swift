import SceneKit
import ActivityKit
import AVFoundation
import ExpoModulesCore
import HealthKit
import UIKit
import UniformTypeIdentifiers
import UserNotifications

public final class WorkoutDeviceModule: Module {
  private var player: AVAudioPlayer?
  private var timePickerOpen = false
  private var picker: JsonPicker?
  private let healthStore = HKHealthStore()
  private let healthSyncKey = "writeFinishedWorkoutsToHealth"

  public func definition() -> ModuleDefinition {
    Name("IwaedeulWorkoutDevice")
    View(FormDemoView.self) {
      Prop("movement") { (view, value: String) in view.setMovement(value) }
      Prop("playing") { (view, value: Bool) in view.playing = value }
    }

    AsyncFunction("authorizeHabitReminders") { (promise: Promise) in
      UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { allowed, _ in
        promise.resolve(allowed)
      }
    }

    AsyncFunction("replaceHabitReminders") { (ids: [String], times: [Double], kinds: [String], promise: Promise) in
      let prefix = "iwaedeul.habit."
      guard ids.count == times.count, ids.count == kinds.count, ids.count <= 8,
            ids.allSatisfy({ $0.hasPrefix(prefix) }) else { promise.resolve(false); return }
      let center = UNUserNotificationCenter.current()
      Task {
        let pending = await center.pendingNotificationRequests()
        let oldIds = pending.map(\.identifier).filter { $0.hasPrefix(prefix) }
        center.removePendingNotificationRequests(withIdentifiers: oldIds)
        if ids.isEmpty { promise.resolve(true); return }
        let permission = await center.notificationSettings().authorizationStatus
        guard permission == .authorized || permission == .provisional else { promise.resolve(false); return }
        do {
          for index in ids.indices {
            let remaining = times[index] / 1000 - Date().timeIntervalSince1970
            guard remaining.isFinite, remaining > 0 else { continue }
            let workout = kinds[index] == "workout"
            let content = UNMutableNotificationContent()
            content.title = workout ? "다시 몸을 풀어볼까요?" : "오늘 먹은 것, 기억날 때"
            content.body = workout ? "평소보다 가볍게 시작해도 좋아요." : "한 끼부터 간단히 기록해 보세요."
            content.sound = .default
            let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(1, remaining), repeats: false)
            try await center.add(UNNotificationRequest(identifier: ids[index], content: content, trigger: trigger))
          }
          promise.resolve(true)
        } catch { promise.resolve(false) }
      }
    }

    AsyncFunction("scheduleRest") { (id: String, at: Double, title: String, promise: Promise) in
      let center = UNUserNotificationCenter.current()
      center.requestAuthorization(options: [.alert, .sound]) { allowed, _ in
        let remaining = at / 1000 - Date().timeIntervalSince1970
        guard allowed && remaining > 0 else {
          promise.resolve(false)
          return
        }
        let content = UNMutableNotificationContent()
        content.title = "휴식 끝"
        content.body = title
        content.sound = .default
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(1, remaining), repeats: false)
        center.add(UNNotificationRequest(identifier: id, content: content, trigger: trigger)) { error in
          promise.resolve(error == nil)
        }
      }
    }

    AsyncFunction("showRestActivity") { (sessionId: String, at: Double, exercise: String, remaining: Int?, total: Int?, promise: Promise) in
      guard at.isFinite, ActivityAuthorizationInfo().areActivitiesEnabled else { promise.resolve(false); return }
      let end = Date(timeIntervalSince1970: at / 1000)
      let content = ActivityContent(
        state: WorkoutRestAttributes.ContentState(exercise: exercise, end: end, remaining: remaining, total: total),
        staleDate: end
      )
      Task {
        guard end > .now else { promise.resolve(false); return }
        for activity in Activity<WorkoutRestAttributes>.activities where activity.attributes.sessionId != sessionId {
          await activity.end(nil, dismissalPolicy: .immediate)
        }
        if let activity = Activity<WorkoutRestAttributes>.activities.first(where: { $0.attributes.sessionId == sessionId }) {
          await activity.update(content)
          promise.resolve(true)
          return
        }
        do {
          _ = try Activity.request(attributes: WorkoutRestAttributes(sessionId: sessionId), content: content, pushType: nil)
          promise.resolve(true)
        } catch {
          promise.resolve(false)
        }
      }
    }.runOnQueue(.main)

    AsyncFunction("endRestActivity") { (sessionId: String, promise: Promise) in
      Task {
        for activity in Activity<WorkoutRestAttributes>.activities where activity.attributes.sessionId == sessionId {
          await activity.end(nil, dismissalPolicy: .immediate)
        }
        promise.resolve(nil)
      }
    }.runOnQueue(.main)

    Function("healthWorkoutStatus") {
      guard HKHealthStore.isHealthDataAvailable() else { return "unsupported" }
      guard UserDefaults.standard.bool(forKey: self.healthSyncKey) else { return "off" }
      return self.canWriteWorkouts ? "on" : "off"
    }

    AsyncFunction("setHealthWorkoutSync") { (enabled: Bool, promise: Promise) in
      guard enabled else {
        UserDefaults.standard.removeObject(forKey: self.healthSyncKey)
        promise.resolve(true)
        return
      }
      Task {
        do {
          let authorized = try await self.authorizeHealthWorkouts()
          UserDefaults.standard.set(authorized, forKey: self.healthSyncKey)
          promise.resolve(authorized)
        } catch {
          promise.reject(error)
        }
      }
    }.runOnQueue(.main)

    AsyncFunction("writeHealthWorkout") { (id: String, from: Double, to: Double, kind: String, automatic: Bool, promise: Promise) in
      guard !id.isEmpty, from.isFinite, to.isFinite, to > from, HKHealthStore.isHealthDataAvailable() else {
        promise.resolve(false)
        return
      }
      if automatic && (!UserDefaults.standard.bool(forKey: self.healthSyncKey) || !self.canWriteWorkouts) {
        promise.resolve(false)
        return
      }
      Task {
        do {
          if !automatic {
            let authorized = try await self.authorizeHealthWorkouts()
            guard authorized else { promise.resolve(false); return }
          }
          let saved = try await self.saveHealthWorkout(id: id, start: from / 1000, end: to / 1000, kind: kind)
          promise.resolve(saved)
        } catch {
          promise.reject(error)
        }
      }
    }.runOnQueue(.main)

    AsyncFunction("pickReminderTime") { (value: String, promise: Promise) in
      guard !self.timePickerOpen, let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.resolve(nil)
        return
      }
      self.timePickerOpen = true
      let controller = ReminderTimeSheet(value: value) { result in
        self.timePickerOpen = false
        promise.resolve(result)
      }
      let navigation = UINavigationController(rootViewController: controller)
      navigation.modalPresentationStyle = .pageSheet
      navigation.isModalInPresentation = true
      navigation.sheetPresentationController?.detents = [.medium(), .large()]
      presenter.present(navigation, animated: true)
    }.runOnQueue(.main)

    Function("cancelRest") { (id: String) in
      let center = UNUserNotificationCenter.current()
      center.removePendingNotificationRequests(withIdentifiers: [id])
      center.removeDeliveredNotifications(withIdentifiers: [id])
    }

    Function("playTone") { (frequency: Double, duration: Double, volume: Double, ignoreSilent: Bool) in
      DispatchQueue.main.async {
        self.playTone(frequency: frequency, seconds: duration, volume: volume, ignoreSilent: ignoreSilent)
      }
    }

    Function("stopTone") {
      DispatchQueue.main.async { self.stopTone() }
    }

    Function("setAwake") { (awake: Bool) in
      DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = awake }
    }

    AsyncFunction("shareFile") { (name: String, content: String, promise: Promise) in
      guard let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.reject("E_NO_VIEW", "공유 화면을 열 수 없습니다.")
        return
      }
      let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
      do {
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        let url = directory.appendingPathComponent(URL(fileURLWithPath: name).lastPathComponent)
        try content.write(to: url, atomically: true, encoding: .utf8)
        let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = presenter.view
        sheet.completionWithItemsHandler = { _, _, _, error in
          try? FileManager.default.removeItem(at: directory)
          if let error { promise.reject(error) } else { promise.resolve(nil) }
        }
        presenter.present(sheet, animated: true)
      } catch {
        try? FileManager.default.removeItem(at: directory)
        promise.reject(error)
      }
    }.runOnQueue(.main)

    AsyncFunction("pickJson") { (promise: Promise) in
      guard self.picker == nil, let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.reject("E_NO_VIEW", "파일 선택 화면을 열 수 없습니다.")
        return
      }
      let controller = UIDocumentPickerViewController(forOpeningContentTypes: [.json, .plainText], asCopy: true)
      let delegate = JsonPicker(promise: promise) { self.picker = nil }
      self.picker = delegate
      controller.delegate = delegate
      presenter.present(controller, animated: true)
    }.runOnQueue(.main)
  }

  private var canWriteWorkouts: Bool {
    healthStore.authorizationStatus(for: HKObjectType.workoutType()) == .sharingAuthorized
  }

  private func authorizeHealthWorkouts() async throws -> Bool {
    guard HKHealthStore.isHealthDataAvailable() else { return false }
    if canWriteWorkouts { return true }
    try await healthStore.requestAuthorization(toShare: [HKObjectType.workoutType()], read: [])
    return canWriteWorkouts
  }

  private func saveHealthWorkout(id: String, start: Double, end: Double, kind: String) async throws -> Bool {
    let config = HKWorkoutConfiguration()
    switch kind {
    case "strength": config.activityType = .traditionalStrengthTraining
    case "walking": config.activityType = .walking
    case "running": config.activityType = .running
    case "cycling": config.activityType = .cycling
    case "stairs": config.activityType = .stairClimbing
    default: config.activityType = .other
    }
    let builder = HKWorkoutBuilder(healthStore: healthStore, configuration: config, device: nil)
    try await builder.beginCollection(at: Date(timeIntervalSince1970: start))
    do {
      // 같은 세션을 다시 보내도 HealthKit에서 별도 운동으로 늘리지 않는다.
      try await builder.addMetadata([
        HKMetadataKeySyncIdentifier: "iwaedeul-workout-" + id,
        HKMetadataKeySyncVersion: 1,
      ])
      try await builder.endCollection(at: Date(timeIntervalSince1970: end))
      return try await builder.finishWorkout() != nil
    } catch {
      builder.discardWorkout()
      throw error
    }
  }

  private func playTone(frequency: Double, seconds: Double, volume: Double, ignoreSilent: Bool) {
    guard frequency.isFinite, seconds.isFinite, frequency > 0, seconds > 0 else { return }
    do {
      let audio = AVAudioSession.sharedInstance()
      let category: AVAudioSession.Category = ignoreSilent ? .playback : .ambient
      try audio.setCategory(category, options: ignoreSilent ? [.mixWithOthers] : [])
      try audio.setActive(true)
      let data = wave(frequency: frequency, seconds: min(seconds, 4))
      player = try AVAudioPlayer(data: data)
      player?.volume = Float(min(max(0, volume), 1))
      player?.play()
    } catch {
      player = nil
    }
  }

  private func stopTone() {
    player?.stop()
    player = nil
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }

  private func wave(frequency: Double, seconds: Double) -> Data {
    let rate = 22_050
    let samples = Int(Double(rate) * seconds)
    var data = Data()
    func append<T: FixedWidthInteger>(_ value: T) {
      var little = value.littleEndian
      withUnsafeBytes(of: &little) { data.append(contentsOf: $0) }
    }
    data.append(contentsOf: "RIFF".utf8)
    append(UInt32(36 + samples * 2))
    data.append(contentsOf: "WAVEfmt ".utf8)
    append(UInt32(16))
    append(UInt16(1))
    append(UInt16(1))
    append(UInt32(rate))
    append(UInt32(rate * 2))
    append(UInt16(2))
    append(UInt16(16))
    data.append(contentsOf: "data".utf8)
    append(UInt32(samples * 2))
    for tick in 0..<samples {
      let t = Double(tick) / Double(rate)
      let envelope = min(1, t / 0.015, (seconds - t) / 0.05)
      append(Int16(sin(2 * .pi * frequency * t) * envelope * 22_000))
    }
    return data
  }
}

private final class ReminderTimeSheet: UIViewController {
  private let picker = UIDatePicker()
  private let value: String
  private let finish: (String?) -> Void
  private var calendar: Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(secondsFromGMT: 0)!
    return calendar
  }

  init(value: String, finish: @escaping (String?) -> Void) {
    self.value = value
    self.finish = finish
    super.init(nibName: nil, bundle: nil)
  }

  required init?(coder: NSCoder) { return nil }

  override func viewDidLoad() {
    super.viewDidLoad()
    title = "알림 시간"
    view.backgroundColor = .systemGroupedBackground
    navigationItem.leftBarButtonItem = UIBarButtonItem(title: "취소", style: .plain, target: self, action: #selector(cancel))
    navigationItem.rightBarButtonItem = UIBarButtonItem(title: "완료", style: .done, target: self, action: #selector(save))
    picker.datePickerMode = .time
    picker.preferredDatePickerStyle = .wheels
    picker.calendar = calendar
    picker.timeZone = calendar.timeZone
    picker.accessibilityLabel = "알림 시간"
    let time = value.split(separator: ":").compactMap { Int($0) }
    if time.count == 2, let date = calendar.date(from: DateComponents(year: 2000, month: 1, day: 1, hour: time[0], minute: time[1])) {
      picker.date = date
    }
    picker.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(picker)
    NSLayoutConstraint.activate([
      picker.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor, constant: 16),
      picker.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor, constant: -16),
      picker.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 16),
    ])
  }

  @objc private func cancel() { dismiss(animated: true) { self.finish(nil) } }
  @objc private func save() {
    let result = calendar.dateComponents([.hour, .minute], from: picker.date)
    let value = String(format: "%02d:%02d", result.hour ?? 0, result.minute ?? 0)
    dismiss(animated: true) { self.finish(value) }
  }
}

private final class JsonPicker: NSObject, UIDocumentPickerDelegate {
  let promise: Promise
  let finish: () -> Void

  init(promise: Promise, finish: @escaping () -> Void) {
    self.promise = promise
    self.finish = finish
  }

  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
    defer { finish() }
    guard let url = urls.first else { promise.resolve(nil); return }
    let access = url.startAccessingSecurityScopedResource()
    defer { if access { url.stopAccessingSecurityScopedResource() } }
    do {
      let text = try String(contentsOf: url, encoding: .utf8)
      promise.resolve(text)
    } catch {
      promise.reject(error)
    }
  }

  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
    promise.resolve(nil)
    finish()
  }
}

// Local, articulated movement studies. Each muscle surface is attached to its moving bone.
private final class FormDemoView: ExpoView {
  private let viewport = SCNView()
  private var movement = ""
  var playing = false { didSet { updatePlayback() } }
  private let skin = UIColor(red: 0.80, green: 0.76, blue: 0.68, alpha: 1)
  private let muscle = UIColor(red: 0.96, green: 0.24, blue: 0.15, alpha: 1)
  private let fabric = UIColor(red: 0.19, green: 0.22, blue: 0.25, alpha: 1)
  private let steel = UIColor(white: 0.45, alpha: 1)

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    viewport.backgroundColor = .clear
    viewport.isOpaque = false
    viewport.autoenablesDefaultLighting = true
    viewport.antialiasingMode = .multisampling2X
    viewport.preferredFramesPerSecond = 30
    addSubview(viewport)
  }

  override func layoutSubviews() { super.layoutSubviews(); viewport.frame = bounds }
  override func didMoveToWindow() { super.didMoveToWindow(); updatePlayback() }
  private func updatePlayback() {
    viewport.scene?.isPaused = !playing || window == nil
    viewport.isPlaying = playing && window != nil
  }

  private func joint(_ parent: SCNNode, _ x: Float, _ y: Float, _ z: Float) -> SCNNode {
    let node = SCNNode()
    node.position = SCNVector3(x, y, z)
    parent.addChildNode(node)
    return node
  }

  @discardableResult private func shape(_ parent: SCNNode, _ geometry: SCNGeometry, _ color: UIColor,
      _ x: Float, _ y: Float, _ z: Float) -> SCNNode {
    let node = joint(parent, x, y, z)
    let material = SCNMaterial()
    material.diffuse.contents = color
    geometry.materials = [material]
    node.geometry = geometry
    return node
  }

  @discardableResult private func oval(_ parent: SCNNode, _ color: UIColor, _ x: Float, _ y: Float, _ z: Float,
      _ width: Float, _ height: Float, _ depth: Float) -> SCNNode {
    let sphere = SCNSphere(radius: 1)
    sphere.segmentCount = 28
    let node = shape(parent, sphere, color, x, y, z)
    node.scale = SCNVector3(width, height, depth)
    return node
  }

  // Elliptical cross-sections produce a single continuous surface through the
  // silhouette, including the taper from the ribs to the waist and the jaw.
  private func surface(_ parent: SCNNode, _ color: UIColor, _ rings: [(Float, Float, Float, Float)]) {
    let segments = 40
    var vertices: [SCNVector3] = []
    var normals: [SCNVector3] = []
    var indices: [Int32] = []
    for (row, ring) in rings.enumerated() {
      let (height, width, depth, center) = ring
      let before = rings[max(0, row - 1)]
      let after = rings[min(rings.count - 1, row + 1)]
      for column in 0..<segments {
        let angle = 2 * Float.pi * Float(column) / Float(segments)
        vertices.append(SCNVector3(width * cos(angle), height, center + depth * sin(angle)))
        let along = SIMD3((after.1 - before.1) * cos(angle), after.0 - before.0,
                          (after.2 - before.2) * sin(angle) + after.3 - before.3)
        let around = SIMD3(-width * sin(angle), 0, depth * cos(angle))
        normals.append(SCNVector3(simd_normalize(simd_cross(along, around))))
        guard row > 0 else { continue }
        let lower = Int32((row - 1) * segments + column)
        let next = Int32((row - 1) * segments + (column + 1) % segments)
        let stride = Int32(segments)
        indices += [lower, lower + stride, next, next, lower + stride, next + stride]
      }
    }
    let element = SCNGeometryElement(indices: indices, primitiveType: .triangles)
    let geometry = SCNGeometry(sources: [SCNGeometrySource(vertices: vertices), SCNGeometrySource(normals: normals)], elements: [element])
    _ = shape(parent, geometry, color, 0, 0, 0)
  }

  private func pad(_ parent: SCNNode, _ color: UIColor, _ x: Float, _ y: Float, _ z: Float,
      _ width: CGFloat, _ height: CGFloat, _ depth: CGFloat) -> SCNNode {
    shape(parent, SCNBox(width: width, height: height, length: depth, chamferRadius: 0.022), color, x, y, z)
  }

  private func linkage(_ root: SCNNode, from pivot: SIMD3<Float>, to grip: SCNNode) {
    let bar = shape(root, SCNCylinder(radius: 0.018, height: 1), steel, 0, 0, 0)
    bar.constraints = [SCNTransformConstraint(inWorldSpace: true) { [weak grip] _, original in
      guard let tip = grip?.presentation.simdWorldPosition else { return original }
      let direction = tip - pivot
      let length = simd_length(direction)
      guard length > 0.01 else { return original }
      var matrix = simd_float4x4(simd_quatf(from: SIMD3(0, 1, 0), to: direction / length))
      matrix.columns.1 *= length
      matrix.columns.3 = SIMD4((pivot + tip) / 2, 1)
      return SCNMatrix4(matrix)
    }]
  }

  private func swing(_ node: SCNNode, _ start: SCNVector3, _ end: SCNVector3) {
    node.eulerAngles = start
    let forward = SCNAction.rotateTo(x: CGFloat(end.x), y: CGFloat(end.y), z: CGFloat(end.z), duration: 1.35)
    let back = SCNAction.rotateTo(x: CGFloat(start.x), y: CGFloat(start.y), z: CGFloat(start.z), duration: 1.75)
    forward.timingMode = .easeInEaseOut
    back.timingMode = .easeInEaseOut
    node.runAction(.repeatForever(.sequence([forward, .wait(duration: 0.18), back])))
  }

  func setMovement(_ value: String) {
    guard value != movement else { return }
    movement = value
    let scene = SCNScene()
    viewport.scene = scene
    let root = scene.rootNode
    let standing = value == "hammer" || value == "lateral"
    let hip = joint(root, 0, standing ? 0.93 : 0.54, 0)
    let body = joint(hip, 0, 0, 0)
    let recline: Float = value == "incline" ? -0.43 : standing ? 0 : -0.10
    body.eulerAngles.x = recline
    oval(body, fabric, 0, 0.02, 0, 0.20, 0.15, 0.145)
    surface(body, skin, [(0.06,0.15,0.115,0), (0.14,0.155,0.123,0),
      (0.22,0.15,0.127,0), (0.31,0.177,0.14,0), (0.42,0.221,0.157,0),
      (0.51,0.245,0.15,0), (0.555,0.224,0.126,0), (0.60,0.123,0.083,0),
      (0.635,0.069,0.07,0), (0.69,0.065,0.068,0)])
    surface(body, skin, [(0.672,0.047,0.046,0.035), (0.70,0.078,0.077,0.027),
      (0.745,0.098,0.095,0.016), (0.80,0.109,0.108,0.008),
      (0.85,0.109,0.105,0.001), (0.892,0.092,0.091,-0.004),
      (0.921,0.062,0.063,-0.004), (0.938,0.001,0.001,-0.004)])
    oval(body, skin, 0, 0.779, 0.111, 0.018, 0.030, 0.016)
    if !standing {
      _ = pad(root, steel, 0, 0.20, 0, 0.11, 0.4, 0.12)
      _ = pad(root, steel, 0, 0.04, 0, 0.60, 0.06, 0.63)
      _ = pad(hip, fabric, 0, -0.10, 0.1, 0.44, 0.085, 0.55)
      let support = pad(body, fabric, 0, 0.32, value == "rear" ? 0.19 : -0.16, 0.38, 0.81, 0.075)
      support.eulerAngles.x = -0.025
    }
    for side: Float in [-1, 1] {
      oval(body, skin, side * 0.11, 0.80, 0, 0.018, 0.037, 0.021)
      let pec = oval(body, ["press", "incline", "fly"].contains(value) ? muscle : skin,
                     side * 0.104, 0.482, 0.112, 0.119, value == "incline" ? 0.057 : 0.079, 0.050)
      pec.eulerAngles.z = side * 0.15
      for row in 0..<3 {
        oval(body, skin, side * 0.045, 0.34 - Float(row) * 0.065, 0.127, 0.047, 0.039, 0.017)
      }
      let thigh = joint(hip, side * 0.115, -0.05, 0)
      thigh.eulerAngles.x = standing ? -0.05 : -1.46
      oval(thigh, fabric, 0, -0.089, 0, 0.119, 0.168, 0.118)
      oval(thigh, value == "extension" ? muscle : skin, 0, -0.235, 0.011, 0.09, 0.19, 0.090)
      let shin = joint(thigh, 0, -0.405, 0)
      if value == "extension" { swing(shin, SCNVector3(1.58,0,0), SCNVector3(0.12,0,0)) }
      else { shin.eulerAngles.x = standing ? 0.09 : 1.48 }
      oval(shin, skin, 0, -0.015, 0, 0.073, 0.078, 0.07)
      oval(shin, skin, 0, -0.196, -0.012, 0.072, 0.196, 0.067)
      oval(shin, fabric, 0, -0.38, 0.049, 0.072, 0.055, 0.127)
      if value == "extension" { oval(shin, steel, 0, -0.31, 0.08, 0.12, 0.06, 0.06) }

      let shoulder = joint(body, side * 0.237, 0.536, 0)
      let arm = joint(shoulder, 0, 0, 0)
      let elbow = joint(arm, 0, -0.29, 0)
      oval(arm, value == "lateral" || value == "overhead" ? muscle : skin,
           side * 0.008, -0.014, 0, 0.090, 0.106, 0.089)
      surface(arm, skin, [(-0.308,0.043,0.047,0), (-0.266,0.053,0.058,0),
        (-0.18,0.067,0.071,-0.006), (-0.12,0.073,0.076,-0.004), (-0.06,0.074,0.07,0)])
      oval(arm, value == "hammer" ? muscle : skin, side * 0.026, -0.175, 0.022, 0.048, 0.108, 0.053)
      surface(elbow, skin, [(-0.275,0.035,0.038,0), (-0.23,0.040,0.040,0),
        (-0.15,0.050,0.052,0.003), (-0.085,0.059,0.062,0.005), (-0.035,0.054,0.057,0),
        (0.015,0.043,0.046,0)])
      let hand = joint(elbow, 0, -0.274, 0.007)
      oval(hand, skin, 0, 0, 0, 0.048, 0.065, 0.046)
      if standing {
        let grip = joint(hand, 0, -0.014, 0)
        _ = pad(grip, steel, 0, 0, 0, 0.04, 0.04, 0.23)
        for end: Float in [-1,1] { _ = pad(grip, fabric, 0, 0, end * 0.095, 0.105, 0.105, 0.058) }
      } else if value != "extension" {
        let grip = pad(hand, steel, side * 0.075, 0, 0, 0.20, 0.041, 0.041)
        let pivot = SIMD3<Float>(side * 0.46, 0.45, -0.30)
        _ = pad(root, fabric, pivot.x, 0.24, pivot.z, 0.055, 0.47, 0.07)
        linkage(root, from: pivot, to: grip)
      }
      switch value {
      case "lateral":
        swing(arm, SCNVector3(-0.10,0,side * 0.12), SCNVector3(-0.22,0,side * 1.50))
        elbow.eulerAngles.x = -0.18
      case "fly", "rear":
        arm.eulerAngles.z = side * 1.43
        elbow.eulerAngles.x = -0.35
        let open = SCNVector3(0, -side * 0.07, 0)
        let closed = SCNVector3(0, -side * 1.70, 0)
        swing(shoulder, value == "rear" ? closed : open, value == "rear" ? open : closed)
        if value == "rear" { oval(arm, muscle, side * 0.02, -0.02, -0.053, 0.067, 0.080, 0.045) }
      case "hammer":
        arm.eulerAngles.z = side * 0.12
        swing(elbow, SCNVector3(-0.08,0,0), SCNVector3(-2.30,0,0))
      case "overhead":
        swing(arm, SCNVector3(-0.30,0,side * 1.18), SCNVector3(-0.28,0,side * 2.93))
        swing(elbow, SCNVector3(-0.45,0,side * 1.65), SCNVector3(-0.10,0,side * 0.12))
      case "press", "incline":
        let elevation: Float = value == "incline" ? -1.73 : -1.51
        swing(arm, SCNVector3(0.18,0,side * 0.73), SCNVector3(elevation,0,side * 0.08))
        swing(elbow, SCNVector3(-1.67,0,0), SCNVector3(-0.17,0,0))
      default:
        arm.eulerAngles = SCNVector3(-0.15,0,side * 0.16)
        elbow.eulerAngles.x = -0.42
      }
    }

    let camera = SCNNode()
    camera.camera = SCNCamera()
    camera.camera?.usesOrthographicProjection = true
    camera.camera?.orthographicScale = standing ? 1.05 : 0.91
    camera.position = SCNVector3(value == "lateral" ? 1.3 : 2.9, 1.48, value == "rear" ? -3.8 : 3.8)
    camera.look(at: SCNVector3(0, standing ? 0.95 : 0.78, 0.05))
    root.addChildNode(camera)
    viewport.pointOfView = camera
    updatePlayback()
  }
}
