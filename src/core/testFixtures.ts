// 앱 주인의 피지크 루틴·감량 식단(이슈 #102 전 번들 시드). 테스트 전용 — 앱 코드는 가져오지 못한다(scripts/boundary.mjs)
import routineJson from './fixtures/routine-physique.json'
import dietPlansJson from './fixtures/diet-plans.json'
import type { DietPlan, RoutineTemplate, Session, SessionEntry, SessionMode, SetRecord } from './types'
import { NO_COMPENSATION, makeRecordKey, recordDayIdOf } from './types'
import { findDay } from './derive'
import { formatPlanLabel } from './diet'

export const ROUTINE = routineJson as unknown as RoutineTemplate

const dietSeed = dietPlansJson as unknown as { seedRevision: number; plans: DietPlan[] }
/** 옛 번들 식단을 설치하던 모양 그대로: `kcalLabel`은 항목 합계에서 다시 만든다(손으로 적은 라벨이 합계와 어긋났었다) */
export const DIET_PLANS: DietPlan[] = dietSeed.plans.map((plan) => ({
  ...plan,
  seedRevision: dietSeed.seedRevision,
  kcalLabel: formatPlanLabel(plan),
}))

let counter = 0

/**
 * 해당 Day를 계획대로 전부 수행한 완료 세션. 테스트에서 이력을 만들 때 쓴다.
 * repMax를 채우게 하려면 fullReps를 켠다 (증량 제안 테스트용).
 */
export function completedSession(args: {
  dayId: string
  date: string
  startedAt?: string
  endedAt?: string
  fullReps?: boolean
  weight?: number
  /** 이 종목들만 수행 (부분 수행 시나리오) */
  onlyExercises?: string[]
  compensation?: string
  /** 전 세트 반복수를 이 값으로 고정 (수행 저하 시나리오) */
  repsOverride?: number
  mode?: SessionMode
}): Session {
  const {
    dayId,
    date,
    startedAt = `${date}T18:00:00.000Z`,
    endedAt = `${date}T19:30:00.000Z`,
    fullReps = false,
    weight = 40,
    onlyExercises,
    compensation = NO_COMPENSATION,
    repsOverride,
    mode = 'normal',
  } = args

  const day = findDay(ROUTINE, dayId)
  if (!day) throw new Error(`unknown day ${dayId}`)

  const entries: SessionEntry[] = day.exercises
    .filter((ex) => !onlyExercises || onlyExercises.includes(ex.exerciseId))
    .map((ex, i) => {
      const sets: SetRecord[] = Array.from({ length: ex.sets }, () => ({
        weight,
        reps: repsOverride ?? (fullReps ? ex.repMax : ex.repMin),
        done: true,
        doneAt: startedAt,
      }))
      return {
        recordKey: makeRecordKey(ex.exerciseId, recordDayIdOf(day)),
        plannedOrder: ex.plannedOrder,
        performedOrder: i + 1,
        firstSetAt: startedAt,
        sets,
        compensation,
        skipped: false,
      }
    })

  counter += 1
  return {
    id: `test-${counter}`,
    date,
    dayId,
    routineId: ROUTINE.id,
    mode,
    startedAt,
    endedAt,
    entries,
  }
}
