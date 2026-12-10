import { DEFAULT_PLAN_ANSWERS, buildPlan, planToRoutine } from './plans'
import { BUNDLED_EXERCISES } from './seed'
import { DEFAULT_ROUTINE_RULES } from './routineEdit'
import { NO_COMPENSATION, makeRecordKey, recordDayIdOf } from './types'
import type { RoutineDay, RoutineTemplate, Session, SessionEntry, SessionMode, SetRecord } from './types'

/** v2.6 WK0 골든·WK1 테스트가 같이 쓰는 지어낸 이력. 루틴만 바뀌면 같은 모양의 3주치가 나온다 */
export const GOLDEN_TODAY = '2026-11-17'

/** 날짜 하나의 세션을 루틴의 Day 계획대로 만든다 (testFixtures.completedSession의 루틴 일반화) */
export function sess(routine: RoutineTemplate, day: RoutineDay, date: string, o: {
  id: string
  w?: number
  full?: boolean
  mode?: SessionMode
  warmup?: boolean
  sub?: boolean
  extraFrom?: RoutineDay
}): Session {
  const startedAt = `${date}T18:00:00.000Z`
  const half = o.mode === 'deload'
  const entries: SessionEntry[] = day.exercises
    .filter((ex) => !ex.cardio)
    .map((ex, i) => {
      const n = half ? Math.max(1, Math.ceil(ex.sets / 2)) : ex.sets
      const sets: SetRecord[] = Array.from({ length: n }, (_, k) => ({
        weight: (o.w ?? 40) + (i % 3) * 2.5,
        reps: o.full ? ex.repMax : ex.repMin + (k === 0 || ex.repMax === ex.repMin ? 0 : 1),
        done: true,
        doneAt: startedAt,
        ...(o.warmup && i === 0 && k === 0 ? { warmup: true } : {}),
      }))
      const key = makeRecordKey(ex.exerciseId, recordDayIdOf(day))
      const base: SessionEntry = {
        recordKey: key, plannedOrder: ex.plannedOrder, performedOrder: i + 1, firstSetAt: startedAt,
        sets, compensation: NO_COMPENSATION, skipped: false,
      }
      return o.sub && i === 0
        ? { ...base, recordKey: makeRecordKey('golden-substitute', recordDayIdOf(day)), substituteFor: key }
        : base
    })
  if (o.extraFrom) {
    const ex = o.extraFrom.exercises.find((e) => !e.cardio)!
    entries.push({
      recordKey: makeRecordKey(ex.exerciseId, recordDayIdOf(o.extraFrom)), plannedOrder: 99, performedOrder: entries.length + 1,
      firstSetAt: startedAt, extra: true, compensation: NO_COMPENSATION, skipped: false,
      sets: [{ weight: 30, reps: ex.repMin, done: true, doneAt: startedAt }],
    })
  }
  return { id: o.id, date, dayId: day.id, routineId: routine.id, mode: o.mode ?? 'normal', startedAt, endedAt: `${date}T19:30:00.000Z`, entries }
}

/** 3주치: 월·수·금으로 Day를 돌린다. 2주차는 상한, 3주차는 증량. 대체·얹기·워밍업·디로드·하한 모드·복귀 포함 */
export function goldenHistory(routine: RoutineTemplate): Session[] {
  const out: Session[] = []
  const mondays = ['2026-10-05', '2026-10-12', '2026-10-19']
  let k = 0
  for (const [wi, monday] of mondays.entries()) {
    for (const [di, offset] of [0, 2, 4].entries()) {
      const date = new Date(Date.parse(`${monday}T00:00:00Z`) + offset * 86_400_000).toISOString().slice(0, 10)
      const day = routine.days[k % routine.days.length]
      const next = routine.days[(k + 1) % routine.days.length]
      out.push(sess(routine, day, date, {
        id: `g-${k}`, w: wi === 2 ? 42.5 : 40, full: wi >= 1,
        warmup: wi === 1 && di === 0, sub: wi === 2 && di === 0, extraFrom: wi === 2 && di === 1 ? next : undefined,
        mode: wi === 2 && di === 2 ? 'deload' : 'normal',
      }))
      k += 1
    }
  }
  const fb = routine.fallbackDays[0]
  if (fb) out.push(sess(routine, fb, '2026-10-24', { id: 'g-fb', w: 35 }))
  out.push(sess(routine, routine.days[0], '2026-11-16', { id: 'g-return', w: 37.5, mode: 'return' }))
  return out
}

export function planRoutine(): RoutineTemplate {
  const plan = buildPlan(DEFAULT_PLAN_ANSWERS, (id) => BUNDLED_EXERCISES.find((e) => e.id === id)?.shortName ?? id)
  return planToRoutine(plan, 'user-golden', '2026-10-01T00:00:00.000Z', new Set(), DEFAULT_ROUTINE_RULES)
}
