import { completedEntryCardio } from '../core/cardio'
import { doneSets, workSetRows } from '../core/derive'
import type { SessionEntry } from '../core/types'

export type EntryProgress = { done: number; total: number; cardio: boolean; skipped: boolean }

/**
 * 종목 하나의 진행(PLAN v2.9 DS4): 근력은 끝낸 본세트/계획 본세트(워밍업 제외), 유산소는 끝냄 0/1, 건너뛴 종목은 0/0.
 * 진행 막대 칸·헤더 "n세트 끝"·종목 목록 시트가 이 값 하나로 센다 — 숫자가 두 곳에서 다르게 나오지 않게.
 */
export function entryProgress(entry: SessionEntry): EntryProgress {
  const base = { cardio: Boolean(entry.cardio), skipped: entry.skipped }
  if (entry.skipped) return { ...base, done: 0, total: 0 }
  if (entry.cardio) return { ...base, done: completedEntryCardio(entry) ? 1 : 0, total: 1 }
  return { ...base, done: doneSets(entry).length, total: workSetRows(entry) }
}

/** 칸이 가득 찼다 = 목록 시트의 "끝" */
export const isFinished = (p: EntryProgress) => p.total > 0 && p.done >= p.total
/** 진행 막대 칸의 채움(0~1) */
export const fillOf = (p: EntryProgress) => p.total > 0 ? p.done / p.total : 0
/** 목록 시트 줄의 상태 글 */
export const statusOf = (p: EntryProgress) => p.skipped ? '건너뜀' : isFinished(p) ? '끝' : p.done > 0 ? '하는 중' : '아직'

export function workoutProgress(entries: SessionEntry[]) {
  const rows = entries.map(entryProgress)
  const sum = (cardio: boolean, key: 'done' | 'total') => rows.reduce((n, row) => row.cardio === cardio ? n + row[key] : n, 0)
  return {
    rows,
    doneSets: sum(false, 'done'), plannedSets: sum(false, 'total'),
    cardioDone: sum(true, 'done'), cardioTotal: sum(true, 'total'),
    finished: rows.filter(isFinished).length,
  }
}
