import { nextDayId } from './routineEdit'
import { recordDayIdOf } from './types'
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

const lastWeekOf = (routine: RoutineTemplate) => weekNumbers(routine).at(-1)

/**
 * 편집 (WK3). 마지막 주차의 Day를 순서대로 복사해 `week + 1`로 붙인다. 같은 자리는 같은 기록 라인이다(`recordDayId`).
 * 이름·subtitle은 그대로(주차는 이름에 없다). 보관 종목은 복사하지 않는다. 주차가 없으면 그대로 돌려준다
 */
export function appendWeekCopy(draft: RoutineTemplate, taken: Set<string>): RoutineTemplate {
  const last = lastWeekOf(draft)
  if (last === undefined) return draft
  const used = new Set(taken)
  const copies = draft.days.filter((d) => d.week === last).map((source): RoutineDay => {
    const id = nextDayId(used)
    used.add(id)
    const copy = JSON.parse(JSON.stringify(source)) as RoutineDay
    delete copy.retiredExercises
    return { ...copy, id, week: last + 1, recordDayId: recordDayIdOf(source) }
  })
  return { ...draft, days: [...draft.days, ...copies] }
}

/** 편집 (WK3). 마지막 주차의 Day를 뺀다. 주차가 하나뿐이면 그대로. 기록이 있는 Day는 `finalizeRoutine`이 보관한다 */
export function dropLastWeek(draft: RoutineTemplate): RoutineTemplate {
  const weeks = weekNumbers(draft)
  if (weeks.length < 2) return draft
  return { ...draft, days: draft.days.filter((d) => d.week !== weeks.at(-1)) }
}

/** 편집 (WK3). 고른 주차의 마지막 Day 뒤에 새 자리 Day를 넣는다 — 주차 순서가 거꾸로면 저장이 막히므로 끝에 붙이지 않는다. `week`가 없으면(일반 루틴) 끝에 붙인다 */
export function addDayToWeek(draft: RoutineTemplate, id: string, week?: number): RoutineTemplate {
  const same = draft.days.filter((d) => d.week === week)
  const day: RoutineDay = { id, name: `Day ${same.length + 1}`, subtitle: '', isBuffer: false, muscleSets: {}, exercises: [], ...(week === undefined ? {} : { week }) }
  const last = same.at(-1)
  const at = last ? draft.days.indexOf(last) + 1 : draft.days.length
  return { ...draft, days: [...draft.days.slice(0, at), day, ...draft.days.slice(at)] }
}

/** 종목 시트의 목표 RIR 입력(둘 다 비면 없음) 검사. 문제가 없으면 undefined */
export function rirInputProblem(min: number | undefined, max: number | undefined): string | undefined {
  if (min === undefined && max === undefined) return undefined
  if (min === undefined || max === undefined) return '목표 RIR 최소와 최대를 둘 다 적어 주세요'
  if (min > max) return '목표 RIR 최소가 최대보다 커요'
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max > 10) return '목표 RIR은 0~10 사이 정수예요'
  return undefined
}
