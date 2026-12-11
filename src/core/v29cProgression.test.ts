import { describe, expect, it } from 'vitest'
import {
  holdReasonText,
  judgeProgression,
  progressionHintsOn,
  progressionVerdicts,
  PROGRESSION_HINTS_KEY,
  restWasShort,
  missedRepMin,
  NOVICE_RECORDS,
  pastRecords,
  suggestionText,
  verdictText,
  WEIGHT_FINDING_RECORDS,
  type HoldReason,
  type PastRecord,
  type ProgressionVerdict,
} from './progression'
import { BUNDLED_EXERCISES } from './seed'
import { isCompound } from './types'
import { routineExerciseOfEntry } from './derive'
import { buildPrefill, defaultSetFor } from './prefill'
import { buildSession } from './sessionFactory'
import { stripComments } from './sourceScan'
import { completedSession, maturedHistory, ROUTINE } from './testFixtures'
import type { RoutineExercise, SessionMode } from './types'
import type { WeightScale } from './weightScale'

/** v2.9 ⓪c 증량·감량 제안 규칙표 — 행마다 경계를 같이 본다 (progression.ts 머리 주석의 표) */

const line = (o: Partial<RoutineExercise> = {}): RoutineExercise => ({
  exerciseId: 'v29c-unknown', muscle: '가슴', group: 'A', sets: 3, repMin: 8, repMax: 12, restSec: 90,
  plannedOrder: 0, optional: false, note: '', ...o,
})
const S = (weight: number, reps: number[], rir?: number) => reps.map((r) => ({ weight, reps: r, ...(rir === undefined ? {} : { rir }) }))
const P = (n: number, sets = S(60, [12, 12, 12]), mode: SessionMode = 'normal'): PastRecord[] => Array.from({ length: n }, () => ({ sets, mode }))
const STEP: WeightScale = { step: 2.5 }
type Extra = Partial<Parameters<typeof judgeProgression>[0]>
const judge = (sets: ReturnType<typeof S>, previous: PastRecord[], extra: Extra = {}) =>
  judgeProgression({ routine: ROUTINE, routineExercise: line(), sets, previous, compound: true, scale: STEP, ...extra })
const MATURE = P(NOVICE_RECORDS) // 13회째 판정

describe('무게 찾기 (첫 1~2회)', () => {
  it(`회차 = 지난 기록 수 + 1, ${WEIGHT_FINDING_RECORDS}회째까지가 무게 찾기다`, () => {
    expect(judge(S(60, [12, 12, 12]), [])).toEqual({ kind: 'hold', from: 60, reason: { kind: 'finding', record: 1 } })
    expect(judge(S(60, [12, 12, 12]), P(1))).toEqual({ kind: 'hold', from: 60, reason: { kind: 'finding', record: 2 } })
    expect(judge(S(60, [12, 12, 12]), P(2))).toMatchObject({ kind: 'up', basis: 'novice' })
  })
  it('보통(RIR 기록 없음·RIR 2)이면 제안이 없다 — 모든 세트 RIR ≥ 3이어야 2단위', () => {
    expect(judge(S(60, [12, 12, 12]), [])).toMatchObject({ kind: 'hold', reason: { kind: 'finding' } })
    expect(judge([...S(60, [12, 12], 3), ...S(60, [12], 2)], [])).toMatchObject({ kind: 'hold', reason: { kind: 'finding' } })
    expect(judge([...S(60, [12, 12], 3), ...S(60, [12])], P(1))).toMatchObject({ kind: 'hold', reason: { kind: 'finding', record: 2 } })
    expect(judge(S(60, [12, 12, 12], 3), [])).toEqual({ kind: 'up', from: 60, to: 65, basis: 'finding', steps: 2, reps: [12, 12, 12] })
  })
  it('반복이 repMax에 못 미치면 몇 번이어도 무게 찾기(감량 없음)', () => {
    expect(judge(S(60, [12, 12, 11], 4), [])).toMatchObject({ kind: 'hold', reason: { kind: 'finding', record: 1 } })
    expect(judge(S(60, [5, 5, 5]), P(1, S(60, [5, 5, 5])))).toMatchObject({ kind: 'hold', reason: { kind: 'finding', record: 2 } })
  })
  it('2단위가 10%를 넘으면 1단위로 자른다 — 25kg: 30은 20%, 27.5는 정확히 10%라 허락', () => {
    expect(judge(S(25, [12, 12, 12], 3), [])).toMatchObject({ kind: 'up', to: 27.5, steps: 1 })
    expect(judge(S(50, [12, 12, 12], 3), [])).toMatchObject({ kind: 'up', to: 55, steps: 2 }) // 55는 정확히 10%
  })
  it('세트 부족 보류는 그대로다(무게 찾기여도)', () => {
    expect(judge(S(60, [12, 12], 3), [])).toMatchObject({ kind: 'hold', reason: { kind: 'sets', done: 2, planned: 3 } })
  })
})

