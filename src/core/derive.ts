import { muscleShares } from './types'
import type {
  MuscleKey,
  RecordKey,
  RoutineDay,
  RoutineExercise,
  RoutineTemplate,
  Session,
  SessionEntry,
} from './types'
import { isFreeSession } from './freeWorkout'
import { parseRecordKey, recordDayIdOf } from './types'
import { daysBetween, weekDates } from './dates'
import { isWeeklyRoutine } from './weekly'

/**
 * sessions에서 파생 계산하는 것들 (DESIGN.md §7).
 * streak·디로드 카운터·주간 볼륨을 저장하지 않는 이유: 기록을 나중에 고쳐도
 * 모든 지표가 같이 맞춰지게 하려면 단일 진실 원천이 하나여야 한다.
 */

export function isCompleted(s: Session): boolean {
  return Boolean(s.endedAt)
}

/** 완료 세션만, 최신순 */
export function completedSessions(sessions: Session[]): Session[] {
  return sessions
    .filter(isCompleted)
    .sort((a, b) => (a.date === b.date ? b.startedAt.localeCompare(a.startedAt) : b.date.localeCompare(a.date)))
}

/**
 * 체크된 **작업 세트** (워밍업 제외).
 *
 * 분석 경로 전부가 이 함수를 통과한다 — 볼륨, 증량 판정, PR, Phase 조건, 내보내기,
 * 부위별 집계. 워밍업 제외를 여기 한 곳에 두면 새 분석을 추가해도 자동으로 맞는다.
 * 반대로 각 호출부에서 필터하면 한 군데만 빠뜨려도 조용히 틀린 숫자가 나온다.
 */
export function doneSets(entry: SessionEntry) {
  return entry.sets.filter((s) => s.done && !s.warmup)
}

/**
 * 작업 세트 **행** 수 (워밍업 제외, 체크 여부 무관). 행 수 세기의 유일한 자리 (JJ1) — `doneSets` 옆.
 */
export function workSetRows(entry: SessionEntry): number {
  return entry.sets.filter((s) => !s.warmup).length
}

/**
 * **근력 수행이 있었는가** (X3 chokepoint).
 *
 * 유산소만 기록한 세션(세트를 하나도 체크하지 않은 세션)은 "완료 세션"이지만
 * **근력 수행이 아니다.** 이 구분이 없어서 두 가지가 동시에 틀렸다:
 *
 * - `suggestNextDay`의 회복 감쇠가 오발동했다 — 유산소만 한 다음날 그 Day에 ×0.3이
 *   걸려 순위가 뒤집혔다 (원점수 D1 26.1 > D4 23.85인데 D1이 7.8로 내려가 D4가 이겼다).
 *   실제로는 아무 근육도 안 썼으므로 감쇠할 회복이 없다
 * - 식단 훈련일이 강제 고정됐다 — "완료 세션 존재 = 훈련일"로 봤다
 *
 * **작업 세트 기준이다** (`doneSets` — 워밍업 제외). 워밍업만 하고 그만둔 날은 회복 감쇠도
 * 훈련일 끼니도 근거가 없다. 분석 경로 전부가 `doneSets`를 지나므로 기준을 같이 둔다.
 */
export function hasStrengthWork(session: Session): boolean {
  return session.entries.some((e) => doneSets(e).length > 0)
}

/**
 * 완료 + 근력 수행 세션만, 최신순.
 *
 * "다음 Day 제안 · 주 몇 회 · 훈련일 판정"은 전부 이것을 써야 한다.
 * `completedSessions`는 **기록의 사실**(헬스장에 갔다)을 쓰는 곳에 남긴다 —
 * 주간 도트·streak·기록 목록·내보내기는 유산소만 한 날도 보여야 한다.
 */
export function strengthSessions(sessions: Session[]): Session[] {
  return completedSessions(sessions).filter(hasStrengthWork)
}

