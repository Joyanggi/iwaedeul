import { parseRecordKey } from './types'
import { hasPain } from './pain'
import type {
  Exercise,
  RoutineExercise,
  RoutineTemplate,
  Session,
  SessionEntry,
  SessionMode,
  SettingRow,
} from './types'
import { completedSessions, doneSets, e1rm, routineExerciseOfEntry } from './derive'
import { isWeeklyRoutine } from './weekly'
import type { SetRef } from './prefill' // 타입 전용 — prefill이 이 파일을 값으로 import하므로 순환 방지
import { isCompoundExercise } from './plans'
import {
  formatWeight,
  isInverseKey,
  nextWeightForProgression,
  round2,
  scaleFor,
  type WeightScale,
  type WeightScaleMap,
} from './weightScale'

/**
 * 증량·감량 제안 (v2.9 ⓪c, 사람 결정 2026-12-11 — DESIGN.md §7의 더블 프로그레션을 바꾼다).
 * 무게·횟수·RIR 같은 객관 기록만 본다. 종목(recordKey)별로, 그 종목의 지난 기록 회차에 따라 판정한다.
 * "단위"는 그 종목 기구 설정의 증량 단위(T9)다.
 *
 * | 구간 | 조건 | 제안 |
 * |---|---|---|
 * | 무게 찾기(첫 1~2회) | 보통 | 없음 |
 * | 〃 | 모든 작업 세트 ≥ repMax, 기록된 RIR 모두 ≥ 3 | 2단위(10% 이내로 자름) |
 * | 초보(12회째까지) | 1회 모든 세트 ≥ repMax | 1단위 (repMax+2 이상이면 2단위, 10% 이내) |
 * | 그 뒤 | 복합 1회 / 고립 2회 연속 모든 세트 ≥ repMax | 1단위 |
 * | 공통 | 1단위가 지금 무게의 10% 초과 | 증량 대신 횟수 쌓기 — 모든 세트 ≥ repMax + 2면 그때 1단위(0kg은 늘 횟수 쌓기). 단 다음 무게가 e1RM으로 본 repMin회 무게를 넘으면 횟수 쌓기 |
 * | 공통 | 1회, 작업 세트 절반 이상 < repMin | 같은 무게 유지 |
 * | 공통(무게 찾기 제외) | 2회 연속 위 조건 | 감량: repMin을 채운 가장 최근 무게, 없으면 약 −10% |
 * | 공통 | 마지막 세트 하나만 repMin보다 1회 모자람 | 미달로 세지 않음 |
 * | 저반복 | repMax ≤ 5 | 판정하지 않음 (고정 반복·좁은 범위 줄은 일반 규칙 — 모든 세트가 목표 횟수면 상단 도달) |
 *
 * 판정 대상은 그대로다: 일반 줄은 A그룹, 목표 RIR 줄은 core 빼고 전부. 통증이 있으면 제안하지 않는다(LL2).
 * 홈 배너·세션 요약·프리필이 같은 답을 말해야 하므로 규칙은 `judgeProgression` 한 곳에 둔다.
 * `catalog`를 넘기면 어시스티드 머신(inverseWeight)의 방향을 반대로 잡는다 (T8).
 */

// 판단값 — 근거 없음(사람 결정 2026-12-11). 바꾸면 제안 시점이 바뀐다
/** 그 종목 첫 몇 회를 무게 찾기로 보는가 */
export const WEIGHT_FINDING_RECORDS = 2
/** 그 종목 기록 몇 회째까지를 초보 구간으로 보는가 */
export const NOVICE_RECORDS = 12
/** 무게 찾기에서 2단위를 허락하는 RIR 하한 */
const FINDING_MIN_RIR = 3
/** 초보 구간에서 2단위를 허락하는 반복: repMax + 이 값 */
const NOVICE_DOUBLE_EXTRA_REPS = 2
/** 저반복 자동 제외: repMax가 이 값 이하 — 무거운 1~5회 세트는 잡음·의도된 실패가 많다 */
const LOW_REP_MAX = 5
/** 1단위가 10%를 넘는 가벼운 무게: 모든 세트가 repMax + 이 값이면 횟수가 충분히 쌓였다고 보고 1단위를 제안한다 */
const BIG_STEP_EXTRA_REPS = 2
// 근거 있는 값: 한 번에 올리는 폭은 지금 무게의 2~10%(ACSM 2009) — 위쪽 끝을 쓴다. 감량 폭도 같은 크기
const MAX_STEP_RATIO = 0.1
const DOWN_RATIO = 0.1
// 사람 결정(2026-12-11), 근거 Schoenfeld 2016(세트 사이 3분이 1분보다 근비대·근력이 컸다): 세트 사이 쉰 시간의 중앙값이 이보다 짧으면 휴식 안내를 붙인다
const SHORT_REST_SEC = 120