describe(`초보 (기록 ${NOVICE_RECORDS}회째까지)`, () => {
  it('1회 모든 세트 ≥ repMax면 1단위 — 3회째와 12회째', () => {
    expect(judge(S(60, [12, 12, 12]), P(2))).toEqual({ kind: 'up', from: 60, to: 62.5, basis: 'novice', steps: 1, reps: [12, 12, 12] })
    expect(judge(S(60, [12, 12, 12]), P(NOVICE_RECORDS - 1))).toMatchObject({ kind: 'up', to: 62.5, basis: 'novice' })
  })
  it('13회째는 초보가 아니다(고립은 2회 연속을 본다)', () => {
    const prev = P(NOVICE_RECORDS, S(57.5, [12, 12, 12]))
    expect(judge(S(60, [12, 12, 12]), prev, { compound: false })).toMatchObject({ kind: 'hold', reason: { kind: 'confirm' } })
    expect(judge(S(60, [12, 12, 12]), P(NOVICE_RECORDS - 1, S(57.5, [12, 12, 12])), { compound: false })).toMatchObject({ kind: 'up', basis: 'novice' })
  })
  it('모든 세트 ≥ repMax + 2면 2단위, 하나라도 repMax + 1이면 1단위', () => {
    expect(judge(S(60, [14, 14, 14]), P(2))).toMatchObject({ kind: 'up', to: 65, steps: 2 })
    expect(judge(S(60, [14, 14, 13]), P(2))).toMatchObject({ kind: 'up', to: 62.5, steps: 1 })
  })
  it('2단위가 10%를 넘으면 1단위로 자른다 — 30kg: 35는 16.7%', () => {
    expect(judge(S(30, [14, 14, 14]), P(2))).toMatchObject({ kind: 'up', to: 32.5, steps: 1 })
  })
})

describe('초보 이후', () => {
  it('복합은 1회로 1단위', () => {
    expect(judge(S(60, [12, 12, 12]), P(NOVICE_RECORDS, S(55, [9, 9, 9])))).toMatchObject({ kind: 'up', to: 62.5, basis: 'compound', steps: 1 })
  })
  it('복합도 repMax + 2의 2단위는 없다(초보 구간만)', () => {
    expect(judge(S(60, [14, 14, 14]), MATURE)).toMatchObject({ kind: 'up', to: 62.5, steps: 1 })
  })
  it('고립은 직전 기록도 같은 무게로 모든 세트 ≥ repMax(2회 연속)여야 1단위', () => {
    const iso = { compound: false }
    expect(judge(S(60, [12, 12, 12]), MATURE, iso)).toMatchObject({ kind: 'up', to: 62.5, basis: 'isolation' })
    expect(judge(S(60, [12, 12, 12]), [{ sets: S(60, [12, 12, 11]), mode: 'normal' }, ...MATURE], iso))
      .toEqual({ kind: 'hold', from: 60, reason: { kind: 'confirm', reps: [12, 12, 12] } })
    expect(judge(S(60, [12, 12, 12]), [{ sets: S(57.5, [12, 12, 12]), mode: 'normal' }, ...MATURE], iso))
      .toMatchObject({ kind: 'hold', reason: { kind: 'confirm' } })
  })
  it('디로드·복귀 기록은 연속을 끊는다', () => {
    for (const mode of ['deload', 'return'] as const) {
      expect(judge(S(60, [12, 12, 12]), [{ sets: S(60, [12, 12, 12]), mode }, ...MATURE], { compound: false }))
        .toMatchObject({ kind: 'hold', reason: { kind: 'confirm' } })
    }
  })
  // v2.9 ⓪d: 분류는 plans.ts 칸 대신 카탈로그 mechanic 값을 읽고, 호출부가 판정에 넘긴다(넘기지 않으면 고립)
  it('복합·고립 분류는 카탈로그 mechanic 값을 읽고, 값이 없거나 모르는 종목은 고립이다', () => {
    const exercise = (id: string) => BUNDLED_EXERCISES.find((e) => e.id === id)
    expect(isCompound(exercise('library-barbell-squat'))).toBe(true)
    expect(isCompound(exercise('lateral-raise'))).toBe(false)
    expect(isCompound(exercise('v29c-unknown'))).toBe(false)
    expect(isCompound({ ...exercise('library-barbell-squat')!, catalog: { primary: ['대퇴사두'] } })).toBe(false)
    const squat = (sets: ReturnType<typeof S>) =>
      judgeProgression({ routine: ROUTINE, routineExercise: line({ exerciseId: 'library-barbell-squat' }), sets, previous: MATURE, scale: STEP, compound: isCompound(exercise('library-barbell-squat')) })
    expect(squat(S(60, [12, 12, 12]))).toMatchObject({ kind: 'up', basis: 'compound' })
    const unknown = judgeProgression({ routine: ROUTINE, routineExercise: line(), sets: S(60, [12, 12, 12]), previous: [{ sets: S(55, [12, 12, 12]), mode: 'normal' }, ...MATURE], scale: STEP })
    expect(unknown).toMatchObject({ kind: 'hold', reason: { kind: 'confirm' } })
  })
})