/**
 * 마지막 근력 세션 `last`와 `today` 사이 일수. 근력 세션이 없으면 null.
 * 복귀 공백(`RETURN_GAP_DAYS`)을 재는 유일한 식 — `daysSinceLastStrength`와, 기록을 한 번 훑는 다시 시작 메달이 같이 쓴다(PLAN v2.9 DS11, #120)
 */
export function strengthGap(last: Session | undefined, today: string): number | null {
  return last ? daysBetween(last.date, today) : null
}

/**
 * 마지막 근력 세션과 `today` 사이 일수. 근력 세션이 없으면 null (식은 `strengthGap`).
 * 다음 Day 제안·주차형·Day 공백 줄이 쓴다. 다시 시작 메달은 앞 기록을 매번 거르지 않으려고 지나온 마지막 근력 세션을 들고 가며 `strengthGap`을 직접 쓴다
 */
export function daysSinceLastStrength(sessions: Session[], today: string): number | null {
  return strengthGap(strengthSessions(sessions)[0], today)
}

/**
 * 근력 수행이 있었던 날짜들 (X3).
 *
 * "그날 훈련했나"를 묻는 곳이 **네 곳**이었고 (식단 정규화·오늘 식단·과거 식단 편집·홈 칩)
 * 넷이 각각 `completedSessions(...).some(s => s.date === X)`를 계산하고 있었다.
 * 같은 질문을 여러 곳에서 계산하면 기준이 바뀔 때 한 곳이 남는다 —
 * 이 프로젝트에서 이미 두 번 겪은 방식이다 (F6 증량 칩, B2 훈련일).
 * 그래서 **집합 하나로 모은다.** `strengthWork.test.ts`가 우회를 막는다.
 */
export function strengthDates(sessions: Session[]): Set<string> {
  return new Set(strengthSessions(sessions).map((s) => s.date))
}

/** 체크된 전 세트 (워밍업 포함). "완료 n세트" 같은 **표시**용 */
export function doneSetsAll(entry: SessionEntry) {
  return entry.sets.filter((s) => s.done)
}

/** 세션 전체에서 실제로 체크된 세트 수 */
/** 표시용 — 워밍업도 "내가 한 세트"이므로 포함한다 */
export function totalDoneSets(session: Session): number {
  return session.entries.reduce((n, e) => n + doneSetsAll(e).length, 0)
}

/**
 * 총 볼륨 = Σ(무게 × 반복수). 체크된 세트만. (§7 진전 지표)
 *
 * `exclude`는 어시스티드 종목(T8)을 빼기 위한 것이다 — 보조 무게 × 반복은 볼륨이 아니고,
 * 보조를 많이 받을수록 숫자가 커져서 방향이 반대가 된다.
 */
export function totalVolume(
  session: Session,
  exclude?: (recordKey: RecordKey) => boolean,
): number {
  return session.entries.reduce(
    (sum, e) =>
      exclude?.(e.recordKey)
        ? sum
        : sum + doneSets(e).reduce((v, s) => v + s.weight * s.reps, 0),
    0,
  )
}

/** e1RM 추정 = 무게 × (1 + reps/30). Epley. (§7 진전 지표). 1회는 그 무게가 곧 1RM이다 (v2.9 ⓪d) */
export function e1rm(weight: number, reps: number): number {
  return reps <= 1 ? weight : weight * (1 + reps / 30)
}

/** 이보다 많은 반복은 e1RM 근거로 쓰지 않는다 — 반복이 많을수록 추정이 어긋난다(Reynolds 외 2006 JSCR 20:584). 주차 무게·신기록·차트가 같이 쓴다 */
export const E1RM_MAX_REPS = 12

// ─── 루틴 조회 ───────────────────────────────────────────

export function findDay(routine: RoutineTemplate, dayId: string): RoutineDay | undefined {
  return routine.days.find((d) => d.id === dayId) ?? routine.fallbackDays.find((d) => d.id === dayId)
}

