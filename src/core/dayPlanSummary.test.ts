import { describe, expect, it } from 'vitest'
import { buildSession } from './sessionFactory'
import { dayPlanSummary, DELOAD_SET_PCT, modeAdjustFor } from './setPlan'
import { ROUTINE } from './testFixtures'
import type { RoutineDay, RoutineExercise } from './types'

const push = ROUTINE.days[0]

describe('dayPlanSummary — 오늘 hero "n가지 운동 · n세트 · 약 n분" (PLAN v2.9 DS3·R7)', () => {
  it('setPct 0이면 루틴 세트 합 — Push 7가지 운동 22세트, (세트 × (45초 + 쉬는 시간)) 3390초 → 약 55분', () => {
    expect(dayPlanSummary(push, 0)).toEqual({ exercises: 7, sets: 22, minutes: 55 })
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
  it('유산소는 세트에 넣지 않고 계획 분만 더한다 — 근력 3세트(쉬기 60초) 5.25분 + 유산소 20분 = 25.25 → 25분', () => {
    const day = { ...push, exercises: [
      { ...push.exercises[0], sets: 3, restSec: 60 },
      { ...push.exercises[1], sets: 4, cardio: { type: 'treadmill', minutes: 20 } } as RoutineExercise,
    ] } as RoutineDay
    expect(dayPlanSummary(day, 0)).toEqual({ exercises: 2, sets: 3, minutes: 25 })
  })
  it('종목 0개면 모두 0', () => {
    expect(dayPlanSummary({ ...push, exercises: [] }, -30)).toEqual({ exercises: 0, sets: 0, minutes: 0 })
  })
})
