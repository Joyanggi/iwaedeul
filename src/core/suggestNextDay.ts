import { completedEntryCardio } from './cardio'
import type { MuscleKey, ReturnProtocolStep, RoutineDay, RoutineTemplate, Session } from './types'
import { daysBetween, hoursBetweenIso } from './dates'
import { completedSessions, daysSinceDay, daysSinceLastStrength, hasStrengthWork, strengthSessions, weeklyVolume } from './derive'
import { dayTitle, firstDayOfWeek, isWeeklyRoutine } from './weekly'
import { deriveMuscleShares, resolveMuscleTargets } from './routineEdit'
import { isFreeSession } from './freeWorkout'

/**
 * Day 자동 제안 — DESIGN.md §4 볼륨 예산.
 *
 * ⚠ 요일 개념이 이 로직에 존재하지 않는다. 세션을 시작하는 시점의 실제 수행 이력만 본다.
 */

/** 장기 공백 판정 기준 (§4 규칙 1) */
export const RETURN_GAP_DAYS = 14

/**
 * 이번 주 노출 0회인 부위의 기여에 곱하는 보너스.
 *
 * §4 pseudo-code에는 없지만 이게 없으면 §4의 "동작 검증" 표 2행
 * (이력 D1 → 제안 D2)이 성립하지 않는다. 원식으로는 D4=15.40 > D2=14.80이 되어
 * D4가 뽑히고, 문서의 핵심 결론인 "주 4회 완주 시 D1→D2→D4→D3"도 깨진다.
 * (문서 2행 근거 칸은 3행과 달리 점수 계산 없이 "광배·후면어깨 0"이라고만 적혀 있다 —
 *  즉 눈대중으로 채운 칸이고, 표가 아니라 식이 틀린 게 아니라 표의 산술이 누락된 것)
 *
 * 근거는 문서 안에 이미 있다. §7: "부위별 주 2회 노출 우선 — 볼륨을 맞춰도
 * 주 2회 > 주 1회 (빈도 메타분석). 그래서 §4가 볼륨 예산으로 빈도를 방어한다."
 * 원식은 부위별 '남은 세트 수'만 보므로 이 빈도 우선을 표현하지 못한다.
 * 첫 노출에 가중치를 얹는 것이 그 원칙을 점수로 옮기는 최소 변경이다.
 *
 * 1.5를 고른 이유: 문서 표 4행이 전부 성립하는 구간은 (1.176, 1.892)이고
 * 1.5는 거의 중앙값이라 경계에서 멀다.
 *   - 2행 성립 조건: 3.4b > 4.0  → b > 1.176 (D2 > D4)
 *   - 3행 성립 조건: 10.50 > 5.55b → b < 1.892 (D4 > D3)
 */
export const FIRST_EXPOSURE_BONUS = 1.5

/** 회복 제약: 직전 세션과 이 시간 이내 + 주요 부위 겹침 → 점수 감쇠 (§4) */
export const RECOVERY_WINDOW_HOURS = 24
export const RECOVERY_PENALTY = 0.3

/** "주요 부위" 정의: 그 Day 총 세트의 이 비율 이상을 차지하는 부위 */
export const MAJOR_MUSCLE_SHARE = 0.25

export type SuggestRule = 'first' | 'returnGap' | 'lowerBodyGuard' | 'volumeBudget' | 'cardioCycle' | 'weeklyOrder'

export interface DayScore {
  dayId: string
  score: number
  /** 회복 감쇠 적용 전 */
  rawScore: number
  penalized: boolean
  /** 점수에 기여한 부위 (기여도 내림차순) */
  contributions: { muscle: MuscleKey; sets: number; points: number; firstExposure: boolean }[]
}

export interface DaySuggestion {
  day: RoutineDay
  rule: SuggestRule
  reason: string
  scores: DayScore[]
  /** 마지막 완료 세션으로부터 며칠. 기록이 없으면 null */
  gapDays: number | null
  /** 14일+ 공백이면 적용할 복귀 프로토콜 단계 */
  returnStep?: ReturnProtocolStep
  /** WK1. 주차형에서 마지막 Day까지 마쳤다 — `day`는 다시 시작하면 갈 `days[0]`이고, 카드는 시작이 아니라 [다시 시작]을 보인다 (4.4) */
  programDone?: true
}

/** 그 Day에서 총 세트의 MAJOR_MUSCLE_SHARE 이상을 차지하는 부위 */
export function majorMuscles(day: RoutineDay): Set<MuscleKey> {
  return majorOf(day.muscleSets)
}

/** 부위별 세트 중 총합의 MAJOR_MUSCLE_SHARE 이상인 부위 */
function majorOf(muscleSets: Record<MuscleKey, number>): Set<MuscleKey> {
  const total = Object.values(muscleSets).reduce((a, b) => a + b, 0)
  const out = new Set<MuscleKey>()
  if (total === 0) return out
  for (const [muscle, sets] of Object.entries(muscleSets)) {
    if (sets / total >= MAJOR_MUSCLE_SHARE) out.add(muscle)
  }
  return out
}

