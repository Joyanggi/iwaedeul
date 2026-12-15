import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { achievements, newlyEarned } from './achievements'
import { addDays } from './dates'
import exercisesJson from '../data/exercises.json'
import { completedSession, ROUTINE } from './testFixtures'
import { achievementsBefore120 } from './fixtures/achievementsBefore120'
import type { Exercise, Session } from './types'

// #120: 메달 계산을 한 번 훑는 꼴로 바꿨다. 결과는 한 글자도 같아야 한다(R18) — 옛 구현을 그대로 둔 기준과 맞춰 본다.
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

const same = (sessions: Session[]) => {
  const inverse = (key: string) => key.includes('assist')
  expect(achievements(sessions, CATALOG, TODAY, inverse, NO_DIET)).toEqual(achievementsBefore120(sessions, CATALOG, TODAY, inverse, NO_DIET))
}

describe('메달 계산 속도 개선 — 결과 불변(#120, R18)', () => {
  it('결과 불변: 빈 기록', () => same([]))

  for (const n of [15, 300, 1000]) {
    it(`결과 불변: 기록 ${n}회(무게가 오르내리는 한 사람의 기록)`, () => {
      const rows = Array.from({ length: n }, (_, i): Row => ({ day: Math.floor(i * 1.3) + (i % 7 === 0 ? 30 : 0), minute: 0, weight: 40 + (i * 7) % 25, exercises: [i, i + 3], mode: i % 11 === 0 ? 'deload' : 'normal', cardio: i % 5 === 0 }))
      same(build(rows))
    })
  }

  it('결과 불변: 무작위 기록 묶음(같은 시작 시각·디로드·12회 초과·12/12 전후·유산소 포함)', () => {
    fc.assert(fc.property(fc.array(rowArb, { maxLength: 40 }), (rows) => same(build(rows))), { numRuns: 150 })
  })

  it('결과 불변: 새 메달(newlyEarned)이 옛 구현의 "뺀 계산과의 차이"와 같다', () => {
    fc.assert(fc.property(fc.array(rowArb, { minLength: 1, maxLength: 30 }), fc.nat(), (rows, pick) => {
      const sessions = build(rows)
      const session = sessions[pick % sessions.length]
      const before = achievementsBefore120(sessions.filter((s) => s.id !== session.id), CATALOG, TODAY, never, NO_DIET)
      const expected = achievementsBefore120(sessions, CATALOG, TODAY, never, NO_DIET).filter((a) => a.kind !== 'workouts').flatMap((a) =>
        a.earned.slice(before.find((b) => b.kind === a.kind && b.muscle === a.muscle)?.earned.length ?? 0).map(({ tier }) => ({ kind: a.kind, ...(a.muscle !== undefined && { muscle: a.muscle }), tier })))
      expect(newlyEarned(sessions, session, CATALOG, TODAY, never)).toEqual(expected)
    }), { numRuns: 80 })
  })

  it('속도: 기록 1000회에서 새 메달 계산이 200ms 이하다(옛 구현 1.65s)', () => {
    // 루틴 하루치 전 종목을 하는 1000회 — 종목이 많을수록 옛 구현은 느렸다
    const sessions = Array.from({ length: 1000 }, (_, i) => ({ ...completedSession({ dayId: ROUTINE.days[i % ROUTINE.days.length].id, date: addDays('2026-11-20', Math.floor(i * 1.3)), weight: 40 + (i * 7) % 25 }), id: `s${i}` }))
    newlyEarned(sessions, sessions[999], CATALOG, TODAY, never) // 예열
    const t0 = performance.now()
    newlyEarned(sessions, sessions[999], CATALOG, TODAY, never)
    const ms = performance.now() - t0
    expect(ms).toBeLessThanOrEqual(200)
  })
})
