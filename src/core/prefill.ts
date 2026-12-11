import { parseRecordKey } from './types'
import type {
  RecordKey,
  RoutineDay,
  RoutineExercise,
  RoutineTemplate,
  Session,
  SessionMode,
  SetRecord,
  WeekShift,
} from './types'
import { completedSessions, doneSets, e1rm, findDayForRecord, routineExerciseOfEntry } from './derive'
import { weightForReps } from './substitute'
import { isWeeklyRoutine } from './weekly'
import { hasPain, painTrail, type PainTrail } from './pain'
import { judgeProgression, judgesByRir, pastRecords, sameRx, type PastRecord, type ProgressionVerdict } from './progression'
import { isCompoundExercise } from './plans'
import {
  scaleFor,
  snapDownToScale,
  type WeightScale,
  type WeightScaleMap,
} from './weightScale'

/**
 * 무게·횟수 프리필 (DESIGN.md §5.2).
 *
 * **직전 세션이 아니라 최근 3세션 최고 기록을 기본값으로 쓴다.**
 * 직전 세션만 쓰면 컨디션 나쁜 날의 기록이 다음 세션의 기준점이 되어 하향 나선이
 * 생긴다 (§7 근거). 직전 기록은 비교용으로 같이 보여준다.
 */
export const RECENT_SESSIONS_FOR_PREFILL = 3

export interface SetRef {
  weight: number
  reps: number
  rir?: number
}

export interface RecordPrefill {
  recordKey: RecordKey
  /** 세트 인덱스별 최근 3세션 최고 기록 */
  bestBySet: (SetRef | undefined)[]
  /** 인덱스별 기록이 없을 때 쓰는 전체 최고 */
  best?: SetRef
  /** 직전 세션의 세트 (고스트 표시용) */
  lastSets: SetRef[]
  /**
   * 증량·감량 제안 (v2.9 ⓪c 규칙, progression.ts 머리 표). 강제 아님 — `to`가 `from`보다 가벼우면 감량이다.
   * `to === null`이면 사다리 최상단 (T9) — 프리필 무게는 그대로 두고 표시만 바꾼다.
   */
  progression?: { from: number; to: number | null }
  /**
   * 직전 세션의 증량 판정 (up/hold + 사유). `progression`은 여기서 파생한다.
   * hold `sets`면 카드가 "지난번 상단 도달 · 계획 N세트 중 M세트" 칩을 띄운다 (GG1).
   */
  lastVerdict?: ProgressionVerdict
  /**
   * 가장 최근에 닿은 세션(작업 세트 또는 통증)에 통증이 있었으면 그 내용 (LL2).
   * 작업 세트 없이 통증만 적은 세션도 닿은 것으로 센다 — `history`와 기준이 다르다.
   */
  lastPain?: PainTrail
  /**
   * 첫 기록 종목의 **추정 시작 무게** (CC13).
   *
   * 기록이 하나라도 있으면 `undefined`다 — 실측이 있으면 추정이 끼어들 자리가 없다.
   * 값의 성격은 `SubstituteOption.startFactor`와 같다: **미검증 코칭 휴리스틱**이고
   * 본체는 첫 세트 RIR 3~4 캘리브레이션이다. 그래서 화면이 "추정"이라고 말한다.
   */
  startEstimate?: number
  /**
   * 이 recordKey에 **완료 세션 기록이 있는가** (v1.8 후속).
   *
   * 화면이 "처음 하는 종목인가"를 물을 때 쓴다. 이전에는 `prefill.best`의 부재로
   * 그 질문에 답했는데, 그건 **프리필 내부 사정**(최근 3세션 최고 기록의 유무)이지
   * "기록이 있는가"가 아니다. 대체 프리필을 채운 뒤로는 그 차이가 실제로 벌어진다 —
   * 질문을 그대로 담는 필드를 둔다.
   */
  hasHistory: boolean
  /**
   * WK5. 주차형에서 처방(반복·RIR)이 바뀐 줄에 기록 e1RM으로 계산한 무게와 그 근거.
   * 있으면 `defaultSetFor`가 증량 제안 대신 이 무게·반복을 쓴다. 일반 루틴·적용 조건 밖은 늘 없다.
   */
  weekShift?: WeekShift
}

