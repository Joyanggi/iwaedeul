import { equipmentTags } from './exerciseFilters'
import { exerciseMuscles, isCompound, muscleShares } from './types'
import type { Exercise, MuscleKey, MuscleTarget, RoutineDay, RoutineExercise, RoutineRules, RoutineTemplate, Session } from './types'
import { parseRecordKey, recordDayIdOf } from './types'
import { isWeeklyRoutine, weekNumbers } from './weekly'

/**
 * 루틴 편집의 순수 함수 (v1.16 NN1). React·Dexie 없음.
 * 저장되는 루틴은 `finalizeRoutine` 하나가 만든다 — muscleSets·plannedOrder·muscleTargets를 화면이 입력받지 않는다.
 */

export const NEW_MUSCLE_WEIGHT = 0.5
/** 하체 Day를 지운 뒤 하체 가드가 걸리지 않게 하는 간격 (옛 검증은 lowerBodyDayId가 실제 Day여야 통과한다) */
export const NO_GUARD_GAP_DAYS = 100000
export const USER_ROUTINE_PREFIX = 'user-'
export const CUSTOM_EXERCISE_PREFIX = 'custom-'
/** 진행 중 세션이 있을 때 편집·저장·전환을 막는 문구. 화면과 routineStore가 같이 쓰는 한 곳 */
export const OPEN_SESSION_BLOCK = {
  edit: '진행 중인 세션을 마치거나 버린 뒤에 고칠 수 있습니다',
  save: '진행 중인 세션을 마치거나 버린 뒤에 저장할 수 있습니다',
  activate: '진행 중인 세션을 마치거나 버린 뒤에 바꿀 수 있습니다',
} as const

/** 부위별 sets 합. muscleSets를 만드는 유일한 자리 */
export function deriveMuscleSets(exercises: RoutineExercise[]): Record<MuscleKey, number> {
  const out: Record<MuscleKey, number> = {}
  for (const ex of exercises) {
    for (const muscle of exerciseMuscles(ex)) out[muscle] = (out[muscle] ?? 0) + ex.sets
  }
  return out
}

/** 부위별 세트 몫 합(주 부위 1·보조 0.5, v2.9 ⓪d) — 볼륨 예산의 공급량과 자동 목표. 저장하는 muscleSets(세트 수 합)와 다르다 */
export function deriveMuscleShares(exercises: RoutineExercise[]): Record<MuscleKey, number> {
  const out: Record<MuscleKey, number> = {}
  for (const ex of exercises) {
    for (const [muscle, share] of muscleShares(ex)) out[muscle] = (out[muscle] ?? 0) + ex.sets * share
  }
  return out
}

export interface UsedKeys {
  dayIds: Set<string>
  recordKeys: Set<string>
}

/** 세션(진행 중 포함)이 쓴 Day id와 기록 라인. 이것이 있는 종목·Day만 보관한다 */
export function usedKeys(sessions: Session[]): UsedKeys {
  const dayIds = new Set<string>()
  const recordKeys = new Set<string>()
  for (const s of sessions) {
    dayIds.add(s.dayId)
    for (const e of s.entries) {
      for (const key of [e.recordKey, e.substituteFor]) {
        if (!key) continue
        recordKeys.add(key)
        dayIds.add(parseRecordKey(key).dayId)
      }
    }
  }
  return { dayIds, recordKeys }
}

/**
 * 주간 목표: auto 없는 값은 그대로, auto는 플랜 합계(보조 부위 0.5), 새 부위는 auto로, 쓰지 않는 부위는 지운다.
 * 제안·대시보드는 저장된 값 대신 이 함수로 읽는다 — v2.9 ⓪d 전에 저장된 auto 목표(보조 1세트)도 다시 저장하지 않고 맞는다.
 * 주차형은 합계를 주차 수로 나눠 반올림한다(주차 평균) — 현재 주차는 저장 없이 바뀌므로 목표는 한 값이다 (WK1)
 */