/** gap(일)에 해당하는 복귀 프로토콜 단계. 가장 큰 단계가 우선. 경계는 `gapDaysMin`(없으면 gapWeeksMin × 7)의 `>=` 하나다 (KK1) */
export function returnStepFor(
  routine: RoutineTemplate,
  gapDays: number,
): ReturnProtocolStep | undefined {
  let match: ReturnProtocolStep | undefined
  for (const step of routine.rules.returnProtocol) {
    if (gapDays >= (step.gapDaysMin ?? step.gapWeeksMin * 7)) match = step
  }
  return match
}

export function suggestNextDay(args: {
  sessions: Session[]
  routine: RoutineTemplate
  today: string
  now?: Date
}): DaySuggestion {
  const { sessions, routine, today, now = new Date() } = args
  // 주차형은 볼륨 예산 대신 정한 순서를 따른다 (WK1). 판정은 nextWeeklyDay 한 곳
  if (isWeeklyRoutine(routine)) return nextWeeklyDay({ sessions, routine, today })
  /*
   * **근력 세션만 본다** (X3). 유산소만 기록한 세션을 포함하면 회복 감쇠가 오발동해
   * 순위가 뒤집힌다 — 실제로는 아무 근육도 안 썼으므로 감쇠할 회복이 없다.
   * 복귀 gap 판단·하체 가드도 같은 기준을 써야 한다 (기준이 갈리면 제안이 모순된다).
   */
  const done = strengthSessions(sessions)
  const candidates = routine.days
  if (candidates.length && candidates.every((day) => day.exercises.length && day.exercises.every((exercise) => exercise.cardio))) {
    const previous = completedSessions(sessions).find((session) => session.routineId === routine.id &&
      candidates.some((day) => day.id === session.dayId) && session.entries.some((entry) => !entry.extra && completedEntryCardio(entry)))
    const index = previous ? candidates.findIndex((day) => day.id === previous.dayId) : -1
    return { day: candidates[(index + 1) % candidates.length], rule: 'cardioCycle', reason: '루틴 순서에 맞춘 다음 운동', scores: [],
      gapDays: previous ? daysBetween(previous.date, today) : null }
  }
  const last = done[0]

  // 규칙 0 — 기록이 없으면 첫 Day
  if (!last) {
    return {
      day: candidates[0],
      rule: 'first',
      reason: '첫 세션이에요. Day 1부터 시작합니다',
      scores: [],
      gapDays: null,
    }
  }

  const gapDays = daysSinceLastStrength(sessions, today)!

  // 규칙 1 — 장기 공백 우선 처리 (§4)
  if (gapDays >= RETURN_GAP_DAYS) {
    return {
      day: candidates[0],
      rule: 'returnGap',
      reason: `${gapDays}일 공백 — Day 1로 가볍게 복귀합니다`,
      scores: [],
      gapDays,
      returnStep: returnStepFor(routine, gapDays),
    }
  }

  // 규칙 2 — 하체 최소 보장. 계속 밀리는 것 방지 (§4)
  const lowerDayId = routine.rules.lowerBodyDayId
  const lowerDay = candidates.find((d) => d.id === lowerDayId)
  if (lowerDay) {
    const sinceLower = daysSinceDay(sessions, lowerDayId, today)
    // 한 번도 안 했으면 첫 세션 이후 경과일로 판단한다 (기록 없음 ≠ 방금 함)
    const sinceFirst = daysBetween(done[done.length - 1].date, today)
    const effective = sinceLower ?? sinceFirst
    if (effective >= routine.rules.lowerBodyMaxGapDays) {
      return {
        day: lowerDay,
        rule: 'lowerBodyGuard',
        reason:
          sinceLower === null
            ? `하체 기록이 없어요. ${routine.rules.lowerBodyMaxGapDays}일 가드로 ${lowerDay.name}을 넣습니다`
            : `하체를 ${sinceLower}일 안 했어요`,
        scores: [],
        gapDays,
      }
    }
  }

  // 규칙 3~4 — 이번 주 부족분 충족 점수 (§4)
  const week = weeklyVolume(sessions, routine, today)
  const targets = resolveMuscleTargets(routine)
  const lastMajor = (() => {
    // 자유 운동(#155)은 Day 계획이 없다 — 그 세션에서 끝낸 세트의 부위 몫(대체·보조 0.5 규칙 그대로)으로 같은 문턱을 쓴다
    if (isFreeSession(last)) return majorOf(weeklyVolume([last], routine, last.date).sets)
    const day = candidates.find((d) => d.id === last.dayId)
    return day ? majorMuscles(day) : new Set<MuscleKey>()
  })()
  const withinRecovery =
    hoursBetweenIso(last.endedAt ?? last.startedAt, now.toISOString()) < RECOVERY_WINDOW_HOURS

  const scores: DayScore[] = candidates.map((day) => {
    const contributions: DayScore['contributions'] = []
    let raw = 0

    // 공급량·목표·실적 모두 보조 부위 0.5로 센다 (v2.9 ⓪d) — 저장된 muscleSets는 세트 수 합이라 쓰지 않는다
    for (const [muscle, provided] of Object.entries(deriveMuscleShares(day.exercises))) {
      const target = routine.muscleTargets[muscle] && targets[muscle]
      if (!target) continue // 루틴이 목표 없는 부위를 제공하면 집계만 하고 점수엔 안 넣는다 (§3)
      const deficit = target.target - (week.sets[muscle] ?? 0)
      // 목표 초과는 문제로 표시하지 않는다 → 음수는 0으로 클램프 (§5.1)
      const counted = Math.max(0, Math.min(deficit, provided))
      if (counted === 0) continue
      const firstExposure = (week.exposures[muscle] ?? 0) === 0
      const points = target.weight * counted * (firstExposure ? FIRST_EXPOSURE_BONUS : 1)
      raw += points
      contributions.push({ muscle, sets: counted, points, firstExposure })
    }

    contributions.sort((a, b) => b.points - a.points)

    // 회복 제약 (§4): 직전 세션과 24시간 이내 + 주요 부위 겹침 → ×0.3
    const overlaps = [...majorMuscles(day)].some((m) => lastMajor.has(m))
    const penalized = withinRecovery && overlaps
    return {
      dayId: day.id,
      rawScore: raw,
      score: penalized ? raw * RECOVERY_PENALTY : raw,
      penalized,
      contributions,
    }
  })

  const best = scores.reduce((a, b) => (b.score > a.score ? b : a))
  const bestDay = candidates.find((d) => d.id === best.dayId)!

  return {
    day: bestDay,
    rule: 'volumeBudget',
    reason: buildReason(best, week.exposures),
    scores: [...scores].sort((a, b) => b.score - a.score),
    gapDays,
  }
}

