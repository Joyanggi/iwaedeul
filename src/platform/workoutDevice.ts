import { requireOptionalNativeModule } from 'expo'
import { Share, Vibration } from 'react-native'
import { healthWorkoutFrom } from '../core/healthWorkout'
import type { HabitNotice } from '../core/habitReminders'
import type { Session } from '../core/types'

type DeviceModule = {
  scheduleRest(id: string, at: number, title: string): Promise<boolean>
  authorizeHabitReminders?(): Promise<boolean>
  replaceHabitReminders?(ids: string[], times: number[], kinds: string[]): Promise<boolean>
  cancelRest(id: string): void
  showWorkoutActivity?(sessionId: string, started: number, title: string, detail: string, restEnd: number | null): Promise<boolean>
  endWorkoutActivity?(sessionId: string | null): Promise<void>
  playTone(frequency: number, seconds: number, volume: number, ignoreSilent: boolean): void
  stopTone(): void
  pickReminderTime?(value: string, title: string): Promise<string | null>
  setAwake(awake: boolean): void
  celebrate?(): void
  tick?(): void
  shareFile(name: string, content: string): Promise<void>
  pickJson(): Promise<string | null>
  healthWorkoutStatus?(): 'unsupported' | 'unset' | 'off' | 'on'
  setHealthWorkoutSync?(enabled: boolean): Promise<boolean>
  writeHealthWorkout?(id: string, start: number, end: number, kind: string, automatic: boolean): Promise<boolean>
}

const device = requireOptionalNativeModule<DeviceModule>('IwaedeulWorkoutDevice')

export const supportsHabitReminders = typeof device?.replaceHabitReminders === 'function'
export const authorizeHabitReminders = () => device?.authorizeHabitReminders?.() ?? Promise.resolve(false)
export const replaceHabitReminders = (notices: HabitNotice[]) =>
  device?.replaceHabitReminders?.(notices.map(({ id }) => id), notices.map(({ at }) => at), notices.map(({ kind }) => kind))
    ?? Promise.resolve(false)

export const scheduleRest = (id: string, at: number, title: string) =>
  device?.scheduleRest(id, at, title) ?? Promise.resolve(false)

export function cancelRest(id: string) {
  device?.cancelRest(id)
}

export type RestProgress = { remaining: number; total: number }

/** 운동 중 잠금 화면·다이나믹 아일랜드: 다음 세트와, 쉬는 중이면 휴식 끝 시각 */
export type WorkoutActivity = { sessionId: string; started: number; title: string; detail: string; restEnd: number | null }
export const showWorkoutActivity = (a: WorkoutActivity) =>
  device?.showWorkoutActivity?.(a.sessionId, a.started, a.title, a.detail, a.restEnd) ?? Promise.resolve(false)
export const supportsWorkoutActivity = typeof device?.showWorkoutActivity === 'function'
/** sessionId를 빼면 남은 표시를 모두 내린다 */
export const endWorkoutActivity = (sessionId?: string) => device?.endWorkoutActivity?.(sessionId ?? null) ?? Promise.resolve()

export function tone(frequency: number, seconds: number, volume: number, ignoreSilent: boolean) {
  device?.playTone(frequency, seconds, volume, ignoreSilent)
}

export const pickReminderTime = (value: string, title: string) => device?.pickReminderTime?.(value, title) ?? Promise.resolve(null)

export function stopTone() {
  device?.stopTone()
}

export function restHaptic() {
  Vibration.vibrate()
}

/** 세트를 체크했을 때의 가벼운 진동 */
export function tick() {
  device?.tick?.()
}

/** 새 기록을 세웠을 때의 성공 진동 */
export function celebrate() {
  device?.celebrate?.()
}

export function keepScreenAwake(awake: boolean) {
  device?.setAwake(awake)
}

export async function shareTextFile(name: string, content: string) {
  if (device) await device.shareFile(name, content)
  else await Share.share({ title: name, message: content })
}

export const supportsFilePicker = device !== null
export const pickJson = () => device?.pickJson() ?? Promise.resolve(null)

export const healthWorkoutStatus = () => device?.healthWorkoutStatus?.() ?? 'unsupported'

export const setHealthWorkoutSync = (enabled: boolean) =>
  device?.setHealthWorkoutSync?.(enabled) ?? Promise.resolve(false)

export function writeHealthWorkout(session: Session, automatic: boolean) {
  const workout = healthWorkoutFrom(session)
  if (!workout) return Promise.resolve(false)
  return device?.writeHealthWorkout?.(workout.id, workout.start, workout.end, workout.kind, automatic) ?? Promise.resolve(false)
}
