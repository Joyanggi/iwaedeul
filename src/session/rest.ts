import { useEffect, useMemo, useState } from 'react'
import { AppState } from 'react-native'
import { buildRoutineBundle, pickOpenSession, settingValue } from '../core/readModel'
import { REST_ALERTS_KEY, retimedLeft } from '../core/restSettings'
import { cancelRest, endWorkoutActivity, restHaptic, scheduleRest, showWorkoutActivity, tone, type RestProgress } from '../platform/workoutDevice'
import { currentRecords, saveSetting, useRecords } from '../state/store'
import { describeNextSet } from './nextSet'
import { restClock } from './restClock'

/** seconds: 이번에 정한 휴식 길이(남은 시간 고리). 이 키가 생기기 전에 저장된 휴식에는 없다. paused: 멈춘 동안 남은 초(at은 멈춘 동안 뜻이 없다) */
export type RestState = { sessionId: string; id: string; label: string; at: number; seconds?: number; alerts: 'pending' | 'on' | 'off'; progress?: RestProgress; paused?: number }
const setting = 'nativeRestTimer'
let pending = Promise.resolve()
let activityPending: Promise<unknown> = Promise.resolve()

function queueActivity(action: () => Promise<unknown>) {
  activityPending = activityPending.then(action, action).catch(() => {})
}

/** 운동 알림 음량 설정 값(마이·운동 설정 시트가 같이 쓴다) */
export const SOUND_VOLUMES = ['normal', 'loud', 'max'] as const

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
  queue(async () => { cancelRest(rest.id) })
}

/** notice: 휴식 끝 알림에 적을 말(보통 다음 세트). 없으면 종목 이름. total: 고리의 전체 길이(±10초로 고칠 때 처음 길이에 더한 값 — 없으면 seconds) */
export function startRest(sessionId: string, owner: string, seconds: number, label: string, progress?: RestProgress, notice?: string, total?: number) {
  const before = restFor(currentRecords()?.settings ?? [])
  const rest: RestState = { sessionId, id: owner, label, at: Date.now() + seconds * 1000, seconds: total ?? seconds, alerts: 'pending', progress: progress ?? (before?.id === owner ? before.progress : undefined) }
  saveSetting(setting, rest)
  queue(async () => {
    if (before) cancelRest(before.id)
    const live = () => restFor(currentRecords()?.settings ?? [])
    // 그새 멈췄으면(일시정지는 id·at을 그대로 둔다) 다른 휴식으로 본다 — 멈춘 상태를 옛 rest로 덮어 다시 흐르게 하지 않는다
    const same = () => { const now = live(); return now?.id === owner && now.at === rest.at && now.paused === undefined }
    if (!same()) return
    // 종료 알림을 끈 기기는 알림을 예약하지 않는다(소리·진동은 앱 안에서 그대로)
    const success = settingValue(currentRecords()?.settings ?? [], REST_ALERTS_KEY, true) && await scheduleRest(owner, rest.at, notice ?? label).catch(() => false)
    if (same()) saveSetting(setting, { ...rest, alerts: success ? 'on' : 'off' })
    else if (success) cancelRest(owner)
  })
}

/** 휴식 종료 알림을 끄면 지금 휴식에 예약한 알림도 바로 거둔다(설정은 부르는 쪽이 저장한다) */
export function cancelRestAlert() {
  const rest = restFor(currentRecords()?.settings ?? [])
  if (!rest) return
  if (rest.alerts === 'on') saveSetting(setting, { ...rest, alerts: 'off' })
  queue(async () => { cancelRest(rest.id) })
}

/** 쉬는 중인 휴식의 길이를 total로 바꾼다 — 이미 쉰 시간은 빼고 센다(휴식 타이머 시트 [적용하기]). 멈춘 휴식은 멈춘 채 남은 초와 길이를 같이 고친다. 끝난 휴식은 그대로 */
export function retimeRest(sessionId: string, owner: string, total: number) {
  const rest = restFor(currentRecords()?.settings ?? [])
  if (!rest || rest.sessionId !== sessionId || rest.id !== owner) return
  const left = rest.paused ?? Math.ceil((rest.at - Date.now()) / 1000)
  if (left <= 0) return
  const next = retimedLeft(left, rest.seconds, total)
  if (rest.paused !== undefined) saveSetting(setting, { ...rest, paused: next, seconds: total })
  else startRest(sessionId, owner, next, rest.label, rest.progress, undefined, total)
}

/** 일시정지(#162 4차): 남은 초를 들고 알림을 거둔다. 끝난 휴식·이미 멈춘 휴식은 그대로 */
export function pauseRest(sessionId: string) {
  const rest = restFor(currentRecords()?.settings ?? [])
  if (!rest || rest.sessionId !== sessionId || rest.paused !== undefined) return
  const remaining = Math.ceil((rest.at - Date.now()) / 1000)
  if (remaining <= 0) return
  saveSetting(setting, { ...rest, paused: remaining })
  queue(async () => { cancelRest(rest.id) })
}

