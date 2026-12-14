import type { RecordKey, RoutineTemplate, Session } from './types'
import { parseRecordKey, recordDayIdOf } from './types'
import { addDays, weekStart, weekStartsBetween } from './dates'
import { completedSessions, doneSets, E1RM_MAX_REPS, e1rm, routineExerciseOfEntry, totalVolume } from './derive'

/**
 * 분석 탭 파생 계산 (DESIGN.md §5.4 — v1 최소).
 *
 * "고급 분석(순서 영향 등)은 앱에서 하지 않음 — 내보내기 → Claude 분석이 설계 의도"
 * 그래서 여기 있는 것은 세 가지뿐이다. 차트를 늘리고 싶은 유혹을 설계가 미리 막아뒀다.
 */

// ─── A그룹 종목별 추이 (§5.4) ────────────────────────────

export interface StrengthPoint {
  date: string
  /** §5.4 "무게 × 최다 반복수" — 그 세션 최고 세트의 무게와 반복수 */
  topWeight: number
  maxReps: number
  /** 무게 × 최다 반복수 */
  topLoad: number
  /** 총 볼륨 Σ(무게 × 반복수) — 세트 상단을 못 채워도 상승이 보이는 지표 (§7) */
  volume: number
  e1rm: number
  mode: Session['mode']
}

/**
 * §7 진전 지표: "증량 조건이 감량기에 거의 충족되지 않으므로 보조 지표 필수".
 * topLoad만 보면 감량기에 평평해 보이므로 volume·e1RM을 같이 낸다.
 */
export function strengthTrend(sessions: Session[], recordKey: RecordKey): StrengthPoint[] {
  const out: StrengthPoint[] = []
  // 오래된 것부터 — 차트 x축이 시간순이어야 한다
  for (const session of completedSessions(sessions).slice().reverse()) {
    const entry = session.entries.find((e) => e.recordKey === recordKey)
    if (!entry) continue
    const sets = doneSets(entry)
    if (sets.length === 0) continue

    // "최고 세트" = e1RM이 가장 높은 세트. 무게만 보면 3회짜리 무거운 세트가
    // 12회짜리 가벼운 세트보다 항상 이겨서 반복수 진전이 안 보인다.
    // 12회 넘는 세트는 e1RM이 어긋나 고르지 않는다(v2.9 ⓪d) — 그날 세트가 전부 12회를 넘으면 그 세트들에서 고른다(점이 사라지지 않게)
    const judged = sets.filter((s) => s.reps <= E1RM_MAX_REPS)
    const best = (judged.length ? judged : sets).reduce((a, b) => (e1rm(b.weight, b.reps) > e1rm(a.weight, a.reps) ? b : a))
    out.push({
      date: session.date,
      topWeight: best.weight,
      maxReps: best.reps,
      topLoad: Math.round(best.weight * best.reps * 10) / 10,
      volume: sets.reduce((n, s) => n + s.weight * s.reps, 0),
      e1rm: Math.round(e1rm(best.weight, best.reps) * 10) / 10,
      mode: session.mode,
    })
  }
  return out
}

/**
 * 최대 무게(추정) 추이 — 분석 › 운동별 선(v2.9 DS7, 사람 결정 2026-12-14). `strengthTrend` 그대로에서 두 가지 날을 뺀다:
 * 13회 이상만 한 날(`strengthTrend`는 그날 세트가 전부 12회를 넘으면 그중에서 골라 점을 남기는데(⓪d), 그 e1RM은 어긋난 값이다)과
 * 0kg(맨몸)만 한 날(e1RM이 0이라 최고 세트를 고를 수 없고, 띠를 찬 날과 섞이면 "띠 무게만큼 늘었어요"가 된다)
 */
export function e1rmTrend(sessions: Session[], recordKey: RecordKey): StrengthPoint[] {
  return strengthTrend(sessions, recordKey).filter((point) => point.maxReps <= E1RM_MAX_REPS && point.e1rm > 0)
}

/**
 * 추이 차트에 올릴 recordKey 목록 (루틴 순서). 기록이 있는 것만.
 *
 * 기본은 A그룹만이다 — **의도된 제한**이다. B그룹의 성공 기준은 감각이라,
 * 무게 차트를 주면 무게를 쫓게 되는 역효과가 있다.
 *
 * `includeB`는 분석 화면이 늘 켠다 — 옛 조건(운동 단계 2부터, T12)은 단계와 함께
 * v2.9 ⓪c에서 지웠다(사람 결정 2026-12-11).
 *
 * `isInverse`가 참인 종목은 제외한다 (T8 어시스티드) — 표시 무게가 클수록 쉬우므로
 * 무게·볼륨·e1RM 추이가 전부 방향이 반대로 그려진다. 진전은 종목 히스토리 화면에서
 * 반복수로 본다.
 */
