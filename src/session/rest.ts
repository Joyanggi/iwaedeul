import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { settingValue } from '../core/readModel'
import { cancelRest, endRestActivity, restHaptic, scheduleRest, showRestActivity, tone, type RestProgress } from '../platform/workoutDevice'
import { currentRecords, saveSetting, useRecords } from '../state/store'

export type RestState = { sessionId: string; id: string; label: string; at: number; alerts: 'pending' | 'on' | 'off'; progress?: RestProgress }
const setting = 'nativeRestTimer'
let pending = Promise.resolve()
let activityPending: Promise<unknown> = Promise.resolve()

function queueActivity(action: () => Promise<unknown>) {
  activityPending = activityPending.then(action, action).catch(() => {})
}

export function soundOptions() {
  const settings = currentRecords()?.settings ?? []
  const volume = settingValue<string>(settings, 'soundVolume', 'normal')
  return { volume: volume === 'max' ? 1 : volume === 'loud' ? 0.72 : 0.48, ignoresSilent: settingValue(settings, 'ignoreSilent', false) }
}


function queue(action: () => Promise<void>) {
  pending = pending.then(action, action).catch(() => {})
}

export function restFor(settings: NonNullable<ReturnType<typeof currentRecords>>['settings']): RestState | null {
  return settingValue<RestState | null>(settings, setting, null) ?? null
}

export function stopRest(sessionId: string, owner?: string) {
  const rest = restFor(currentRecords()?.settings ?? [])
  if (!rest || rest.sessionId !== sessionId || (owner && rest.id !== owner)) return
  saveSetting(setting, null)
  queueActivity(() => endRestActivity(sessionId))
  queue(async () => { cancelRest(rest.id) })
}

export function startRest(sessionId: string, owner: string, seconds: number, label: string, progress?: RestProgress) {
  const before = restFor(currentRecords()?.settings ?? [])
  const rest: RestState = { sessionId, id: owner, label, at: Date.now() + seconds * 1000, alerts: 'pending', progress: progress ?? (before?.id === owner ? before.progress : undefined) }
  saveSetting(setting, rest)
  queueActivity(() => showRestActivity(sessionId, rest.at, label, rest.progress))
  queue(async () => {
    if (before) cancelRest(before.id)
    const live = () => restFor(currentRecords()?.settings ?? [])
    const same = () => live()?.id === owner && live()?.at === rest.at
    if (!same()) return
    const success = await scheduleRest(owner, rest.at, label).catch(() => false)
    if (same()) saveSetting(setting, { ...rest, alerts: success ? 'on' : 'off' })
    else if (success) cancelRest(owner)
  })
}

export function useRestSignal() {
  const { tables } = useRecords()
  const rest = restFor(tables?.settings ?? [])
  useEffect(() => {
    if (!rest) return
    let previous = Math.ceil((rest.at - Date.now()) / 1000) + 1
    const tick = () => {
      const next = Math.ceil((rest.at - Date.now()) / 1000)
      if (next === previous) return
      previous = next
      if (AppState.currentState !== 'active') return
      const { volume, ignoresSilent } = soundOptions()
      if (next >= 1 && next <= 3) tone(660, 0.12, volume, ignoresSilent)
      if (next <= 0) {
        if (Date.now() - rest.at < 1200) {
          tone(880, 0.45, volume, ignoresSilent)
          restHaptic()
        }
        queueActivity(() => endRestActivity(rest.sessionId))
        clearInterval(interval)
      }
    }
    const interval = setInterval(tick, 120)
    return () => clearInterval(interval)
  }, [rest])
}

export function useRestCountdown(rest: RestState | null) {
  const end = rest?.at
  // 시각을 어느 휴식에서 잰 것인지 같이 들고 있는다 — 새 휴식이 시작된 첫 화면에 지난 시각으로 잰 큰 숫자가 비치지 않게
  const [clock, setClock] = useState(() => ({ end, now: Date.now() }))
  useEffect(() => {
    if (!end) return
    const tick = () => { const now = Date.now(); setClock({ end, now }); return now }
    const first = setTimeout(tick, 0)
    const id = setInterval(() => { if (tick() >= end) clearInterval(id) }, 250)
    return () => { clearTimeout(first); clearInterval(id) }
  }, [end])
  return end && clock.end === end ? Math.max(0, Math.ceil((end - clock.now) / 1000)) : null
}