/** WK5. 12회 넘는 반복은 Epley가 어긋나서 근거로도 목표로도 쓰지 않는다 */
const WEEK_SHIFT_MAX_REPS = 12

/**
 * WK5. e1RM → 목표 반복(남긴 반복 포함)의 무게, 기구 단위로 **내림**. 0 이하·상한 초과면 undefined.
 * 목표 반복이 커지면 결과는 커지지 않는다(속성 P7).
 */
export function weekShiftWeight(e1: number, targetReps: number, scale: WeightScale): number | undefined {
  if (targetReps > WEEK_SHIFT_MAX_REPS) return undefined
  // toFixed: Epley 왕복의 부동소수 오차가 단위 경계에서 한 칸 내려가지 않게 (substitute.roundToHalf와 같은 이유)
  const target = Number(weightForReps(e1, targetReps).toFixed(6))
  // 사다리 최하단보다 가벼우면 snapDownToScale이 최하단으로 올린다 — "가볍게 틀린다"에 어긋나므로 제안하지 않는다
  if (scale.ladder?.length && target < scale.ladder[0]) return undefined
  const w = snapDownToScale(target, scale)
  return w > 0 ? w : undefined
}

const rxOf = (e: RoutineExercise) => ({ repMin: e.repMin, repMax: e.repMax, ...(e.targetRir ? { rir: e.targetRir } : {}) })

/**
 * 첫 기록 종목의 시작 무게 추정 (CC13).
 *
 * 피드백: "기준 기록 없는 운동은 신체 조건으로 추정한 권장 시작 무게가 입력돼 있으면
 * 좋겠다. 안 맞으면 그날 조절할게."
 *
 * **조건 세 개가 다 맞아야 값이 나온다** — 기록이 없고, 체중이 있고, 계수가 있고.
 * 하나라도 없으면 `undefined`이고 현행(0kg)이 유지된다. 실패 방향이 현상 유지다.
 *
 * 어시스티드(inverse)는 여기서 계산하지 않는다: 보조 무게는 `substitute.assistWeightFor`가
 * 랫풀 실적에서 역산하는 별도 규칙이고, 체중 비율로 근사하면 방향이 뒤집힌 값이 나온다.
 */
export function startWeightEstimate(args: {
  hasHistory: boolean
  bodyWeightKg?: number
  startWeightPctBW?: number
  scale: WeightScale
}): number | undefined {
  const { hasHistory, bodyWeightKg, startWeightPctBW, scale } = args
  if (hasHistory || scale.inverse) return undefined
  if (bodyWeightKg === undefined || bodyWeightKg <= 0) return undefined
  if (startWeightPctBW === undefined || startWeightPctBW <= 0) return undefined
  // 내림으로 맞춘다 — 추정은 가벼운 쪽으로 틀리는 것이 맞다 (snapDownToScale 주석)
  const snapped = snapDownToScale(bodyWeightKg * startWeightPctBW, scale)
  return snapped > 0 ? snapped : undefined
}

/**
 * 더 나은 기록: 무게 우선, 동무게면 반복수.
 *
 * `inverse`(T8 어시스티드)에서는 **작은 보조가 더 나은 기록**이다. 이 반전이 없으면
 * 최근 3세션 중 가장 많이 보조받은(= 가장 쉬웠던) 세션이 프리필 기준이 되어
 * 회차마다 쉬워지는 방향으로 고착된다 — 하향 나선을 막으려고 "최고 기록 기준"을
 * 택한 §5.2 설계가 어시스티드에서는 정확히 반대로 작동한다.
 */
function better(a: SetRef | undefined, b: SetRef, inverse = false): SetRef {
  if (!a) return b
  const bIsBetter = inverse ? b.weight < a.weight : b.weight > a.weight
  if (bIsBetter) return b
  if (b.weight === a.weight && b.reps > a.reps) return b
  return a
}

