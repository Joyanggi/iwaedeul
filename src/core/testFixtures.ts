// 앱 주인의 피지크 루틴·감량 식단(이슈 #102 전 번들 시드). 테스트 전용 — 앱 코드는 가져오지 못한다(scripts/boundary.mjs)
import routineJson from './fixtures/routine-physique.json'
import dietPlansJson from './fixtures/diet-plans.json'
import type { DietPlan, RoutineTemplate, Session, SessionEntry, SessionMode, SetRecord } from './types'
import { makeRecordKey, recordDayIdOf } from './types'
import { findDay } from './derive'
import { formatPlanLabel } from './diet'

export const ROUTINE = routineJson as unknown as RoutineTemplate

/**
 * v2.9 ⓪d 전 픽스처 — 펙덱이 상부가슴이던 때(지금은 가슴, Pinto 외 2025). 그 전 출력을 고정한 골든(NN0·WK0)의 입력으로만 쓴다.
 * 골든은 "이후 고치지 않는다"라 입력을 그때 모양으로 둔다
 */
export const ROUTINE_BEFORE_V29D: RoutineTemplate = (() => {
  const r = structuredClone(ROUTINE)
  r.muscleTargets['상부가슴'] = { ...r.muscleTargets['상부가슴'], target: 10 }
  r.muscleTargets['가슴'] = { ...r.muscleTargets['가슴'], target: 3 }
  for (const day of [...r.days, ...r.fallbackDays]) {
    for (const ex of day.exercises) if (ex.exerciseId === 'pec-deck-fly') ex.muscle = '상부가슴'
  }
  r.days.find((d) => d.id === 'd1')!.muscleSets = { 상부가슴: 7, 가슴: 3, 측면어깨: 7, 후면어깨: 2, 팔: 3 }
  r.fallbackDays.find((d) => d.id === 'fallback-push')!.muscleSets = { 상부가슴: 5, 측면어깨: 3 }
  return r
})()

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

/**
 * v2.9 ⓪c: 증량 판정은 그 종목의 기록 회차를 본다(첫 1~2회 무게 찾기, 12회째까지 초보).
 * 회차와 상관없는 것(통증·세트 부족·사유 문구·어시스티드 방향 등)을 보던 테스트가 "초보 구간 뒤"에서 판정하도록
 * 판정 세트와 같은 지난 기록을 12회 깐다.
 */
export function matured(sets: { weight: number; reps: number; rir?: number }[], mode: SessionMode = 'normal') {
  return Array.from({ length: 12 }, () => ({ sets, mode }))
}

/** `session`과 같은 내용의 완료 세션을 그 앞 날짜에 n번(기본 12) 깔아, 세션 포함 전체 기록을 돌려준다 */
export function maturedHistory(session: Session, n = 12): Session[] {
  const day = (i: number) => new Date(Date.parse(`${session.date}T00:00:00.000Z`) - (i + 1) * 2 * 86_400_000).toISOString().slice(0, 10)
  const past = Array.from({ length: n }, (_, i): Session => ({
    ...session, id: `${session.id}-past-${i}`, date: day(i), mode: 'normal',
    startedAt: `${day(i)}T18:00:00.000Z`, endedAt: `${day(i)}T19:30:00.000Z`,
  }))
  return [session, ...past]
}