describe('공통 — 10% 상한', () => {
  it('1단위가 지금 무게의 10%를 넘으면 증량 대신 횟수 쌓기: 20kg → 22.5(12.5%)', () => {
    expect(judge(S(20, [12, 12, 12]), MATURE)).toEqual({ kind: 'hold', from: 20, reason: { kind: 'reps-first', reps: [12, 12, 12], from: 20, to: 22.5 } })
    expect(judge(S(25, [12, 12, 12]), MATURE)).toMatchObject({ kind: 'up', to: 27.5 })
  })
  it('0kg은 언제나 횟수 먼저 — repMax + 2를 넘겨도', () => {
    expect(judge(S(0, [12, 12, 12]), MATURE)).toMatchObject({ kind: 'hold', reason: { kind: 'reps-first' } })
    expect(judge(S(0, [20, 20, 20]), MATURE)).toMatchObject({ kind: 'hold', reason: { kind: 'reps-first' } })
  })
  it('10%를 넘는 1단위도 모든 세트가 repMax + 2 이상이면 제안한다(지휘자 결정) — 경계 +2 / +1', () => {
    expect(judge(S(20, [14, 14, 14]), MATURE)).toEqual({ kind: 'up', from: 20, to: 22.5, basis: 'compound', steps: 1, reps: [14, 14, 14], bigStep: true })
    expect(judge(S(20, [14, 14, 13]), MATURE)).toMatchObject({ kind: 'hold', reason: { kind: 'reps-first' } })
    expect(judge(S(41, [14, 14, 14]), MATURE, { scale: { step: 2.5, ladder: [35, 41, 47] } })).toMatchObject({ kind: 'up', to: 47, bigStep: true })
    expect(judge(S(20, [14, 14, 14]), MATURE, { scale: { step: 2.5, inverse: true } })).toMatchObject({ kind: 'up', to: 17.5, bigStep: true })
    // 10% 안이면 bigStep 표시가 없다
    expect(judge(S(60, [14, 14, 14]), MATURE)).not.toHaveProperty('bigStep')
  })
  it('고립의 "지난 두 번 모두" 반복은 두 세션 중 작은 쪽이다 — 이번만 14회여도 지난번 12회면 12회', () => {
    const prev = [{ sets: S(20, [12, 12, 12]), mode: 'normal' as const }, ...MATURE]
    const v = judge(S(20, [14, 14, 14]), prev, { compound: false })
    expect(v).toMatchObject({ kind: 'up', to: 22.5, basis: 'isolation', bigStep: true, reps: [12, 12, 12] })
    expect(verdictText(v!)).toBe('지난 두 번 모두 12회씩 했어요. 횟수가 충분히 쌓여서, 한 단계 올려 22.5kg 해볼까요?')
  })
  it('역방향의 단계 문구는 "줄여"다', () => {
    expect(suggestionText({ kind: 'up', from: 15, to: 12.5, basis: 'compound', steps: 1, reps: [14], bigStep: true }, true)).toBe('지난번 모든 세트 14회씩 했어요. 횟수가 충분히 쌓여서, 한 단계 줄여 보조 12.5kg 해볼까요?')
    expect(suggestionText({ kind: 'up', from: 30, to: 25, basis: 'novice', steps: 2, reps: [14] }, true)).toBe('지난번 모든 세트 14회씩 했어요. 두 단계 줄여 보조 25kg 해볼까요?')
  })
  it('10%를 넘는 1단위를 프리필에 채우면 반복은 repMax까지만 — 20kg × 14회 → 22.5kg × 12회', () => {
    const base = completedSession({ dayId: 'd1', date: '2026-11-25', fullReps: true, weight: 20 })
    const key = base.entries[0].recordKey
    const re = routineExerciseOfEntry(ROUTINE, base.entries[0], 'd1')!
    const over = re.repMax + 2
    const last = { ...base, entries: base.entries.map((e) => e.recordKey !== key ? e : { ...e, sets: e.sets.map((x) => ({ ...x, reps: over })) }) }
    const p = buildPrefill({ sessions: maturedHistory(last), routine: ROUTINE, recordKey: key, routineExercise: re, scales: new Map([[key, { step: 2.5 }]]) })
    expect(p.lastVerdict).toMatchObject({ kind: 'up', to: 22.5, bigStep: true })
    expect(defaultSetFor(p, 0, re)).toMatchObject({ weight: 22.5, reps: re.repMax })
    // 증량이 아닐 때(설정 끔)는 지난 반복 그대로
    const off = buildPrefill({ sessions: maturedHistory(last), routine: ROUTINE, recordKey: key, routineExercise: re, hints: false })
    expect(defaultSetFor(off, 0, re)).toMatchObject({ weight: 20, reps: over })
  })
  it('10% 출구도 다음 무게가 e1RM으로 본 repMin회 무게를 넘으면 횟수 쌓기 — 경계(20kg × 14회, repMin 8 → 23.16kg)', () => {
    // e1RM 20 × (1 + 14/30) = 29.33 → 8회 무게 29.33 / (1 + 8/30) = 23.16
    expect(judge(S(20, [14, 14, 14]), MATURE, { scale: { step: 2.5, ladder: [20, 23] } })).toMatchObject({ kind: 'up', to: 23, bigStep: true })
    expect(judge(S(20, [14, 14, 14]), MATURE, { scale: { step: 2.5, ladder: [20, 23.5] } }))
      .toEqual({ kind: 'hold', from: 20, reason: { kind: 'reps-first', reps: [14, 14, 14], from: 20, to: 23.5, tooFar: true } })
    // 가장 약한 세트로 본다: 한 세트만 14회면(나머지 15회) 그 세트가 기준
    expect(judge(S(20, [15, 15, 14]), MATURE, { scale: { step: 2.5, ladder: [20, 23.5] } })).toMatchObject({ reason: { tooFar: true } })
    // 성긴 사다리 5 → 20kg, 2.5kg 덤벨 → 5kg
    expect(judge(S(5, [14, 14, 14]), MATURE, { scale: { step: 2.5, ladder: [5, 20] } })).toMatchObject({ kind: 'hold', reason: { kind: 'reps-first', to: 20, tooFar: true } })
    expect(judge(S(2.5, [14, 14, 14]), MATURE)).toMatchObject({ kind: 'hold', reason: { kind: 'reps-first', to: 5, tooFar: true } })
    expect(holdReasonText({ kind: 'reps-first', reps: [14, 14, 14], from: 5, to: 20, tooFar: true })).toBe('지난번 모든 세트 14회씩 했어요. 다음 무게(20kg)와 차이가 커서, 지금 무게로 횟수를 더 쌓아 보세요')
  })
  it('2단위 자르기는 그대로 — 2단위를 원해도 10%를 넘는 1단위는 한 단계만', () => {
    expect(judge(S(20, [14, 14, 14]), P(2))).toMatchObject({ kind: 'up', to: 22.5, steps: 1, basis: 'novice', bigStep: true })
    expect(judge(S(20, [14, 14, 14], 3), [])).toMatchObject({ kind: 'up', to: 22.5, steps: 1, basis: 'finding', bigStep: true })
    expect(judge(S(30, [14, 14, 14]), P(2))).toMatchObject({ kind: 'up', to: 32.5, steps: 1 }) // 35는 16.7%라 자름, 32.5는 10% 안
  })
  it('사다리 기구: 다음 핀까지가 10%를 넘으면 횟수 먼저, 최상단이면 to = null', () => {
    expect(judge(S(41, [12, 12, 12]), MATURE, { scale: { step: 2.5, ladder: [35, 41, 47] } })).toMatchObject({ kind: 'hold', reason: { kind: 'reps-first', to: 47 } })
    expect(judge(S(47, [12, 12, 12]), MATURE, { scale: { step: 2.5, ladder: [35, 41, 47] } })).toMatchObject({ kind: 'up', to: null })
  })
  it('역방향(어시스티드)은 보조를 줄이고, 10%는 차이의 절댓값으로 본다', () => {
    expect(judge(S(30, [12, 12, 12]), MATURE, { scale: { step: 2.5, inverse: true } })).toMatchObject({ kind: 'up', to: 27.5 })
    expect(judge(S(20, [12, 12, 12]), MATURE, { scale: { step: 2.5, inverse: true } })).toMatchObject({ kind: 'hold', reason: { kind: 'reps-first', to: 17.5 } })
  })
})

