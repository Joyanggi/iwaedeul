import { describe, expect, it } from 'vitest'
import { plateText, platesPerSide } from './plates'

describe('원판 계산', () => {
  it('큰 원판부터 한쪽에 끼운다', () => {
    expect(plateText(75)).toBe('한쪽 25 + 2.5 kg (봉 20)')
    expect(plateText(100)).toBe('한쪽 25 + 15 kg (봉 20)')
    expect(platesPerSide(142.5)).toEqual({ plates: [25, 25, 10, 1.25], shortKg: 0 })
  })
  it('봉만이면 봉만, 봉보다 가벼우면 말하지 않는다', () => {
    expect(plateText(20)).toBe('원판 없이 봉만 (20 kg)')
    expect(plateText(15)).toBeNull()
    expect(plateText(0)).toBeNull()
  })
  it('못 만드는 무게는 아래로 끼우고 모자란 만큼 알려 준다', () => {
    expect(plateText(61)).toBe('한쪽 20 kg (봉 20) · 한쪽 0.5 kg 모자라요')
    expect(plateText(23)).toBe('한쪽 1.25 kg (봉 20) · 한쪽 0.25 kg 모자라요')
  })
})
