import { describe, expect, it } from 'vitest'
import { buildPrefill, defaultSetFor, weekShiftWeight } from './prefill'
import { applySubstitute } from './sessionOps'
import { buildSession } from './sessionFactory'
import { returnWeightFor } from './setPlan'
import { makeRecordKey, recordDayIdOf } from './types'
import type { RoutineExercise, RoutineTemplate, Session } from './types'
import { weekShiftText } from './weekly'
import { progressionVerdicts } from './progression'
import { BENCH, ROW, weeklyRoutine } from './weeklyFixtures'
import { sess } from './v26Fixtures'
import { maturedHistory } from './testFixtures'

/** WK5. 1주차 벤치는 6회 RIR 2, 2주차는 3회 RIR 1 — PLAN 8.3의 예 (e1RM 126.7 → 110) */
function program(patch: { from?: Partial<RoutineExercise>; to?: Partial<RoutineExercise>; row?: Partial<RoutineExercise> } = {}): RoutineTemplate {
  const r = weeklyRoutine(2)
  return {
    ...r,
    days: r.days.map((d) => ({
      ...d,
      exercises: d.exercises.map((e) => {
        if (e.exerciseId === ROW) return { ...e, ...patch.row }
        if (e.exerciseId !== BENCH) return e
        return d.week === 1
          ? { ...e, repMin: 6, repMax: 6, targetRir: { min: 2, max: 2 }, ...patch.from }
          : { ...e, repMin: 3, repMax: 3, targetRir: { min: 1, max: 1 }, ...patch.to }
      }),
    })),
  }
}
const weekDay = (r: RoutineTemplate, week: number, slot = 1) => r.days.find((d) => d.week === week && d.name === `Day ${slot}`)!
/** 벤치 기록 라인은 1주차 Day 1(d1)의 것이다. 1주차 Day를 지운 루틴에서도 같다 */
const KEY = makeRecordKey(BENCH, 'd1')

/** 1주차 Day 1을 마친 세션. 벤치는 100kg × 6회(rir 지정), 나머지는 sess 기본 */
function w1(r: RoutineTemplate, o: { rir?: number; weight?: number; reps?: number; sets?: number } = {}): Session {
  const s = sess(r, weekDay(r, 1), '2026-10-05', { id: 'w1' })
  return {
    ...s,
    entries: s.entries.map((e) => e.recordKey !== KEY ? e : {
      ...e,
      sets: Array.from({ length: o.sets ?? 3 }, () => ({
        weight: o.weight ?? 100, reps: o.reps ?? 6, done: true, ...(o.rir === undefined ? {} : { rir: o.rir }),
      })),
    }),
  }
}
const start = (r: RoutineTemplate, sessions: Session[], extra: Partial<Parameters<typeof buildSession>[0]> = {}) =>
  buildSession({ routine: r, day: weekDay(r, 2), mode: 'normal', sessions, today: '2026-10-12', sessionId: 'w2', ...extra })
const benchEntry = (s: Session) => s.entries.find((e) => e.recordKey === KEY)!

