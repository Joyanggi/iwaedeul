import { describe, expect, it } from 'vitest'
import { applyAddSet, applyEditSet, applyPatchSet, applyRemoveSet, applyToggleDone } from '../core/sessionOps'
import type { Session, SetRecord } from '../core/types'
import { dropMarks, markEdited, shiftMarks, touchedOf, type PrefillMarks } from './prefillMarks'

const KEY = 'row::d1'
const set = (weight: number, reps: number, extra: Partial<SetRecord> = {}): SetRecord => ({ weight, reps, done: false, ...extra })
const session = (sets: SetRecord[]): Session => ({
  id: 's1', routineId: 'r', dayId: 'd1', date: '2026-12-14', startedAt: '2026-12-14T00:00:00.000Z', mode: 'normal',
  entries: [{ recordKey: KEY, sets, skipped: false, performedOrder: null }],
} as unknown as Session)
const setsOf = (s: Session) => s.entries[0].sets
/** 화면과 같은 흐름: 편집 전 세트와 편집 뒤 세트를 견준다 */
const edit = (marks: PrefillMarks, before: Session, change: (s: Session) => Session) => {
  const after = change(before)
  return { marks: markEdited(marks, KEY, setsOf(before), setsOf(after)), after }
}

describe('미리 채운 값 — 손댄 칸 표시 (PLAN v2.9 DS4)', () => {
  it('운동을 시작한 직후에는 모든 칸이 손대지 않은 값이다', () => {
    expect(touchedOf({}, KEY, 0)).toEqual({ weight: false, reps: false })
  })
  it('±·입력으로 무게만 바꾸면 그 세트 무게만 진해지고 횟수는 흐린 채다', () => {
    const { marks } = edit({}, session([set(60, 8), set(60, 8)]), (s) => applyPatchSet(s, KEY, 0, { weight: 62.5 }))
    expect(touchedOf(marks, KEY, 0)).toEqual({ weight: true, reps: false })
    expect(touchedOf(marks, KEY, 1)).toEqual({ weight: false, reps: false })
  })
  it('바꾼 값이 뒤 세트로 따라가면(applyEditSet) 뒤 세트 칸도 진하다', () => {
    const { marks } = edit({}, session([set(60, 8), set(60, 8), set(60, 8)]), (s) => applyEditSet(s, KEY, 0, 'weight', 60, 62.5))
    expect([0, 1, 2].map((i) => touchedOf(marks, KEY, i).weight)).toEqual([true, true, true])
    expect([0, 1, 2].map((i) => touchedOf(marks, KEY, i).reps)).toEqual([false, false, false])
  })
  it("'지난번' 채우기는 바뀐 칸만 진하다(같은 값이면 그대로 흐리다)", () => {
    const { marks } = edit({}, session([set(60, 8)]), (s) => applyPatchSet(s, KEY, 0, { weight: 60, reps: 7 }))
    expect(touchedOf(marks, KEY, 0)).toEqual({ weight: false, reps: true })
  })
  it('완료 체크·여유 횟수는 손댄 값으로 치지 않는다(무게·횟수가 그대로)', () => {
    const before = session([set(60, 8)])
    const toggled = edit({}, before, (s) => applyToggleDone(s, KEY, 0, new Date('2026-12-14T00:01:00.000Z')))
    expect(toggled.marks).toEqual({})
    expect(edit({}, before, (s) => applyPatchSet(s, KEY, 0, { rir: 2 })).marks).toEqual({})
  })
  it('한 번 진해진 칸은 같은 값으로 돌아가도 진하다(만졌는가를 센다)', () => {
    const first = edit({}, session([set(60, 8)]), (s) => applyPatchSet(s, KEY, 0, { weight: 62.5 }))
    const back = edit(first.marks, first.after, (s) => applyPatchSet(s, KEY, 0, { weight: 60 }))
    expect(touchedOf(back.marks, KEY, 0).weight).toBe(true)
  })
  it('세트를 지우면 뒤 표시가 한 칸 당겨진다 — 옆 세트로 옮겨 가지 않는다', () => {
    const start = session([set(60, 8), set(60, 8), set(60, 8)])
    const { marks, after } = edit({}, start, (s) => applyPatchSet(s, KEY, 2, { reps: 6 }))
    const removed = applyRemoveSet(after, KEY, 0)
    const shifted = shiftMarks(marks, KEY, { removed: 0 })
    expect(setsOf(removed)[1].reps).toBe(6)
    expect(touchedOf(shifted, KEY, 1).reps).toBe(true)
    expect(touchedOf(shifted, KEY, 0).reps).toBe(false)
  })
  it('워밍업을 앞에 넣으면 표시가 한 칸 밀린다(applyAddSet warmup은 앞에 붙인다)', () => {
    const { marks, after } = edit({}, session([set(60, 8), set(60, 8)]), (s) => applyPatchSet(s, KEY, 0, { weight: 70 }))
    const added = applyAddSet(after, KEY, { warmup: true })
    const shifted = shiftMarks(marks, KEY, 'prepended')
    expect(setsOf(added)[1].weight).toBe(70)
    expect(touchedOf(shifted, KEY, 1).weight).toBe(true)
    expect(touchedOf(shifted, KEY, 0).weight).toBe(false)
  })
  it('뒤에 붙인 세트(세트 추가)는 지난 세트 값을 미리 채운 것이라 흐리다', () => {
    const { marks, after } = edit({}, session([set(60, 8)]), (s) => applyPatchSet(s, KEY, 0, { weight: 70 }))
    expect(setsOf(applyAddSet(after, KEY))[1].weight).toBe(70)
    expect(touchedOf(marks, KEY, 1)).toEqual({ weight: false, reps: false })
  })
  it('대체 운동으로 바꾸면 그 기록 키의 표시를 버린다', () => {
    const { marks } = edit({}, session([set(60, 8)]), (s) => applyPatchSet(s, KEY, 0, { weight: 70 }))
    expect(dropMarks(marks, KEY)).toEqual({})
    expect(dropMarks(marks, 'other::d1')).toBe(marks)
  })
})
