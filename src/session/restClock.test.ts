import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { REST_OVERTIME_MAX_SEC, restClock, restRingValue } from './restClock'

const AT = Date.parse('2026-12-14T10:00:00.000Z')

describe('휴식 막대 초과 시간 (PLAN v2.9 DS4)', () => {
  it('쉬는 중에는 남은 초를 올림으로 센다(0.2초 남아도 0:01)', () => {
    expect(restClock(AT, AT - 90_000)).toEqual({ remaining: 90, over: 0 })
    expect(restClock(AT, AT - 200)).toEqual({ remaining: 1, over: 0 })
  })
  it('0초가 되면 "+0:01"부터 오른다', () => {
    expect(restClock(AT, AT)).toEqual({ remaining: 0, over: 1 })
    expect(restClock(AT, AT + 1000)).toEqual({ remaining: 0, over: 1 })
    expect(restClock(AT, AT + 12_000)).toEqual({ remaining: 0, over: 12 })
  })
  it('끝난 뒤 5분까지 세고, 넘으면 막대를 거둔다(null)', () => {
    expect(restClock(AT, AT + REST_OVERTIME_MAX_SEC * 1000)).toEqual({ remaining: 0, over: 300 })
    expect(restClock(AT, AT + REST_OVERTIME_MAX_SEC * 1000 + 1)).toBeNull()
  })
  it('속성: 종료 시각과 지금에서만 나온다 — 앱을 껐다 켜도 같은 지금이면 같은 초과 시간이고, 시간이 흐르면 줄지 않는다', () => {
    fc.assert(fc.property(fc.integer({ min: -600_000, max: 600_000 }), fc.integer({ min: 0, max: 5_000 }), (offset, later) => {
      const a = restClock(AT, AT + offset)
      expect(restClock(AT, AT + offset)).toEqual(a)
      const b = restClock(AT, AT + offset + later)
      // 쉬는 중엔 남은 초가 늘지 않고, 끝난 뒤엔 지난 초가 줄지 않는다(거둔 뒤엔 다시 나타나지 않는다)
      if (a === null) expect(b).toBeNull()
      else if (b !== null) {
        expect(b.remaining).toBeLessThanOrEqual(a.remaining)
        expect(b.over).toBeGreaterThanOrEqual(a.over)
      }
    }))
  })
  it('남은 시간 고리 = 남은/정한 시간, 정한 시간을 모르는 옛 휴식은 가득', () => {
    expect(restRingValue(45, 90)).toBe(0.5)
    expect(restRingValue(100, 90)).toBe(1)
    expect(restRingValue(30, undefined)).toBe(1)
  })
})