describe('공통 — 미달·감량', () => {
  it('작업 세트 절반 이상이 repMin 미만이면 미달이다 — 마지막 세트 하나가 repMin − 1인 것은 세지 않는다', () => {
    expect(missedRepMin(S(60, [8, 8, 7]), 8)).toBe(false) // 마지막만 7
    expect(missedRepMin(S(60, [8, 8, 6]), 8)).toBe(false) // 마지막 6은 세지만 1/3
    expect(missedRepMin(S(60, [8, 6, 6]), 8)).toBe(true) // 2/3 — 마지막이 repMin − 1이 아니라 센다
    expect(missedRepMin(S(60, [8, 7, 6]), 8)).toBe(true) // 2/3
    expect(missedRepMin(S(60, [8, 7, 8, 8]), 8)).toBe(false) // 1/4
    expect(missedRepMin(S(60, [8, 7, 7, 8]), 8)).toBe(true) // 정확히 절반
    expect(missedRepMin(S(60, [7]), 8)).toBe(false) // 한 세트뿐이면 그게 마지막 세트
    expect(missedRepMin(S(60, [6]), 8)).toBe(true)
    expect(missedRepMin([], 8)).toBe(false)
  })
  it('1회 미달은 감량 없이 유지', () => {
    expect(judge(S(60, [8, 7, 6]), MATURE)).toEqual({ kind: 'hold', from: 60, reason: { kind: 'short', reps: [8, 7, 6], repMin: 8, targets: [9, 8, 7] } })
  })
  it('미달이 아니면 지금 문구(반복 상단 미달)', () => {
    expect(judge(S(60, [10, 9, 7]), [{ sets: S(60, [6, 6, 6]), mode: 'normal' }, ...MATURE])).toMatchObject({ kind: 'hold', reason: { kind: 'reps', reached: 0 } })
  })
  it('2회 연속 미달이면 감량: repMin을 채운 가장 최근의 더 가벼운 무게', () => {
    const prev = [{ sets: S(60, [7, 6, 6]), mode: 'normal' as const }, { sets: S(57.5, [10, 9, 8]), mode: 'normal' as const }, { sets: S(55, [12, 12, 12]), mode: 'normal' as const }, ...MATURE]
    expect(judge(S(60, [7, 7, 6]), prev)).toEqual({ kind: 'down', from: 60, to: 57.5, repMin: 8 })
  })
  it('그런 무게가 없으면 약 −10%를 단위로 반올림: 60 → 54 → 55', () => {
    expect(judge(S(60, [7, 7, 6]), [{ sets: S(60, [7, 6, 6]), mode: 'normal' }, ...P(12, S(60, [7, 7, 7]))])).toMatchObject({ kind: 'down', to: 55 })
  })
  it('반올림이 지금 무게면 최소 1단위: 10 → 9 → 10 → 7.5, 2.5 → 0은 감량이 없다(유지)', () => {
    const short = (w: number) => judge(S(w, [6, 6, 6]), [{ sets: S(w, [6, 6, 6]), mode: 'normal' }, ...MATURE.map(() => ({ sets: S(w, [6, 6, 6]), mode: 'normal' as const }))])
    expect(short(10)).toMatchObject({ kind: 'down', to: 7.5 })
    expect(short(2.5)).toMatchObject({ kind: 'hold', reason: { kind: 'short' } })
  })
  it('사다리는 −10%에 가장 가까운 더 가벼운 핀, 역방향은 보조를 늘린다', () => {
    const twice = (w: number) => [{ sets: S(w, [6, 6, 6]), mode: 'normal' as const }, ...P(12, S(w, [6, 6, 6]))]
    expect(judge(S(41, [6, 6, 6]), twice(41), { scale: { step: 2.5, ladder: [30, 35, 41, 47] } })).toMatchObject({ kind: 'down', to: 35 })
    expect(judge(S(30, [6, 6, 6]), twice(30), { scale: { step: 2.5, ladder: [30, 35] } })).toMatchObject({ kind: 'hold', reason: { kind: 'short' } })
    expect(judge(S(30, [6, 6, 6]), twice(30), { scale: { step: 2.5, inverse: true } })).toMatchObject({ kind: 'down', to: 32.5 })
    // 역방향의 "더 가벼운 무게"는 보조가 더 큰 쪽이다
    expect(judge(S(30, [6, 6, 6]), [twice(30)[0], { sets: S(35, [9, 9, 9]), mode: 'normal' }, { sets: S(25, [9, 9, 9]), mode: 'normal' }, ...MATURE], { scale: { step: 2.5, inverse: true } }))
      .toMatchObject({ kind: 'down', to: 35 })
  })
  it('감량한 무게에서 처음 미달하면 다시 감량하지 않는다 — 연속은 같은 무게의 미달이다', () => {
    // 60에서 두 번 미달 → 55로 감량 → 55에서 한 번 미달: 직전(60)과 무게가 달라 유지 + 재제안
    const prev = [{ sets: S(60, [7, 7, 6]), mode: 'normal' as const }, { sets: S(60, [7, 6, 6]), mode: 'normal' as const }, ...MATURE]
    expect(judge(S(55, [7, 7, 6]), prev)).toMatchObject({ kind: 'hold', from: 55, reason: { kind: 'short' } })
    expect(judge(S(55, [7, 7, 6]), [{ sets: S(55, [7, 7, 6]), mode: 'normal' as const }, ...prev])).toMatchObject({ kind: 'down', from: 55 })
  })
  it('주차형에서 직전 기록의 처방(rx)이 판정 줄과 다르면 연속으로 세지 않는다', () => {
    const prev = [{ sets: S(60, [6, 6, 6]), mode: 'normal' as const, rx: line({ repMin: 6, repMax: 8 }) }, ...MATURE]
    expect(judge(S(60, [6, 6, 6]), prev)).toMatchObject({ kind: 'hold', reason: { kind: 'short' } })
    expect(judge(S(60, [6, 6, 6]), [{ ...prev[0], rx: line() }, ...MATURE])).toMatchObject({ kind: 'down' })
  })
  it('직전 기록이 디로드·복귀거나, 지금 세션이 디로드·복귀면 감량하지 않는다', () => {
    expect(judge(S(60, [6, 6, 6]), [{ sets: S(60, [6, 6, 6]), mode: 'deload' }, ...MATURE])).toMatchObject({ kind: 'hold', reason: { kind: 'short' } })
    expect(judge(S(60, [6, 6, 6]), [{ sets: S(60, [6, 6, 6]), mode: 'normal' }, ...MATURE], { mode: 'return' })).toMatchObject({ kind: 'hold', reason: { kind: 'reps' } })
  })
  it('주차 루틴에서 직전 기록이 다른 처방이면(rxChanged) 감량하지 않는다', () => {
    expect(judge(S(60, [6, 6, 6]), [{ sets: S(60, [6, 6, 6]), mode: 'normal' }, ...MATURE], { rxChanged: true })).toMatchObject({ kind: 'hold', reason: { kind: 'short' } })
  })
})

