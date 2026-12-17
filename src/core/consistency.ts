import { addDays, weekStart } from './dates'
import { isCompleted } from './derive'
import { isFreeSession } from './freeWorkout'
import type { Session } from './types'

/**
 * 꾸준함 지표. 매일 연속은 쉬는 날이 있는 근력 운동에 맞지 않아 **주 단위**로 센다
 * (짐워크·번핏·Planfit 모두 주 단위 연속을 쓴다).
 */

/** 홈의 이번 주 점·기록 달력과 같은 기준(마친 운동)으로 센다 — 기준이 갈리면 화면끼리 숫자가 어긋난다 */
const countsAsWorkout = isCompleted

/**
 * 오늘까지 운동한 주가 몇 주 이어졌는지. 이번 주에 아직 안 했으면 지난주까지로 센다
 * (월요일 아침에 연속이 0으로 보이면 안 된다).
 */
export function weekStreak(sessions: Session[], today: string): number {
  const weeks = new Set(sessions.filter(countsAsWorkout).map((s) => weekStart(s.date)))
  let cursor = weekStart(today)
  if (!weeks.has(cursor)) cursor = addDays(cursor, -7)
  let streak = 0
  while (weeks.has(cursor)) {
    streak++
    cursor = addDays(cursor, -7)
  }
  return streak
}

/** 이 운동이 그 달의 몇 번째 운동인지(시작 시각 순). 세지 않는 기록이면 null */
export function monthOrdinal(sessions: Session[], target: Session): number | null {
  if (!countsAsWorkout(target)) return null
  const month = target.date.slice(0, 7)
  return sessions.filter((s) => countsAsWorkout(s) && s.date.slice(0, 7) === month &&
    (s.startedAt < target.startedAt || s.id === target.id)).length
}

/** 시작 시각 순으로 target까지(target 포함) 마친 운동만 */
const upTo = (sessions: Session[], target: Session) =>
  sessions.filter((s) => countsAsWorkout(s) && (s.startedAt < target.startedAt || s.id === target.id))

/** 지금까지 마친 운동 중 몇 번째인지. 세지 않는 기록이면 null */
export function workoutOrdinal(sessions: Session[], target: Session): number | null {
  return countsAsWorkout(target) ? upTo(sessions, target).length : null
}

/** 완료 보고에서 크게 축하할 누적 횟수(짐워크·애슬로직의 "N번째 운동을 완료했어요") */
export const MILESTONES = [1, 10, 30, 50, 100, 200, 300, 500, 1000]
export const isMilestone = (ordinal: number | null) => ordinal !== null && MILESTONES.includes(ordinal)

/** 이 운동으로 이번 주 목표 횟수를 막 채웠는지 — 넘긴 뒤의 운동에서는 다시 축하하지 않는다.
 * 홈 '이번 주 N / 목표회'의 큰 숫자(weekDots 합, 마친 운동 전부)와 같은 기준이다 */
export function reachedWeekGoal(sessions: Session[], target: Session, goal: number): boolean {
  if (goal <= 0 || !countsAsWorkout(target)) return false
  const week = weekStart(target.date)
  return upTo(sessions, target).filter((s) => weekStart(s.date) === week).length === goal
}

/** 같은 루틴·같은 Day를 지난번에 마친 기록 — 완료 보고의 "지난번보다" 비교 대상. 자유 운동은 종목이 매번 달라 비교하지 않는다(#155) */
export function previousSameDay(sessions: Session[], target: Session): Session | undefined {
  if (isFreeSession(target)) return undefined
  return sessions
    .filter((s) => s.id !== target.id && countsAsWorkout(s) && s.routineId === target.routineId && s.dayId === target.dayId && s.startedAt < target.startedAt)
    .reduce<Session | undefined>((latest, s) => !latest || s.startedAt > latest.startedAt ? s : latest, undefined)
}

/** 들어 올린 총무게를 사물에 빗댄다. 화면마다 비유가 다르지 않게 이 표 하나만 쓴다 */
const ANALOGIES = [
  { kg: 11_000, name: '시내버스', unit: '대' },
  { kg: 6_000, name: '코끼리', unit: '마리' },
  { kg: 1_000, name: '경차', unit: '대' },
  { kg: 400, name: '그랜드 피아노', unit: '대' },
  { kg: 100, name: '냉장고', unit: '대' },
] as const

export function volumeAnalogy(kg: number): string | null {
  const item = ANALOGIES.find((row) => kg >= row.kg)
  if (!item) return null
  const count = Math.floor((kg / item.kg) * 10) / 10
  return `${item.name} ${Number.isInteger(count) ? count : count.toFixed(1)}${item.unit}를 들어 올린 셈이에요`
}

export interface FootprintDay { date: string; count: number; future: boolean }

/**
 * 최근 `weeks`주 운동 발자취(열 = 주, 행 = 월~일). 마지막 열이 이번 주다.
 */
export function workoutFootprint(sessions: Session[], today: string, weeks: number): FootprintDay[][] {
  const counts = new Map<string, number>()
  for (const s of sessions) if (countsAsWorkout(s)) counts.set(s.date, (counts.get(s.date) ?? 0) + 1)
  return footprintGrid(counts, today, weeks)
}

/** 날짜별 횟수를 발자취 칸(열 = 주, 행 = 월~일)으로 — 운동 발자취와 식단 발자취(#162 분석 › 습관)가 같이 쓴다 */
export function footprintGrid(counts: ReadonlyMap<string, number>, today: string, weeks: number): FootprintDay[][] {
  const first = addDays(weekStart(today), -7 * (weeks - 1))
  return Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => {
    const date = addDays(first, w * 7 + d)
    return { date, count: counts.get(date) ?? 0, future: date > today }
  }))
}
