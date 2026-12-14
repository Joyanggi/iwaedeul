// PLAN v2.9 DS4 — 진행 막대·헤더 "n세트 끝"·종목 목록 시트가 같은 함수로 센다
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { completedEntryCardio } from '../core/cardio'
import { doneSets, workSetRows } from '../core/derive'
import { isPendingExercise } from '../core/focusNavigation'
import type { SessionEntry, SetRecord } from '../core/types'
import { entryProgress, fillOf, isFinished, statusOf, workoutProgress } from './progress'

const set = (done: boolean, warmup = false): SetRecord => ({ weight: 40, reps: 8, done, ...(warmup ? { warmup } : {}) })
const strength = (sets: SetRecord[], skipped = false): SessionEntry =>
  ({ recordKey: 'row@d1', plannedOrder: 1, performedOrder: null, sets, skipped }) as SessionEntry
const cardio = (done: boolean, skipped = false): SessionEntry =>
  ({ recordKey: 'run@d1', plannedOrder: 2, performedOrder: null, sets: [], skipped, cardio: { type: '러닝', minutes: 20, done } }) as SessionEntry

describe('DS4 종목 하나의 진행 — 끝낸 본세트/계획 본세트', () => {
  it('워밍업은 끝내도 세지 않는다', () => {
    expect(entryProgress(strength([set(true, true), set(true), set(false), set(false)]))).toMatchObject({ done: 1, total: 3 })
  })
  it('건너뛴 종목은 0/0 — 빈 칸, "건너뜀"', () => {
    const p = entryProgress(strength([set(false), set(false)], true))
    expect([p.done, p.total, fillOf(p), statusOf(p)]).toEqual([0, 0, 0, '건너뜀'])
  })
  it('유산소는 끝내면 1/1(가득), 아니면 0/1', () => {
    expect(fillOf(entryProgress(cardio(true)))).toBe(1)
    expect(fillOf(entryProgress(cardio(false)))).toBe(0)
  })
  it('목록 시트 상태 글: 끝·하는 중·아직', () => {
    expect(statusOf(entryProgress(strength([set(true), set(true)])))).toBe('끝')
    expect(statusOf(entryProgress(strength([set(true), set(false)])))).toBe('하는 중')
    expect(statusOf(entryProgress(strength([set(false), set(false)])))).toBe('아직')
    expect(statusOf(entryProgress(cardio(true)))).toBe('끝')
  })
  it('본세트를 다 끝냈으면 워밍업이 남아도 "끝"(칸이 가득 찬 것과 같다)', () => {
    const p = entryProgress(strength([set(false, true), set(true), set(true)]))
    expect([isFinished(p), fillOf(p), statusOf(p)]).toEqual([true, 1, '끝'])
  })
})

const setArb = fc.record({ done: fc.boolean(), warmup: fc.boolean() }).map(({ done, warmup }) => set(done, warmup))
const entryArb = fc.oneof(
  fc.tuple(fc.array(setArb, { maxLength: 6 }), fc.boolean()).map(([sets, skipped]) => strength(sets, skipped)),
  fc.tuple(fc.boolean(), fc.boolean()).map(([done, skipped]) => cardio(done, skipped)),
)

describe('DS4 검증 — 진행 막대·헤더·목록 시트의 숫자가 같다', () => {
  it('속성: 칸 채움의 끝낸 세트 합 = 헤더 "n세트 끝"의 n, 칸 계획 합 = "m세트 중"의 m', () => {
    fc.assert(fc.property(fc.array(entryArb, { maxLength: 10 }), (entries) => {
      const p = workoutProgress(entries)
      const strengthRows = p.rows.filter((row) => !row.cardio)
      expect(strengthRows.reduce((n, row) => n + row.done, 0)).toBe(p.doneSets)
      expect(strengthRows.reduce((n, row) => n + row.total, 0)).toBe(p.plannedSets)
    }))
  })
  it('속성: 목록 시트의 끝난 종목 수 = 진행 막대에서 가득 찬 칸 수', () => {
    fc.assert(fc.property(fc.array(entryArb, { maxLength: 10 }), (entries) => {
      const p = workoutProgress(entries)
      expect(p.rows.filter((row) => fillOf(row) === 1).length).toBe(p.finished)
      expect(p.rows.filter((row) => statusOf(row) === '끝').length).toBe(p.finished)
    }))
  })
  it('속성: 헤더 숫자가 바꾸기 전 운동 화면의 셈(건너뛴 종목 빼고 doneSets·workSetRows·completedEntryCardio)과 같다', () => {
    fc.assert(fc.property(fc.array(entryArb, { maxLength: 10 }), (entries) => {
      const scheduled = entries.filter((entry) => !entry.skipped)
      const cardioEntries = scheduled.filter((entry) => entry.cardio)
      expect(workoutProgress(entries)).toMatchObject({
        doneSets: scheduled.reduce((n, entry) => n + doneSets(entry).length, 0),
        plannedSets: scheduled.reduce((n, entry) => n + workSetRows(entry), 0),
        cardioDone: cardioEntries.filter(completedEntryCardio).length,
        cardioTotal: cardioEntries.length,
      })
    }))
  })
  it('속성: 화면이 다음 종목을 고르는 규칙(isPendingExercise)과 목록 시트 "끝"이 같다 — 본세트가 있는 종목·유산소 (지휘자 결정 (가))', () => {
    fc.assert(fc.property(entryArb.filter((entry) => Boolean(entry.cardio) || entry.skipped || workSetRows(entry) > 0), (entry) => {
      expect(isFinished(entryProgress(entry))).toBe(!entry.skipped && !isPendingExercise(entry))
    }))
  })
})
