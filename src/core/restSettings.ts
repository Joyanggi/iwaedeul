/**
 * 휴식 타이머 설정(#162 4차, 애슬로직 휴식 타이머 시트).
 * 타이머 켜기·종료 알림은 기기 설정(알림 권한이 기기마다 다르다), 종목별 직접 정한 휴식 시간은 기록과 함께 옮겨 간다.
 */
export const REST_TIMER_KEY = 'restTimer'
export const REST_ALERTS_KEY = 'restAlerts'
/** { [recordKey]: 초 } — 없는 종목은 권장(루틴 줄의 restSec)을 쓴다 */
export const REST_OVERRIDES_KEY = 'restOverrides'
export const REP_COUNTER_KEY = 'repCounter'

export const REST_STEP_SEC = 5
export const REST_MIN_SEC = 10
export const REST_MAX_SEC = 3600

export type RestOverrides = Record<string, number>

export function readRestOverrides(value: unknown): RestOverrides {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const out: RestOverrides = {}
  for (const [key, seconds] of Object.entries(value)) {
    if (typeof seconds === 'number' && Number.isFinite(seconds)) out[key] = clampRest(seconds)
  }
  return out
}

export const clampRest = (seconds: number) => Math.min(REST_MAX_SEC, Math.max(REST_MIN_SEC, Math.round(seconds / REST_STEP_SEC) * REST_STEP_SEC))

/** 이 종목의 휴식 길이: 직접 정한 값 → 권장(루틴 줄) → 90초 */
export const restSecondsFor = (overrides: RestOverrides, recordKey: string, recommended: number | undefined) =>
  overrides[recordKey] ?? recommended ?? 90

/** 자동(권장)이면 지우고, 직접이면 그 값으로 — 새 객체 */
export function withRestOverride(overrides: RestOverrides, recordKey: string, seconds: number | null): RestOverrides {
  const rest = { ...overrides }
  delete rest[recordKey]
  return seconds === null ? rest : { ...rest, [recordKey]: clampRest(seconds) }
}

/** 쉬는(또는 멈춘) 휴식의 길이를 total로 바꾼 뒤 남은 초 — 이미 쉰 시간(전체 길이 − 남은 초)은 빼고, 적어도 1초. shown: 지금 휴식의 전체 길이(없던 옛 휴식이면 남은 초) */
export const retimedLeft = (left: number, shown: number | undefined, total: number) =>
  Math.max(1, total - Math.max(0, (shown ?? left) - left))

/**
 * 반복수 카운트(템포 가이드): 한 회 길이·준비 시간·목소리로 세기(끄면 틱·진동만, #162 5차 4절) — 기기 설정.
 * 5절: 끝나면 자동으로 기록(기본 켬 — 세는 동안 손이 바벨·덤벨에 있어 누르기 어렵고, 끝까지 셌으면 거의 다 채운 것이다. 틀렸으면 체크를 풀거나 횟수를 고치면 된다)·기록하면 휴식 시작(기본 켬)
 */
export type RepCounterSetup = { perRepSec: number; prepSec: number; voice: boolean; autoRecord: boolean; restAfterRecord: boolean }
export const REP_COUNTER_DEFAULT: RepCounterSetup = { perRepSec: 2.5, prepSec: 3, voice: true, autoRecord: true, restAfterRecord: true }
export const PER_REP_RANGE = { min: 1, max: 6, step: 0.5 } as const
export const PREP_RANGE = { min: 0, max: 10, step: 1 } as const

const inRange = (value: unknown, range: { min: number; max: number }, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(range.max, Math.max(range.min, value)) : fallback

const flag = (value: unknown, fallback: boolean) => typeof value === 'boolean' ? value : fallback

export function readRepCounter(value: unknown): RepCounterSetup {
  const raw = value && typeof value === 'object' ? value as Partial<RepCounterSetup> : {}
  return {
    perRepSec: inRange(raw.perRepSec, PER_REP_RANGE, REP_COUNTER_DEFAULT.perRepSec), prepSec: inRange(raw.prepSec, PREP_RANGE, REP_COUNTER_DEFAULT.prepSec),
    voice: flag(raw.voice, REP_COUNTER_DEFAULT.voice), autoRecord: flag(raw.autoRecord, REP_COUNTER_DEFAULT.autoRecord),
    restAfterRecord: flag(raw.restAfterRecord, REP_COUNTER_DEFAULT.restAfterRecord),
  }
}

/**
 * 반복수 카운트 시계: 시작부터 흐른 ms → 지금 단계.
 * prep: 남은 준비 초(3·2·1) · rep: 지금 세는 회(1부터)와 그 회 안 진행(0~1), 박자(1~4 — 한 회를 넷으로 똑같이 나눈 칸, 애슬로직 템포 점 4개) · done
 */
export const BEATS_PER_REP = 4
export type RepPhase = { kind: 'prep'; left: number } | { kind: 'rep'; count: number; fraction: number; beat: number } | { kind: 'done' }

export function repPhaseAt(elapsedMs: number, reps: number, setup: Pick<RepCounterSetup, 'perRepSec' | 'prepSec'>): RepPhase {
  const prepMs = setup.prepSec * 1000
  if (elapsedMs < prepMs) return { kind: 'prep', left: Math.ceil((prepMs - elapsedMs) / 1000) }
  const perMs = setup.perRepSec * 1000
  const inReps = elapsedMs - prepMs
  const index = Math.floor(inReps / perMs)
  if (index >= reps) return { kind: 'done' }
  const fraction = (inReps - index * perMs) / perMs
  return { kind: 'rep', count: index + 1, fraction, beat: Math.min(BEATS_PER_REP, Math.floor(fraction * BEATS_PER_REP) + 1) }
}

/** 지금까지 끝까지 센 회(#162 5차 5절 '세트 기록'): 준비 중 0, 세는 중이면 지금 회는 아직 안 끝나 빼고, 끝이면 전부 */
export const countedReps = (phase: RepPhase, reps: number) => phase.kind === 'prep' ? 0 : phase.kind === 'rep' ? phase.count - 1 : reps

/** 버튼 없이 바로 기록할 때: 자동 기록이 켜 있고 설정한 회를 다 셌다 */
export const autoRecordsNow = (phase: RepPhase, setup: Pick<RepCounterSetup, 'autoRecord'>) => setup.autoRecord && phase.kind === 'done'