export function resolveMuscleTargets(draft: RoutineTemplate): Record<MuscleKey, MuscleTarget> {
  const weeks = isWeeklyRoutine(draft) ? weekNumbers(draft).length : 1
  const summed = deriveMuscleShares(draft.days.flatMap((d) => d.exercises))
  const planSum = Object.fromEntries(Object.entries(summed).map(([muscle, sets]) => [muscle, weeks === 1 || sets === 0 ? sets : Math.max(1, Math.round(sets / weeks))]))
  const used = new Set<MuscleKey>(
    [...draft.days, ...draft.fallbackDays].flatMap((d) => d.exercises.flatMap(exerciseMuscles)),
  )
  const out: Record<MuscleKey, MuscleTarget> = {}
  for (const muscle of used) {
    const existing = draft.muscleTargets[muscle]
    if (!existing) out[muscle] = { target: planSum[muscle] ?? 0, weight: NEW_MUSCLE_WEIGHT, auto: true }
    else if (existing.auto) out[muscle] = { ...existing, target: planSum[muscle] ?? 0 }
    else out[muscle] = { ...existing }
  }
  return out
}

function cloneRoutine(routine: RoutineTemplate): RoutineTemplate {
  return JSON.parse(JSON.stringify(routine)) as RoutineTemplate
}

/** 저장된 루틴에서 편집 초안을 만드는 유일한 자리. 종목을 plannedOrder 순으로 정렬한 복사본 */
export function toDraft(routine: RoutineTemplate): RoutineTemplate {
  const copy = cloneRoutine(routine)
  for (const day of [...copy.days, ...copy.fallbackDays]) {
    day.exercises.sort((a, b) => a.plannedOrder - b.plannedOrder)
  }
  return copy
}

/** 키 `종목@Day`가 쓰였으면 보관 대상, 아니면 버린다 */
function keepUsed(removed: RoutineExercise[], dayId: string, used: UsedKeys): RoutineExercise[] {
  return removed.filter((ex) => used.recordKeys.has(`${ex.exerciseId}@${dayId}`))
}

function mergeRetired(a: RoutineExercise[] | undefined, b: RoutineExercise[]): RoutineExercise[] {
  const out = [...(a ?? [])]
  for (const ex of b) if (!out.some((o) => o.exerciseId === ex.exerciseId)) out.push(ex)
  return out
}

/**
 * 저장되는 루틴을 만드는 유일한 자리. `draft`는 `toDraft`를 거친 것(배열 순서 = 계획 순서)이다.
 * `saved`는 고치기 전 저장본 (새 루틴이면 undefined).
 */
