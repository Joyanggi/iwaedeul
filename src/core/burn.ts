import type { BodyEntry } from './bodyLog'
import { completedCardio, cardioMet } from './cardio'
import { isCompleted } from './derive'
import type { Session } from './types'

/** 근력 운동 MET — Compendium of Physical Activities 02054 "resistance training, multiple exercises, 8-15 reps" ≈ 5 */
export const STRENGTH_MET = 5
/** 근력 시간 상한(분). 끝내기를 잊고 다음 날 끝낸 세션이 하루치 열량을 만들지 않게 */
export const MAX_STRENGTH_MINUTES = 240

/** 그 날짜(포함) 이전 가장 최근 체중. 없으면 undefined */
export function weightOn(log: BodyEntry[], date: string): number | undefined {
  return log.filter((entry) => entry.date <= date).at(-1)?.kg
}

/** 마지막 세트 뒤 끝내기까지 쳐 주는 시간(분) — 마지막 휴식·정리. 그보다 늦게 끝낸 세션은 끝내기를 잊은 것으로 본다 */
export const END_GRACE_MINUTES = 15

/**
 * 근력 시간(분): (끝 − 시작 − 유산소 분), 0~상한. 끝은 끝낸 시각과 (마지막 세트 + 유산소 분 + 여유) 중 이른 쪽 —
 * 끝내기를 잊고 다음 날 끝내도 마지막 세트에서 멈춘다. 세트 시각이 없는 옛 기록은 끝낸 시각까지. 끝이 없거나 이상하면 마지막 세트 시각, 그것도 없으면 0. 건너뛴 종목은 세지 않는다
 */
function strengthMinutes(session: Session, cardioMinutes: number): number {
  const sets = session.entries.filter((entry) => !entry.skipped).flatMap((entry) => entry.sets.filter((set) => set.done))
  if (sets.length === 0) return 0
  const start = Date.parse(session.startedAt)
  const lastSet = Math.max(...sets.map((set) => set.doneAt ? Date.parse(set.doneAt) : NaN).filter(Number.isFinite))
  const ended = session.endedAt ? Date.parse(session.endedAt) : NaN
  // 세트 시각이 없는 옛 기록은 끝낸 시각 그대로(상한만)
  const latest = Number.isFinite(lastSet) ? lastSet + (cardioMinutes + END_GRACE_MINUTES) * 60000 : Infinity
  const end = Number.isFinite(ended) && ended > start ? Math.min(ended, latest) : lastSet
  const minutes = (end - start) / 60000 - cardioMinutes
  return Number.isFinite(minutes) ? Math.min(MAX_STRENGTH_MINUTES, Math.max(0, minutes)) : 0
}

/**
 * 세션 하나의 예상 소모 kcal(#162 사람 결정 2026-12-17): 근력 시간 × MET 5 × kg + Σ 유산소 MET × kg × 분 ÷ 60.
 * 저장하지 않고 매번 계산한다. 그날 이전 체중이 없으면 null(계산하지 않는다)
 */
export function sessionBurnKcal(session: Session, log: BodyEntry[]): number | null {
  const kg = weightOn(log, session.date)
  if (kg === undefined) return null
  const cardio = completedCardio(session)
  const cardioMinutes = cardio.reduce((sum, row) => sum + row.minutes, 0)
  const cardioKcal = cardio.reduce((sum, row) => sum + cardioMet(row.type) * kg * row.minutes / 60, 0)
  return Math.round(STRENGTH_MET * kg * strengthMinutes(session, cardioMinutes) / 60 + cardioKcal)
}

/** 그 날짜에 끝낸 세션의 소모 kcal 합. 끝낸 운동이 없거나 체중이 없거나 0이면 null(식단 합계 카드가 숨긴다) */
export function dayBurnKcal(sessions: Session[], date: string, log: BodyEntry[]): number | null {
  const total = sessions.filter((session) => session.date === date && isCompleted(session))
    .reduce((sum, session) => sum + (sessionBurnKcal(session, log) ?? 0), 0)
  return total > 0 ? total : null
}
