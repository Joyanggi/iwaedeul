import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { achievements, newlyEarned } from './achievements'
import { addDays } from './dates'
import exercisesJson from '../data/exercises.json'
import { completedSession, ROUTINE } from './testFixtures'
import { daysSinceLastStrength, hasStrengthWork, isCompleted } from './derive'
import { detectPrs, prHitsInOrder } from './pr'
import { RETURN_GAP_DAYS } from './suggestNextDay'
import type { Exercise, Session } from './types'

// #120: 메달 계산을 한 번 훑는 꼴로 바꿨다. 결과는 한 글자도 같아야 한다(R18) — 바뀐 두 셈(새 기록·다시 시작)을 옛 셈 그대로인 기준과 맞춰 본다.
// 새 기록 기준 = 살아 있는 detectPrs(세션마다 부름), 다시 시작 기준 = 앞 기록에 daysSinceLastStrength를 적용하는 옛 식.
const CATALOG = new Map((exercisesJson as unknown as Exercise[]).map((e) => [e.id, e]))
const NO_DIET = { plans: [], days: [] }
const never = () => false
const EXERCISES = ROUTINE.days.flatMap((d) => d.exercises.map((e) => e.exerciseId))
const TODAY = '2027-06-30'

interface Row { day: number; minute: number; weight: number; reps?: number; exercises: number[]; mode: 'normal' | 'deload'; cardio: boolean }

/** 날짜는 2026-11-20 앞뒤로 흩어 E1RM_PR_RULE_SINCE(12-12)를 가로지르고, 시작 시각이 같은 세션도 섞는다 */
function build(rows: Row[]): Session[] {
  return rows.map((r, i) => {
    const date = addDays('2026-11-20', r.day)
    const s = completedSession({
      dayId: 'd1', date, startedAt: `${date}T${String(8 + Math.floor(r.minute / 60) % 12).padStart(2, '0')}:${String(r.minute % 60).padStart(2, '0')}:00.000Z`,
      weight: r.weight, repsOverride: r.reps, mode: r.mode, onlyExercises: r.exercises.map((x) => EXERCISES[x % EXERCISES.length]),
    })
    return { ...s, id: `s${i}`, ...(r.cardio && { entries: [...s.entries, { ...s.entries[0], recordKey: `cardio|${i}` as never, sets: [], cardio: { type: '러닝', minutes: 30, done: true } }] }) }
  })
}

const rowArb = fc.record({
  day: fc.integer({ min: 0, max: 400 }), minute: fc.integer({ min: 0, max: 5 }),
  weight: fc.constantFrom(20, 40, 42.5, 45, 60), reps: fc.option(fc.constantFrom(1, 5, 12, 13, 20), { nil: undefined }),
  exercises: fc.array(fc.nat(8), { minLength: 1, maxLength: 3 }), mode: fc.constantFrom('normal', 'normal', 'deload'), cardio: fc.boolean(),
}) as fc.Arbitrary<Row>
/** 날짜 0–20일·시작 시각 0–1분 — 같은 시작 시각의 세션이 같은 종목에서 겹치게 */
const denseRowArb = rowArb.map((r) => ({ ...r, day: r.day % 21, minute: r.minute % 2, exercises: r.exercises.map((x) => x % 2) }))
const inverse = (key: string) => key.includes('assist')

/** 앞 기록마다 비교: prHitsInOrder = 완료 세션마다 detectPrs(전체 기록, s) */
const prSame = (all: Session[]) => {
  const done = all.filter(isCompleted).sort((a, b) => a.startedAt.localeCompare(b.startedAt))
  expect(prHitsInOrder(done, inverse)).toEqual(done.map((s) => detectPrs(all, s, inverse)))
}

