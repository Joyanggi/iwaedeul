import { requireOptionalNativeModule } from 'expo'
import { Share, Vibration } from 'react-native'

type DeviceModule = {
  scheduleRest(id: string, at: number, title: string): Promise<boolean>
  cancelRest(id: string): void
  playTone(frequency: number, seconds: number, volume: number, ignoreSilent: boolean): void
  stopTone(): void
  setAwake(awake: boolean): void
  shareFile(name: string, content: string): Promise<void>
  pickJson(): Promise<string | null>
}

const device = requireOptionalNativeModule<DeviceModule>('IwaedeulWorkoutDevice')

export const scheduleRest = (id: string, at: number, title: string) =>
  device?.scheduleRest(id, at, title) ?? Promise.resolve(false)

export function cancelRest(id: string) {
  device?.cancelRest(id)
}

export function tone(frequency: number, seconds: number, volume: number, ignoreSilent: boolean) {
  device?.playTone(frequency, seconds, volume, ignoreSilent)
}

export function stopTone() {
  device?.stopTone()
}

export function restHaptic() {
  Vibration.vibrate()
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