export function finalizeRoutine(
  draft: RoutineTemplate,
  saved: RoutineTemplate | undefined,
  used: UsedKeys,
): RoutineTemplate {
  const out = cloneRoutine(draft)
  const savedDays = saved ? [...saved.days, ...saved.fallbackDays] : []

  // 1. plannedOrder를 배열 순서대로 1부터. 여기서 정렬하지 않는다 (▲▼로 바꾼 순서가 되돌아간다)
  for (const day of [...out.days, ...out.fallbackDays]) {
    day.exercises.forEach((ex, i) => {
      ex.plannedOrder = i + 1
    })
  }

  // 2. 종목 보관 — 같은 Day id의 저장본에 있던 종목이 초안에 없으면
  for (const day of [...out.days, ...out.fallbackDays]) {
    const before = savedDays.find((d) => d.id === day.id)
    if (!before) continue
    const kept = new Set(day.exercises.map((e) => e.exerciseId))
    const removed = before.exercises.filter((e) => !kept.has(e.exerciseId))
    day.retiredExercises = mergeRetired(
      day.retiredExercises ?? before.retiredExercises,
      keepUsed(removed, recordDayIdOf(day), used),
    )
  }

  const retiredDays: RoutineDay[] = [...(out.retiredDays ?? saved?.retiredDays ?? [])]
  const retireDay = (day: RoutineDay) => {
    if (!used.dayIds.has(day.id)) return
    if (!retiredDays.some((d) => d.id === day.id)) retiredDays.push(day)
  }

  // 3. Day 보관 — 저장본의 Day가 초안에 없으면
  const draftIds = new Set([...out.days, ...out.fallbackDays].map((d) => d.id))
  for (const day of savedDays) if (!draftIds.has(day.id)) retireDay(day)

  // 4. 하한 모드 맞춤 — 정규 Day의 종목·반복수·부위·그룹을 따른다
  const fallbackDays: RoutineDay[] = []
  for (const fb of out.fallbackDays) {
    const twin = out.days.find((d) => d.id === fb.recordDayId)
    if (!twin) {
      retireDay(fb)
      continue
    }
    const twinOf = (id: string) => twin.exercises.find((e) => e.exerciseId === id)
    const removed = fb.exercises.filter((e) => !twinOf(e.exerciseId))
    const exercises = fb.exercises.flatMap((e) => {
      const t = twinOf(e.exerciseId)
      return t ? [{ ...e, repMin: t.repMin, repMax: t.repMax, muscle: t.muscle, secondaryMuscles: t.secondaryMuscles, group: t.group }] : []
    })
    const next: RoutineDay = { ...fb, exercises }
    const retired = mergeRetired(fb.retiredExercises, keepUsed(removed, recordDayIdOf(fb), used))
    if (retired.length > 0) next.retiredExercises = retired
    if (exercises.length === 0) retireDay(next)
    else fallbackDays.push(next)
  }
  out.fallbackDays = fallbackDays

  // 5. 합계·주간 목표
  for (const day of [...out.days, ...out.fallbackDays]) {
    day.muscleSets = deriveMuscleSets(day.exercises)
  }
  out.muscleTargets = resolveMuscleTargets(out)
  // 주차형의 주 목표 횟수는 주차별 Day 수의 최댓값 (일반 루틴은 손대지 않는다 — Day 수가 기본이다)
  if (isWeeklyRoutine(out)) {
    out.weeklySessions = Math.max(...weekNumbers(out).map((w) => out.days.filter((d) => d.week === w).length))
  }

  // 6. 하체 가드가 가리키던 Day가 없으면 가드를 끈다
  if (!out.days.some((d) => d.id === out.rules.lowerBodyDayId) && out.days[0]) {
    out.rules = { ...out.rules, lowerBodyDayId: out.days[0].id, lowerBodyMaxGapDays: NO_GUARD_GAP_DAYS }
  }

  // 정리: 다시 들어온 종목·Day는 보관에서 빼고, 빈 배열은 키를 만들지 않는다
  const liveIds = new Set([...out.days, ...out.fallbackDays].map((d) => d.id))
  for (const day of [...out.days, ...out.fallbackDays, ...retiredDays]) {
    const live = new Set(day.exercises.map((e) => e.exerciseId))
    const left = (day.retiredExercises ?? []).filter((e) => !live.has(e.exerciseId))
    if (left.length > 0) day.retiredExercises = left
    else delete day.retiredExercises
  }
  const retiredLeft = retiredDays.filter((d) => !liveIds.has(d.id))
  if (retiredLeft.length > 0) out.retiredDays = retiredLeft
  else delete out.retiredDays

  return out
}

/** 루틴 id(user-)와 내 종목 id(custom-)를 만드는 유일한 자리. put은 같은 id의 행을 덮어쓰므로 겹치지 않게 한다 */
export function uniqueId(
  prefix: string,
  taken: Set<string>,
  // 기본값을 두지 않는다 — Hermes(앱)에는 crypto.randomUUID가 없어 빼먹으면 Release에서 앱이 꺼진다
  make: () => string,
): string {
  let id = prefix + make()
  while (taken.has(id)) id = prefix + make()
  return id
}

