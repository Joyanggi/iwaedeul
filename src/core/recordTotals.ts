import type { BackupTables } from './backup'
import { totalDoneSets, totalVolume } from './derive'

/** 가져오기 전후를 "같다"로 대조하는 아홉 칸 (VV5). 백업 쪽과 기기 쪽이 같은 함수로 잰다 */
export interface RecordTotals {
  sessions: number
  /** Σ totalDoneSets — 워밍업·진행 중 포함 */
  sets: number
  /** Σ totalVolume — 제외 없이(대조용) */
  volumeKg: number
  dietDays: number
  routines: number
  exercises: number
  settings: number
  exerciseNotes: number
  dietPlans: number
}

export function recordTotals(t: BackupTables): RecordTotals {
  return {
    sessions: t.sessions.length,
    sets: t.sessions.reduce((n, s) => n + totalDoneSets(s), 0),
    volumeKg: t.sessions.reduce((v, s) => v + totalVolume(s), 0),
    dietDays: t.dietDays.length,
    routines: t.routines.length,
    exercises: t.exercises.length,
    settings: t.settings.length,
    exerciseNotes: t.exerciseNotes.length,
    dietPlans: t.dietPlans.length,
  }
}