/** 이어서: 남은 초로 새로 시작한다(고리 전체 길이는 그대로) */
export function resumeRest(sessionId: string) {
  const rest = restFor(currentRecords()?.settings ?? [])
  if (!rest || rest.sessionId !== sessionId || rest.paused === undefined) return
  startRest(rest.sessionId, rest.id, rest.paused, rest.label, rest.progress, undefined, rest.seconds)
}

export function useRestSignal() {
  const { tables } = useRecords()
  const rest = restFor(tables?.settings ?? [])
  useEffect(() => {
    if (!rest || rest.paused !== undefined) return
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
        clearInterval(interval)
      }
    }
    const interval = setInterval(tick, 120)
    return () => clearInterval(interval)
  }, [rest])
}

export function useRestCountdown(rest: RestState | null) {
  const end = rest?.paused === undefined ? rest?.at : undefined
  // 시각을 어느 휴식에서 잰 것인지 같이 들고 있는다 — 새 휴식이 시작된 첫 화면에 지난 시각으로 잰 큰 숫자가 비치지 않게
  const [clock, setClock] = useState(() => ({ end, now: Date.now() }))
  useEffect(() => {
    if (!end) return
    const tick = () => { const now = Date.now(); setClock({ end, now }); return now }
    const first = setTimeout(tick, 0)
    const id = setInterval(() => { if (tick() >= end) clearInterval(id) }, 250)
    return () => { clearTimeout(first); clearInterval(id) }
  }, [end])
  // 남은 초는 휴식 막대와 같은 셈(restClock) 하나 — 끝난 뒤에는 0
  if (rest?.paused !== undefined) return rest.paused
  return end && clock.end === end ? restClock(end, clock.now)?.remaining ?? 0 : null
}

/** 휴식 막대 시계(남은 초 · 끝난 뒤 지난 초). 끝난 뒤 5분이 지나면 null이고 시계를 멈춘다 — 새 휴식이면 그리는 쪽이 key로 다시 만든다 */
export function useRestClock(at: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => { const next = Date.now(); setNow(next); if (!restClock(at, next)) clearInterval(id) }, 250)
    return () => clearInterval(id)
  }, [at])
  return restClock(at, now)
}

/**
 * 진행 중 운동을 잠금 화면·다이나믹 아일랜드에 운동 내내 띄운다(짐워크·번핏처럼). 기록이나 휴식이 바뀔 때마다
 * 다음 세트와 휴식 끝 시각을 다시 보내고, 열린 운동이 없어지면(마침·버림 — 어느 화면에서든) 내린다.
 * 휴식이 끝난 뒤의 초과 시간은 위젯이 스스로 센다.
 */
/** iOS가 라이브 액티비티를 8시간 넘게 두지 않으므로 그보다 오래된 운동은 띄우지 않는다 */
const ACTIVITY_MAX_MS = 8 * 60 * 60 * 1000

export function useWorkoutActivity() {
  const { tables } = useRecords()
  const open = tables ? pickOpenSession(tables.sessions) : undefined
  const rest = tables ? restFor(tables.settings) : null
  const routine = open && tables?.routines.find((r) => r.id === open.routineId)
  const catalog = useMemo(() => routine && tables ? buildRoutineBundle(routine, tables.exercises).catalog
    : new Map(tables?.exercises.map((e) => [e.id, e])), [routine, tables])
  const next = open ? describeNextSet(open, catalog) : null
  const started = open ? Date.parse(open.startedAt) : NaN
  // 다 끝낸 뒤에는 휴식 초과 시간 대신 운동 경과 시간을 센다
  const restEnd = open && !next?.done && rest?.sessionId === open.id && rest.paused === undefined ? rest.at : null
  const loaded = tables !== null && tables !== undefined
  const sessionId = open?.id
  const title = next?.title
  const detail = next?.detail
  // 앱이 뒤에서 깨어났을 때는 띄우기가 거절되므로, 앞으로 돌아오면 한 번 더 보낸다
  const [wake, setWake] = useState(0)
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') setWake((n) => n + 1) })
    return () => subscription.remove()
  }, [])
  useEffect(() => {
    if (!loaded) return
    // 오래 열려 있는 운동(마치지 않고 둔 기록·다른 기기의 운동)은 띄우지 않는다
    const stale = !Number.isFinite(started) || Date.now() - started > ACTIVITY_MAX_MS
    if (!sessionId || title === undefined || detail === undefined || stale) { queueActivity(() => endWorkoutActivity()); return }
    queueActivity(() => showWorkoutActivity({ sessionId, started, title, detail, restEnd }))
  }, [loaded, sessionId, started, title, detail, restEnd, wake])
}