/**
 * 새 루틴(편집·플랜·텍스트 가져오기)의 규칙 (v2.6 WK2·v2.7 PD4). 옛 번들 루틴의 `rules` 값을 그대로 적은 알고리즘 값이다 — 개인 데이터가 아니다.
 */
export const DEFAULT_ROUTINE_RULES: RoutineRules = {
  progressionNote: '모든 세트 상단 도달 → 소폭 증량',
  weightIncrementKg: 2.5,
  deloadMinSessionsPerWeek: 3,
  lowerBodyMaxGapDays: 10,
  lowerBodyDayId: 'd3',
  returnProtocol: [
    { gapWeeksMin: 2, gapDaysMin: 14, weightPct: 0, weightRule: 'keep', setPct: -30, targetRIR: 3, rampWeeks: 1 },
    { gapWeeksMin: 4, gapDaysMin: 29, weightPct: 0, weightRule: 'oneStep', setPct: -40, targetRIR: 3, rampWeeks: 2 },
    { gapWeeksMin: 8, gapDaysMin: 56, weightPct: -20, weightRule: 'pctSnapDown', setPct: -50, targetRIR: 4, rampWeeks: 3 },
  ],
}

export function blankRoutine(newId: string, now: string, rules: RoutineRules): RoutineTemplate {
  return {
    id: newId,
    name: '내 루틴',
    version: '1',
    seedRevision: 0,
    createdAt: now,
    isActive: true,
    muscleTargets: {},
    days: [],
    fallbackDays: [],
    // 새 루틴은 하체 가드를 끈다 — 하체 Day를 고르는 화면이 없어, 새 설치에서 셋째 Day가 d3가 되면 그 Day가 '하체'로 잡힌다(v2.7 PD5 리뷰)
    rules: { ...rules, lowerBodyMaxGapDays: NO_GUARD_GAP_DAYS },
  }
}

/** 같은 이름의 루틴이 있으면 "(n)"을 붙인다. 지운 루틴이 있어도 겹치지 않게 가장 큰 번호 + 1 (플랜 만들기·텍스트 가져오기 공용) */
export function uniqueRoutineName(name: string, routines: RoutineTemplate[]): string {
  const numbers = routines.map((r) => r.name === name ? 1 : r.name.startsWith(`${name} (`) ? Number(r.name.slice(name.length + 2, -1)) || 0 : 0)
  const highest = Math.max(0, ...numbers)
  return highest > 0 ? `${name} (${highest + 1})` : name
}

/** d1, d2… 중 taken에 없는 가장 작은 id */
export function nextDayId(taken: Set<string>): string {
  let n = 1
  while (taken.has(`d${n}`)) n += 1
  return `d${n}`
}

/**
 * 편집 (WK3). 마지막 주차의 Day를 순서대로 복사해 `week + 1`로 붙인다. 같은 자리는 같은 기록 라인이다(`recordDayId`).
 * 이름·subtitle은 그대로(주차는 이름에 없다). 보관 종목은 복사하지 않는다. 주차가 없으면 그대로 돌려준다
 */
