import { completedSessions, doneSets, routineExerciseOfEntry } from './derive'
import { muscleShares, type MuscleKey, type RoutineTemplate, type Session } from './types'

/**
 * 근육 회복 (PLAN v2.5 §5) — 정보용이고 Day 제안에는 쓰지 않는다(그건 볼륨 예산이 한다).
 * 한 세션의 필요 회복 = 24시간 + 세트당 4시간(최대 72시간). 여러 세션이면 가장 덜 회복된 값.
 * 집계는 오늘 탭 부위별 볼륨과 같다 — 대체 운동은 원 종목 부위로 세고, 보조 부위는 세트당 0.5다.
 * 이 시간 모델은 검증된 식이 아니라 어림이라 퍼센트·남은 시간은 내보내지 않고 세 단계만 낸다 (v2.9 ⓪d, 사람 결정 2026-12-11)
 */
export type RecoveryStage = 'just' | 'recovering' | 'recovered'
export interface MuscleRecovery { muscle: MuscleKey; stage: RecoveryStage }

export const RECOVERY_STAGE_LABEL: Record<RecoveryStage, string> = { just: '방금', recovering: '회복 중', recovered: '회복됨' }

const RECOVERED_PERCENT = 90
const RECOVERING_PERCENT = 30

/** 어림한 회복 퍼센트를 단계로 — 90 이상 회복됨, 30 이상 회복 중, 그 밑은 방금 */
export function recoveryStage(percent: number): RecoveryStage {
  return percent >= RECOVERED_PERCENT ? 'recovered' : percent >= RECOVERING_PERCENT ? 'recovering' : 'just'
}

/** 덜 회복된 부위부터. 72시간 안에 한 부위만 나온다 */
export function muscleRecovery(sessions: Session[], routine: RoutineTemplate, now: Date): MuscleRecovery[] {
  const out = new Map<MuscleKey, number>()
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
      const percent = Math.min(100, (hours / Math.min(72, 24 + 4 * n)) * 100)
      out.set(muscle, Math.min(percent, out.get(muscle) ?? 100))
    }
  }
  return [...out.entries()]
    .sort(([a, p], [b, q]) => p - q || a.localeCompare(b))
    .map(([muscle, percent]) => ({ muscle, stage: recoveryStage(percent) }))
}

/** 회복 단계를 지도 색 단계로 — 0 회복됨(기본 몸 색) · 2 회복 중 · 3 방금 (PLAN v2.8 GR2, v2.9 ⓪d에서 세 단계로) */
export function recoveryLevel(stage: RecoveryStage): 0 | 2 | 3 {
  return stage === 'recovered' ? 0 : stage === 'recovering' ? 2 : 3
}
