import ActivityKit
import AVFoundation
import ExpoModulesCore
import HealthKit
import UIKit
import UniformTypeIdentifiers
import UserNotifications

public final class WorkoutDeviceModule: Module {
  private var player: AVAudioPlayer?
  // 반복수 카운트 목소리(#162 5차 4절). usesApplicationAudioSession 기본값(true)이라 틱과 같은 세션 — 무음 모드 동작이 같다
  private lazy var synthesizer = AVSpeechSynthesizer()
  private var timePickerOpen = false
  private var picker: JsonPicker?
  private let healthStore = HKHealthStore()
  private let healthSyncKey = "writeFinishedWorkoutsToHealth"

  public func definition() -> ModuleDefinition {
    Name("IwaedeulWorkoutDevice")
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

    AsyncFunction("showWorkoutActivity") { (sessionId: String, started: Double, title: String, detail: String, restEnd: Double?, promise: Promise) in
      guard started.isFinite, ActivityAuthorizationInfo().areActivitiesEnabled else { promise.resolve(false); return }
      let end = restEnd.flatMap { $0.isFinite ? Date(timeIntervalSince1970: $0 / 1000) : nil }
      let content = ActivityContent(
        state: WorkoutRestAttributes.ContentState(title: title, detail: detail, started: Date(timeIntervalSince1970: started / 1000), restEnd: end),
        // 휴식이 끝나는 순간 위젯을 다시 그려 남은 시간에서 초과 시간으로 바꾼다
        staleDate: end.flatMap { $0 > .now ? $0 : nil }
      )
      Task {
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

    /// sessionId가 없으면 남아 있는 운동 표시를 모두 내린다(앱 밖에서 끝난 운동의 뒷정리)
    AsyncFunction("endWorkoutActivity") { (sessionId: String?, promise: Promise) in
      Task {
        for activity in Activity<WorkoutRestAttributes>.activities where sessionId == nil || activity.attributes.sessionId == sessionId {
          await activity.end(nil, dismissalPolicy: .immediate)
        }
        promise.resolve(nil)
      }
    }.runOnQueue(.main)

    Function("healthWorkoutStatus") {
      guard HKHealthStore.isHealthDataAvailable() else { return "unsupported" }
      guard UserDefaults.standard.bool(forKey: self.healthSyncKey) else {
        // 운동 쓰기 권한을 한 번도 묻지 않았으면 처음 운동을 마칠 때 앱이 물어본다
        return self.healthStore.authorizationStatus(for: HKObjectType.workoutType()) == .notDetermined ? "unset" : "off"
      }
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

    AsyncFunction("pickReminderTime") { (value: String, title: String, promise: Promise) in
      guard !self.timePickerOpen, let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.resolve(nil)
        return
      }
      self.timePickerOpen = true
      let controller = ReminderTimeSheet(value: value, title: title) { result in
        self.timePickerOpen = false
        promise.resolve(result)
      }
      let navigation = UINavigationController(rootViewController: controller)
      navigation.modalPresentationStyle = .pageSheet
      navigation.isModalInPresentation = true
      // 시간 바퀴(216pt)와 내비게이션 막대까지만 올라오게 한다 — 중간 높이로 열면 아래가 텅 빈다
      navigation.sheetPresentationController?.detents = [.custom { [weak navigation] _ in
        (navigation?.navigationBar.frame.height ?? 56) + 16 + controller.pickerHeight + 16
      }]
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

    Function("speak") { (text: String, volume: Double, ignoreSilent: Bool) in
      DispatchQueue.main.async { self.speak(text, volume: volume, ignoreSilent: ignoreSilent) }
    }

    Function("prepareSpeech") { (ignoreSilent: Bool) in
      DispatchQueue.main.async { self.speak("하나", volume: 0, ignoreSilent: ignoreSilent) }
    }

    Function("stopSpeech") {
      DispatchQueue.main.async { self.synthesizer.stopSpeaking(at: .immediate) }
    }

    Function("setAwake") { (awake: Bool) in
      DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = awake }
    }

    Function("tick") {
      DispatchQueue.main.async { UIImpactFeedbackGenerator(style: .light).impactOccurred() }
    }

    Function("celebrate") {
      DispatchQueue.main.async { UINotificationFeedbackGenerator().notificationOccurred(.success) }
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

  /** 무음 모드를 따르면 ambient, 무시하면 playback — 둘 다 다른 앱 소리(음악)와 섞인다 */
  private func activateAudio(ignoreSilent: Bool) throws {
    let audio = AVAudioSession.sharedInstance()
    let category: AVAudioSession.Category = ignoreSilent ? .playback : .ambient
    try audio.setCategory(category, options: ignoreSilent ? [.mixWithOthers] : [])
    try audio.setActive(true)
  }

  /**
   * 한 마디 읽기(ko-KR 기기 목소리). 앞 말이 아직이면 끊고 새 말 — 빠른 템포에서 숫자가 밀리지 않게.
   * 말 앞뒤 쉼은 0, 빠르기는 기본의 1.15배(스물여덟도 1초 템포 안에 끝나게). volume 0은 첫 말 지연을 없애려 목소리를 미리 불러 두는 것
   */
  private func speak(_ text: String, volume: Double, ignoreSilent: Bool) {
    guard !text.isEmpty, (try? activateAudio(ignoreSilent: ignoreSilent)) != nil else { return }
    if synthesizer.isSpeaking { synthesizer.stopSpeaking(at: .immediate) }
    let utterance = AVSpeechUtterance(string: text)
    utterance.voice = AVSpeechSynthesisVoice(language: "ko-KR")
    utterance.volume = Float(min(max(0, volume), 1))
    utterance.rate = min(AVSpeechUtteranceMaximumSpeechRate, AVSpeechUtteranceDefaultSpeechRate * 1.15)
    utterance.preUtteranceDelay = 0
    utterance.postUtteranceDelay = 0
    synthesizer.speak(utterance)
  }

  private func playTone(frequency: Double, seconds: Double, volume: Double, ignoreSilent: Bool) {
    guard frequency.isFinite, seconds.isFinite, frequency > 0, seconds > 0 else { return }
    do {
      try activateAudio(ignoreSilent: ignoreSilent)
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
  var pickerHeight: CGFloat { picker.intrinsicContentSize.height > 0 ? picker.intrinsicContentSize.height : 216 }
  private let value: String
  private let sheetTitle: String
  private let finish: (String?) -> Void
  private var calendar: Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(secondsFromGMT: 0)!
    return calendar
  }

  init(value: String, title: String, finish: @escaping (String?) -> Void) {
    self.value = value
    self.sheetTitle = title
    self.finish = finish
    super.init(nibName: nil, bundle: nil)
  }

  required init?(coder: NSCoder) { return nil }

  override func viewDidLoad() {
    super.viewDidLoad()
    title = sheetTitle
    view.backgroundColor = .systemGroupedBackground
    navigationItem.leftBarButtonItem = UIBarButtonItem(title: "취소", style: .plain, target: self, action: #selector(cancel))
    navigationItem.rightBarButtonItem = UIBarButtonItem(title: "완료", style: .done, target: self, action: #selector(save))
    picker.datePickerMode = .time
    picker.preferredDatePickerStyle = .wheels
    picker.calendar = calendar
    picker.timeZone = calendar.timeZone
    picker.accessibilityLabel = sheetTitle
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
