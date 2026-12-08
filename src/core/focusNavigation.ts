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

/**
 * 다음 할 일 — 탭 바 위 진행 중 운동 줄·다이나믹 아일랜드·휴식 끝 알림이 쓴다. 운동 화면이 세트를 체크한 뒤
 * 옮겨 가는 규칙과 같다: 마지막으로 체크한 종목이 남았으면 그 종목, 끝났으면 그다음 남은 종목.
 * 아직 아무것도 체크하지 않았으면 첫 미완료 종목.
 */
export function nextSetOf(entries: SessionEntry[]) {
  let anchor = -1
  let latest = ''
  entries.forEach((entry, index) => {
    for (const set of entry.sets) if (set.done && set.doneAt && set.doneAt > latest) { latest = set.doneAt; anchor = index }
  })
  const at = anchor < 0 ? entries.findIndex(isPendingExercise)
    : isPendingExercise(entries[anchor]) ? anchor : nextPendingExercise(entries, anchor)
  const entry = at === null || at < 0 ? undefined : entries[at]
  if (!entry) return null
  if (entry.cardio) return { recordKey: entry.recordKey, cardio: entry.cardio }
  const index = entry.sets.findIndex((set) => !set.done)
  return { recordKey: entry.recordKey, set: entry.sets[index], ordinal: setOrdinal(entry.sets, index) }
}
