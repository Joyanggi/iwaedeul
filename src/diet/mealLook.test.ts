import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { macroShares, mealIcon } from './mealLook'

describe('mealIcon — 끼니 아이콘은 이름으로 고른다 (PLAN v2.9 DS8·4절)', () => {
  it('아침·점심·저녁·간식 → 해 뜸·해·달·찻잔', () => {
    expect(['아침', '점심', '저녁', '오후 간식'].map(mealIcon)).toEqual(['breakfast', 'lunch', 'dinner', 'snack'])
  })
  it('끼니 이름이 들어간 간식("저녁 간식")은 간식 — 리뷰 반영', () => {
    expect([mealIcon('저녁 간식'), mealIcon('점심 간식')]).toEqual(['snack', 'snack'])
  })
  it('시간을 바꿔도(이름 그대로) 같은 아이콘 — 시간은 입력이 아니다, 넷에 맞지 않는 이름은 포크', () => {
    expect([mealIcon('야식'), mealIcon('운동 후')]).toEqual(['food', 'food'])
  })
})

describe('macroShares — 식단 합계 카드의 탄단지 막대 (PLAN v2.9 DS8)', () => {
  it('열량 비율로 나눈다 — 탄 100g·단 50g·지 20g(400·200·180kcal) → 51·26·23', () => {
    expect(macroShares({ carb: 100, protein: 50, fat: 20 }).map(({ macro, pct }) => [macro, pct])).toEqual([['carb', 51], ['protein', 26], ['fat', 23]])
  })
  it('0인 칸은 빼고, 다 0이면 칸이 없다(막대를 그리지 않는다)', () => {
    expect(macroShares({ carb: 0, protein: 30, fat: 0 }).map(({ macro, pct }) => [macro, pct])).toEqual([['protein', 100]])
    expect(macroShares({ carb: 0, protein: 0, fat: 0 })).toEqual([])
  })
  it('칸이 있으면 비율 합은 언제나 100, 각 칸은 0~100', () => {
    const g = fc.double({ min: 0, max: 500, noNaN: true })
    fc.assert(fc.property(g, g, g, (carb, protein, fat) => {
      const shares = macroShares({ carb, protein, fat })
      if (shares.length) expect(shares.reduce((sum, { pct }) => sum + pct, 0)).toBe(100)
      for (const { pct } of shares) { expect(pct).toBeGreaterThanOrEqual(0); expect(pct).toBeLessThanOrEqual(100) }
    }))
  })
})
