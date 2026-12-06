import type { SessionEntry } from './types'

export function isPendingExercise(entry: SessionEntry) {
  return !entry.skipped && (entry.cardio ? !entry.cardio.done : entry.sets.some((set) => !set.done))
}

/** After a manual jump, finish the rest of the list before returning to earlier equipment. */
export function nextPendingExercise(entries: SessionEntry[], current: number): number | null {
  for (let offset = 1; offset < entries.length; offset++) {
    const index = (current + offset) % entries.length
    if (isPendingExercise(entries[index])) return index
  }
  return null
}