/** "광배·측면어깨 2회차가 남았어요" 형태의 한 줄 근거 (§4) */
function buildReason(best: DayScore, exposures: Record<MuscleKey, number>): string {
  const top = best.contributions.slice(0, 2)
  if (top.length === 0) return '이번 주 목표를 채웠어요. 원하는 Day를 골라도 됩니다'

  const names = top.map((c) => c.muscle).join('·')
  // 전부 이미 1회 이상 한 부위면 "2회차", 아니면 그냥 "세트"
  const allExposed = top.every((c) => (exposures[c.muscle] ?? 0) >= 1)
  const suffix = allExposed ? '2회차가 남았어요' : '세트가 남았어요'
  return `${names} ${suffix}`
}

/**
 * 주차형 순서 제안 (WK1). **이 루틴에서 마지막으로 마친 Day의 다음 Day**다 — 진행 위치는 기록에서 계산한다.
 * 마지막 Day를 마쳤으면 `programDone`(완료 카드). 14일 넘게 쉬었으면 그 주차 첫 Day로 돌아가 일반 루틴과 같은 복귀 조정을 건다.
 * 하체 가드·볼륨 예산·회복 감쇠는 쓰지 않는다. `restartedAt` 이전에 시작한 세션은 위치를 세지 않는다.
 */
export function nextWeeklyDay(args: { sessions: Session[]; routine: RoutineTemplate; today: string }): DaySuggestion {
  const { sessions, routine, today } = args
  const days = routine.days
  const restartedAt = routine.restartedAt === undefined ? NaN : Date.parse(routine.restartedAt)
  // 셀 세션: 이 루틴의 지금 Day를 근력(작업 세트)이나 유산소로 마친 것. 디로드·복귀도 센다. 진행 중은 세지 않는다
  const counted = completedSessions(sessions).filter(
    (s) =>
      s.routineId === routine.id &&
      days.some((d) => d.id === s.dayId) &&
      (hasStrengthWork(s) || s.entries.some((e) => completedEntryCardio(e))) &&
      !(Date.parse(s.startedAt) <= restartedAt),
  )
  const gapDays = daysSinceLastStrength(sessions, today)

  const previousIndex = counted.length ? days.findIndex((d) => d.id === counted[0].dayId) : -1
  if (counted.length && previousIndex === days.length - 1) {
    return { day: days[0], rule: 'weeklyOrder', reason: '프로그램을 끝까지 마쳤어요', scores: [], gapDays, programDone: true }
  }
  const next = days[previousIndex + 1]
  if (gapDays !== null && gapDays >= RETURN_GAP_DAYS) {
    const day = (next.week === undefined ? undefined : firstDayOfWeek(routine, next.week)) ?? next
    return {
      day, rule: 'weeklyOrder', reason: `${gapDays}일 공백 — ${dayTitle(day)}부터 가볍게 다시 해요`,
      scores: [], gapDays, returnStep: returnStepFor(routine, gapDays),
    }
  }
  return {
    day: next, rule: 'weeklyOrder', scores: [], gapDays,
    reason: counted.length ? `${dayTitle(days[previousIndex])} 다음 차례예요` : `${dayTitle(next)}부터 시작해요`,
  }
}
