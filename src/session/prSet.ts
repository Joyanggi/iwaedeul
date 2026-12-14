import type { PrHit } from '../core/pr'
import { e1rm } from '../core/derive'
import type { SetRecord } from '../core/types'

const round1 = (n: number) => Math.round(n * 10) / 10

/**
 * 새 기록 칩을 붙일 세트(PLAN v2.9 DS4 — 기록을 깬 세트 줄 바로 아래): 이번 운동의 끝낸 본세트 중 그 기록 값을 만든 첫 세트의 번째.
 * 판정(detectPrs)은 고치지 않고 값으로 되짚는다 — 추정 최대 무게는 새 셈(1회 = 무게)·옛 셈(모든 세트 Epley) 어느 쪽이든 같은 값이면 그 세트.
 * shortcut: 12회 넘는 세트(새 셈에서 빠짐)가 우연히 같은 값이면 그 세트를 고른다 — 칩 자리만 틀리고 기록 값은 같다
 * 못 찾으면 -1(칩은 카드 맨 위 옛 자리)
 */
export function prSetIndex(sets: readonly SetRecord[], hit: PrHit): number {
  return sets.findIndex((set) => set.done && !set.warmup && (
    hit.kind === 'weight' ? set.weight === hit.value
    : hit.kind === 'reps' ? set.reps === hit.value && (hit.atWeight === undefined || set.weight === hit.atWeight)
    : round1(e1rm(set.weight, set.reps)) === hit.value || round1(set.weight * (1 + set.reps / 30)) === hit.value))
}
