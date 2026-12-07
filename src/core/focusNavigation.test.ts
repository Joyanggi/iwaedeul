import { expect, it } from 'vitest'
import { isPendingExercise, nextPendingExercise, nextSetOf } from './focusNavigation'
import { buildSession } from './sessionFactory'
import { ROUTINE } from './testFixtures'

it('finds the next available exercise after a manual jump, including earlier unfinished sets', () => {
  const { session } = buildSession({ routine: ROUTINE, day: ROUTINE.days[0], phase: 0, mode: 'normal', sessions: [], today: '2026-12-05' })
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
  const { session } = buildSession({ routine: ROUTINE, day: ROUTINE.days[0], phase: 0, mode: 'normal', sessions: [], today: '2026-12-05' })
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
