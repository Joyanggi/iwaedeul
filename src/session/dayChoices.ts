import type { RoutineDay, RoutineTemplate } from '../core/types'

/** 주차형은 기준 Day와 같은 주차 Day만 고른다(WK1 — 42개 Day가 다 나오지 않게). 기준이 주차 없는 Day면 전부 */
export const sameWeek = (day: RoutineDay | null | undefined) => (candidate: RoutineDay) => day?.week === undefined || candidate.week === day.week

/** 기록의 Day 바꾸기 시트 후보(PLAN v2.9 24.2 HV2, 지휘자 결정): 같은 주차 정규 Day + 짧은 운동일(fallbackDays) */
export function dayChangeChoices(routine: RoutineTemplate, day: RoutineDay | null | undefined): RoutineDay[] {
  return [...routine.days.filter(sameWeek(day)), ...routine.fallbackDays]
}
