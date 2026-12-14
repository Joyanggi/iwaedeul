import type { RoutineDay, RoutineTemplate, WeekRx, WeekShift } from './types'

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

const range = (a: number, b: number, joiner: string) => (a === b ? `${a}` : `${a}${joiner}${b}`)

/** 목표 RIR 배지 (v2.6, v2.7에서 일반 루틴에도). 상한 10은 "이상"이다. 화면 말은 "힘 n회 남기기"(PLAN v2.9 DS2) */
export function targetRirText(rir: { min: number; max: number }): string {
  return rir.max === 10 ? `힘 ${rir.min}회 이상 남기기` : `힘 ${range(rir.min, rir.max, '~')}회 남기기`
}

/** 처방 한 쪽의 글자와 읽기 라벨. 라벨은 `~`를 "에서"로 바꾼다 (`8에서 10회`·`힘 1에서 2회 남기기`) */
function rxText(rx: WeekRx): { text: string; label: string } {
  const reps = { text: `${range(rx.repMin, rx.repMax, '~')}회`, label: `${range(rx.repMin, rx.repMax, '에서 ')}회` }
  if (!rx.rir) return reps
  return {
    text: `${reps.text}, 힘 ${range(rx.rir.min, rx.rir.max, '~')}회 남기기`,
    label: `${reps.label}, 힘 ${range(rx.rir.min, rx.rir.max, '에서 ')}회 남기기`,
  }
}

/**
 * WK5 무게 계산 근거 한 줄과 그 접근성 라벨. 직전 Day의 주차를 모르면 "지난번 → 이번"으로 쓴다.
 * 글자는 쉬운 말 "한 번에 들 수 있는 무게(추정)"(PLAN v2.9 DS2), 라벨은 괄호를 읽지 않게 풀어 쓴다.
 */
export function weekShiftText(shift: WeekShift): { text: string; label: string } {
  const from = rxText(shift.from)
  const to = rxText(shift.to)
  const known = shift.fromWeek !== undefined && shift.toWeek !== undefined
  const a = known ? `${shift.fromWeek}주차` : '지난번'
  const b = known ? `${shift.toWeek}주차` : '이번'
  return {
    text: `${a} ${from.text} → ${b} ${to.text} · 한 번에 들 수 있는 무게(추정)로 계산했어요`,
    label: `무게 계산 근거. ${a} ${from.label}에서 ${b} ${to.label}로 바뀌어, 기록으로 짐작한 한 번에 들 수 있는 무게로 계산했어요`,
  }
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
  if (min === undefined || max === undefined) return '여유 횟수 최소와 최대를 둘 다 적어 주세요'
  if (min > max) return '여유 횟수 최소가 최대보다 커요'
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max > 10) return '여유 횟수는 0~10 사이 정수예요'
  return undefined
}
