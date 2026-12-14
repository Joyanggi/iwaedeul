import { describe, expect, it } from 'vitest'
import { barbellPlates, barbellScene, completedCount, kettlebellScene, kettlebellStage, levelOf, levelRise, readLevelArt, stackPlates, stackWindow } from './level'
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

describe('레벨 그림 옵션 (PLAN v2.9 DS10, 사람 결정 11)', () => {
  it('kettlebellStage: 1 → 1·0, 12 → 12·0, 13 → 12·1, 24 → 12·1, 25 → 12·2, 100 → 12·8', () => {
    expect([1, 12, 13, 24, 25, 100].map((lv) => kettlebellStage(lv))).toEqual([
      { size: 1, done: 0 }, { size: 12, done: 0 }, { size: 12, done: 1 }, { size: 12, done: 1 }, { size: 12, done: 2 }, { size: 12, done: 8 },
    ])
  })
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
  it("readLevelArt: 'kettlebell'·'barbell'은 그대로, undefined·'pixel'·숫자·null → 'stack'", () => {
    expect([readLevelArt('kettlebell'), readLevelArt('barbell'), readLevelArt('stack')]).toEqual(['kettlebell', 'barbell', 'stack'])
    expect([undefined, 'pixel', 3, null].map(readLevelArt)).toEqual(['stack', 'stack', 'stack', 'stack'])
  })
  it('levelRise 케틀벨: 2~12 커짐, 13·25·37 하나를 다 키움, 14~24·26 숫자만(크기 최대, 지휘자 결정 2)', () => {
    expect([2, 12].map((lv) => levelRise('kettlebell', lv))).toEqual(['grow', 'grow'])
    expect([13, 25, 37].map((lv) => levelRise('kettlebell', lv))).toEqual(['done', 'done', 'done'])
    expect([14, 24, 26].map((lv) => levelRise('kettlebell', lv))).toEqual(['number', 'number', 'number'])
  })
  it('levelRise 바벨: 판이 합쳐지는 4→5도 원판을 더 끼움, 161까지 more, 162부터 봉이 차서 full(지휘자 결정 3) · 웨이트 스택은 pin', () => {
    expect([2, 5, 161].map((lv) => levelRise('barbell', lv))).toEqual(['more', 'more', 'more'])
    expect([162, 300].map((lv) => levelRise('barbell', lv))).toEqual(['full', 'full'])
    expect(levelRise('stack', 8)).toBe('pin')
  })
  it('kettlebellScene: 정지 장면은 바뀌는 것 없음, 옆 줄은 3개까지(레벨 100 = 다 키운 8개 중 3개)', () => {
    expect(kettlebellScene(7)).toEqual({ size: 7, done: 0, side: 0, fromSize: 7, oldNumber: null, arriving: false })
    expect(kettlebellScene(100)).toMatchObject({ size: 12, done: 8, side: 3 })
    expect(kettlebellScene(40, false)).toMatchObject({ side: 3, oldNumber: null, arriving: false })
  })
  it('kettlebellScene 오름: 7은 6→7단계로 커지며 숫자 6이 7로(리뷰 Nit — 앞 장면은 앞 레벨), 13은 옆 줄에 하나가 옮겨 오고 12가 사라짐, 14는 숫자만, 37(3개째)은 옮겨 오고 49(다 키운 4개째)는 옮겨 오지 않고 ×n만', () => {
    expect(kettlebellScene(7, true)).toMatchObject({ fromSize: 6, size: 7, oldNumber: 6, arriving: false })
    expect(kettlebellScene(13, true)).toMatchObject({ fromSize: 12, size: 12, oldNumber: 12, arriving: true, side: 1 })
    expect(kettlebellScene(14, true)).toMatchObject({ fromSize: 12, oldNumber: 13, arriving: false })
    expect(kettlebellScene(37, true)).toMatchObject({ done: 3, side: 3, arriving: true })
    expect(kettlebellScene(49, true)).toMatchObject({ done: 4, side: 3, oldNumber: 48, arriving: false })
  })
  it('barbellScene 오름: 7은 바깥 1.25가 사라지고 2.5가 나타남(6 = 5·1.25), 3은 1.25가 2.5로 바뀜, 5는 2.5·1.25가 사라지고 5가 나타남(합쳐짐), 162는 봉이 차서 그대로, 정지 장면은 전부 그대로', () => {
    expect(barbellScene(7, true)).toEqual({ now: [5, 2.5], kept: 1, leaving: [1.25] })
    expect(barbellScene(3, true)).toEqual({ now: [2.5], kept: 0, leaving: [1.25] })
    expect(barbellScene(5, true)).toEqual({ now: [5], kept: 0, leaving: [2.5, 1.25] })
    expect(barbellScene(162, true)).toEqual({ now: Array(8).fill(25), kept: 8, leaving: [] })
    expect(barbellScene(40)).toEqual({ now: [25, 20, 2.5, 1.25], kept: 4, leaving: [] })
  })
})