describe('저반복·통증·판정 대상', () => {
  it('repMax ≤ 5면 판정하지 않는다 — 경계 5 / 6, 5×5도 제외', () => {
    const at = (o: Partial<RoutineExercise>, reps = [12, 12, 12]) => judgeProgression({ routine: ROUTINE, routineExercise: line(o), sets: S(60, reps), previous: MATURE, compound: true, scale: STEP })
    expect(at({ repMin: 3, repMax: 5 })).toBeUndefined()
    expect(at({ repMin: 5, repMax: 5 }, [5, 5, 5, 5, 5])).toBeUndefined()
    expect(at({ repMin: 4, repMax: 6 })).toMatchObject({ kind: 'up' })
    expect(at({ repMin: 10, repMax: 12 })).toMatchObject({ kind: 'up' })
  })
  it('고정 반복·좁은 범위 줄(repMax > 5)은 일반 규칙 — 모든 세트가 목표 횟수면 상단 도달 (지휘자 결정)', () => {
    const at = (o: Partial<RoutineExercise>, reps: number[]) => judgeProgression({ routine: ROUTINE, routineExercise: line(o), sets: S(60, reps), previous: MATURE, compound: true, scale: STEP })
    expect(at({ repMin: 10, repMax: 10 }, [10, 10, 10])).toMatchObject({ kind: 'up', to: 62.5 }) // "3x10"
    expect(at({ repMin: 6, repMax: 6 }, [6, 6, 6])).toMatchObject({ kind: 'up', to: 62.5 })
    expect(at({ repMin: 5, repMax: 6 }, [6, 6, 6])).toMatchObject({ kind: 'up' })
    expect(at({ repMin: 10, repMax: 10 }, [10, 10, 9])).toMatchObject({ kind: 'hold', reason: { kind: 'reps' } }) // 마지막만 repMin − 1은 미달 아님
    expect(at({ repMin: 10, repMax: 10 }, [10, 8, 8])).toMatchObject({ kind: 'hold', reason: { kind: 'short', targets: [10, 9, 9] } })
  })
  it('통증이 기록돼 있으면 증량도 감량도 제안하지 않는다', () => {
    expect(judge(S(60, [12, 12, 12]), MATURE, { pain: true })).toEqual({ kind: 'hold', from: 60, reason: { kind: 'pain' } })
    expect(judge(S(60, [6, 6, 6]), [{ sets: S(60, [6, 6, 6]), mode: 'normal' }, ...MATURE], { pain: true })).toMatchObject({ kind: 'hold', reason: { kind: 'pain' } })
  })
  it('B그룹 일반 줄은 판정하지 않는다(그대로)', () => {
    expect(judgeProgression({ routine: ROUTINE, routineExercise: line({ group: 'B' }), sets: S(60, [12, 12, 12]), previous: MATURE, scale: STEP })).toBeUndefined()
  })
})