/** 설정 "증량·감량 제안" (v2.9 ⓪c, 기본 켬). 끄면 제안 문구·프리필 증감이 없고 지난 기록을 그대로 채운다 */
export const PROGRESSION_HINTS_KEY = 'progressionHints'
export const progressionHintsOn = (settings: SettingRow[]) => settings.find((row) => row.key === PROGRESSION_HINTS_KEY)?.value !== false

export interface ProgressionSuggestion {
  recordKey: string
  exerciseId: string
  from: number
  /**
   * 다음 무게. **`null`이면 사다리 최상단** — 조건은 충족했지만 스택에 다음 핀이 없다.
   * 조건 충족 자체가 사용자에게 필요한 정보이므로 목록에서 빼지 않고 이 상태로 알린다.
   */
  to: number | null
  /** 표시 무게가 클수록 쉬운 종목 (어시스티드) — 진전은 숫자가 줄어드는 것 (T8) */
  inverse?: boolean
  /** 감량 제안 (v2.9 ⓪c) */
  down?: true
}

/** 이 종목의 지난 기록 한 회 (판정하는 세션보다 앞, 최근 것부터) */
export interface PastRecord {
  sets: SetRef[]
  mode: SessionMode
  /** 주차형: 그 기록을 한 줄(그 Day의 처방). 처방이 다른 기록은 감량의 '연속'으로 세지 않는다 */
  rx?: RoutineExercise
}

/** 처방(반복 범위·목표 RIR)이 같은가 — 주차형에서 같은 기록 라인이라도 주차마다 다를 수 있다 */
export const sameRx = (a: RoutineExercise, b: RoutineExercise) =>
  a.repMin === b.repMin && a.repMax === b.repMax && a.targetRir?.min === b.targetRir?.min && a.targetRir?.max === b.targetRir?.max

/** 증량하지 않는 이유. 판정 순서(위에서 처음 걸리는 것)가 곧 우선순위다. */
export type HoldReason =
  | { kind: 'mode' } // RIR 줄: 디로드·복귀 세션 (옛 'adaptation'의 루틴 적응 기간은 v2.9 ⓪c에서 지웠다)
  | { kind: 'rir'; minimum: number; maximum?: number }
  | { kind: 'mixed-weight' }
  | { kind: 'pain' } // 통증 있음 (LL2)
  | { kind: 'reps'; reached: number; total: number; repMax: number } // 상단 도달 세트 수 / 수행 세트 수
  | { kind: 'sets'; done: number; planned: number; mode: SessionMode } // 전 세트 상단, 세트 부족
  | { kind: 'finding'; record: number } // 무게 찾기 구간 (그 종목 n회째)
  | { kind: 'confirm'; reps: number[] } // 고립 종목, 초보 구간 뒤 — 한 번 더 채우면 제안
  /** 1단위가 지금 무게의 10% 초과 — 횟수 먼저. tooFar: 횟수는 쌓였지만 다음 무게에서 repMin회가 안 나올 만큼 멀다 */
  | { kind: 'reps-first'; reps: number[]; from: number; to: number; tooFar?: true }
  /** 작업 세트 절반 이상이 repMin 미만 (1회) — 같은 무게로 회차별 목표 min(지난 횟수 + 1, repMax). 쉰 시간이 짧았으면 shortRest */
  | { kind: 'short'; reps: number[]; repMin: number; targets: number[]; shortRest?: true }

/** 증량 근거 — 문구가 고른다 */
export type UpBasis = 'finding' | 'novice' | 'compound' | 'isolation'

