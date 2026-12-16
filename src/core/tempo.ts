import { equipmentTags } from './exerciseFilters'
import { PER_REP_RANGE } from './restSettings'
import { isCompound, type Exercise, type RoutineExercise } from './types'

/**
 * 템포 자동 추천(#162 5차 3절, 휴식 자동 추천처럼). 반복수 카운트의 "1회 몇 초"를 종목마다 정한다.
 * 표기는 흔히 쓰는 4자리 — 내리기·아래 멈춤·올리기·위 멈춤 초(예: 3-1-1-0). 1회 길이는 네 자리의 합.
 * 근거: 한 회 0.5~8초 사이면 근비대 차이가 없다(Schoenfeld·Ogborn·Krieger 2015 메타분석) — 그래서 다치지 않게 내리는 구간을 통제하는 쪽으로 고른다.
 * 증량 판정은 템포를 바꾸지 않는다 — 같은 템포로 해야 지난번과 반복수를 비교할 수 있다.
 */
export const TEMPO_OVERRIDES_KEY = 'tempoOverrides'

export type TempoAdvice = { phases: [number, number, number, number]; perRepSec: number; reason: string }

const HEAVY_REP_MAX = 6
const HIGH_REP_MIN = 15

export function recommendTempo(exercise: Exercise | undefined, line: Pick<RoutineExercise, 'repMin' | 'repMax'> | undefined): TempoAdvice {
  const compound = isCompound(exercise)
  const barbell = equipmentTags(exercise?.catalog?.equipment).includes('바벨')
  let phases: TempoAdvice['phases']
  let reason: string
  if (compound && barbell && line && line.repMax <= HEAVY_REP_MAX) {
    phases = [2, 0, 1, 0]
    reason = '무거운 바벨 운동이라 내릴 때 2초, 올릴 때는 힘껏'
  } else if (compound) {
    phases = [3, 0, 1, 0]
    reason = '여러 관절 운동이라 내릴 때 3초로 버티고 올릴 때 1초'
  } else {
    phases = [3, 1, 1, 0]
    reason = '한 부위 운동이라 내릴 때 3초, 늘어난 자리에서 1초 멈춤'
  }
  // 15회 이상은 세트가 너무 길어지지 않게 내리기를 1초 줄인다(15회 × 5초 = 75초)
  if (line && line.repMin >= HIGH_REP_MIN && phases[0] > 2) {
    phases = [phases[0] - 1, phases[1], phases[2], phases[3]]
    reason += ' (15회 이상이라 1초 짧게)'
  }
  return { phases, perRepSec: clampTempo(phases.reduce((sum, sec) => sum + sec, 0)), reason }
}

export const tempoText = (phases: TempoAdvice['phases']) => phases.join('-')

/** 0.5초 단위 · 1~6초 */
export const clampTempo = (sec: number) => Math.min(PER_REP_RANGE.max, Math.max(PER_REP_RANGE.min, Math.round(sec / PER_REP_RANGE.step) * PER_REP_RANGE.step))

/** { [recordKey]: 1회 초 } — 없는 종목은 추천을 쓴다. 종목별 휴식 시간(restOverrides)처럼 기록과 함께 옮겨 간다 */
export type TempoOverrides = Record<string, number>

export function readTempoOverrides(value: unknown): TempoOverrides {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const out: TempoOverrides = {}
  for (const [key, sec] of Object.entries(value)) {
    if (typeof sec === 'number' && Number.isFinite(sec)) out[key] = clampTempo(sec)
  }
  return out
}

/** 자동(추천)이면 지우고, 직접이면 그 값으로 — 새 객체 */
export function withTempoOverride(overrides: TempoOverrides, recordKey: string, sec: number | null): TempoOverrides {
  const rest = { ...overrides }
  delete rest[recordKey]
  return sec === null ? rest : { ...rest, [recordKey]: clampTempo(sec) }
}
