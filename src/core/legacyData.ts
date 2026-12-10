import type { BackupTables } from './backup'
import { settingValue } from './readModel'
import { NO_GUARD_GAP_DAYS, deriveMuscleSets, usedKeys } from './routineEdit'
import { recordDayIdOf } from './types'
import type { RoutineDay, RoutineExercise, RoutineTemplate } from './types'
import { validateRoutine } from './validateRoutine'

/**
 * v2.7 PD1 — 옛 데이터 변환 (순수). 부팅·옛 백업 복원·동기화로 받은 뒤가 같은 규칙을 쓴다. PLAN v2.7 5.2.
 *
 * 모양으로 판별한다(플래그가 아니다): `program === 'gymbox-v3'`인 루틴, `gymbox-`로 시작하고 `custom`이 아닌 종목.
 * 바꾼 뒤에는 두 조건이 거짓이라 몇 번을 걸어도 같다. 세션·기구 메모·식단·설정은 읽기만 하고 쓰지 않는다.
 * 여기에는 식별자와 변환 규칙만 있다 — 기구 이름·세트·큐·식단 항목은 없다.
 */

/** 옛 짐박스 루틴의 모양 표시. 타입에서 지워진 뒤에도 옛 데이터를 읽기 위해 이 파일이 지역 타입으로 읽는다 */
const LEGACY_PROGRAM = 'gymbox-v3'
const LEGACY_PREFIX = 'gymbox-'
/** 옛 `GYMBOX_START`(2026-12-07) + 13일. 포크도 같은 날짜다(옛 코드는 루틴과 상관없이 전역 날짜를 썼다) */
const ADAPTATION_UNTIL = '2026-12-20'
const LOWER_MUSCLES = ['대퇴사두근', '햄스트링', '대둔근', '중둔근']
/** 주 횟수별 정규 Day(이름). 4(기본·그 밖의 값) · 3 · 2 */
const SCHEDULE: Record<'2' | '3' | '4', string[]> = {
  '2': ['full-a', 'full-b'],
  '3': ['upper-a', 'lower', 'upper'],
  '4': ['push', 'pull', 'lower', 'upper'],
}

/** 기기 설정 `ownedDataVersion`이 이 값보다 작으면 첫 동기화를 계정 값으로 한 번 돈다(PLAN v2.7 3.6). PR② 1, PR③ 2 */
export const OWNED_DATA_VERSION = 1

type LegacyRoutine = RoutineTemplate & { program?: string }

export interface LegacyUpgrade {
  tables: BackupTables
  changed: { routines: string[]; exercises: string[] }
}

/** 옛 `gymboxManualWeight`·증량 RIR 범위(`progression.ts`)를 줄의 데이터로 옮긴 값 */
function withTargetRir(ex: RoutineExercise): RoutineExercise {
  if (ex.cardio || ex.group === 'core' || ex.targetRir) return ex
  const lower = LOWER_MUSCLES.includes(ex.muscle)
  return { ...ex, targetRir: lower ? (ex.group === 'A' ? { min: 3, max: 10 } : { min: 2, max: 3 }) : { min: 1, max: 2 } }
}

function withTargetRirDay(day: RoutineDay): RoutineDay {
  return {
    ...day,
    exercises: day.exercises.map(withTargetRir),
    ...(day.retiredExercises ? { retiredExercises: day.retiredExercises.map(withTargetRir) } : {}),
  }
}

function convertRoutine(routine: LegacyRoutine, tables: BackupTables): RoutineTemplate | null {
  const frequency = String(settingValue<unknown>(tables.settings, 'gymboxFrequency', 4))
  const names = SCHEDULE[frequency === '2' || frequency === '3' ? frequency : '4']
  const hipThrust = settingValue<unknown>(tables.settings, 'gymboxHipThrust', false) === true
  const used = usedKeys(tables.sessions)

  const source = [...routine.days, ...routine.fallbackDays]
  const picked = names.flatMap((name) => source.find((d) => d.id === `${LEGACY_PREFIX}${name}`) ?? [])
  // 일정의 Day가 하나도 없으면 지금 days 그대로(옛 `gymboxSchedule`과 같다)
  const regular = picked.length > 0 ? picked : routine.days

  const days = regular.map((day): RoutineDay => {
    const removed = day.exercises.filter((e) => e.optional && !hipThrust)
    if (removed.length === 0) return day
    const exercises = day.exercises.filter((e) => !removed.includes(e))
    const kept = removed.filter((e) => used.recordKeys.has(`${e.exerciseId}@${recordDayIdOf(day)}`) && !day.retiredExercises?.some((r) => r.exerciseId === e.exerciseId))
    const next: RoutineDay = { ...day, exercises, muscleSets: deriveMuscleSets(exercises) }
    if (kept.length > 0) next.retiredExercises = [...(day.retiredExercises ?? []), ...kept]
    return next
  })

  // 정규가 아닌 Day는 기록 유무와 상관없이 보관한다 — 옛 버전 기기가 그 Day로 운동해도 기록이 찾아진다
  const retiredDays = [...(routine.retiredDays ?? [])]
  for (const day of source) {
    if (!regular.includes(day) && !retiredDays.some((d) => d.id === day.id)) retiredDays.push(day)
  }

  const out: LegacyRoutine = {
    ...routine,
    days: days.map(withTargetRirDay),
    fallbackDays: [],
    ...(retiredDays.length > 0 ? { retiredDays: retiredDays.map(withTargetRirDay) } : {}),
    adaptationUntil: ADAPTATION_UNTIL,
    weeklySessions: days.length,
  }
  delete out.program
  if (!out.days.some((d) => d.id === out.rules.lowerBodyDayId) && out.days[0]) {
    out.rules = { ...out.rules, lowerBodyDayId: out.days[0].id, lowerBodyMaxGapDays: NO_GUARD_GAP_DAYS }
  }
  return validateRoutine(out, tables.exercises).length === 0 ? out : null
}

/** 아직 바꾸지 못한 옛 모양 루틴인가. 변환이 검증에 걸리면 이 모양이 남는다 */
export function isLegacyRoutine(routine: RoutineTemplate): boolean {
  return (routine as LegacyRoutine | undefined)?.program === LEGACY_PROGRAM
}

/** 던지지 않는다. 바꿀 수 없거나 결과가 검증에 걸리는 루틴은 원래대로 두고 `changed`에 넣지 않는다 */
export function upgradeLegacyData(tables: BackupTables): LegacyUpgrade {
  const changed: LegacyUpgrade['changed'] = { routines: [], exercises: [] }
  const routines = tables.routines.map((routine) => {
    if (!isLegacyRoutine(routine)) return routine
    let next: RoutineTemplate | null = null
    try {
      next = convertRoutine(routine, tables)
    } catch {
      next = null // 형태가 깨진 루틴: 원래대로 두면 복원 검증이 문제로 알려 준다
    }
    if (!next) return routine
    changed.routines.push(routine.id)
    return next
  })
  const exercises = tables.exercises.map((exercise) => {
    if (typeof exercise?.id !== 'string' || !exercise.id.startsWith(LEGACY_PREFIX) || exercise.custom === true) return exercise
    changed.exercises.push(exercise.id)
    return { ...exercise, custom: true as const }
  })
  if (changed.routines.length === 0 && changed.exercises.length === 0) return { tables, changed }
  return { tables: { ...tables, routines, exercises }, changed }
}
