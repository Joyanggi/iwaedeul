// PLAN v2.9 DS9 — 첫 운동 팁은 끝낸 운동이 0개일 때만(파생, 저장 없음)
import { describe, expect, it } from 'vitest'
import type { Session } from '../core/types'
import { FIRST_WORKOUT_TIPS, isFirstWorkout, nextTipIndex } from './firstTips'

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

describe('DS9 첫 운동 팁 — 차례와 닫기', () => {
  it('팁은 세 개다(7절 ①②③)', () => expect(FIRST_WORKOUT_TIPS).toHaveLength(3))
  it('누르면 다음으로 가고 마지막은 닫힘(null)이다', () => {
    expect([nextTipIndex(0), nextTipIndex(1), nextTipIndex(2)]).toEqual([1, 2, null])
  })
  it('②는 결정 20의 아래 버튼 "n세트 완료"를 말한다 — 옛 동그라미 체크가 아니다', () => {
    expect(FIRST_WORKOUT_TIPS[1]).toContain('세트 완료')
    expect(FIRST_WORKOUT_TIPS[1]).not.toContain('동그라미')
  })
})
