import { describe, expect, it } from 'vitest'
import { completedCount, levelOf, stackWindow } from './level'
import { completedSession } from './testFixtures'

describe('내 레벨 (PLAN v2.9 DS10)', () => {
  it('levelOf: 0 → 1·0/7·7, 6 → 1·6/7·1, 7 → 2·0/7·7, 45 → 7·3/7·4', () => {
    expect(levelOf(0)).toEqual({ level: 1, inLevel: 0, toNext: 7 })
    expect(levelOf(6)).toEqual({ level: 1, inLevel: 6, toNext: 1 })
    expect(levelOf(7)).toEqual({ level: 2, inLevel: 0, toNext: 7 })
    expect(levelOf(45)).toEqual({ level: 7, inLevel: 3, toNext: 4 })
  })

  it('levelOf: 주 3번 하는 사람 — 한 달 13번 → 2, 석 달 39번 → 6, 일 년 156번 → 23', () => {
    expect([13, 39, 156].map((n) => levelOf(n).level)).toEqual([2, 6, 23])
  })

  it('stackWindow: 1 → 1~10, 7 → 1~10, 8 → 2~11, 40 → 34~43', () => {
    const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i)
    expect(stackWindow(1)).toEqual(range(1, 10))
    expect(stackWindow(7)).toEqual(range(1, 10))
    expect(stackWindow(8)).toEqual(range(2, 11))
    expect(stackWindow(40)).toEqual(range(34, 43))
  })

  it('completedCount: 마친 운동만 센다(끝나지 않은 세션은 빼고)', () => {
    const done = completedSession({ dayId: 'd1', date: '2026-12-01' })
    const open = { ...completedSession({ dayId: 'd1', date: '2026-12-02' }), endedAt: undefined }
    expect(completedCount([done, open, done])).toBe(2)
  })
})
