import { describe, expect, it } from 'vitest'
import { detectPrs, topPrPerRecord } from '../core/pr'
import type { Session, SetRecord } from '../core/types'
import { prSetIndex } from './prSet'

const set = (weight: number, reps: number, extra: Partial<SetRecord> = {}): SetRecord => ({ weight, reps, done: true, ...extra })
const session = (id: string, date: string, sets: SetRecord[], endedAt?: string): Session => ({
  id, date, startedAt: `${date}T10:00:00.000Z`, endedAt, routineId: 'r', dayId: 'd', mode: 'normal',
  entries: [{ recordKey: 'bench@d', sets, skipped: false, performedOrder: 1 }],
} as unknown as Session)

/** 판정 함수가 낸 기록으로 세트를 되짚는다 — 판정과 화면이 어긋나지 않는지 */
const hitOf = (before: SetRecord[], now: SetRecord[], date = '2026-12-14') => {
  const target = session('now', date, now)
  return topPrPerRecord(detectPrs([session('past', '2026-12-01', before, '2026-12-01T11:00:00.000Z'), target], target))[0]
}

describe('새 기록 칩 자리 — 기록을 깬 세트 (PLAN v2.9 DS4, 시안 ★)', () => {
  it('최고 무게 기록은 그 무게를 든 첫 세트', () => {
    const now = [set(60, 8), set(62.5, 6), set(62.5, 5)]
    const hit = hitOf([set(60, 8)], now)
    expect(hit?.kind).toBe('weight')
    expect(prSetIndex(now, hit!, '2026-12-14')).toBe(1)
  })
  it('추정 최대 무게 기록은 그 값을 낸 세트(같은 무게에서 횟수가 늘어난 세트)', () => {
    const now = [set(60, 8), set(60, 8), set(60, 10)]
    const hit = { recordKey: 'bench@d', kind: 'e1rm' as const, value: 80, previous: 76 }
    expect(prSetIndex(now, hit, '2026-12-14')).toBe(2)
  })
  it('횟수 기록은 그 무게에서 그 횟수를 한 세트', () => {
    // 앞 세트가 같은 횟수라도 무게가 다르면 그 기록이 아니다
    const now = [set(70, 9), set(60, 9), set(60, 9)]
    const hit = { recordKey: 'bench@d', kind: 'reps' as const, value: 9, previous: 8, atWeight: 60 }
    expect(prSetIndex(now, hit, '2026-12-14')).toBe(1)
  })
  it('워밍업·안 끝낸 세트는 고르지 않는다', () => {
    const now = [set(62.5, 3, { warmup: true }), set(62.5, 6, { done: false }), set(62.5, 6)]
    expect(prSetIndex(now, { recordKey: 'bench@d', kind: 'weight', value: 62.5, previous: 60 }, '2026-12-14')).toBe(2)
  })
  it('판정이 낸 e1RM 기록(12회 넘는 세트를 뺀 새 셈)도 찾는다', () => {
    const now = [set(60, 15), set(60, 11)]
    const hit = hitOf([set(60, 8)], now)
    expect(hit?.kind).toBe('e1rm')
    expect(prSetIndex(now, hit!, '2026-12-14')).toBe(1)
  })
  it('새 셈 날에는 옛 셈으로 같은 값이 나오는 12회 넘는 세트를 고르지 않는다(리뷰 Nit)', () => {
    // 60×15 옛 셈 = 90, 67.5×10 새 셈 = 90 — 기록은 67.5×10이 냈다
    const now = [set(60, 15), set(67.5, 10)]
    expect(prSetIndex(now, { recordKey: 'bench@d', kind: 'e1rm', value: 90, previous: 80 }, '2026-12-14')).toBe(1)
  })
  it('새 셈 전 날(옛 기록 고치기)은 옛 셈(모든 세트 Epley)으로 찾는다', () => {
    expect(prSetIndex([set(60, 8), set(60, 15)], { recordKey: 'bench@d', kind: 'e1rm', value: 90, previous: 80 }, '2026-12-01')).toBe(1)
  })
  it('못 찾으면 -1(칩은 카드 맨 위)', () => {
    expect(prSetIndex([set(60, 8)], { recordKey: 'bench@d', kind: 'weight', value: 99, previous: 60 }, '2026-12-14')).toBe(-1)
  })
})