export function strengthRecordKeys(
  sessions: Session[],
  routine: RoutineTemplate,
  opts: { includeB?: boolean; isInverse?: (recordKey: RecordKey) => boolean } = {},
): {
  recordKey: RecordKey
  exerciseId: string
  dayId: string
  sessionCount: number
  group: 'A' | 'B'
}[] {
  const counts = new Map<RecordKey, number>()
  const groups = new Map<RecordKey, 'A' | 'B'>()
  /** 대체 recordKey → 원 종목 recordKey (정렬용) */
  const originOf = new Map<RecordKey, RecordKey>()
  for (const session of completedSessions(sessions)) {
    for (const entry of session.entries) {
      if (doneSets(entry).length === 0) continue
      // 대체 수행은 루틴에 없는 종목이므로 recordKey로 조회하면 그룹 판정에 실패하고
      // 차트에서 통째로 사라진다 (A그룹 대체가 안 뜨던 원인)
      const group = routineExerciseOfEntry(routine, entry, session.dayId)?.group
      if (group !== 'A' && !(opts.includeB && group === 'B')) continue
      if (opts.isInverse?.(entry.recordKey)) continue
      counts.set(entry.recordKey, (counts.get(entry.recordKey) ?? 0) + 1)
      groups.set(entry.recordKey, group === 'B' ? 'B' : 'A')
      if (entry.substituteFor) originOf.set(entry.recordKey, entry.substituteFor)
    }
  }

  const order = new Map<RecordKey, number>()
  let i = 0
  for (const day of routine.days) {
    for (const ex of [...day.exercises].sort((a, b) => a.plannedOrder - b.plannedOrder)) {
      // 주차형은 같은 자리가 주차마다 반복된다 — 처음 나온 자리를 쓴다 (일반 루틴은 키가 겹치지 않는다)
      const key = `${ex.exerciseId}@${recordDayIdOf(day)}`
      if (!order.has(key)) order.set(key, i)
      i += 1
    }
  }

  /**
   * 대체 recordKey는 루틴 순서 map에 없어서 그냥 두면 맨 뒤로 밀린다.
   * 원 종목 바로 뒤(+0.5)에 놓아 "무엇의 대체인지"가 순서로 보이게 한다.
   */
  const rank = (recordKey: RecordKey): number => {
    const own = order.get(recordKey)
    if (own !== undefined) return own
    const origin = originOf.get(recordKey)
    const originRank = origin === undefined ? undefined : order.get(origin)
    return originRank === undefined ? Number.MAX_SAFE_INTEGER : originRank + 0.5
  }

  return [...counts.entries()]
    .map(([recordKey, sessionCount]) => ({
      recordKey,
      ...parseRecordKey(recordKey),
      sessionCount,
      group: groups.get(recordKey) ?? 'A',
    }))
    .sort((a, b) => rank(a.recordKey) - rank(b.recordKey))
}

// ─── 주간 수행 횟수 (§5.4) ───────────────────────────────

export interface WeeklyBar {
  weekStart: string
  label: string
  count: number
  /** 목표(주 N회) 달성 */
  met: boolean
}

/**
 * §5.4 "주간 수행 횟수 바 차트 (월별)".
 * 이 앱의 존재 이유가 "기록 부재 → 주 3회 습관"이므로 목표선 대비로 보여준다.
 */
export function weeklyBars(
  sessions: Session[],
  today: string,
  weeks: number,
  minPerWeek: number,
): WeeklyBar[] {
  const byWeek = new Map<string, number>()
  for (const session of completedSessions(sessions)) {
    const key = weekStart(session.date)
    byWeek.set(key, (byWeek.get(key) ?? 0) + 1)
  }
  const from = addDays(weekStart(today), -7 * (weeks - 1))
  return weekStartsBetween(from, today).map((ws) => {
    const count = byWeek.get(ws) ?? 0
    // 날짜 눈금은 앞 0 없이 "11/9"(시안, #145)
    return { weekStart: ws, label: `${Number(ws.slice(5, 7))}/${Number(ws.slice(8, 10))}`, count, met: count >= minPerWeek }
  })
}

export function weeklyWorkload(
  sessions: Session[], today: string, weeks: number, minPerWeek: number, isInverse: (recordKey: RecordKey) => boolean,
) {
  const bars = weeklyBars(sessions, today, weeks, minPerWeek).map((bar) => ({ ...bar, sets: 0, volume: 0 }))
  const byWeek = new Map(bars.map((bar) => [bar.weekStart, bar]))
  for (const session of completedSessions(sessions)) {
    const bar = byWeek.get(weekStart(session.date))
    if (!bar) continue
    bar.sets += session.entries.reduce((count, entry) => count + doneSets(entry).length, 0)
    bar.volume += totalVolume(session, isInverse)
  }
  return bars
}

