import { describe, expect, it } from 'vitest'
import { dietGoalProgress, parseDietGoal, readDietGoals, suggestDietGoals } from './dietGoals'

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

describe('목표 계산기', () => {
  const base = { male: true, age: 30, heightCm: 175, weightKg: 75, activity: 1, goal: 1 }
  it('남자 30세 175cm 75kg 주 3~4회 유지 → 기초 1699 × 1.55 ≈ 2630 kcal, 단백질 120 g', () => {
    expect(suggestDietGoals(base)).toEqual({ kcal: 2630, proteinG: 120, maintenance: 2630 })
  })
  it('감량은 500 빼고 단백질 2 g/kg, 증량은 300 더한다', () => {
    expect(suggestDietGoals({ ...base, goal: 0 })).toEqual({ kcal: 2130, proteinG: 150, maintenance: 2630 })
    expect(suggestDietGoals({ ...base, goal: 2 })?.kcal).toBe(2930)
  })
  it('감량해도 기초대사량 아래로 내리지 않는다', () => {
    // 여자 60세 150cm 40kg: 기초 400+937.5-300-161 = 876.5 → 유지 1210, 감량 710 → 기초 880
    expect(suggestDietGoals({ male: false, age: 60, heightCm: 150, weightKg: 40, activity: 0, goal: 0 })?.kcal).toBe(880)
  })
  it('말이 안 되는 몸 값은 계산하지 않는다', () => {
    expect(suggestDietGoals({ ...base, heightCm: 17.5 })).toBeNull()
    expect(suggestDietGoals({ ...base, weightKg: NaN })).toBeNull()
    expect(suggestDietGoals({ ...base, age: 5 })).toBeNull()
  })
})
