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
  showRestActivity?(sessionId: string, at: number, label: string, remaining: number | null, total: number | null): Promise<boolean>
  endRestActivity?(sessionId: string): Promise<void>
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

export const showRestActivity = (sessionId: string, at: number, label: string, progress?: RestProgress) =>
  device?.showRestActivity?.(sessionId, at, label, progress?.remaining ?? null, progress?.total ?? null) ?? Promise.resolve(false)

export const supportsRestActivity = typeof device?.showRestActivity === 'function'
export const endRestActivity = (sessionId: string) => device?.endRestActivity?.(sessionId) ?? Promise.resolve()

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