/** 과거 기록을 되짚는 조회: 지금 쓰는 Day가 없으면 뺀 Day(NN1 retiredDays)까지 본다. 진행 중 세션·"지금 고를 Day"는 findDay를 쓴다 */
export function findDayForRecord(routine: RoutineTemplate, dayId: string): RoutineDay | undefined {
  return findDay(routine, dayId) ?? routine.retiredDays?.find((d) => d.id === dayId)
}

/** Day의 계획 종목. 뺀 종목(NN1 retiredExercises)도 되짚는다 */
export function plannedInDay(day: RoutineDay, exerciseId: string): RoutineExercise | undefined {
  return (
    day.exercises.find((e) => e.exerciseId === exerciseId) ??
    day.retiredExercises?.find((e) => e.exerciseId === exerciseId)
  )
}

/**
 * **derive 내부 전용.** entry를 다루는 코드는 반드시 `routineExerciseOfEntry`를 쓴다 —
 * 이 함수를 recordKey로 직접 부르면 대체 수행(T8)이 조용히 누락된다.
 * 실제로 그렇게 세 곳이 뚫렸다 (analysis 2곳, phaseReadiness 1곳).
 * export하지 않는 것이 그 재발을 막는 가장 확실한 장치다.
 */
function findRoutineExercise(
  routine: RoutineTemplate,
  dayId: string,
  exerciseId: string,
  sessionDayId?: string,
): RoutineExercise | undefined {
  const weekly = isWeeklyRoutine(routine)
  // 1. (주차형) 세션의 Day가 이 라인의 자리면 그 Day에서 — 3주차 세션은 3주차 계획을 읽는다
  if (weekly && sessionDayId) {
    const sessionDay = findDayForRecord(routine, sessionDayId)
    const hit = sessionDay && recordDayIdOf(sessionDay) === dayId ? plannedInDay(sessionDay, exerciseId) : undefined
    if (hit) return hit
  }
  // 2. 라인 id의 Day (일반 루틴은 여기서 끝난다)
  const day = findDayForRecord(routine, dayId)
  const own = day ? plannedInDay(day, exerciseId) : undefined
  if (own || !weekly) return own
  // 3. (주차형) 같은 자리의 다른 주차 Day — 1주차에 없고 2주차부터 생긴 종목, 다른 자리에서 얹은 종목
  for (const d of [...routine.days, ...(routine.retiredDays ?? [])]) {
    if (recordDayIdOf(d) !== dayId) continue
    const found = plannedInDay(d, exerciseId)
    if (found) return found
  }
  return undefined
}

/**
 * entry → 그 entry가 따르는 루틴 계획 (T8 대체운동 대응).
 *
 * **분석·표시 경로 전부가 이 함수를 통과한다** — 부위 집계, 목표 반복수, 그룹(A/B),
 * 증량 판정, 내보내기, 카드 렌더링. 대체 종목은 루틴에 없으므로 각 호출부에서
 * `findRoutineExercise(routine, dayId, exerciseId)`를 직접 부르면 `undefined`가 되고,
 * 그 결과 **대체 수행한 세트의 볼륨이 조용히 0으로 사라진다.**
 *
 * 대체 수행이면 원 종목의 계획을 그대로 쓰고 exerciseId만 바꿔 돌려준다 —
 * "대체는 같은 운동의 다른 수행"이므로 부위·세트 수·목표 반복수·그룹이 원 종목을 따른다.
 * (recordKey는 대체 종목 자신의 것을 유지해서 프리필·증량·PR만 분리한다)
 *
 * `sessionDayId`(WK1): 주차형은 여러 주차가 한 기록 라인을 같이 쓰므로 entry만으로는 몇 주차 계획인지 모른다.
 * 세션이 손에 있는 호출부는 `session.dayId`를 넘긴다. 일반 루틴은 값이 있어도 결과가 같다.
 */
export function routineExerciseOfEntry(
  routine: RoutineTemplate,
  entry: SessionEntry,
  sessionDayId?: string,
): RoutineExercise | undefined {
  const own = parseRecordKey(entry.recordKey)
  if (!entry.substituteFor) {
    return findRoutineExercise(routine, own.dayId, own.exerciseId, sessionDayId)
  }
  const origin = parseRecordKey(entry.substituteFor)
  const planned = findRoutineExercise(routine, origin.dayId, origin.exerciseId, sessionDayId)
  return planned ? { ...planned, exerciseId: own.exerciseId } : undefined
}

