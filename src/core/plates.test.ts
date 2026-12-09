import { describe, expect, it } from 'vitest'
import { plateText, platesPerSide, readPlateSetup } from './plates'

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
  it('봉 무게와 가진 원판을 고를 수 있고, 이상한 설정 값은 기본으로', () => {
    const noBig = readPlateSetup(15, [20, 10, 5, 2.5])
    expect(noBig).toEqual({ bar: 15, plates: [20, 10, 5, 2.5] })
    expect(plateText(75, noBig)).toBe('한쪽 20 + 10 kg (봉 15)')
    expect(plateText(16, noBig)).toBe('원판 없이 봉만 (15 kg) · 한쪽 0.5 kg 모자라요')
    expect(readPlateSetup(17, 'x')).toEqual({ bar: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25] })
    expect(readPlateSetup(20, [3])).toEqual(readPlateSetup(undefined, undefined))
  })
  it('원판을 일부만 가졌으면 큰 것부터가 아니라 맞아떨어지는 조합을 찾는다', () => {
    const gym = readPlateSetup(20, [25, 20, 10, 2.5, 1.25])
    expect(plateText(100, gym)).toBe('한쪽 20 + 20 kg (봉 20)')
    expect(platesPerSide(102.5, gym)).toEqual({ plates: [20, 20, 1.25], shortKg: 0 }) // 같은 무게면 원판 수가 적은 쪽
  })
})
