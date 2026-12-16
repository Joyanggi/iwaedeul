import { describe, expect, it } from 'vitest'
import { barbellPlates, barbellScene, completedCount, levelOf, levelRise } from './level'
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

  it('completedCount: 마친 운동만 센다(끝나지 않은 세션은 빼고)', () => {
    const done = completedSession({ dayId: 'd1', date: '2026-12-01' })
    const open = { ...completedSession({ dayId: 'd1', date: '2026-12-02' }), endedAt: undefined }
    expect(completedCount([done, open, done])).toBe(2)
  })

})

describe('바벨 레벨 그림 (PLAN v2.9 DS10 — #162 4차에 바벨 하나로)', () => {
  it('barbellPlates: 1 → 없음, 5 → [5], 7 → [5, 2.5], 13 → [15], 40 → [25, 20, 2.5, 1.25], 100 → [25×4, 20, 2.5, 1.25], 161 → [25×8], 300 → [25×8]', () => {
    expect(barbellPlates(1)).toEqual([])
    expect(barbellPlates(5)).toEqual([5])
    expect(barbellPlates(7)).toEqual([5, 2.5])
    expect(barbellPlates(13)).toEqual([15])
    expect(barbellPlates(40)).toEqual([25, 20, 2.5, 1.25])
    expect(barbellPlates(100)).toEqual([25, 25, 25, 25, 20, 2.5, 1.25])
    expect(barbellPlates(161)).toEqual(Array(8).fill(25))
    expect(barbellPlates(300)).toEqual(Array(8).fill(25))
  })
  it('levelRise: 판이 합쳐지는 4→5도 원판을 더 끼움, 161까지 more, 162부터 봉이 차서 full(지휘자 결정 3)', () => {
    expect([2, 5, 161].map(levelRise)).toEqual(['more', 'more', 'more'])
    expect([162, 300].map(levelRise)).toEqual(['full', 'full'])
  })
  it('barbellScene 오름: 7은 바깥 1.25가 사라지고 2.5가 나타남(6 = 5·1.25), 3은 1.25가 2.5로 바뀜, 5는 2.5·1.25가 사라지고 5가 나타남(합쳐짐), 162는 봉이 차서 그대로, 정지 장면은 전부 그대로', () => {
    expect(barbellScene(7, true)).toEqual({ now: [5, 2.5], kept: 1, leaving: [1.25] })
    expect(barbellScene(3, true)).toEqual({ now: [2.5], kept: 0, leaving: [1.25] })
    expect(barbellScene(5, true)).toEqual({ now: [5], kept: 0, leaving: [2.5, 1.25] })
    expect(barbellScene(162, true)).toEqual({ now: Array(8).fill(25), kept: 8, leaving: [] })
    expect(barbellScene(40)).toEqual({ now: [25, 20, 2.5, 1.25], kept: 4, leaving: [] })
  })
})
