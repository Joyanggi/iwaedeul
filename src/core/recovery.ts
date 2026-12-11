import { completedSessions, doneSets, routineExerciseOfEntry } from './derive'
import { muscleShares, type MuscleKey, type RoutineTemplate, type Session } from './types'

/**
 * 근육 회복 (PLAN v2.5 §5) — 정보용이고 Day 제안에는 쓰지 않는다(그건 볼륨 예산이 한다).
 * 한 세션의 필요 회복 = 24시간 + 세트당 4시간(최대 72시간). 여러 세션이면 가장 덜 회복된 값.
 * 집계는 오늘 탭 부위별 볼륨과 같다 — 대체 운동은 원 종목 부위로 세고, 보조 부위는 세트당 0.5다.
 */
/** percent는 가장 덜 회복된 세션 기준, hoursLeft는 90%까지 가장 오래 남은 세션 기준 */
export interface MuscleRecovery { muscle: MuscleKey; percent: number; hoursLeft: number }

export const RECOVERED_PERCENT = 90

export function muscleRecovery(sessions: Session[], routine: RoutineTemplate, now: Date): MuscleRecovery[] {
  const out = new Map<MuscleKey, MuscleRecovery>()
  for (const session of completedSessions(sessions)) {
    if (!session.endedAt) continue
    const hours = (now.getTime() - Date.parse(session.endedAt)) / 3_600_000
    if (!(hours >= 0 && hours < 72)) continue
    const sets: Record<MuscleKey, number> = {}
    for (const entry of session.entries) {
      const n = doneSets(entry).length
      const planned = n > 0 ? routineExerciseOfEntry(routine, entry, session.dayId) : undefined
      if (planned) for (const [muscle, share] of muscleShares(planned)) sets[muscle] = (sets[muscle] ?? 0) + n * share
    }
    for (const [muscle, n] of Object.entries(sets)) {
      const need = Math.min(72, 24 + 4 * n)
      const percent = Math.min(100, Math.round((hours / need) * 100))
      const hoursLeft = Math.max(0, Math.ceil(need * RECOVERED_PERCENT / 100 - hours))
      const before = out.get(muscle)
      out.set(muscle, { muscle, percent: Math.min(percent, before?.percent ?? 100), hoursLeft: Math.max(hoursLeft, before?.hoursLeft ?? 0) })
    }
  }
  return [...out.values()].sort((a, b) => a.percent - b.percent || a.muscle.localeCompare(b.muscle))
}

/**
 * 회복 퍼센트를 지도 색 단계로 — 0 회복됨(기본 몸 색) · 1~3 점점 덜 회복됨 (PLAN v2.8 GR2).
 * 단계가 클수록 덜 회복이다. 계산(muscleRecovery)은 바꾸지 않고 표시만 가른다.
 */
export function recoveryLevel(percent: number): 0 | 1 | 2 | 3 {
  return percent >= RECOVERED_PERCENT ? 0 : percent >= 60 ? 1 : percent >= 30 ? 2 : 3
}