/** 해당 recordKey가 등장한 완료 세션들, 최신순 */
export function sessionsForRecord(sessions: Session[], recordKey: RecordKey): Session[] {
  return completedSessions(sessions).filter((s) =>
    s.entries.some((e) => e.recordKey === recordKey && doneSets(e).length > 0),
  )
}

export function buildPrefill(args: {
  sessions: Session[]
  routine: RoutineTemplate
  recordKey: RecordKey
  routineExercise: RoutineExercise
  scales?: WeightScaleMap
  /** 표시 무게가 클수록 쉬운 종목 (T8 어시스티드) — 기준 기록 비교 방향이 반대다 */
  inverse?: boolean
  /** 첫 기록 추정용 (CC13). 없으면 추정하지 않는다 */
  bodyWeightKg?: number
  /** 카탈로그의 체중 대비 시작 계수 (CC13) */
  startWeightPctBW?: number
  /** WK5. 지금 만드는 세션의 Day. **세션 생성 경로만 넘긴다** — 없으면 e1RM 제안을 하지 않는다 */
  day?: RoutineDay
  /** WK5. 맨몸 종목(기록 무게가 더한 무게라 e1RM이 맞지 않는다) */
  allowZeroWeight?: boolean
  /** 설정 "증량·감량 제안"(v2.9 ⓪c). false면 판정·증감 없이 지난 기록만 채운다 */
  hints?: boolean
}): RecordPrefill {
  const {
    sessions,
    routine,
    recordKey,
    routineExercise,
    scales,
    inverse = false,
    bodyWeightKg,
    startWeightPctBW,
    day,
    allowZeroWeight = false,
    hints = true,
  } = args
  const history = sessionsForRecord(sessions, recordKey)
  const scale: WeightScale = {
    ...scaleFor(scales, recordKey, routine.rules.weightIncrementKg),
    inverse,
  }
  const compound = isCompoundExercise(parseRecordKey(recordKey).exerciseId)
  const entryAt = (i: number) => history[i].entries.find((e) => e.recordKey === recordKey)
  /** 더 지난 세션(history[i], i ≥ 1)의 판정 — 그 세션이 한 줄로 본다 */
  const verdictAt = (i: number) => {
    const entry = entryAt(i)
    const line = entry && routineExerciseOfEntry(routine, entry, history[i].dayId)
    return entry && line ? judgeProgression({
      routine, routineExercise: line, sets: doneSets(entry), previous: pastRecords(sessions, history[i], recordKey, routine),
      compound, pain: hasPain(entry), mode: history[i].mode, plannedSets: judgesByRir(routine, line) ? entry.plannedSets : undefined, scale,
    }) : undefined
  }
  // 감량을 받아들였으면(그다음 세션 무게가 감량 무게 이하) 그 앞 기록은 프리필 최고 기록에서 뺀다 —
  // 안 빼면 감량한 다음 세션에 두 번 못 채운 무게가 '최근 3세션 최고'로 다시 채워진다 (v2.9 ⓪c)
  const accepted = !hints ? -1 : history.slice(1, RECENT_SESSIONS_FOR_PREFILL).findIndex((_, k) => {
    const v = verdictAt(k + 1)
    const next = entryAt(k) ? doneSets(entryAt(k)!) : []
    return v?.kind === 'down' && next.length > 0 && next.every((s) => (inverse ? s.weight >= v.to : s.weight <= v.to))
  })
  const recent = history.slice(0, accepted === -1 ? RECENT_SESSIONS_FOR_PREFILL : accepted + 1)

  const bestBySet: (SetRef | undefined)[] = []
  let best: SetRef | undefined

  for (const session of recent) {
    const entry = session.entries.find((e) => e.recordKey === recordKey)
    if (!entry) continue
    doneSets(entry).forEach((set, i) => {
      const ref = { weight: set.weight, reps: set.reps }
      bestBySet[i] = better(bestBySet[i], ref, inverse)
      best = better(best, ref, inverse)
    })
  }

  const lastEntry = history[0]?.entries.find((e) => e.recordKey === recordKey)
  const lastSets = lastEntry
    ? doneSets(lastEntry).map((s) => ({ weight: s.weight, reps: s.reps, ...(s.rir === undefined ? {} : { rir: s.rir }) }))
    : []

  const trail = painTrail(sessions, recordKey)
  const lastLine = history[0] && lastEntry && isWeeklyRoutine(routine) ? routineExerciseOfEntry(routine, lastEntry, history[0].dayId) : undefined
  const lastVerdict = !hints ? undefined : judgeProgression({
    routine,
    routineExercise,
    // doneAt까지 넘긴다 — 미달 안내의 쉰 시간을 잰다(판정은 무게·반복·RIR만 본다)
    sets: lastEntry ? doneSets(lastEntry) : [],
    // 회차는 이 종목(recordKey)의 완료 기록 수다 — 직전 세션 앞의 것들
    previous: history[0] ? pastRecords(sessions, history[0], recordKey, routine) : [],
    compound,
    pain: trail !== undefined,
    mode: history[0]?.mode,
    plannedSets: judgesByRir(routine, routineExercise) ? lastEntry?.plannedSets : undefined,
    scale,
    rxChanged: lastLine !== undefined && !sameRx(lastLine, routineExercise),
  })

  // WK5의 e1RM 출처는 가장 최근 "보통" 세션이다. 복귀·디로드 세션은 일부러 가볍게 한 무게라 e1RM이 낮게 나온다.
  // 보통 세션이 없으면 직전 세션을 그대로 쓴다 (sessionsForRecord 결과만 쓴다 — 새 조회 없음, R17)
  const source = history.find((s) => s.mode === 'normal') ?? history[0]
  const sourceEntry = source?.entries.find((e) => e.recordKey === recordKey)
  const weekShift = sourceEntry && source && day && !allowZeroWeight && !inverse
    ? weekShiftFor({
        routine,
        day,
        routineExercise,
        lastEntry: sourceEntry,
        lastSession: source,
        lastSets: sourceEntry === lastEntry ? lastSets : doneSets(sourceEntry).map((x) => ({ weight: x.weight, reps: x.reps, ...(x.rir === undefined ? {} : { rir: x.rir }) })),
        scale,
      })
    : undefined

  return {
    recordKey,
    bestBySet,
    best,
    lastSets,
    hasHistory: history.length > 0,
    startEstimate: startWeightEstimate({
      hasHistory: history.length > 0,
      bodyWeightKg,
      startWeightPctBW,
      scale,
    }),
    lastVerdict,
    lastPain: trail,
    weekShift,
    progression: lastVerdict?.kind === 'up' || lastVerdict?.kind === 'down' ? { from: lastVerdict.from, to: lastVerdict.to } : undefined,
  }
}

