import { expect, it } from 'vitest'
import { isPendingExercise, nextPendingExercise } from './focusNavigation'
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