describe('WK5 e1RM 무게 제안', () => {
  it('100kg × 6회(기록 RIR 2) → 2주차 3회 RIR 1: e1RM 126.7 → 111.8 → 2.5 단위로 110, 반복 3회, 모든 작업 세트가 같다', () => {
    const r = program()
    const { session } = start(r, [w1(r, { rir: 2 })])
    const e = benchEntry(session)
    expect(e.weekShift).toMatchObject({ fromWeek: 1, toWeek: 2, e1rm: 126.7, weight: 110, reps: 3 })
    expect(e.sets.map((s) => [s.weight, s.reps])).toEqual([[110, 3], [110, 3], [110, 3]])
  })
  it('기록한 RIR이 없으면 끝까지 했다고 본다: e1RM 120 → 105.9 → 105', () => {
    const r = program()
    const e = benchEntry(start(r, [w1(r)]).session)
    expect(e.weekShift).toMatchObject({ e1rm: 120, weight: 105 })
  })
  it('근거는 작업 세트 중 e1RM 최댓값으로 잡는다(가벼운 세트·워밍업이 아니라)', () => {
    const r = program()
    const s = w1(r, { rir: 0 })
    const sets = [{ weight: 40, reps: 10, done: true, warmup: true }, { weight: 90, reps: 6, done: true }, { weight: 100, reps: 6, done: true }]
    const mixed = { ...s, entries: s.entries.map((e) => (e.recordKey === KEY ? { ...e, sets } : e)) }
    expect(benchEntry(start(r, [mixed]).session).weekShift?.e1rm).toBe(120)
  })
  it('사다리 [35,41,47,53] 기구에서 목표 50 → 47(내림)', () => {
    expect(weekShiftWeight(70, 12, { step: 2.5, ladder: [35, 41, 47, 53] })).toBe(47)
  })
  describe('e1RM 출처는 가장 최근 "보통" 세션이다 (복귀·디로드는 일부러 가볍다)', () => {
    const light = (r: RoutineTemplate, mode: 'return' | 'deload'): Session =>
      ({ ...w1(r, { rir: 2, weight: 60 }), id: 'light', date: '2026-10-09', mode })
    it.each(['return', 'deload'] as const)('직전이 %s 세션(60kg)이어도 그 앞 보통 세션(100kg)으로 계산한다: 110', (mode) => {
      const r = program()
      const e = benchEntry(start(r, [w1(r, { rir: 2 }), light(r, mode)]).session)
      expect(e.weekShift).toMatchObject({ e1rm: 126.7, weight: 110 })
    })
    it('보통 세션이 하나도 없으면 직전 세션을 그대로 쓴다: 60kg → 66.7 → 65', () => {
      const r = program()
      const e = benchEntry(start(r, [light(r, 'return')]).session)
      expect(e.weekShift).toMatchObject({ e1rm: 76, weight: 65 })
    })
    it('직전이 보통 세션이면 그대로 직전을 쓴다 (더 오래된 보통 세션이 아니다)', () => {
      const r = program()
      const older = { ...w1(r, { rir: 2, weight: 80 }), id: 'older', date: '2026-09-28' }
      expect(benchEntry(start(r, [older, w1(r, { rir: 2 })]).session).weekShift?.weight).toBe(110)
    })
  })
  it('사다리 최하단보다 가벼운 계산값은 최하단으로 올리지 않고 제안하지 않는다', () => {
    expect(weekShiftWeight(6, 12, { step: 2.5, ladder: [5, 10, 15] })).toBeUndefined() // 6 ÷ 1.4 ≈ 4.3 < 최하단 5
    expect(weekShiftWeight(10, 12, { step: 2.5, ladder: [5, 10, 15] })).toBe(5) // 10 ÷ 1.4 ≈ 7.1 → 5
  })
  it('처방이 같으면(같은 주차 Day를 다시) weekShift가 없고 프리필은 지금과 같다', () => {
    // v2.9 ⓪c: 기록 1~2회째는 무게 찾기다 → 기록이 쌓인 이력으로 본다(6~6회 고정 반복도 일반 규칙)
    const r = program()
    const again = buildSession({ routine: r, day: weekDay(r, 1), mode: 'normal', sessions: maturedHistory(w1(r, { rir: 2 })), today: '2026-10-12', sessionId: 'again' })
    const e = benchEntry(again.session)
    expect(e.weekShift).toBeUndefined()
    // 100kg × 6회 완주 → 지금의 증량 제안(+2.5) 그대로
    expect(e.sets[0].weight).toBe(102.5)
    expect(e.sets[0].reps).toBe(6)
  })
  it('v2.9 ⓪c: 다른 주차 처방(6회)으로 한 기록을 8~10회 줄로 판정하면 두 번 연속 미달이어도 감량이 아니라 유지다', () => {
    const r = program({ from: { repMin: 4, repMax: 6 }, to: { repMin: 8, repMax: 10, targetRir: { min: 1, max: 1 } } })
    const p = buildPrefill({ sessions: maturedHistory(w1(r, { rir: 2 })), routine: r, recordKey: KEY, routineExercise: weekDay(r, 2).exercises[0], day: weekDay(r, 2) })
    expect(p.lastVerdict).toMatchObject({ kind: 'hold', reason: { kind: 'short' } })
    expect(p.progression).toBeUndefined()
    // 같은 처방(1주차 Day를 다시)이면 연속 미달은 감량이다
    const same = program({ from: { repMin: 8, repMax: 10 } })
    const q = buildPrefill({ sessions: maturedHistory(w1(same, { rir: 2 })), routine: same, recordKey: KEY, routineExercise: weekDay(same, 1).exercises[0], day: weekDay(same, 1) })
    expect(q.lastVerdict).toMatchObject({ kind: 'down' })
  })
  it('v2.9 ⓪c: 세션 요약(progressionVerdicts)도 다른 주차 처방의 미달을 연속으로 세지 않는다 — 프리필과 같은 답', () => {
    const r = program({ from: { repMin: 4, repMax: 6 }, to: { repMin: 8, repMax: 10, targetRir: { min: 1, max: 1 } } })
    const first = w1(r, { rir: 2 })
    const base = sess(r, weekDay(r, 2), '2026-10-12', { id: 'w2s' })
    const second: Session = { ...base, entries: base.entries.map((e) => e.recordKey !== KEY ? e : { ...e, sets: first.entries.find((x) => x.recordKey === KEY)!.sets }) }
    const sessions = [second, ...maturedHistory(first)]
    expect(progressionVerdicts(second, r, sessions).get(KEY)).toMatchObject({ kind: 'hold', reason: { kind: 'short' } })
    // 같은 2주차 처방으로 한 번 더 미달하면 그때 감량이다
    const third: Session = { ...second, id: 'w2t', date: '2026-10-19', startedAt: '2026-10-19T18:00:00.000Z', endedAt: '2026-10-19T19:00:00.000Z' }
    expect(progressionVerdicts(third, r, [third, ...sessions]).get(KEY)).toMatchObject({ kind: 'down' })
  })
  it('일반 루틴은 어떤 Day로 만들어도 weekShift가 없다(P8의 예)', () => {
    const r = weeklyRoutine(2)
    const plain: RoutineTemplate = { ...r, days: r.days.map((d) => ({ ...d, week: undefined })) }
    // 같은 기록 라인(recordDayId d1)에 처방이 다른 Day(d4: 3회 RIR 1)로 만들어도 일반 루틴이다
    const done = sess(plain, plain.days[0], '2026-10-05', { id: 'plain-1', w: 100 })
    const { prefills } = buildSession({ routine: plain, day: plain.days[3], mode: 'normal', sessions: [done], today: '2026-10-12', sessionId: 'p' })
    expect(prefills.size).toBeGreaterThan(0)
    expect([...prefills.values()].every((p) => p.weekShift === undefined)).toBe(true)
  })

  describe('적용 조건 밖이면 지금 프리필 그대로(weekShift 없음)', () => {
    const cases: [string, () => { r: RoutineTemplate; sessions?: Session[]; extra?: Partial<Parameters<typeof buildSession>[0]> }][] = [
      ['openReps', () => { const r = program({ to: { openReps: true } }); return { r, sessions: [w1(r, { rir: 2 })] } }],
      ['B그룹', () => { const r = program({ to: { group: 'B' } }); return { r, sessions: [w1(r, { rir: 2 })] } }],
      ['역방향(어시스티드)', () => { const r = program(); return { r, sessions: [w1(r, { rir: 2 })], extra: { isInverse: () => true } } }],
      ['맨몸(allowZeroWeight)', () => { const r = program(); return { r, sessions: [w1(r, { rir: 2 })], extra: { allowsZeroWeight: () => true } } }],
      ['기록 없음', () => ({ r: program(), sessions: [] })],
      ['무게 0kg 기록뿐', () => { const r = program(); return { r, sessions: [w1(r, { weight: 0 })] } }],
      ['목표 반복+RIR > 12', () => { const r = program({ to: { repMin: 12, repMax: 12, targetRir: { min: 1, max: 1 } } }); return { r, sessions: [w1(r, { rir: 2 })] } }],
      ['기록 반복+RIR > 12뿐', () => { const r = program(); return { r, sessions: [w1(r, { reps: 11, rir: 2 })] } }],
    ]
    it.each(cases)('%s', (_name, make) => {
      const { r, sessions = [], extra } = make()
      const day = r.days.find((d) => d.name === 'Day 1' && (d.week === 2 || d.week === undefined)) ?? r.days[0]
      const built = start(r, sessions, { day, ...extra })
      const entry = benchEntry(built.session)
      expect(entry).toBeDefined()
      expect(entry.weekShift).toBeUndefined()
    })
    it('직전 Day 삭제: 다른 주차 줄로 짐작해 근거를 만들지 않는다', () => {
      // 1주차 Day를 지우면 routineExerciseOfEntry가 2주차 줄(8회 RIR 2)로 되짚는다 — 3주차(9회 RIR 1)와 달라 보이지만 그건 직전 처방이 아니다
      const r0 = weeklyRoutine(3)
      const r = { ...r0, days: r0.days.filter((d) => d.week !== 1) }
      const done = sess(r0, weekDay(r0, 1), '2026-10-05', { id: 'gone-1', w: 100 })
      const { session } = buildSession({ routine: r, day: weekDay(r, 3), mode: 'normal', sessions: [done], today: '2026-10-19', sessionId: 'g' })
      const e = session.entries.find((x) => x.recordKey === KEY)!
      expect(e).toBeDefined()
      expect(e.weekShift).toBeUndefined()
    })
    it('유산소 줄은 prefill 대상이 아니라 weekShift가 없다', () => {
      const r = program()
      const cardio = { ...weekDay(r, 2).exercises[0], cardio: { type: '걷기', minutes: 20 } }
      const day = { ...weekDay(r, 2), exercises: [cardio] }
      expect(start(r, [w1(r, { rir: 2 })], { day }).session.entries[0].weekShift).toBeUndefined()
    })
  })

  describe('defaultSetFor 우선순위', () => {
    const r = program({ from: { repMin: 6, repMax: 6, targetRir: { min: 2, max: 2 } } })
    it('직전 세션이 증량 조건을 채웠어도 weekShift면 progression.to 대신 weekShift.weight다', () => {
      // 2주차가 3회(저반복)면 v2.9 ⓪c 규칙상 제안 자체가 없다 → 1주차 8회 RIR 2를 4~8회 RIR 2 줄로: e1RM 133.3 → 100, 증량은 102.5
      const r2 = program({ from: { repMin: 4, repMax: 6, targetRir: { min: 2, max: 2 } }, to: { repMin: 4, repMax: 8, targetRir: { min: 2, max: 2 } } })
      const p = buildPrefill({ sessions: maturedHistory(w1(r2, { rir: 2, reps: 8 })), routine: r2, recordKey: KEY, routineExercise: weekDay(r2, 2).exercises[0], day: weekDay(r2, 2) })
      expect(p.progression?.to).toBe(102.5)
      expect(p.weekShift?.weight).toBe(100)
      expect(defaultSetFor(p, 0, weekDay(r2, 2).exercises[0])).toMatchObject({ weight: 100, reps: 8 })
    })
    it('복귀 모드: returnWeight.base = weekShift.weight, given = returnWeightFor(base)', () => {
      const step = { gapWeeksMin: 2, rampWeeks: 1, weightPct: -10, weightRule: 'pctSnapDown' as const, setPct: 0, targetRIR: 3 }
      const { session } = start(r, [w1(r, { rir: 2 })], { mode: 'return', returnStep: step })
      const e = benchEntry(session)
      expect(e.weekShift?.weight).toBe(110)
      expect(e.returnWeight).toEqual({ base: 110, given: returnWeightFor(110, { weightPct: -10, weightRule: 'pctSnapDown' }, { step: 2.5 }) })
    })
    it('디로드 모드는 weekShift.weight를 base로 쓰고 증량하지 않는다', () => {
      const { session } = start(r, [w1(r, { rir: 2 })], { mode: 'deload' })
      expect(benchEntry(session).sets[0].weight).toBe(110)
    })
  })

  it('대체하면 weekShift가 지워진다', () => {
    const r = program()
    const { session } = start(r, [w1(r, { rir: 2 })])
    const key = KEY
    const next = applySubstitute(session, key, { recordKey: makeRecordKey(ROW, recordDayIdOf(weekDay(r, 1))), setCount: 3, weight: 20, reps: 8 })
    expect(next.entries.find((e) => e.substituteFor === key)?.weekShift).toBeUndefined()
  })
})