export type ProgressionVerdict =
  /** to=null → 스택 최대. bigStep → 1단위가 10%를 넘지만 횟수가 충분히 쌓여(repMax + 2) 제안한다 */
  | { kind: 'up'; from: number; to: number | null; basis?: UpBasis; steps?: 1 | 2; reps?: number[]; bigStep?: true }
  | { kind: 'down'; from: number; to: number; repMin: number }
  | { kind: 'hold'; from: number; reason: HoldReason }

/**
 * 이 줄을 목표 RIR로 판정하는가 (PLAN v2.7 5.3). 일반 루틴에서 `targetRir`을 정한 줄이다 — B그룹도 판정하고,
 * RIR 범위·세트 무게·디로드·복귀 세션을 보며, 프리필이 무게를 바꾸지 않는다. 주차형은 v2.6 규칙(WK5)을 따른다.
 */
export function judgesByRir(routine: RoutineTemplate, line: RoutineExercise): boolean {
  return line.targetRir !== undefined && !isWeeklyRoutine(routine)
}


const topWeight = (sets: SetRef[]) => Math.max(...sets.map((s) => s.weight))
const allReach = (sets: SetRef[], reps: number) => sets.length > 0 && sets.every((s) => s.reps >= reps)

/** 세트 사이 쉰 시간(doneAt 간격)의 중앙값이 SHORT_REST_SEC 미만인가. 간격을 하나도 못 재면 false */
export function restWasShort(sets: { doneAt?: string }[]): boolean {
  const gaps = sets.slice(1).flatMap((s, i) => {
    const prev = sets[i].doneAt
    const gap = s.doneAt && prev ? (Date.parse(s.doneAt) - Date.parse(prev)) / 1000 : NaN
    return Number.isFinite(gap) && gap >= 0 ? [gap] : []
  }).sort((a, b) => a - b)
  if (gaps.length === 0) return false
  const mid = gaps.length >> 1
  const median = gaps.length % 2 ? gaps[mid] : (gaps[mid - 1] + gaps[mid]) / 2
  return median < SHORT_REST_SEC
}

/** 작업 세트 절반 이상이 repMin 미만인가. 마지막 세트 하나가 repMin보다 1회 모자란 것은 세지 않는다 */
export function missedRepMin(sets: SetRef[], repMin: number): boolean {
  const misses = sets.filter((s, i) => s.reps < repMin && !(i === sets.length - 1 && s.reps === repMin - 1)).length
  return sets.length > 0 && misses * 2 >= sets.length
}

const withinStep = (from: number, to: number) => Math.abs(to - from) <= from * MAX_STEP_RATIO + 1e-9

/** 감량 무게: repMin을 채운 가장 최근의 더 쉬운 무게, 없으면 약 −10%를 단위로 반올림(최소 1단위). 더 쉬운 무게가 없으면 undefined */
function downWeight(from: number, previous: PastRecord[], repMin: number, scale: WeightScale): number | undefined {
  const easier = (w: number) => (scale.inverse ? w > from : w < from)
  const met = previous.find((r) => r.sets.length > 0 && easier(topWeight(r.sets)) && !missedRepMin(r.sets, repMin))
  if (met) return topWeight(met.sets)
  const target = from * (scale.inverse ? 1 + DOWN_RATIO : 1 - DOWN_RATIO)
  if (scale.ladder?.length) {
    const pins = scale.ladder.filter(easier)
    if (pins.length === 0) return undefined
    return pins.reduce((best, pin) => (Math.abs(pin - target) < Math.abs(best - target) ? pin : best))
  }
  if (scale.step <= 0) return undefined
  const rounded = round2(Math.round(target / scale.step) * scale.step)
  const to = easier(rounded) ? rounded : round2(from + (scale.inverse ? scale.step : -scale.step))
  return to > 0 || scale.inverse ? to : undefined
}

