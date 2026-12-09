import { NO_GUARD_GAP_DAYS, blankRoutine, finalizeRoutine, usedKeys } from './routineEdit'
import { BUNDLED_ROUTINE } from './seed'
import type { RoutineDay, RoutineExercise, RoutineTemplate } from './types'

/** v2.6 주차형 테스트가 같이 쓰는 지어낸 3주 × 3일 루틴. 종목은 앱 카탈로그에 있고 숫자는 지어낸 것이다 */
export const BENCH = 'library-barbell-bench-press-medium-grip'
export const ROW = 'one-arm-db-row'
export const LEG_PRESS = 'library-leg-press'
export const LEG_CURL = 'leg-curl'
export const CRUNCH = 'library-cable-crunch'
export const CURL = 'library-hammer-curls'
export const LATERAL = 'library-side-lateral-raise'

const line = (exerciseId: string, muscle: string, o: Partial<RoutineExercise> = {}): RoutineExercise => ({
  exerciseId, muscle, group: 'A', sets: 3, repMin: 10, repMax: 12, restSec: 90, plannedOrder: 0, optional: false, note: '', ...o,
})

/** 주차별 벤치 반복(6→8→9)·목표 RIR(3→2→1). 크런치는 2주차부터 생긴다 */
export function weeklyLines(week: number, slot: 1 | 2 | 3): RoutineExercise[] {
  const reps = [6, 8, 9][week - 1] ?? 9
  const rir = [3, 2, 1][week - 1] ?? 1
  if (slot === 1) {
    return [
      line(BENCH, '가슴', { repMin: reps, repMax: reps, targetRir: { min: rir, max: rir } }),
      line(ROW, '광배'),
      ...(week >= 2 ? [line(CRUNCH, '코어', { group: 'core', sets: 2 })] : []),
    ]
  }
  if (slot === 2) return [line(LEG_PRESS, '대퇴사두'), line(LEG_CURL, '햄스트링', { sets: 2 })]
  return [line(CURL, '이두'), line(LATERAL, '측면어깨', { openReps: true })]
}

/** `weeks` × 3일. Day id는 d1..d(3·weeks), 2주차부터 같은 자리는 1주차 Day id를 `recordDayId`로 쓴다 */
export function weeklyRoutine(weeks = 3, id = 'user-weekly'): RoutineTemplate {
  const draft = blankRoutine(id, '2026-10-01T00:00:00.000Z', {
    ...BUNDLED_ROUTINE.rules, lowerBodyDayId: 'd1', lowerBodyMaxGapDays: NO_GUARD_GAP_DAYS,
  })
  draft.name = '테스트 프로그램'
  const slotNames = ['상체', '하체', '보완'] as const
  for (let week = 1; week <= weeks; week += 1) {
    for (const slot of [1, 2, 3] as const) {
      const n = (week - 1) * 3 + slot
      const day: RoutineDay = {
        id: `d${n}`, name: `Day ${slot}`, subtitle: slotNames[slot - 1], isBuffer: false, muscleSets: {}, week,
        exercises: weeklyLines(week, slot), ...(week === 1 ? {} : { recordDayId: `d${slot}` }),
      }
      draft.days.push(day)
    }
  }
  return finalizeRoutine(draft, undefined, usedKeys([]))
}
