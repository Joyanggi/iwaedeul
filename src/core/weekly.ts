import type { RoutineDay, RoutineTemplate } from './types'

/**
 * 주차형 루틴 (v2.6 WK1). **주차형 판별은 여기 한 곳이다.**
 * 주차는 달력 주가 아니라 프로그램의 주다 — 마친 Day로만 나아간다 (순서 제안은 suggestNextDay.nextWeeklyDay).
 */
export function isWeeklyRoutine(routine: RoutineTemplate): boolean {
  return routine.days.some((d) => d.week !== undefined)
}

/** 세션·카드 제목. 주차형이면 "3주차 · Day 2". 주차는 `week` 필드에만 두고 이름에 넣지 않는다 */
export function dayTitle(day: RoutineDay): string {
  return day.week === undefined ? day.name : `${day.week}주차 · ${day.name}`
}

/** 주차 번호 목록(오름차순, 중복 없음). 일반 루틴은 빈 배열 */
export function weekNumbers(routine: RoutineTemplate): number[] {
  return [...new Set(routine.days.flatMap((d) => (d.week === undefined ? [] : [d.week])))].sort((a, b) => a - b)
}

/** 그 주차의 첫 Day (배열 순서). 없으면 undefined */
export function firstDayOfWeek(routine: RoutineTemplate, week: number): RoutineDay | undefined {
  return routine.days.find((d) => d.week === week)
}