/**
 * 증량·감량 판정의 **유일한 초크포인트.** progressionSuggestions·computeProgression·buildPrefill이
 * 모두 이 함수를 거친다 — 규칙을 다른 곳에 복제하지 않는다 (소스 스캔이 잠근다).
 *
 * 순서: 0 판정 대상 아님·저반복 → 1 통증 → 2 반복 미달(무게 찾기 → 미달 1회 유지·2회 감량 → 상단 미달)
 * → 3 세트 부족 → 4 RIR 줄 조건 → 5 구간별 증량 → 6 10% 상한(repMax + 2면 1단위).
 * 0이 통증보다 앞이다 — 세트가 없으면 보류할 무게(`from`)가 없다 (LL2).
 * 반복 미달을 세트 부족보다 먼저 본다: 반복이 모자라면 세트를 채워도 증량이 안 되므로 "세트 부족"은 틀린 처방이다.
 */
export function judgeProgression(args: {
  routine: RoutineTemplate
  routineExercise: RoutineExercise
  sets: (SetRef & { doneAt?: string })[] // doneSets 결과 (워밍업 제외). doneAt은 쉰 시간 안내에만 쓴다
  /** 이 종목의 지난 기록, 판정 세션 바로 앞 것부터. 길이 + 1이 판정 세션의 회차다 */
  previous: PastRecord[]
  /** 복합 운동인가 — 없으면 줄의 종목으로 `isCompoundExercise` */
  compound?: boolean
  pain?: boolean
  mode?: SessionMode
  scale?: WeightScale
  plannedSets?: number
  /** 주차 루틴: 직전 기록이 지금 줄과 다른 처방(다른 주차)으로 한 것이면 그 repMin 미달은 감량 근거가 아니다 */
  rxChanged?: boolean
}): ProgressionVerdict | undefined {
  const { routine, routineExercise, sets, previous } = args
  const { repMin, repMax } = routineExercise
  const rir = judgesByRir(routine, routineExercise)
  if (sets.length === 0 || (rir ? routineExercise.group === 'core' : routineExercise.group !== 'A')) return undefined
  if (repMax <= LOW_REP_MAX) return undefined

  const from = topWeight(sets)
  if (args.pain) {
    return { kind: 'hold', from, reason: { kind: 'pain' } }
  }
  const record = previous.length + 1
  const finding = record <= WEIGHT_FINDING_RECORDS
  const reps = sets.map((s) => s.reps)
  const mode = args.mode ?? 'normal'
  const scale = args.scale ?? { step: routine.rules.weightIncrementKg }
  if (!allReach(sets, repMax)) {
    if (finding) return { kind: 'hold', from, reason: { kind: 'finding', record } }
    if (mode === 'normal' && missedRepMin(sets, repMin)) {
      const last = previous[0]
      // 연속 = 직전 기록도 같은 무게·같은 처방의 보통 세션에서 미달. 감량한 무게에서 처음 미달하면 다시 감량하지 않는다
      const twice = !args.rxChanged && last !== undefined && last.mode === 'normal' && missedRepMin(last.sets, repMin)
        && topWeight(last.sets) === from && (last.rx === undefined || sameRx(last.rx, routineExercise))
      const to = twice ? downWeight(from, previous, repMin, scale) : undefined
      if (to !== undefined) return { kind: 'down', from, to, repMin }
      const targets = reps.map((r) => Math.min(r + 1, repMax))
      return { kind: 'hold', from, reason: { kind: 'short', reps, repMin, targets, ...(restWasShort(sets) ? { shortRest: true as const } : {}) } }
    }
    const reached = sets.filter((s) => s.reps >= repMax).length
    return { kind: 'hold', from, reason: { kind: 'reps', reached, total: sets.length, repMax } }
  }
  // 기준은 루틴 정의값(routineExercise.sets) — 디로드로 줄어든 세트 수가 아니다.
  const planned = args.plannedSets ?? routineExercise.sets
  if (sets.length < planned) {
    return { kind: 'hold', from, reason: { kind: 'sets', done: sets.length, planned, mode } }
  }
  if (rir && routineExercise.targetRir) {
    if (mode === 'deload' || mode === 'return') {
      return { kind: 'hold', from, reason: { kind: 'mode' } }
    }
    const minimum = routineExercise.targetRir.min
    // 상한 10은 "이상"이다 — 문구가 "RIR 3 이상"으로 옛 하체 A와 같다
    const maximum = routineExercise.targetRir.max === 10 ? undefined : routineExercise.targetRir.max
    if (sets.some((s) => s.rir === undefined || s.rir < minimum || (maximum !== undefined && s.rir > maximum))) {
      return { kind: 'hold', from, reason: { kind: 'rir', minimum, maximum } }
    }
    if (sets.some((s) => s.weight !== from)) return { kind: 'hold', from, reason: { kind: 'mixed-weight' } }
  }

  let basis: UpBasis
  let steps: 1 | 2 = 1
  /** 문구에 보일 반복 — 고립은 "지난 두 번 모두"라 두 세션 중 작은 쪽 */
  let shown = reps
  if (finding) {
    if (!sets.every((s) => s.rir !== undefined && s.rir >= FINDING_MIN_RIR)) return { kind: 'hold', from, reason: { kind: 'finding', record } }
    basis = 'finding'
    steps = 2
  } else if (record <= NOVICE_RECORDS) {
    basis = 'novice'
    if (allReach(sets, repMax + NOVICE_DOUBLE_EXTRA_REPS)) steps = 2
  } else if (args.compound ?? isCompoundExercise(routineExercise.exerciseId)) {
    basis = 'compound'
  } else {
    const last = previous[0]
    if (!(last && last.mode === 'normal' && allReach(last.sets, repMax) && topWeight(last.sets) === from)) {
      return { kind: 'hold', from, reason: { kind: 'confirm', reps } }
    }
    basis = 'isolation'
    shown = reps.map((r, i) => Math.min(r, last.sets[i]?.reps ?? r))
  }
  const one = nextWeightForProgression(from, scale)
  if (one === null) return { kind: 'up', from, to: null, basis, steps: 1, reps: shown }
  if (!withinStep(from, one)) {
    // 10% 상한이 증량을 영영 막지 않게: 횟수가 repMax + 2까지 쌓이면 1단위. 0kg은 늘 횟수 쌓기(지휘자 결정)
    if (from !== 0 && allReach(sets, repMax + BIG_STEP_EXTRA_REPS)) {
      // 다음 무게에서도 목표 하단(repMin)회가 나오게: 가장 약한 세트의 e1RM(Epley)으로 repMin회 무게를 넘지 않을 때만.
      // 역방향(보조)은 숫자가 클수록 쉬워 e1RM이 맞지 않아 보지 않는다
      const reachable = Math.min(...sets.map((s) => e1rm(s.weight, s.reps))) / (1 + repMin / 30)
      if (scale.inverse || one <= reachable + 1e-9) return { kind: 'up', from, to: one, basis, steps: 1, reps: shown, bigStep: true }
      return { kind: 'hold', from, reason: { kind: 'reps-first', reps, from, to: one, tooFar: true } }
    }
    return { kind: 'hold', from, reason: { kind: 'reps-first', reps, from, to: one } }
  }
  const two = steps === 2 ? nextWeightForProgression(one, scale) : null
  if (two !== null && withinStep(from, two)) return { kind: 'up', from, to: two, basis, steps: 2, reps: shown }
  return { kind: 'up', from, to: one, basis, steps: 1, reps: shown }
}