export function appendWeekCopy(draft: RoutineTemplate, taken: Set<string>): RoutineTemplate {
  const last = weekNumbers(draft).at(-1)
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

export function validateDraft(draft: RoutineTemplate, catalog: Exercise[]): string[] {
  const problems: string[] = []
  const nameOf = (id: string) => catalog.find((e) => e.id === id)?.shortName ?? id
  if (draft.name.trim() === '') problems.push('루틴 이름을 적어 주세요')
  if (draft.days.length === 0) problems.push('Day를 하나 이상 만들어 주세요')
  for (const day of draft.days) {
    const label = day.name.trim() === '' ? day.id : day.name
    if (day.name.trim() === '') problems.push('Day 이름을 적어 주세요')
    if (day.exercises.length === 0) problems.push(`${label}: 종목을 하나 이상 넣어 주세요`)
    for (const ex of day.exercises) {
      if (ex.cardio) {
        if (!Number.isFinite(ex.cardio.minutes) || ex.cardio.minutes < 1 || ex.cardio.minutes > 1440) problems.push(`${label} · ${nameOf(ex.exerciseId)}: 목표 시간을 확인해 주세요`)
        continue
      }
      if (ex.muscle.trim() === '') problems.push(`${label} · ${nameOf(ex.exerciseId)}: 부위를 골라 주세요`)
      if (ex.repMin > ex.repMax) problems.push(`${label} · ${nameOf(ex.exerciseId)}: 반복 최소가 최대보다 큽니다`)
    }
  }
  return problems
}

/** 종목 줄 시트의 부위 칩 순서 (NN2). 이 루틴이 쓰는 부위가 먼저 오고 나머지가 이 순서로 이어진다 */
export const MUSCLE_SUGGESTIONS: MuscleKey[] = [
  '가슴', '상부가슴', '등', '광배', '어깨', '측면어깨', '후면어깨', '이두', '삼두', '팔',
  '하체', '대퇴사두', '햄스트링', '둔근', '종아리', '내전근', '코어',
]

/** 종목을 새로 넣을 때 줄에 채울 값 */
export type LineDefaults = Pick<RoutineExercise, 'muscle' | 'group' | 'sets' | 'repMin' | 'repMax' | 'restSec'>

const LINE_FALLBACK: LineDefaults = { muscle: '', group: 'A', sets: 3, repMin: 8, repMax: 12, restSec: 90 }
const BARBELL_COMPOUND_REST_SEC = 120

/**
 * 새 줄의 기본값은 기존 루틴과 대체 관계를 우선으로 보고, 없으면 카탈로그의 주 부위를 쓴다.
 * 여러 줄이 맞으면 days 배열 순서로 처음 나오는 줄.
 */
export function defaultLineFor(
  exerciseId: string,
  draft: RoutineTemplate,
  /** 없으면 초안만 본다 (가져오기는 번들 루틴을 보지 않는다 — 이슈 #102) */
  bundled: RoutineTemplate | undefined,
  catalog: Exercise[],
): LineDefaults {
  const firstLine = (id: string): RoutineExercise | undefined => {
    for (const routine of [draft, bundled]) {
      for (const day of routine?.days ?? []) {
        const hit = day.exercises.find((e) => e.exerciseId === id)
        if (hit) return hit
      }
    }
    return undefined
  }
  const own = firstLine(exerciseId)
  if (own) {
    return { muscle: own.muscle, group: own.group, sets: own.sets, repMin: own.repMin, repMax: own.repMax, restSec: own.restSec }
  }
  for (const origin of catalog) {
    if (!origin.substitutes?.some((s) => s.exerciseId === exerciseId)) continue
    const line = firstLine(origin.id)
    if (line) return { ...LINE_FALLBACK, muscle: line.muscle, group: line.group }
  }
  const exercise = catalog.find((e) => e.id === exerciseId)
  const muscle = exercise?.catalog?.primary[0] ?? ''
  // 바벨 복합은 무거워 2분 쉰다(ACSM 2009 근비대 1~2분, Schoenfeld 외 2016 — 긴 휴식이 근력·근비대에 낫다) (v2.9 ⓪d)
  const heavy = isCompound(exercise) && equipmentTags(exercise?.catalog?.equipment).includes('바벨')
  return { ...LINE_FALLBACK, muscle, group: muscle === '코어' ? 'core' : 'A', ...(heavy ? { restSec: BARBELL_COMPOUND_REST_SEC } : {}) }
}

/** 종목 하나로 새 루틴 줄을 만드는 유일한 자리 — 편집 화면과 텍스트 가져오기가 같이 쓴다 (WK1) */
export function routineLineFor(
  exercise: Exercise,
  draft: RoutineTemplate,
  bundled: RoutineTemplate | undefined,
  catalog: Exercise[],
  plannedOrder = 1,
): RoutineExercise {
  if (exercise.cardioType) return {
    exerciseId: exercise.id, muscle: '', group: 'A', sets: 1, repMin: 1, repMax: 1, restSec: 0,
    plannedOrder, optional: false, note: '',
    cardio: { type: exercise.cardioType, minutes: 20 },
  }
  const defaults = defaultLineFor(exercise.id, draft, bundled, catalog)
  const secondary = [...(exercise.catalog?.primary ?? []), ...(exercise.catalog?.secondary ?? [])]
    .filter((muscle) => muscle !== defaults.muscle)
  return {
    ...defaults, exerciseId: exercise.id, plannedOrder, optional: false, note: '',
    ...(secondary.length ? { secondaryMuscles: [...new Set(secondary)] } : {}),
  }
}

/** 새 Day id가 피해야 할 id: 모든 루틴(보관 포함)·모든 세션·초안의 Day. 다른 루틴이 쓰던 id를 다시 쓰면 그 기록 라인에 얹힌다 (F3) */
export function takenDayIds(routines: RoutineTemplate[], sessions: Session[], draft: RoutineTemplate): Set<string> {
  const taken = new Set<string>(usedKeys(sessions).dayIds)
  for (const r of [...routines, draft]) {
    for (const day of [...r.days, ...r.fallbackDays, ...(r.retiredDays ?? [])]) {
      taken.add(day.id)
      // 대표 Day가 지워진 뒤 그 id가 새 Day에 다시 쓰이면 주차형 기록 라인이 섞인다 (WK1)
      if (day.recordDayId) taken.add(day.recordDayId)
    }
  }
  return taken
}

export interface ExerciseInput {
  name: string
  shortName: string
}

/** 내 종목 폼 검사. 이름이나 짧은 이름(비웠으면 이름)이 다른 종목의 name·shortName과 같으면 거절한다 — 내보내기·세션 화면이 짧은 이름으로 종목을 가리킨다 */
export function validateExercise(input: ExerciseInput, catalog: Exercise[], editingId?: string): string[] {
  const name = input.name.trim()
  if (name === '') return ['종목 이름을 적어 주세요']
  const short = input.shortName.trim() === '' ? name : input.shortName.trim()
  const previous = catalog.find((exercise) => exercise.id === editingId)
  // 공식 카탈로그가 확장되기 전에 등록한 이름으로도 메모나 부위를 수정할 수 있다.
  const changed = [name, short].filter((value) => value !== previous?.name && value !== previous?.shortName)
  const clash = changed.length && catalog.some((exercise) => exercise.id !== editingId &&
    [exercise.name, exercise.shortName].some((value) => changed.includes(value)))
  return clash ? ['같은 이름의 종목이 이미 있습니다'] : []
}

/** 어느 루틴(보관 포함)이나 기록(대체 원 종목 포함)이 쓰는 종목이면 true. 지우면 그 줄이 이름 없이 남는다 */
export function routineExerciseIds(routine: RoutineTemplate): Set<string> {
  const result = new Set<string>()
  for (const day of [...routine.days, ...routine.fallbackDays, ...(routine.retiredDays ?? [])]) {
    for (const line of [...day.exercises, ...(day.retiredExercises ?? [])]) {
      result.add(line.exerciseId)
      for (const candidate of line.substituteExerciseIds ?? []) result.add(candidate)
    }
  }
  return result
}

export function exerciseInUse(exerciseId: string, routines: RoutineTemplate[], used: UsedKeys): boolean {
  if (routines.some((routine) => routineExerciseIds(routine).has(exerciseId))) return true
  for (const key of used.recordKeys) if (parseRecordKey(key).exerciseId === exerciseId) return true
  return false
}
