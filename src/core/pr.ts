import type { RecordKey, Session, SetRecord } from './types'
import { completedSessions, doneSets, E1RM_MAX_REPS, e1rm } from './derive'

/**
 * 개인 기록(PR) 감지 (PLAN-v1.1 T5).
 *
 * **감량기에는 증량 조건(전 세트 repMax)이 거의 충족되지 않는다**(§7).
 * 그래서 e1RM·반복수 PR이 진전을 보여주는 주 채널이 된다 — "무게가 안 올랐다"와
 * "진전이 없다"는 다르고, 이 구분이 감량기에 계속하게 만드는 신호다.
 *
 * 저장하지 않고 매번 파생 계산한다 (기록을 고치면 PR도 같이 맞춰져야 한다).
 */

export type PrKind = 'weight' | 'e1rm' | 'reps'

export interface PrHit {
  recordKey: RecordKey
  kind: PrKind
  /** 이번 세션의 값 */
  value: number
  /** 이전 최고값. 첫 기록이면 null */
  previous: number | null
  /** reps PR일 때 그 무게 */
  atWeight?: number
}

/**
 * 디로드·복귀 세션은 PR 판정에서 제외한다.
 *
 * 세트 수가 절반이고 무게도 낮춘 상태라 "이번이 최고"가 나올 수 없거나,
 * 반대로 반복수 PR이 쉽게 뜬다(가벼운 무게로 많이 하니까). 어느 쪽이든 왜곡이다.
 */
export function isPrEligible(session: Session): boolean {
  return session.mode === 'normal'
}

/**
 * v2.9 ⓪d e1RM 신기록 셈(사람 결정 2026-12-11): 1회는 무게 그대로, 12회 넘는 세트는 빼고 본다.
 * 이날 전에 한 세션은 옛 셈(모든 세트 Epley)으로 판정한다 — 이미 띄운 신기록과 그것을 센 업적을 빼앗지 않는다 (R18)
 * shortcut: 날짜는 코드에 박혀 있어 이날부터 새 빌드 설치 전까지 한 세션은 다시 판정된다 — 머지·배포가 늦어지면 배포 날로 옮긴다
 */
export const E1RM_PR_RULE_SINCE = '2026-12-12'

function prE1rm(set: Pick<SetRecord, 'weight' | 'reps'>, newRule: boolean): number {
  if (!newRule) return set.weight * (1 + set.reps / 30) // 옛 셈 그대로 — 과거 세션의 판정 불변용
  return set.reps > E1RM_MAX_REPS ? -Infinity : e1rm(set.weight, set.reps)
}

interface Best {
  weight: number
  e1rm: number
  /** 무게 → 그 무게에서의 최다 반복수 */
  repsAt: Map<number, number>
}

/** 대상 세션 **이전**의 히스토리 최고값 (같은 날 이전 세션도 포함). 쌍둥이: `prHitsInOrder`가 같은 규칙(완료·시작 시각 앞·PR 대상·같은 종목 첫 줄)을 한 번 훑으며 누적한다 — 한쪽을 고치면 다른 쪽도 고친다 */
function bestBefore(
  sessions: Session[],
  recordKey: RecordKey,
  target: Session,
  newRule: boolean,
): Best | null {
  let best: Best | null = null
  for (const session of completedSessions(sessions)) {
    if (session.id === target.id) continue
    // 같은 날이라도 시작 시각이 뒤면 "이후"다
    if (session.startedAt >= target.startedAt) continue
    if (!isPrEligible(session)) continue
    const entry = session.entries.find((e) => e.recordKey === recordKey)
    if (!entry) continue
    const sets = doneSets(entry)
    if (sets.length === 0) continue

    best ??= { weight: -Infinity, e1rm: -Infinity, repsAt: new Map() }
    for (const set of sets) {
      best.weight = Math.max(best.weight, set.weight)
      best.e1rm = Math.max(best.e1rm, prE1rm(set, newRule))
      best.repsAt.set(set.weight, Math.max(best.repsAt.get(set.weight) ?? 0, set.reps))
    }
  }
  return best
}

/** 소수 오차로 PR이 뜨는 것을 막는 최소 개선폭 */
const EPS = 0.01

/**
 * 이 세션에서 달성한 PR 목록.
 *
 * **첫 기록은 PR로 보지 않는다.** 모든 종목이 첫 세션에 PR 뱃지를 달면 뱃지가
 * 아무 의미도 갖지 못한다 (§ 경고·뱃지는 흔해지면 무시된다).
 *
 * `isInverse` 종목(T8 어시스티드)은 **무게·e1RM PR을 판정하지 않는다** — 표시 무게가
 * 클수록 쉬우므로 보조를 늘린 것이 "최고 무게 PR"로 뜬다. 거짓 PR은 뱃지 신뢰를
 * 가장 빠르게 깎는다. **반복수 PR은 그대로 둔다** — 같은 보조 무게에서 반복이 늘어난
 * 것은 어시스티드에서도 실제 진전이고 방향이 이미 맞다.
 */
export function detectPrs(
  sessions: Session[],
  target: Session,
  isInverse?: (recordKey: RecordKey) => boolean,
): PrHit[] {
  const newRule = target.date >= E1RM_PR_RULE_SINCE
  return hitsAgainst(target, (recordKey) => bestBefore(sessions, recordKey, target, newRule), newRule, isInverse)
}

