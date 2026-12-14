import { describe, expect, it } from 'vitest'
import { completedCount, levelOf, stackPlates, stackWindow } from './level'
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

  it('stackPlates: 레벨 7·3칸 → 1~7번 켬, 8번 3/7, 9·10번 빈 판, 핀은 위에서 7번째, 창은 그대로', () => {
    const { plates, pinRow, shifted } = stackPlates(7, 3)
    expect(plates.filter((p) => p.lit).map((p) => p.n)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(plates.map((p) => p.next)).toEqual([0, 0, 0, 0, 0, 0, 0, 3 / 7, 0, 0])
    expect([pinRow, shifted, plates.some((p) => p.lighting)]).toEqual([6, false, false])
  })
  it('stackPlates 오름: 레벨 8 → 판 11장(1~11, 창이 한 칸 내려감), 8번은 다 찬 다음 판에서 켜지고 핀은 7번째 칸에 머문다', () => {
    const { plates, pinRow, shifted } = stackPlates(8, 0, true)
    expect(plates.map((p) => p.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    expect(plates.filter((p) => p.lit).map((p) => p.n)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(plates.filter((p) => p.lighting).map((p) => [p.n, p.next])).toEqual([[8, 1]])
    expect(plates.filter((p) => p.next > 0).map((p) => p.n)).toEqual([8])
    expect([pinRow, shifted]).toEqual([6, true])
  })
  it('stackPlates 오름: 레벨 3 → 창은 1~10 그대로, 핀은 3번 판(앞 장면은 한 칸 위 2번 판)', () => {
    const { plates, pinRow, shifted } = stackPlates(3, 0, true)
    expect(plates).toHaveLength(10)
    expect([pinRow, shifted]).toEqual([2, false])
    expect(plates.filter((p) => p.lit).map((p) => p.n)).toEqual([1, 2])
  })
  it('stackPlates 기록 0: 레벨 1 — 핀은 1번 판, 2번 판은 빈 칸', () => {
    const { plates, pinRow } = stackPlates(1, 0)
    expect(pinRow).toBe(0)
    expect(plates[1]).toEqual({ n: 2, lit: false, lighting: false, next: 0 })
  })
})