describe('pastRecords — 종목별 회차', () => {
  const s = (id: string, date: string, mode: SessionMode = 'normal', w = 40) =>
    ({ ...completedSession({ dayId: 'd1', date, fullReps: true, weight: w }), id, mode, startedAt: `${date}T18:00:00.000Z` })
  it('판정 세션보다 앞선 완료 세션만, 최근 것부터, 모드와 함께', () => {
    const a = s('a', '2026-11-01'); const b = s('b', '2026-11-03', 'deload', 30); const c = s('c', '2026-11-05'); const later = s('z', '2026-11-09')
    const key = c.entries[0].recordKey
    const out = pastRecords([a, later, c, b], c, key)
    expect(out.map((r) => r.mode)).toEqual(['deload', 'normal'])
    expect(out[0].sets[0].weight).toBe(30)
  })
  it('그 종목 기록이 없는 세션·끝나지 않은 세션은 세지 않는다', () => {
    const a = s('a', '2026-11-01'); const open = { ...s('o', '2026-11-03'), endedAt: undefined }; const c = s('c', '2026-11-05')
    expect(pastRecords([a, open, c], c, c.entries[0].recordKey)).toHaveLength(1)
    expect(pastRecords([a, c], c, 'nope@d1')).toEqual([])
  })
})

describe('문구 — 근거 + 제안 + 선택권, "실패"·"~해야" 없음', () => {
  it('사람이 정한 예문 그대로', () => {
    expect(suggestionText({ kind: 'up', from: 60, to: 62.5, basis: 'isolation', steps: 1, reps: [12, 12] })).toBe('지난 두 번 모두 12회씩 했어요. 다음엔 62.5kg 해볼까요?')
    expect(suggestionText({ kind: 'down', from: 65, to: 60, repMin: 8 })).toBe('두 번 연속 8회에 못 미쳤어요. 60kg으로 횟수를 다시 쌓아볼까요?')
  })
  it('근거별 문구', () => {
    expect(suggestionText({ kind: 'up', from: 60, to: 65, basis: 'finding', steps: 2, reps: [12, 12, 12] })).toBe('지난번 모든 세트 12회씩, 남은 힘도 3회 이상이었어요. 두 단계 올려 65kg 해볼까요?')
    expect(suggestionText({ kind: 'up', from: 60, to: 62.5, basis: 'novice', steps: 1, reps: [12, 13, 12] })).toBe('지난번 모든 세트 12·13·12회 했어요. 다음엔 62.5kg 해볼까요?')
    expect(suggestionText({ kind: 'up', from: 47, to: null, basis: 'compound', steps: 1, reps: [12, 12] })).toBe('지난번 모든 세트 12회씩 했어요. 기구의 가장 무거운 무게라, 횟수를 1~2회 더 쌓아 보세요')
    expect(suggestionText({ kind: 'up', from: 5, to: null, basis: 'compound', steps: 1, reps: [12] }, true)).toBe('지난번 모든 세트 12회씩 했어요. 다음엔 보조 없이 해볼까요?')
    expect(suggestionText({ kind: 'up', from: 30, to: 27.5, basis: 'compound', steps: 1, reps: [12] }, true)).toBe('지난번 모든 세트 12회씩 했어요. 다음엔 보조 27.5kg 해볼까요?')
    expect(suggestionText({ kind: 'up', from: 20, to: 22.5, basis: 'compound', steps: 1, reps: [14, 14, 14], bigStep: true })).toBe('지난번 모든 세트 14회씩 했어요. 횟수가 충분히 쌓여서, 한 단계 올려 22.5kg 해볼까요?')
    expect(holdReasonText({ kind: 'finding', record: 2 })).toBe('무게를 찾는 중이에요 · 이 종목 2회째')
    expect(holdReasonText({ kind: 'confirm', reps: [12, 12, 12] })).toBe('지난번 모든 세트 12회씩 했어요. 한 번 더 채우면 증량을 제안할게요')
    expect(holdReasonText({ kind: 'reps-first', reps: [12, 12, 12], from: 20, to: 22.5 })).toBe('지난번 모든 세트 12회씩 했어요. 한 단계(22.5kg)는 지금 무게의 10%가 넘어서, 횟수를 1~2회 더 쌓아 보세요')
    expect(holdReasonText({ kind: 'reps-first', reps: [15, 15], from: 0, to: 2.5 })).toBe('지난번 모든 세트 15회씩 했어요. 지금 무게가 0kg이라, 횟수를 1~2회 더 쌓아 보세요')
  })
  it('새 문구 어디에도 "실패"·"해야"가 없다', () => {
    const verdicts: ProgressionVerdict[] = [
      ...(['finding', 'confirm', 'reps-first', 'short'] as const).map((kind): ProgressionVerdict => ({
        kind: 'hold', from: 60, reason: { kind, record: 1, reps: [8, 7, 6], from: 60, to: 62.5, repMin: 8, targets: [8, 8, 7], shortRest: true, tooFar: kind === 'reps-first' ? true : undefined } as unknown as HoldReason,
      })),
      { kind: 'down', from: 60, to: 55, repMin: 8 },
      ...(['finding', 'novice', 'compound', 'isolation'] as const).map((basis): ProgressionVerdict => ({ kind: 'up', from: 60, to: 62.5, basis, steps: 1, reps: [12] })),
      { kind: 'up', from: 20, to: 22.5, basis: 'compound', steps: 1, reps: [14], bigStep: true },
    ]
    for (const v of verdicts) for (const inverse of [false, true]) expect(verdictText(v, inverse)).not.toMatch(/실패|해야/)
  })
})