/**
 * WK5 적용 조건과 계산 (PLAN 8.2). 호출부가 기록 있음·맨몸 아님·역방향 아님을 먼저 걸러 준다.
 * 직전 Day가 지워졌거나 직전 줄을 못 찾으면 적용하지 않는다 — 처방이 바뀌었는지 모르기 때문이다.
 */
function weekShiftFor(args: {
  routine: RoutineTemplate
  day: RoutineDay
  routineExercise: RoutineExercise
  lastEntry: Session['entries'][number]
  lastSession: Session
  lastSets: SetRef[]
  scale: WeightScale
}): WeekShift | undefined {
  const { routine, day, routineExercise: to, lastEntry, lastSession, lastSets, scale } = args
  if (!isWeeklyRoutine(routine) || to.group === 'B' || to.cardio || to.openReps) return undefined
  const lastDay = findDayForRecord(routine, lastSession.dayId)
  const from = lastDay && routineExerciseOfEntry(routine, lastEntry, lastSession.dayId)
  if (!lastDay || !from || sameRx(from, to)) return undefined
  // RIR 보정 Epley: 기록한 RIR이 있으면 남긴 반복까지 센다. 없으면 끝까지 했다고 본다(가벼운 쪽)
  const estimates = lastSets
    .filter((s) => s.weight > 0 && s.reps + (s.rir ?? 0) <= WEEK_SHIFT_MAX_REPS)
    .map((s) => e1rm(s.weight, s.reps + (s.rir ?? 0)))
  if (estimates.length === 0) return undefined
  const estimate = Math.max(...estimates)
  const weight = weekShiftWeight(estimate, to.repMax + (to.targetRir?.max ?? 0), scale)
  if (weight === undefined) return undefined
  return {
    ...(lastDay.week === undefined ? {} : { fromWeek: lastDay.week }),
    ...(day.week === undefined ? {} : { toWeek: day.week }),
    from: rxOf(from),
    to: rxOf(to),
    e1rm: Math.round(estimate * 10) / 10,
    weight,
    reps: to.repMax,
  }
}