const MODE_SUFFIX: Record<SessionMode, string> = {
  normal: '',
  return: ' · 복귀 세션',
  deload: ' · 디로드 세션',
}

/** "12회씩" — 세트마다 같으면 한 숫자, 다르면 회차별 */
const repsText = (reps: number[]) => (reps.every((r) => r === reps[0]) ? `${reps[0]}회씩` : `${reps.join('·')}회`)
const kgText = (weight: number, inverse: boolean) => `${inverse ? '보조 ' : ''}${formatWeight(weight)}kg`

/**
 * 보류 사유 문구 — 화면이 쓰는 문구는 여기 한 곳에만 둔다.
 * 새 문구(v2.9 ⓪c)는 근거 기록 + 제안 + 선택권으로 쓰고 "실패"·"~해야"를 쓰지 않는다(사람 결정 2026-12-11).
 */
export function holdReasonText(reason: HoldReason, inverse = false): string {
  switch (reason.kind) {
    case 'finding':
      return `무게를 찾는 중이에요 · 이 종목 ${reason.record}회째`
    case 'confirm':
      return `지난번 모든 세트 ${repsText(reason.reps)} 했어요. 한 번 더 채우면 증량을 제안할게요`
    case 'reps-first':
      if (reason.tooFar) return `지난번 모든 세트 ${repsText(reason.reps)} 했어요. 다음 무게(${kgText(reason.to, inverse)})와 차이가 커서, 지금 무게로 횟수를 더 쌓아 보세요`
      // 0kg은 10%가 0이라 늘 여기 온다 — "지금 무게의 10%"는 말이 안 되니 무게만 말한다
      return `지난번 모든 세트 ${repsText(reason.reps)} 했어요. ${reason.from === 0 ? '지금 무게가 0kg이라' : `한 단계(${kgText(reason.to, inverse)})는 지금 무게의 10%가 넘어서`}, 횟수를 1~2회 더 쌓아 보세요`
    case 'short':
      return `지난번 ${reason.reps.join('·')}회 → 다음엔 ${reason.targets.join('·')}회 목표. 같은 무게로 해볼까요?${reason.shortRest ? ' 쉬는 시간을 2~3분으로 늘리면 횟수가 더 나와요' : ''}`
    case 'mode':
      return '보통 세션에서 증량 검토'
    case 'rir':
      return `모든 작업 세트에 RIR ${reason.maximum === undefined ? `${reason.minimum} 이상` : `${reason.minimum}~${reason.maximum}`} 기록 필요`
    case 'mixed-weight':
      return '계획 세트의 중량을 맞춰 증량 조건 확인'
    case 'pain':
      return '통증 있음'
    case 'reps':
      return `반복 상단(${reason.repMax}회) 미달 — ${reason.total}세트 중 ${reason.reached}세트 도달`
    case 'sets':
      return `반복 상단 도달 · 계획 ${reason.planned}세트 중 ${reason.done}세트${MODE_SUFFIX[reason.mode]} — ${reason.planned}세트로는 아직 시험 안 됨`
  }
}

