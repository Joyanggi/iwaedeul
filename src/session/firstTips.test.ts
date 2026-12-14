// PLAN v2.9 DS9 — 첫 운동 팁은 끝낸 운동이 0개일 때만(파생, 저장 없음)
import { describe, expect, it } from 'vitest'
import type { Session } from '../core/types'
import type { SetRecord } from '../core/types'
import { doneButtonLabel, firstWorkoutTips, isFirstWorkout, nextTipIndex } from './firstTips'

const session = (id: string, endedAt?: string) => ({ id, endedAt }) as unknown as Session

describe('DS9 첫 운동 팁 — 끝낸 운동 0개일 때만', () => {
  it('끝낸 운동이 없으면 지금 하는 운동에 팁이 나온다', () => {
    const now = session('a')
    expect(isFirstWorkout([now], now)).toBe(true)
  })
  it('두 번째 운동에서는 안 나온다 — 앞 운동이 끝나 있다(파생 확인)', () => {
    const first = session('a', '2026-12-01T10:00:00Z')
    const second = session('b')
    expect(isFirstWorkout([first, second], second)).toBe(false)
  })
  it('지난 기록을 여는 화면(끝난 운동)에는 안 나온다', () => {
    const done = session('a', '2026-12-01T10:00:00Z')
    expect(isFirstWorkout([done], done)).toBe(false)
  })
  it('다른 열린 기록이 있어도 끝낸 운동이 없으면 나온다', () => {
    const now = session('b')
    expect(isFirstWorkout([session('a'), now], now)).toBe(true)
  })
})

const set = (done: boolean, warmup = false) => ({ done, warmup }) as unknown as SetRecord

describe('DS9 첫 운동 팁 — 차례와 닫기', () => {
  const tips = firstWorkoutTips('1세트 완료')
  it('팁은 세 개다(7절 ①②③)', () => expect(tips).toHaveLength(3))
  it('누르면 다음으로 가고 마지막은 닫힘(null)이다', () => {
    expect([nextTipIndex(0, tips.length), nextTipIndex(1, tips.length), nextTipIndex(2, tips.length)]).toEqual([1, 2, null])
  })
  it("②는 실제 버튼 글자 '1세트 완료'로 보여 준다 — 자리표 n이나 옛 동그라미가 아니다(지휘자 결정)", () => {
    expect(tips[1]).toBe("'1세트 완료'를 누르면 세트 끝, 쉬는 시간이 시작돼요")
    expect(tips[1]).not.toMatch(/n세트|동그라미/)
  })
  it('할 세트가 없으면(유산소 등) 없는 버튼을 말하지 않고 일반 문장으로', () => {
    expect(firstWorkoutTips(null)[1]).toBe('세트를 끝낼 때마다 완료를 누르면 쉬는 시간이 시작돼요')
  })
  it('버튼 글자는 지금 할 세트를 따른다 — 끝낸 세트는 건너뛰고, 워밍업은 따로 센다', () => {
    expect(doneButtonLabel([set(false), set(false)])).toBe('1세트 완료')
    expect(doneButtonLabel([set(true), set(true), set(false)])).toBe('3세트 완료')
    expect(doneButtonLabel([set(false, true), set(false)])).toBe('워밍업 1 완료')
    expect(doneButtonLabel([set(true, true), set(false)])).toBe('1세트 완료')
    expect(doneButtonLabel([set(true)])).toBeNull()
    expect(doneButtonLabel([])).toBeNull()
  })
})