/** entry → 부위. 대체 수행이면 원 종목의 부위 (T8) */
export function muscleOfEntry(
  routine: RoutineTemplate,
  entry: SessionEntry,
): MuscleKey | undefined {
  return routineExerciseOfEntry(routine, entry)?.muscle
}

// ─── 주간 집계 (§4 볼륨 예산 · §5.1 대시보드 공용) ──────

export interface WeeklyVolume {
  /** 부위별 실제 수행 세트 수 (체크된 세트만). 보조 부위는 세트당 0.5 (v2.9 ⓪d) */
  sets: Record<MuscleKey, number>
  /** 부위별 노출 세션 수 — 빈도(2x/1x) 판정용 */
  exposures: Record<MuscleKey, number>
  /** 이번 주 완료 세션 수 */
  sessionCount: number
}

export function weeklyVolume(
  sessions: Session[],
  routine: RoutineTemplate,
  anyDateInWeek: string,
): WeeklyVolume {
  const dates = new Set(weekDates(anyDateInWeek))
  const inWeek = completedSessions(sessions).filter((s) => dates.has(s.date))

  const sets: Record<MuscleKey, number> = {}
  const exposures: Record<MuscleKey, number> = {}

  for (const session of inWeek) {
    const touched = new Set<MuscleKey>()
    for (const entry of session.entries) {
      const n = doneSets(entry).length
      if (n === 0) continue
      // 대체 수행(T8)은 원 종목의 부위로 집계한다 — 자리가 없어 기계를 바꾼 것이
      // 그 부위를 하지 않은 것이 되면 §4 볼륨 예산이 같은 부위를 또 배정한다
      const planned = routineExerciseOfEntry(routine, entry, session.dayId)
      if (!planned) continue
      for (const [muscle, share] of muscleShares(planned)) {
        sets[muscle] = (sets[muscle] ?? 0) + n * share
        touched.add(muscle)
      }
    }
    for (const muscle of touched) exposures[muscle] = (exposures[muscle] ?? 0) + 1
  }

  return { sets, exposures, sessionCount: inWeek.length }
}

/** 마지막으로 해당 Day를 수행한 날로부터 며칠 지났는지. 기록이 없으면 null */
export function daysSinceDay(
  sessions: Session[],
  dayId: string,
  today: string,
): number | null {
  // 근력 기준 (X3) — 유산소만 한 하체 날은 "하체를 했다"가 아니다
  const last = strengthSessions(sessions).find(
    // 자유 운동(#155)은 어느 Day도 아니다 — 첫 종목 키(얹은 루틴 줄)로 그 Day를 한 것으로 세지 않는다
    (s) => s.dayId === dayId || (!isFreeSession(s) && findDayIdOfRecord(s) === dayId),
  )
  return last ? daysBetween(last.date, today) : null
}

/**
 * 계획 순서 대비 수행 순서 이탈 (§5.2 타임라인 · §6 내보내기 공용).
 * 수행한 종목들만 놓고, 계획 순서로 정렬했을 때의 자리와 실제 자리를 비교한다.
 */
export function orderDeviations(session: Session): { entry: SessionEntry; shift: number }[] {
  const performed = session.entries
    .filter((e) => e.performedOrder !== null)
    .sort((a, b) => a.performedOrder! - b.performedOrder!)
  const byPlan = [...performed].sort((a, b) => a.plannedOrder - b.plannedOrder)
  return performed.map((entry) => ({
    entry,
    shift: entry.performedOrder! - (byPlan.indexOf(entry) + 1),
  }))
}

/** fallback 세션도 대응 정규 Day를 수행한 것으로 본다 */
function findDayIdOfRecord(session: Session): string | undefined {
  const first = session.entries[0]
  return first ? parseRecordKey(first.recordKey).dayId : undefined
}