function hitsAgainst(
  target: Session,
  bestOf: (recordKey: RecordKey) => Best | null,
  newRule: boolean,
  isInverse?: (recordKey: RecordKey) => boolean,
): PrHit[] {
  if (!isPrEligible(target)) return []

  const hits: PrHit[] = []
  for (const entry of target.entries) {
    const sets = doneSets(entry)
    if (sets.length === 0) continue

    const prev = bestOf(entry.recordKey)
    if (prev === null) continue // 첫 기록

    const topWeight = Math.max(...sets.map((s) => s.weight))
    const topE1rm = Math.max(...sets.map((s) => prE1rm(s, newRule)))
    const inverse = isInverse?.(entry.recordKey) ?? false

    if (!inverse && topWeight > prev.weight + EPS) {
      hits.push({ recordKey: entry.recordKey, kind: 'weight', value: topWeight, previous: prev.weight })
    }
    // 앞선 기록이 전부 12회를 넘었으면 e1RM 기준선이 없다 — 첫 기록처럼 신기록으로 보지 않는다
    if (!inverse && Number.isFinite(prev.e1rm) && topE1rm > prev.e1rm + EPS) {
      hits.push({
        recordKey: entry.recordKey,
        kind: 'e1rm',
        value: Math.round(topE1rm * 10) / 10,
        previous: Math.round(prev.e1rm * 10) / 10,
      })
    }

    // 반복수 PR — **같은 무게에서** 최다 반복. 무게가 다르면 비교 대상이 아니다
    for (const weight of new Set(sets.map((s) => s.weight))) {
      const reps = Math.max(...sets.filter((s) => s.weight === weight).map((s) => s.reps))
      const before = prev.repsAt.get(weight)
      if (before === undefined) continue // 그 무게를 해본 적이 없으면 비교 불가
      if (reps > before) {
        hits.push({
          recordKey: entry.recordKey,
          kind: 'reps',
          value: reps,
          previous: before,
          atWeight: weight,
        })
      }
    }
  }
  return hits
}

/**
 * `detectPrs(sessions, s, isInverse)`를 완료 세션마다 부른 것과 같은 결과를 한 번 훑어 얻는다(#120).
 * `done`은 시작 시각 오름차순 완료 세션. 최고값을 종목별로 들고 가고, 시작 시각이 같은 세션끼리는 서로 "이전"이 아니라서 묶음이 끝난 뒤에 더한다.
 * 옛 셈(날짜 < E1RM_PR_RULE_SINCE)과 새 셈의 e1RM 최고값을 따로 들고 간다 — 판정하는 세션의 날짜가 셈을 고른다.
 */
export function prHitsInOrder(done: Session[], isInverse?: (recordKey: RecordKey) => boolean): PrHit[][] {
  interface Acc { weight: number; e1rmOld: number; e1rmNew: number; repsAt: Map<number, number> }
  const acc = new Map<RecordKey, Acc>()
  const result: PrHit[][] = []
  for (let from = 0; from < done.length;) {
    let to = from + 1
    while (to < done.length && done[to].startedAt === done[from].startedAt) to++
    const group = done.slice(from, to)
    for (const target of group) {
      const newRule = target.date >= E1RM_PR_RULE_SINCE
      result.push(hitsAgainst(target, (key) => {
        const a = acc.get(key)
        return a ? { weight: a.weight, e1rm: newRule ? a.e1rmNew : a.e1rmOld, repsAt: a.repsAt } : null
      }, newRule, isInverse))
    }
    for (const session of group) {
      if (!isPrEligible(session)) continue
      const seen = new Set<RecordKey>()
      for (const entry of session.entries) {
        const key = entry.recordKey
        if (seen.has(key)) continue // 앞선 기록은 같은 종목의 첫 줄만 본다(bestBefore와 같다)
        seen.add(key)
        const sets = doneSets(entry)
        if (sets.length === 0) continue
        const a = acc.get(key) ?? { weight: -Infinity, e1rmOld: -Infinity, e1rmNew: -Infinity, repsAt: new Map() }
        for (const set of sets) {
          a.weight = Math.max(a.weight, set.weight)
          a.e1rmOld = Math.max(a.e1rmOld, prE1rm(set, false))
          a.e1rmNew = Math.max(a.e1rmNew, prE1rm(set, true))
          a.repsAt.set(set.weight, Math.max(a.repsAt.get(set.weight) ?? 0, set.reps))
        }
        acc.set(key, a)
      }
    }
    from = to
  }
  return result
}

/** recordKey별로 묶고, 종목당 가장 의미 있는 하나만 남긴다 */
export function topPrPerRecord(hits: PrHit[]): PrHit[] {
  // 무게 > e1RM > 반복수 순. 무게가 올랐으면 e1RM도 대개 오르므로 둘 다 보여주면 중복이다
  const rank: Record<PrKind, number> = { weight: 0, e1rm: 1, reps: 2 }
  const byKey = new Map<RecordKey, PrHit>()
  for (const hit of hits) {
    const current = byKey.get(hit.recordKey)
    if (!current || rank[hit.kind] < rank[current.kind]) byKey.set(hit.recordKey, hit)
  }
  return [...byKey.values()]
}

export const PR_LABEL: Record<PrKind, string> = {
  weight: '최고 무게',
  // PLAN v2.9 DS2: 용어집 말은 "한 번에 들 수 있는 무게(추정)"인데 칩·카드 줄·요약 값이 좁아 짧은 꼴을 쓴다(지휘자 결정 2026-12-14)
  e1rm: '최대 무게(추정)',
  reps: '최다 반복',
}