describe('재제안 — 새 무게에서 1회 미달이면 같은 무게로 회차별 목표 (v2.9 ⓪c)', () => {
  it('회차별 목표는 min(지난 횟수 + 1, repMax), 프리필 무게·횟수는 그대로다', () => {
    const prev = [{ sets: S(57.5, [12, 12, 12]), mode: 'normal' as const }, ...MATURE]
    expect(judge(S(60, [8, 7, 6]), prev)).toMatchObject({ kind: 'hold', reason: { kind: 'short', targets: [9, 8, 7] } })
    expect(judgeProgression({ routine: ROUTINE, routineExercise: line({ repMin: 8, repMax: 10 }), sets: S(60, [10, 7, 6, 6]), previous: prev, scale: STEP }))
      .toMatchObject({ reason: { kind: 'short', targets: [10, 8, 7, 7] } })
  })
  it('문구: 지난 회차 → 목표, 같은 무게 선택권. 쉰 시간이 짧았으면 휴식 안내를 붙인다(줄이라는 말은 없다)', () => {
    expect(holdReasonText({ kind: 'short', reps: [8, 7, 6], repMin: 8, targets: [8, 8, 7] })).toBe('지난번 8·7·6회 → 다음엔 8·8·7회 목표. 같은 무게로 해볼까요?')
    expect(holdReasonText({ kind: 'short', reps: [8, 7, 6], repMin: 8, targets: [9, 8, 7], shortRest: true }))
      .toBe('지난번 8·7·6회 → 다음엔 9·8·7회 목표. 같은 무게로 해볼까요? 쉬는 시간을 2~3분으로 늘리면 횟수가 더 나와요')
  })
  const at = (secs: number[]) => {
    let t = Date.parse('2026-11-05T18:00:00.000Z')
    return [{ doneAt: new Date(t).toISOString() }, ...secs.map((g) => ({ doneAt: new Date((t += g * 1000)).toISOString() }))]
  }
  it('쉰 시간은 세트 사이 doneAt 간격의 중앙값 — 120초 미만이면 짧다(경계 120은 짧지 않다)', () => {
    expect(restWasShort(at([60, 90]))).toBe(true) // 중앙값 75
    expect(restWasShort(at([60, 180, 200]))).toBe(false) // 중앙값 180
    expect(restWasShort(at([100, 300, 90]))).toBe(true) // 중앙값 100
    expect(restWasShort(at([119, 121]))).toBe(false) // 짝수 개는 가운데 둘의 평균 = 120
    expect(restWasShort(at([118, 121]))).toBe(true) // 119.5
    expect(restWasShort(at([]))).toBe(false)
    expect(restWasShort([{}, {}, {}])).toBe(false) // doneAt이 없으면 재지 않는다
    expect(restWasShort([{ doneAt: 'x' }, { doneAt: '2026-11-05T18:00:00.000Z' }])).toBe(false)
  })
  it('세션 요약(progressionVerdicts)과 프리필(lastVerdict)이 같은 기록에서 같은 재제안을 낸다', () => {
    const base = completedSession({ dayId: 'd1', date: '2026-11-25', fullReps: true, weight: 40 })
    const key = base.entries[0].recordKey
    const routineExercise = routineExerciseOfEntry(ROUTINE, base.entries[0], 'd1')!
    const m = routineExercise.repMin
    let t = Date.parse('2026-11-25T18:00:00.000Z')
    const last = {
      ...base, id: 'short',
      entries: base.entries.map((e) => e.recordKey !== key ? e : {
        ...e, sets: e.sets.map((x, i) => ({ ...x, weight: 42.5, reps: [m, m - 1, m - 2, m - 2][i] ?? m - 2, doneAt: new Date((t += 60_000)).toISOString() })),
      }),
    }
    const sessions = [last, ...maturedHistory(base).slice(1)]
    const fromSummary = progressionVerdicts(last, ROUTINE, sessions).get(key)
    const fromPrefill = buildPrefill({ sessions, routine: ROUTINE, recordKey: key, routineExercise }).lastVerdict
    expect(fromSummary).toMatchObject({ kind: 'hold', from: 42.5, reason: { kind: 'short', shortRest: true } })
    expect(fromPrefill).toEqual(fromSummary)
  })
})