/** 증량·감량 제안 문구 (up·down). 보류는 `holdReasonText` */
export function suggestionText(verdict: Exclude<ProgressionVerdict, { kind: 'hold' }>, inverse = false): string {
  if (verdict.kind === 'down') {
    return `두 번 연속 ${verdict.repMin}회에 못 미쳤어요. ${kgText(verdict.to, inverse)}으로 횟수를 다시 쌓아볼까요?`
  }
  const { to, basis, steps, reps, bigStep } = verdict
  const record = reps === undefined ? '조건을 채웠어요.'
    : basis === 'isolation' ? `지난 두 번 모두 ${repsText(reps)} 했어요.`
    : basis === 'finding' ? `지난번 모든 세트 ${repsText(reps)}, 남은 힘도 ${FINDING_MIN_RIR}회 이상이었어요.`
    : `지난번 모든 세트 ${repsText(reps)} 했어요.`
  if (to === null) return `${record} ${inverse ? '다음엔 보조 없이 해볼까요?' : '기구의 가장 무거운 무게라, 횟수를 1~2회 더 쌓아 보세요'}`
  // 역방향은 보조를 줄이는 게 진전이다 — "올려"가 더 작은 보조 숫자 옆에 오지 않게
  const verb = inverse ? '줄여' : '올려'
  return `${record} ${bigStep ? `횟수가 충분히 쌓여서, 한 단계 ${verb} ` : steps === 2 ? `두 단계 ${verb} ` : '다음엔 '}${kgText(to, inverse)} 해볼까요?`
}

/** 판정 하나의 화면 문구 */
export function verdictText(verdict: ProgressionVerdict, inverse = false): string {
  return verdict.kind === 'hold' ? holdReasonText(verdict.reason, inverse) : suggestionText(verdict, inverse)
}

/** 다음 세션 카드 칩 문구. 세트 부족(`sets`)일 때만 말한다 — 그 외 사유·증량은 undefined */
export function lastHoldChipText(verdict: ProgressionVerdict | undefined): string | undefined {
  if (verdict?.kind !== 'hold' || verdict.reason.kind !== 'sets') return undefined
  const { done, planned, mode } = verdict.reason
  return `지난번 상단 도달 · 계획 ${planned}세트 중 ${done}세트 완료${MODE_SUFFIX[mode]} — 오늘 ${planned}세트 모두 완료하면 증량 판정`
}

