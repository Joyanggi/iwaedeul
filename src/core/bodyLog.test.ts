import { describe, expect, it } from 'vitest'
import { bodyLogKey, bodyTrend, fourWeekChange, maintenanceKcal, parseBodyKg, readBodyLog, withBodyEntry } from './bodyLog'
import { addDays } from './dates'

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

describe('유지 열량 추정', () => {
  const today = '2026-12-22'
  const days = (n: number, kcal: number) => Array.from({ length: n }, (_, i) => ({ date: addDays(today, -1 - i), kcal }))
  const flat = Array.from({ length: 10 }, (_, i) => ({ date: addDays(today, -20 + i * 2), kg: 70 }))
  it('체중이 그대로면 평균 섭취가 유지 열량이다', () => {
    expect(maintenanceKcal(days(14, 2300), flat, today)).toBe(2300)
  })
  it('체중이 줄면 줄어든 만큼(7700 kcal/kg ÷ 첫·마지막 체중 사이 일수) 유지 열량이 섭취보다 높다', () => {
    // 하루 0.05 kg씩 21일 — 추세(EMA)는 실제 감소(1 kg)보다 덜 따라가 약 0.85 kg / 20일 → +328
    const falling = Array.from({ length: 21 }, (_, i) => ({ date: addDays(today, -21 + i), kg: 80 - i * 0.05 }))
    expect(maintenanceKcal(days(20, 2000), falling, today)).toBe(2330)
  })
  it('열량 14일·체중 8번·체중 기간 14일이 안 되면 말하지 않는다(오늘·덜 적은 날은 세지 않는다)', () => {
    expect(maintenanceKcal(days(13, 2300), flat, today)).toBeUndefined()
    expect(maintenanceKcal([...days(13, 2300), { date: today, kcal: 2300 }, { date: addDays(today, -15), kcal: 250 }], flat, today)).toBeUndefined()
    expect(maintenanceKcal(days(14, 2300), flat.slice(0, 7), today)).toBeUndefined()
    const lastWeekOnly = Array.from({ length: 8 }, (_, i) => ({ date: addDays(today, -8 + i), kg: 70 }))
    expect(maintenanceKcal(days(14, 2300), lastWeekOnly, today)).toBeUndefined()
  })
  it('덜 적은 날은 평균을 끌어내리지 않고, 오타 체중으로 말이 안 되는 값이면 숨긴다', () => {
    expect(maintenanceKcal([...days(14, 2300), ...[16, 17, 18, 19].map((d) => ({ date: addDays(today, -d), kcal: 250 }))], flat, today)).toBe(2300)
    const typo = [...flat.slice(0, 9), { date: addDays(today, -1), kg: 170 }]
    expect(maintenanceKcal(days(14, 2300), typo, today)).toBeUndefined()
  })
})
