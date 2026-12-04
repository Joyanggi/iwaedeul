import { describe, expect, it } from 'vitest'
import { applyReturnPreference, readReturnPreference, RETURN_PROFILE_KEY, RETURN_RECOMMENDATIONS_KEY } from './returnPreference'
import { buildSession } from './sessionFactory'
import { returnStepFor } from './suggestNextDay'
import { ROUTINE } from './testFixtures'
import type { ReturnProtocolStep } from './types'

describe('복귀 조정 설정', () => {
  const standard = returnStepFor(ROUTINE, 16)!
  const lighter = readReturnPreference([{ key: RETURN_PROFILE_KEY, value: 'lighter' }])
  const fewer = readReturnPreference([{ key: RETURN_PROFILE_KEY, value: 'fewerReps' }])

  it('기존 사용자는 기본 프로필을 유지하고, 추천이 꺼지면 조정을 쓰지 않는다', () => {
    expect(applyReturnPreference(standard, readReturnPreference([]))).toBe(standard)
    expect(applyReturnPreference(standard, readReturnPreference([{ key: RETURN_RECOMMENDATIONS_KEY, value: false }]))).toBeUndefined()
    expect(applyReturnPreference(undefined, lighter)).toBeUndefined()
  })

  it('유지 구간만 중량 한 단계 낮추고 공백별 세트 감소를 유지한다', () => {
    expect(applyReturnPreference(standard, lighter)).toMatchObject({ weightRule: 'oneStep', setPct: standard.setPct })
    const longGap = returnStepFor(ROUTINE, 90)!
    expect(applyReturnPreference(longGap, lighter)).toBe(longGap)
  })

  it('횟수 설정은 실제로 생성한 세트와 기록의 복귀 설정에 반영한다', () => {
    const build = (returnStep: ReturnProtocolStep) => buildSession({
      routine: ROUTINE, day: ROUTINE.days[0], mode: 'return', phase: 0, sessions: [],
      today: '2026-12-04', now: new Date(2026, 11, 4), sessionId: 'return-test', returnStep,
    }).session
    const regular = build(standard)
    const adjusted = build(applyReturnPreference(standard, fewer)!)
    expect(adjusted.modeAdjust).toMatchObject({ repReduction: 2, targetRIR: 4 })
    expect(adjusted.entries.flatMap((entry) => entry.sets.map((set) => set.reps)))
      .toEqual(regular.entries.flatMap((entry) => entry.sets.map((set) => Math.max(1, set.reps - 2))))
  })
})
