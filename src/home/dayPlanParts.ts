import type { RoutineDay } from '../core/types'
import type { PartKey } from '../ui/tones'
import { PART_LABEL, partOf } from './bodyRegions'

/**
 * 오늘 hero의 부위 칩(PLAN v2.9 DS3): Day 근력 종목의 계획 세트를 **주 부위**로만 더해 많은 순 최대 3개.
 * 보조 부위(⓪d 0.5)는 세지 않고, 같은 세트 수면 부위 색 순서(PART_LABEL이 3.1 표 순서다) — 기록 달력 `dayParts`와 같은 셈(지휘자 결정 2026-12-14)
 */
export function dayPlanParts(day: RoutineDay): PartKey[] {
  const order = Object.keys(PART_LABEL)
  const sets = new Map<PartKey, number>()
  for (const ex of day.exercises) {
    const part = ex.cardio ? undefined : partOf(ex.muscle)
    if (part) sets.set(part, (sets.get(part) ?? 0) + ex.sets)
  }
  return [...sets].sort(([a, x], [b, y]) => y - x || order.indexOf(a) - order.indexOf(b)).slice(0, 3).map(([part]) => part)
}
