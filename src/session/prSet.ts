import type { PrHit } from '../core/pr'
import { e1rm, E1RM_MAX_REPS } from '../core/derive'
import { E1RM_PR_RULE_SINCE } from '../core/pr'
import type { SetRecord } from '../core/types'

const round1 = (n: number) => Math.round(n * 10) / 10

/**
 * 새 기록 칩을 붙일 세트(PLAN v2.9 DS4 — 기록을 깬 세트 줄 바로 아래): 이번 운동의 끝낸 본세트 중 그 기록 값을 만든 첫 세트의 번째.
 * 판정(detectPrs)은 고치지 않고 값으로 되짚는다 — 추정 최대 무게는 그 운동 날의 셈 하나(pr.ts prE1rm과 같은 규칙:
 * E1RM_PR_RULE_SINCE부터는 12회 넘는 세트를 빼고 1회 = 무게, 그 전은 모든 세트 Epley)
 * 못 찾으면 -1(칩은 카드 맨 위 옛 자리)
 */
export function prSetIndex(sets: readonly SetRecord[], hit: PrHit, date: string): number {
  const newRule = date >= E1RM_PR_RULE_SINCE
  return sets.findIndex((set) => set.done && !set.warmup && (
    hit.kind === 'weight' ? set.weight === hit.value
    : hit.kind === 'reps' ? set.reps === hit.value && (hit.atWeight === undefined || set.weight === hit.atWeight)
    : round1(newRule ? (set.reps > E1RM_MAX_REPS ? -Infinity : e1rm(set.weight, set.reps)) : set.weight * (1 + set.reps / 30)) === hit.value))
}