/** 다시 시작 기준: byDate의 각 근력 세션에서 앞 기록에 daysSinceLastStrength를 적용 */
const comebackSame = (sessions: Session[]) => {
  const byDate = sessions.filter(isCompleted).sort((a, b) => a.date.localeCompare(b.date) || a.startedAt.localeCompare(b.startedAt))
  const dates = byDate.filter((s, i) => {
    const gap = hasStrengthWork(s) ? daysSinceLastStrength(byDate.slice(0, i), s.date) : null
    return gap !== null && gap >= RETURN_GAP_DAYS
  }).map((s) => s.date)
  const got = achievements(sessions, CATALOG, TODAY, inverse, NO_DIET).find((a) => a.kind === 'comeback')!
  expect(got.value).toBe(dates.length)
  expect(got.earned).toEqual([1, 3, 5].filter((t) => t <= dates.length).map((tier) => ({ tier, date: dates[tier - 1] })))
}

const same = (sessions: Session[]) => { prSame(sessions); comebackSame(sessions) }

describe('메달 계산 속도 개선 — 결과 불변(#120, R18)', () => {
  it('결과 불변: 빈 기록', () => same([]))

  for (const n of [15, 300, 1000]) {
    it(`결과 불변: 기록 ${n}회(무게가 오르내리는 한 사람의 기록)`, () => {
      const rows = Array.from({ length: n }, (_, i): Row => ({ day: Math.floor(i * 1.3) + (i % 7 === 0 ? 30 : 0), minute: 0, weight: 40 + (i * 7) % 25, exercises: [i, i + 3], mode: i % 11 === 0 ? 'deload' : 'normal', cardio: i % 5 === 0 }))
      same(build(rows))
    })
  }

  it('결과 불변: 같은 시작 시각 세션은 서로 "이전"이 아니다 — 같은 시각 둘 중 뒤의 것도 앞선 40kg과 겨룬다', () => {
    const at = (id: string, startedAt: string, weight: number) => ({ ...completedSession({ dayId: 'd1', date: '2026-12-01', startedAt, weight, onlyExercises: ['incline-chest-press'] }), id })
    const all = [at('a', '2026-12-01T08:00:00.000Z', 40), at('b', '2026-12-01T09:00:00.000Z', 50), at('c', '2026-12-01T09:00:00.000Z', 60)]
    const hits = prHitsInOrder(all)
    expect(hits[2].find((h) => h.kind === 'weight')?.previous).toBe(40)
    prSame(all)
  })

  it('결과 불변: 새 기록 — 무작위 기록(같은 시각·미완료 세션 포함, 날짜 촘촘히)이 세션마다 detectPrs를 부른 것과 같다', () => {
    fc.assert(fc.property(fc.array(fc.tuple(denseRowArb, fc.boolean()), { maxLength: 30 }), (rows) => {
      prSame(build(rows.map(([r]) => r)).map((s, i) => rows[i][1] ? s : { ...s, endedAt: undefined }))
    }), { numRuns: 300 })
  })

  it('결과 불변: 무작위 기록 묶음(같은 시작 시각·디로드·12회 초과·12/12 전후·유산소 포함)', () => {
    fc.assert(fc.property(fc.array(rowArb, { maxLength: 40 }), (rows) => same(build(rows))), { numRuns: 150 })
  })

  it('속도: 기록 1000회에서 새 메달 계산이 500ms 이하다(#120 전 약 1s)', () => {
    // 루틴 하루치 전 종목을 하는 1000회 — 종목이 많을수록 옛 구현은 느렸다
    const sessions = Array.from({ length: 1000 }, (_, i) => ({ ...completedSession({ dayId: ROUTINE.days[i % ROUTINE.days.length].id, date: addDays('2026-11-20', Math.floor(i * 1.3)), weight: 40 + (i * 7) % 25 }), id: `s${i}` }))
    // 예열 뒤 다섯 번 중 가장 짧은 값 — GC·다른 작업자의 CPU 경합으로 한 번 튀어도 실패하지 않게
    const times = Array.from({ length: 6 }, () => { const t0 = performance.now(); newlyEarned(sessions, sessions[999], CATALOG, TODAY, never); return performance.now() - t0 }).slice(1)
    expect(Math.min(...times)).toBeLessThanOrEqual(500)
  })
})