describe('설정 "증량·감량 제안" (v2.9 ⓪c)', () => {
  it('기본은 켬 — false로 저장했을 때만 끈다', () => {
    expect(PROGRESSION_HINTS_KEY).toBe('progressionHints')
    expect(progressionHintsOn([])).toBe(true)
    expect(progressionHintsOn([{ key: PROGRESSION_HINTS_KEY, value: true }])).toBe(true)
    expect(progressionHintsOn([{ key: PROGRESSION_HINTS_KEY, value: false }])).toBe(false)
  })
  const day = ROUTINE.days.find((d) => d.id === 'd1')!
  const start = (sessions: ReturnType<typeof maturedHistory>, hints?: boolean) =>
    buildSession({ routine: ROUTINE, day, mode: 'normal', sessions, today: '2026-11-27', sessionId: 'n', ...(hints === undefined ? {} : { hints }) })
  it('끄면 증량 프리필·판정 문구가 없고 지난 기록을 그대로 채운다', () => {
    const sessions = maturedHistory(completedSession({ dayId: 'd1', date: '2026-11-25', fullReps: true, weight: 40 }))
    const on = start(sessions)
    const off = start(sessions, false)
    const key = sessions[0].entries[0].recordKey
    expect(on.prefills.get(key)?.progression).toEqual({ from: 40, to: 42.5 })
    expect(on.session.entries[0].sets[0].weight).toBe(42.5)
    expect(off.prefills.get(key)?.progression).toBeUndefined()
    expect(off.prefills.get(key)?.lastVerdict).toBeUndefined()
    expect(off.session.entries[0].sets.map((x) => [x.weight, x.reps])).toEqual(sessions[0].entries[0].sets.map((x) => [x.weight, x.reps]))
  })
  it('끄면 감량 프리필도 없다', () => {
    const short = completedSession({ dayId: 'd1', date: '2026-11-25', weight: 40, repsOverride: 1 })
    const sessions = maturedHistory(short)
    const key = short.entries[0].recordKey
    expect(start(sessions).prefills.get(key)?.progression).toMatchObject({ from: 40 })
    expect(start(sessions).session.entries[0].sets[0].weight).toBeLessThan(40)
    expect(start(sessions, false).prefills.get(key)?.progression).toBeUndefined()
    expect(start(sessions, false).session.entries[0].sets[0].weight).toBe(40)
  })
})

describe('설정 스위치 배선 — 화면은 단위 테스트가 없어 소스로 잠근다', () => {
  const files = import.meta.glob(['/src/session/startWorkout.ts', '/src/app/workout.tsx', '/src/session/WorkoutSummary.tsx'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>
  it('세션 시작·운동 화면 프리필·세션 요약이 설정값을 넘긴다', () => {
    expect(stripComments(files['/src/session/startWorkout.ts'])).toContain('hints: progressionHintsOn(tables.settings)')
    const workout = stripComments(files['/src/app/workout.tsx'])
    expect(workout).toContain('hints: progressionHintsOn(tables?.settings ?? [])')
    expect(workout).toContain('hints={progressionHintsOn(tables.settings)}')
    expect(stripComments(files['/src/session/WorkoutSummary.tsx'])).toContain('const verdicts = hints ? progressionVerdicts(')
  })
})

describe('감량을 받아들인 뒤의 프리필 (리뷰 지적, v2.9 ⓪c)', () => {
  const base = completedSession({ dayId: 'd1', date: '2026-11-01', fullReps: true, weight: 40 })
  const key = base.entries[0].recordKey
  const re = routineExerciseOfEntry(ROUTINE, base.entries[0], 'd1')!
  const at = (id: string, date: string, weight: number, reps: number[]) => ({
    ...base, id, date, startedAt: `${date}T18:00:00.000Z`, endedAt: `${date}T19:00:00.000Z`,
    entries: base.entries.map((e) => e.recordKey !== key ? e : { ...e, sets: e.sets.map((x, i) => ({ ...x, weight, reps: reps[i] ?? reps[reps.length - 1] })) }),
  })
  const m = re.repMin
  const older = maturedHistory(base).slice(1)
  const prefill = (sessions: ReturnType<typeof at>[]) => buildPrefill({ sessions: [...sessions, ...older], routine: ROUTINE, recordKey: key, routineExercise: re })
  const missed = [at('s1', '2026-11-03', 60, [m - 1, m - 2, m - 2]), at('s2', '2026-11-05', 60, [m - 1, m - 1, m - 2])]
  it('두 번 미달 → 감량 제안이 프리필에 들어가고, 감량 무게로 채운 다음 세션 뒤에도 두 번 놓친 무게로 돌아가지 않는다', () => {
    const down = prefill([missed[1], missed[0]])
    expect(down.lastVerdict).toMatchObject({ kind: 'down', from: 60 })
    const to = (down.lastVerdict as { to: number }).to
    const s3 = at('s3', '2026-11-07', to, [m + 1, m, m])
    const after = prefill([s3, missed[1], missed[0]])
    expect(after.progression).toBeUndefined()
    expect(after.best?.weight).toBe(to)
    // 그다음 세션에도(감량 판정이 최근 3세션 안에 있는 동안) 60으로 돌아가지 않는다
    const s4 = at('s4', '2026-11-09', to, [m + 1, m + 1, m])
    expect(prefill([s4, s3, missed[1], missed[0]]).best?.weight).toBe(to)
  })
  it('감량을 받아들이지 않았으면(그대로 60) 최근 3세션 최고 그대로', () => {
    const s3 = at('s3', '2026-11-07', 60, [m + 1, m, m])
    expect(prefill([s3, missed[1], missed[0]]).best?.weight).toBe(60)
  })
  it('설정을 끄면 감량 판정을 하지 않아 최근 3세션 최고 그대로', () => {
    const s3 = at('s3', '2026-11-07', 55, [m + 1, m, m])
    expect(buildPrefill({ sessions: [s3, ...missed.slice().reverse(), ...older], routine: ROUTINE, recordKey: key, routineExercise: re, hints: false }).best?.weight).toBe(60)
  })
})