/**
 * 다음 무게 제안 (`judgeProgression`의 up·down만). 판정 규칙은 progression.ts 머리 표.
 */
export function computeProgression(args: {
  routine: RoutineTemplate
  routineExercise: RoutineExercise
  lastSets: SetRef[]
  /** 직전 세션 앞의 기록, 최근 것부터 — 회차를 센다 */
  previous: PastRecord[]
  lastPain?: boolean
  /** 종목별 무게 단위 (T9) + inverse 여부 (T8). 미지정 시 루틴 전역값 */
  scale?: WeightScale
}): { from: number; to: number | null } | undefined {
  const v = judgeProgression({
    routine: args.routine,
    routineExercise: args.routineExercise,
    sets: args.lastSets,
    previous: args.previous,
    pain: args.lastPain,
    scale: args.scale,
  })
  return v?.kind === 'up' || v?.kind === 'down' ? { from: v.from, to: v.to } : undefined
}

/**
 * 세트 인덱스에 넣을 기본값. 기록이 전혀 없으면 0kg × repMin.
 *
 * **디로드·복귀 모드에서는 증량 제안을 무시한다.**
 * 디로드 원칙은 "세트 −50%, 무게 유지"(§7)인데 progression.to를 쓰면 +2.5kg가 기본값이 된다.
 * 복귀 모드에서는 (이전 무게 +2.5) × 0.95가 되어 명세("이전 무게 −5%")와 다른 값이 나온다.
 * 두 모드 모두 "직전 무게를 기준으로 줄이는" 것이 목적이므로 증량과 섞일 수 없다.
 */
export function defaultSetFor(
  prefill: RecordPrefill,
  index: number,
  routineExercise: RoutineExercise,
  mode: SessionMode = 'normal',
): SetRecord {
  const ref = prefill.bestBySet[index] ?? prefill.best
  /*
    WK5: 주차형에서 처방이 바뀐 줄은 e1RM 무게·반복이 증량 제안보다 앞선다 — 증량 판정은 직전 처방 기준이라
    새 처방에는 맞지 않는다. 디로드·복귀는 그 위에 건다(이 무게가 base).
  */
  const shift = prefill.weekShift
  // 기록이 없을 때만 추정이 base가 된다 (CC13) — ref가 있으면 실측이 이긴다
  const base = shift?.weight ?? ref?.weight ?? prefill.startEstimate ?? 0
  // (B그룹 감각 저하 자동 복귀·회복 힌트는 자극 점수와 함께 v2.9 ⓪b에서 지웠다 — 사람 결정 2026-12-11)
  const weight = mode === 'normal' && !shift ? (prefill.progression?.to ?? base) : base
  // 증량을 채우면 반복은 상단까지만 — 10%를 넘는 1단위는 repMax + 2 이상에서 오므로 그 횟수를 새 무게에 그대로 두지 않는다 (v2.9 ⓪c)
  const raised = weight !== base && prefill.lastVerdict?.kind === 'up'
  const reps = shift?.reps ?? ref?.reps ?? routineExercise.repMin
  return {
    weight,
    reps: raised ? Math.min(reps, routineExercise.repMax) : reps,
    done: false,
  }
}
