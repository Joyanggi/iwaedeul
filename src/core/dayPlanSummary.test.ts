import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { buildPlan, DEFAULT_PLAN_ANSWERS, estimateDayMinutes, planToRoutine } from './plans'
import { BUNDLED_EXERCISES } from './seed'
import { buildSession } from './sessionFactory'
import { dayPlanSummary, DELOAD_SET_PCT, modeAdjustFor } from './setPlan'
import { ROUTINE } from './testFixtures'
import type { RoutineDay, RoutineExercise } from './types'

const push = ROUTINE.days[0]

describe('dayPlanSummary — 오늘 hero "n가지 운동 · n세트 · 약 n분" (PLAN v2.9 DS3·R7)', () => {
  it('setPct 0이면 루틴 세트 합 — Push 7가지 운동 22세트, 분은 플랜 화면과 같은 estimateDayMinutes', () => {
    expect(dayPlanSummary(push, 0)).toEqual({ exercises: 7, sets: 22, minutes: estimateDayMinutes(push.exercises) })
  })
  it('같은 Day에 두 숫자가 보이지 않는다 — 플랜에서 만든 루틴의 Day마다 hero 분 = 플랜 화면 분(지휘자 결정)', () => {
    const names = (id: string) => BUNDLED_EXERCISES.find((e) => e.id === id)?.name ?? id
    // 장소·목표·수준·주당 횟수 전부 — 5×5(1세트 데드리프트)·맨몸·유산소 줄이 있는 템플릿까지
    for (const place of ['gym', 'dumbbell', 'bodyweight'] as const) for (const goal of ['hypertrophy', 'strength', 'fatloss', 'fitness'] as const)
      for (const level of ['new', 'some', 'experienced'] as const) for (const daysPerWeek of [2, 3, 4, 5, 6]) {
        const plan = buildPlan({ ...DEFAULT_PLAN_ANSWERS, place, goal, level, daysPerWeek }, names)
        const routine = planToRoutine(plan, 'user-test', '2026-12-08T00:00:00Z', new Set(), ROUTINE.rules)
        expect(routine.days.map((day) => dayPlanSummary(day, 0).minutes), `${place} ${goal} ${level} ${daysPerWeek}`).toEqual(plan.days.map((day) => day.minutes))
      }
  })
  it('복귀로 세트를 깎으면 분도 깎은 세트 수로 — 늘지 않는다', () => {
    const cut = push.exercises.map((ex) => ({ ...ex, sets: Math.max(1, Math.round(ex.sets * 0.7)) }))
    expect(dayPlanSummary(push, -30).minutes).toBe(estimateDayMinutes(cut))
    expect(dayPlanSummary(push, -30).minutes).toBeLessThan(dayPlanSummary(push, 0).minutes)
  })
  it('복귀 적용에서 sets = 같은 Day·returnStep으로 buildSession(mode return)이 만든 근력 세트 줄 수 합(세 단계 × 네 Day)', () => {
    for (const step of ROUTINE.rules.returnProtocol) {
      for (const day of ROUTINE.days) {
        const { session } = buildSession({ routine: ROUTINE, day: { ...day, exercises: [...day.exercises] }, mode: 'return', returnStep: step,
          sessions: [], today: '2026-11-27', sessionId: 's' })
        const rows = session.entries.filter((entry) => !entry.cardio).reduce((n, entry) => n + entry.sets.length, 0)
        expect(dayPlanSummary(day, modeAdjustFor('return', step)?.setPct ?? 0).sets, `${day.id} ${step.setPct}`).toBe(rows)
      }
    }
    expect(dayPlanSummary(push, -30).sets).toBe(15) // 기록 메모 "계획 22세트 → 15세트 생성"과 같은 수
  })
  it('가볍게 하는 날(−50)도 buildSession과 같은 세트 수다', () => {
    const { session } = buildSession({ routine: ROUTINE, day: { ...push, exercises: [...push.exercises] }, mode: 'deload', sessions: [], today: '2026-11-27', sessionId: 's' })
    expect(dayPlanSummary(push, DELOAD_SET_PCT).sets).toBe(session.entries.reduce((n, entry) => n + entry.sets.length, 0))
  })
  it('유산소는 세트에 넣지 않고 계획 분만 더한다 — 준비 5분 + 근력(1분 + 3세트 × 40초 + 쉬기 2번 × 60초) 5분 + 유산소 20분 = 30분', () => {
    const day = { ...push, exercises: [
      { ...push.exercises[0], sets: 3, restSec: 60 },
      { ...push.exercises[1], sets: 4, cardio: { type: 'treadmill', minutes: 20 } } as RoutineExercise,
    ] } as RoutineDay
    expect(dayPlanSummary(day, 0)).toEqual({ exercises: 2, sets: 3, minutes: 30 })
  })
  it('종목 0개면 모두 0 — 준비 5분만 보이지 않게', () => {
    expect(dayPlanSummary({ ...push, exercises: [] }, -30)).toEqual({ exercises: 0, sets: 0, minutes: 0 })
  })
  // PLAN DS3 검증 속성("minutes는 5의 배수"는 지휘자 결정으로 estimateDayMinutes 1분 단위가 대신한다)
  const days = fc.array(fc.record({ sets: fc.integer({ min: 1, max: 8 }), restSec: fc.integer({ min: 0, max: 300 }), cardio: fc.boolean() }), { minLength: 1, maxLength: 8 })
    .map((list) => ({ ...push, exercises: list.map(({ sets, restSec, cardio }, i) => ({ ...push.exercises[i % push.exercises.length], sets, restSec,
      ...(cardio ? { cardio: { type: 'treadmill', minutes: 10 } } : { cardio: undefined }) })) }) as RoutineDay)
  const pct = fc.integer({ min: -60, max: 0 })
  it('속성: 종목에 세트를 하나 더하면 sets·minutes가 줄지 않는다', () => {
    fc.assert(fc.property(days, pct, fc.nat(), (day, setPct, pick) => {
      const i = pick % day.exercises.length
      const more = { ...day, exercises: day.exercises.map((ex, j) => (j === i ? { ...ex, sets: ex.sets + 1 } : ex)) }
      expect(dayPlanSummary(more, setPct).sets).toBeGreaterThanOrEqual(dayPlanSummary(day, setPct).sets)
      expect(dayPlanSummary(more, setPct).minutes).toBeGreaterThanOrEqual(dayPlanSummary(day, setPct).minutes)
    }))
  })
  it('속성: setPct가 낮아지면 sets가 늘지 않는다', () => {
    fc.assert(fc.property(days, pct, pct, (day, a, b) => {
      expect(dayPlanSummary(day, Math.min(a, b)).sets).toBeLessThanOrEqual(dayPlanSummary(day, Math.max(a, b)).sets)
    }))
  })
})
