import { describe, expect, it } from 'vitest'
import { autoRecordsNow, clampRest, countedReps, readRepCounter, readRestOverrides, repPhaseAt, restSecondsFor, retimedLeft, withRestOverride } from './restSettings'

describe('휴식 타이머 설정', () => {
  it('직접 정한 값 → 권장 → 90초', () => {
    expect(restSecondsFor({ a: 120 }, 'a', 60)).toBe(120)
    expect(restSecondsFor({}, 'a', 60)).toBe(60)
    expect(restSecondsFor({}, 'a', undefined)).toBe(90)
  })
  it('5초 단위 · 10초~1시간으로 자른다, 이상한 값은 버린다', () => {
    expect([clampRest(93), clampRest(2), clampRest(99999)]).toEqual([95, 10, 3600])
    expect(readRestOverrides({ a: 61, b: 'x', c: Number.NaN })).toEqual({ a: 60 })
    expect([readRestOverrides(null), readRestOverrides([1])]).toEqual([{}, {}])
  })
  it('자동으로 돌리면 지우고 직접이면 바꾼다', () => {
    expect(withRestOverride({ a: 60, b: 30 }, 'a', null)).toEqual({ b: 30 })
    expect(withRestOverride({ b: 30 }, 'a', 122)).toEqual({ b: 30, a: 120 })
  })
})

describe('지금 휴식 길이 바꾸기(#162 리뷰 고칠 것 1 — 직접 시작·멈춘 휴식도)', () => {
  it('90초 휴식에서 30초 쉬고(60초 남음) 2:30으로 바꾸면 120초 남는다', () => {
    expect(retimedLeft(60, 90, 150)).toBe(120)
  })
  it('멈춘 휴식도 같은 셈 — 남은 초(paused)와 전체 길이로', () => {
    expect(retimedLeft(45, 90, 60)).toBe(15)
  })
  it('이미 쉰 시간보다 짧게 줄이면 1초 남는다(바로 끝)', () => {
    expect(retimedLeft(10, 90, 60)).toBe(1)
  })
  it('전체 길이가 없는 옛 휴식은 쉰 시간이 0으로 본다', () => {
    expect(retimedLeft(40, undefined, 120)).toBe(120)
  })
})

describe('반복수 카운트', () => {
  const setup = { perRepSec: 2, prepSec: 3 }
  it('준비 3·2·1 → 회마다 세고 → 끝', () => {
    expect(repPhaseAt(0, 2, setup)).toEqual({ kind: 'prep', left: 3 })
    expect(repPhaseAt(2500, 2, setup)).toEqual({ kind: 'prep', left: 1 })
    expect(repPhaseAt(3000, 2, setup)).toEqual({ kind: 'rep', count: 1, fraction: 0, beat: 1 })
    expect(repPhaseAt(6000, 2, setup)).toEqual({ kind: 'rep', count: 2, fraction: 0.5, beat: 3 })
    expect(repPhaseAt(7000, 2, setup)).toEqual({ kind: 'done' })
  })
  it('준비 0초면 바로 1회', () => {
    expect(repPhaseAt(0, 1, { perRepSec: 1, prepSec: 0 })).toEqual({ kind: 'rep', count: 1, fraction: 0, beat: 1 })
  })
  it('박자 점은 한 회를 넷으로 나눠 한 칸씩 찬다(2초 템포면 0.5초마다), 회가 바뀌면 다시 1', () => {
    const beats = [0, 499, 500, 1000, 1500, 1999, 2000].map((ms) => repPhaseAt(ms, 2, { perRepSec: 2, prepSec: 0 }))
    expect(beats.map((phase) => phase.kind === 'rep' ? phase.beat : null)).toEqual([1, 1, 2, 3, 4, 4, 1])
  })
  it('저장 값은 범위 안으로, 없으면 기본', () => {
    expect(readRepCounter(null)).toEqual({ perRepSec: 2.5, prepSec: 3, voice: true, autoRecord: true, restAfterRecord: true })
    expect(readRepCounter({ perRepSec: 9, prepSec: -1 })).toEqual({ perRepSec: 6, prepSec: 0, voice: true, autoRecord: true, restAfterRecord: true })
    // 목소리는 끈 것만 끈다(옛 저장 값엔 칸이 없다 → 켬)
    expect(readRepCounter({ perRepSec: 2, prepSec: 3, voice: false }).voice).toBe(false)
    expect(readRepCounter({ voice: 'no' }).voice).toBe(true)
    // 자동 기록·기록하면 휴식도 끈 것만 끈다
    expect(readRepCounter({ autoRecord: false, restAfterRecord: false })).toMatchObject({ autoRecord: false, restAfterRecord: false })
    expect(readRepCounter({ autoRecord: 0, restAfterRecord: 'off' })).toMatchObject({ autoRecord: true, restAfterRecord: true })
  })
})

describe('반복수 카운트 세트 기록(#162 5차 5절)', () => {
  const setup = { perRepSec: 2, prepSec: 3 }
  const at = (ms: number) => repPhaseAt(ms, 5, setup)
  it('끝까지 센 회만 — 준비 중 0, 세는 중인 회는 빼고, 끝이면 설정한 회 전부', () => {
    expect(countedReps(at(0), 5)).toBe(0)
    expect(countedReps(at(3000), 5)).toBe(0) // 1회 시작(목소리 '하나') — 아직 0회
    expect(countedReps(at(4999), 5)).toBe(0)
    expect(countedReps(at(5000), 5)).toBe(1) // 2회 시작 = 1회 끝
    expect(countedReps(at(11999), 5)).toBe(4)
    expect(countedReps(at(13000), 5)).toBe(5)
  })
  it('자동 기록은 켜 있고 다 셌을 때만', () => {
    expect(autoRecordsNow(at(13000), { autoRecord: true })).toBe(true)
    expect(autoRecordsNow(at(12999), { autoRecord: true })).toBe(false)
    expect(autoRecordsNow(at(13000), { autoRecord: false })).toBe(false)
  })
})
