import { describe, expect, it } from 'vitest'
import { dietGoalProgress, parseDietGoal, readDietGoals } from './dietGoals'

describe('식단 하루 목표', () => {
  it('빈칸은 목표 없음, 범위 밖·소수·글자는 거절한다', () => {
    expect(parseDietGoal('', 'kcal')).toBeNull()
    expect(parseDietGoal('2,000', 'kcal')).toBe(2000)
    expect(parseDietGoal('20000', 'kcal')).toBeUndefined()
    expect(parseDietGoal('140.5', 'proteinG')).toBeUndefined()
    expect(parseDietGoal('abc', 'proteinG')).toBeUndefined()
  })

  it('저장된 값이 깨져 있으면 목표 없음으로 읽는다', () => {
    expect(readDietGoals(null)).toEqual({ kcal: null, proteinG: null })
    expect(readDietGoals({ kcal: 2100, proteinG: '140' })).toEqual({ kcal: 2100, proteinG: null })
    expect(readDietGoals({ kcal: 99999, proteinG: 140 })).toEqual({ kcal: null, proteinG: 140 })
  })

  // v2.9 DS8: 넘친 열량은 "목표보다 n kcal 더"(혼내지 않는 말 — 설계서 DS8 검증)
  it('열량은 남은 양과 넘친 양을, 단백질은 채우면 채웠다고 말한다', () => {
    expect(dietGoalProgress(1500, 2000, 'kcal')).toEqual({ ratio: 0.75, text: '500 kcal 남았어요', over: false })
    expect(dietGoalProgress(2300, 2000, 'kcal')).toMatchObject({ text: '목표보다 300 kcal 더', over: true })
    expect(dietGoalProgress(2000, 2000, 'kcal').text).toBe('목표를 채웠어요')
    expect(dietGoalProgress(150, 140, 'proteinG')).toMatchObject({ text: '목표를 채웠어요', over: false })
    expect(dietGoalProgress(99.6, 140, 'proteinG').text).toBe('40 g 남았어요')
  })
})