/**
 * 복귀·디로드 세션 카드 칩 (GG2). 완료 작업 세트(`doneSets`)가 계획보다 적을 때만 말한다.
 * 세는 기준이 `judgeProgression`의 `sets`와 같다 — 행 수를 세지 않는다.
 * 대체 종목은 호출부가 `routineExerciseOfEntry` 결과(원 종목)를 넘긴다.
 */
export function modeSetNotice(
  mode: SessionMode,
  routineExercise: RoutineExercise,
  entry: SessionEntry,
): string | undefined {
  if (mode === 'normal' || routineExercise.group !== 'A') return undefined
  const done = doneSets(entry).length
  if (done >= routineExercise.sets) return undefined
  return `${MODE_SUFFIX[mode].slice(3)} · 계획 ${routineExercise.sets}세트 중 ${done}세트 완료 — 증량 판정은 계획 세트를 모두 완료한 세션에서`
}

/** 이 종목의 지난 기록 — `session`보다 앞선 완료 세션에서 작업 세트가 있는 것, 최근 것부터 */
export function pastRecords(sessions: Session[], session: Pick<Session, 'id' | 'date' | 'startedAt'>, recordKey: string, routine?: RoutineTemplate): PastRecord[] {
  const weekly = routine !== undefined && isWeeklyRoutine(routine)
  const before = (s: Session) => s.id !== session.id && (s.date < session.date || (s.date === session.date && s.startedAt < session.startedAt))
  return completedSessions(sessions).filter(before).flatMap((s) => {
    const entry = s.entries.find((e) => e.recordKey === recordKey)
    const sets = entry ? doneSets(entry) : []
    const rx = weekly && entry ? routineExerciseOfEntry(routine, entry, s.dayId) : undefined
    return sets.length > 0 ? [{ sets, mode: s.mode, ...(rx ? { rx } : {}) }] : []
  })
}

/** 세션의 판정 대상 entry별 판정 (up/down/hold). 요약·홈 배너가 쓴다. 판정 대상 아닌 entry는 없다. `sessions`는 회차를 세는 기록 전체다 */
export function progressionVerdicts(
  session: Session,
  routine: RoutineTemplate,
  sessions: Session[],
  scales?: WeightScaleMap,
  catalog?: Map<string, Exercise>,
): Map<string, ProgressionVerdict> {
  const out = new Map<string, ProgressionVerdict>()
  for (const entry of session.entries) {
    // 대체 수행도 원 종목의 그룹·목표 반복수로 판정한다 (T8)
    const routineExercise = routineExerciseOfEntry(routine, entry, session.dayId)
    if (!routineExercise) continue
    // 해석은 weightScale.isInverseKey 한 곳에 모여 있다 (T8 §2a)
    const inverse = catalog ? isInverseKey(catalog, entry.recordKey) : false
    const verdict = judgeProgression({
      routine,
      routineExercise,
      sets: doneSets(entry),
      previous: pastRecords(sessions, session, entry.recordKey, routine),
      compound: isCompoundExercise(parseRecordKey(entry.recordKey).exerciseId),
      pain: hasPain(entry),
      mode: session.mode,
      plannedSets: judgesByRir(routine, routineExercise) ? entry.plannedSets : undefined,
      scale: { ...scaleFor(scales, entry.recordKey, routine.rules.weightIncrementKg), inverse },
    })
    if (verdict) out.set(entry.recordKey, verdict)
  }
  return out
}

/** 홈 배너용 — 증량·감량 제안이 있는 종목 (보류는 빠진다) */
export function progressionSuggestions(
  session: Session,
  routine: RoutineTemplate,
  sessions: Session[],
  scales?: WeightScaleMap,
  catalog?: Map<string, Exercise>,
): ProgressionSuggestion[] {
  const out: ProgressionSuggestion[] = []
  for (const [recordKey, v] of progressionVerdicts(session, routine, sessions, scales, catalog)) {
    if (v.kind === 'hold') continue
    out.push({
      recordKey,
      exerciseId: parseRecordKey(recordKey).exerciseId,
      from: v.from,
      to: v.to,
      inverse: catalog ? isInverseKey(catalog, recordKey) : false,
      ...(v.kind === 'down' ? { down: true as const } : {}),
    })
  }
  return out
}
