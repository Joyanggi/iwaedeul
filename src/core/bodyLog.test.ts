import { describe, expect, it } from 'vitest'
import { bodyLogKey, bodyTrend, fourWeekChange, parseBodyKg, readBodyLog, withBodyEntry } from './bodyLog'

const rows = (entries: [string, unknown][]) => entries.map(([date, value]) => ({ key: bodyLogKey(date), value }))

describe('체중 기록', () => {
  it('날짜 키에서 날짜순으로 읽고, 지운 날(null)·깨진 값·다른 설정은 버린다', () => {
    expect(readBodyLog([
      ...rows([['2026-12-09', { kg: 74.8 }], ['2026-12-01', { kg: 76 }], ['2026-12-03', null], ['2026-12-04', { kg: 900 }], ['12/2', { kg: 70 }]]),
      { key: 'bodyWeightKg', value: 75 },
    ])).toEqual([{ date: '2026-12-01', kg: 76 }, { date: '2026-12-09', kg: 74.8 }])
  })

  it('입력은 소수 한 자리, 20~300kg만 받는다', () => {
    expect(parseBodyKg('74.86')).toBe(74.9)
    expect(parseBodyKg('74,5')).toBe(74.5)
    expect(parseBodyKg('')).toBeUndefined()
    expect(parseBodyKg('7')).toBeUndefined()
  })

  it('같은 날 다시 적으면 덮고, 지우면 그날만 빠진다', () => {
    const log = withBodyEntry(withBodyEntry([], '2026-12-02', 75), '2026-12-01', 76)
    expect(withBodyEntry(log, '2026-12-01', 75.5)).toEqual([{ date: '2026-12-01', kg: 75.5 }, { date: '2026-12-02', kg: 75 }])
    expect(withBodyEntry(log, '2026-12-01', null)).toEqual([{ date: '2026-12-02', kg: 75 }])
  })

  it('추세는 하루 튄 값을 1/4만 따라가고, 4주 변화는 추세끼리 뺀다', () => {
    const log = readBodyLog(rows([['2026-11-01', { kg: 80 }], ['2026-11-02', { kg: 84 }], ['2026-11-29', { kg: 78 }]]))
    expect(bodyTrend(log).map((p) => p.trend)).toEqual([80, 81, 80.3])
    expect(fourWeekChange(log)).toBe(0.3) // 80.3 − 80(11-01, 28일 전 마지막 기록)
    expect(fourWeekChange(log.slice(1))).toBeUndefined()
  })
})
