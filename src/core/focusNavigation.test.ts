import { expect, it } from 'vitest'
import { isPendingExercise, nextPendingExercise, nextSetOf } from './focusNavigation'
import { buildSession } from './sessionFactory'
import { ROUTINE } from './testFixtures'

it('finds the next available exercise after a manual jump, including earlier unfinished sets', () => {
  const { session } = buildSession({ routine: ROUTINE, day: ROUTINE.days[0], mode: 'normal', sessions: [], today: '2026-12-05' })
  const entries = session.entries.slice(0, 4)
  entries[1].skipped = true
  entries[2].sets.forEach(set => { set.done = true })
  expect(nextPendingExercise(entries, 0)).toBe(3)
  expect(nextPendingExercise(entries, 3)).toBe(0)
  entries[0].sets.forEach(set => { set.done = true })
  expect(isPendingExercise(entries[0])).toBe(false)
  expect(nextPendingExercise(entries, 3)).toBeNull()
  entries[2].cardio = { type: 'walking', done: false, minutes: 10 }
  expect(nextPendingExercise(entries, 3)).toBe(2)
})

it('다음 할 일은 건너뛴 종목을 빼고 첫 미완료 종목이며, 세트 번호는 워밍업·본세트를 따로 센다', () => {
  const { session } = buildSession({ routine: ROUTINE, day: ROUTINE.days[0], mode: 'normal', sessions: [], today: '2026-12-05' })
  const entries = session.entries.slice(0, 3)
  entries[0].skipped = true
  entries[1].sets = [{ ...entries[1].sets[0], warmup: true, done: true }, { ...entries[1].sets[0], done: true }, { ...entries[1].sets[0], done: false }]
  expect(nextSetOf(entries)).toMatchObject({ recordKey: entries[1].recordKey, ordinal: 2 })
  entries[1].sets.forEach(set => { set.done = true })
  entries[2].cardio = { type: 'walking', done: false, minutes: 10 }
  expect(nextSetOf(entries)).toMatchObject({ recordKey: entries[2].recordKey, cardio: { minutes: 10 } })
  entries[2].cardio.done = true
  expect(nextSetOf(entries)).toBeNull()
})

it('follows the exercise the user last checked, like the workout screen does after a jump', () => {
  const { session } = buildSession({ routine: ROUTINE, day: ROUTINE.days[0], mode: 'normal', sessions: [], today: '2026-12-05' })
  const entries = session.entries.slice(0, 4).map((entry) => ({ ...entry, skipped: false, cardio: undefined, sets: entry.sets.map((set) => ({ ...set, warmup: false, done: false })) }))
  expect(nextSetOf(entries)).toMatchObject({ recordKey: entries[0].recordKey, ordinal: 1 })
  // 세 번째 종목으로 건너뛰어 첫 세트를 체크 → 그 종목의 둘째 세트
  entries[2].sets[0] = { ...entries[2].sets[0], done: true, doneAt: '2026-12-05T10:00:00.000Z' }
  expect(nextSetOf(entries)).toMatchObject({ recordKey: entries[2].recordKey, ordinal: 2 })
  // 그 종목을 다 끝내면 첫 종목이 아니라 그다음 남은 종목
  entries[2].sets = entries[2].sets.map((set, i) => ({ ...set, done: true, doneAt: `2026-12-05T10:0${i}:00.000Z` }))
  expect(nextSetOf(entries)).toMatchObject({ recordKey: entries[3].recordKey, ordinal: 1 })
})

it('본세트를 다 끝냈으면 남은 워밍업이 있어도 끝 — 진행 막대 칸·목록 시트 "끝"과 같은 규칙 (v2.9 DS4, 지휘자 결정 (가))', () => {
  const { session } = buildSession({ routine: ROUTINE, day: ROUTINE.days[0], mode: 'normal', sessions: [], today: '2026-12-05' })
  const entries = session.entries.slice(0, 3).map((entry) => ({ ...entry, skipped: false, cardio: undefined }))
  const base = entries[0].sets[0]
  entries[0].sets = [{ ...base, warmup: true, done: false }, { ...base, done: true }, { ...base, done: true }]
  expect(isPendingExercise(entries[0])).toBe(false)
  // 마지막 본세트를 끝낸 뒤 워밍업으로 돌아가지 않고 다음 종목으로 넘어간다
  expect(nextPendingExercise(entries, 2)).toBe(1)
  entries[0].sets[1] = { ...base, done: false }
  expect(isPendingExercise(entries[0])).toBe(true)
})

it('워밍업뿐인 종목은 워밍업을 다 끝내야 끝이다', () => {
  const { session } = buildSession({ routine: ROUTINE, day: ROUTINE.days[0], mode: 'normal', sessions: [], today: '2026-12-05' })
  const entry = { ...session.entries[0], skipped: false, cardio: undefined }
  entry.sets = [{ ...entry.sets[0], warmup: true, done: true }, { ...entry.sets[0], warmup: true, done: false }]
  expect(isPendingExercise(entry)).toBe(true)
  entry.sets[1] = { ...entry.sets[1], done: true }
  expect(isPendingExercise(entry)).toBe(false)
})
