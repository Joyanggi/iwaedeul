import type { SessionEntry, SetRecord } from './types'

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

/** 워밍업과 본세트를 따로 세는 세트 번호(세트 1, 워밍업 1…) */
export function setOrdinal(sets: SetRecord[], index: number) {
  const warmup = Boolean(sets[index].warmup)
  return sets.slice(0, index + 1).filter((set) => Boolean(set.warmup) === warmup).length
}

/** 탭 바 위 진행 중 운동 줄에 띄울 다음 할 일 — 운동 화면이 처음 펴는 종목(첫 미완료)과 같은 기준이다 */
export function nextSetOf(entries: SessionEntry[]) {
  const entry = entries.find(isPendingExercise)
  if (!entry) return null
  if (entry.cardio) return { recordKey: entry.recordKey, cardio: entry.cardio }
  const index = entry.sets.findIndex((set) => !set.done)
  return { recordKey: entry.recordKey, set: entry.sets[index], ordinal: setOrdinal(entry.sets, index) }
}