describe('WK5 weekShiftText (v2.9 DS2 쉬운 말)', () => {
  const rx = (repMin: number, repMax: number, rir?: [number, number]) => ({ repMin, repMax, ...(rir ? { rir: { min: rir[0], max: rir[1] } } : {}) })
  const base = { e1rm: 120, weight: 105, reps: 3 }
  it('단일 횟수·RIR 없음', () => {
    expect(weekShiftText({ ...base, fromWeek: 2, toWeek: 3, from: rx(6, 6), to: rx(3, 3) })).toEqual({
      text: '2주차 6회 → 3주차 3회 · 한 번에 들 수 있는 무게(추정)로 계산했어요',
      label: '무게 계산 근거. 2주차 6회에서 3주차 3회로 바뀌어, 기록으로 짐작한 한 번에 들 수 있는 무게로 계산했어요',
    })
  })
  it('RIR 있음', () => {
    expect(weekShiftText({ ...base, fromWeek: 2, toWeek: 3, from: rx(6, 6, [2, 2]), to: rx(3, 3, [1, 1]) }).text)
      .toBe('2주차 6회, 힘 2회 남기기 → 3주차 3회, 힘 1회 남기기 · 한 번에 들 수 있는 무게(추정)로 계산했어요')
  })
  it('범위는 글자는 ~, 라벨은 "에서"', () => {
    const t = weekShiftText({ ...base, fromWeek: 1, toWeek: 2, from: rx(8, 10, [1, 2]), to: rx(6, 8) })
    expect(t.text).toBe('1주차 8~10회, 힘 1~2회 남기기 → 2주차 6~8회 · 한 번에 들 수 있는 무게(추정)로 계산했어요')
    expect(t.label).toBe('무게 계산 근거. 1주차 8에서 10회, 힘 1에서 2회 남기기에서 2주차 6에서 8회로 바뀌어, 기록으로 짐작한 한 번에 들 수 있는 무게로 계산했어요')
  })
  it('직전 Day의 주차를 모르면 "지난번 → 이번"', () => {
    const t = weekShiftText({ ...base, toWeek: 3, from: rx(8, 10, [1, 2]), to: rx(3, 3) })
    expect(t.text).toBe('지난번 8~10회, 힘 1~2회 남기기 → 이번 3회 · 한 번에 들 수 있는 무게(추정)로 계산했어요')
    expect(t.label.startsWith('무게 계산 근거. 지난번 8에서 10회, 힘 1에서 2회 남기기에서 이번 3회로')).toBe(true)
  })
})
