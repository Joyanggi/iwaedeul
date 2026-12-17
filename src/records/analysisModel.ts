// 분석 화면(PLAN v2.9 DS7)이 그리는 값 — 순수 함수라 RN 없이 analysisModel.test.ts가 잰다. 화면은 이 값을 옮기기만 한다.
import { allRecordKeys, exerciseHistory } from '../core/history'
import { e1rmTrend, strengthRecordKeys, strengthTrend, type StrengthPoint } from '../core/analysis'
import { footprintGrid } from '../core/consistency'
import { monthDayLabel, weekDates } from '../core/dates'
import { isCompleted } from '../core/derive'
import { dietDayKnown, dietDayRecorded, summarizeDietDay } from '../core/diet'
import { PERSONAL_DIET_PLAN } from '../core/dietMeals'
import { noteHistory } from '../core/noteHistory'
import { formatWeight } from '../core/weightScale'
import type { DietDay, DietPlan, MuscleKey, RecordKey, RoutineTemplate, SetRecord, Session } from '../core/types'
import { PART_LABEL, partOf } from '../home/bodyRegions'
import type { IconName } from '../ui/Icon'
import type { ColorTone, PartKey } from '../ui/tones'

/** 부위 세트 수 글자(DS3 ⑦, #141에서 오늘 탭 → 분석 목록으로 옮김): 보조 부위 0.5세트(⓪d) 때문에 소수가 나온다 — 정수면 정수, 아니면 소수 한 자리 그대로(반올림하지 않는다) */
export const setCountText = (sets: number): string => (Number.isInteger(sets) ? String(sets) : sets.toFixed(1))

// 같은 세트 수면 부위 색 순서(가슴·등·어깨·팔·하체·코어) — PART_LABEL이 그 순서다
const partRank = (part: PartKey) => Object.keys(PART_LABEL).indexOf(part)

/**
 * 부위 균형(DS7): 이번 주 끝낸 부위 세트(`weeklyVolume(...).sets` — ⓪d 보조 부위는 세트당 0.5)를 부위 색 키로 묶은 비율.
 * 많은 순(같으면 부위 색 순서), 반올림한 합이 100이 되게 가장 큰 칸이 나머지를 가진다. 부위가 없는 이름("전신")과 0%로 반올림되는 칸은 빼고, 비면 [] — 카드를 숨긴다
 */
export function partBalance(sets: Record<MuscleKey, number>): { part: PartKey; percent: number }[] {
  const byPart = new Map<PartKey, number>()
  for (const [muscle, n] of Object.entries(sets)) {
    const part = partOf(muscle)
    if (part && n > 0) byPart.set(part, (byPart.get(part) ?? 0) + n)
  }
  const total = [...byPart.values()].reduce((sum, n) => sum + n, 0)
  const rows = [...byPart].sort(([a, x], [b, y]) => y - x || partRank(a) - partRank(b))
    .map(([part, n]) => ({ part, percent: Math.round(n / total * 100) }))
    // 반올림해 0%가 되는 칸(큰 주의 보조 0.5세트 하나)은 칩·막대를 그리지 않는다 — 그 몫은 가장 큰 칸이 가진다
    .filter((row) => row.percent > 0)
  if (rows.length) rows[0].percent += 100 - rows.reduce((sum, row) => sum + row.percent, 0)
  return rows
}

type Change = { label: string; tone: ColorTone; icon?: IconName }
/** "지난주보다" 칩(DS7 6절): 늘면 초록 ↑, 같으면 회색 "지난주와 같아요", 줄면 칩 없음(혼내지 않는다) */
export function weekChange(now: number, before: number, more: (diff: string) => string): Change | undefined {
  if (now > before) return { label: more((Math.round((now - before) * 10) / 10).toLocaleString()), tone: 'success', icon: 'up' }
  return now === before ? { label: '지난주와 같아요', tone: 'neutral' } : undefined
}

/** 날짜별 기록 한 줄의 세트 요약: "60kg × 8 · 8 · 7" — 무게가 바뀌면 " / "로 나눈다. 무게 0(맨몸)은 "12 · 10회", 어시스티드는 "보조 20kg × …" */
export function setSummary(sets: SetRecord[], inverse = false): string {
  const groups: { weight: number; reps: number[] }[] = []
  for (const set of sets) {
    const last = groups[groups.length - 1]
    if (last?.weight === set.weight) last.reps.push(set.reps)
    else groups.push({ weight: set.weight, reps: [set.reps] })
  }
  return groups.map(({ weight, reps }) => weight > 0
    ? `${inverse ? '보조 ' : ''}${formatWeight(weight)}kg × ${reps.join(' · ')}`
    : `${reps.join(' · ')}회`).join(' / ')
}

export const DAY_PAGE = 12

/**
 * 날짜별 기록(DS7, 기능 감사 B14): 그 종목의 `exerciseHistory`(최신순) 그대로에 그날 메모(`noteHistory`)를 붙인다 — 새 계산 없음.
 * 최근 `limit`줄과 더 있는지. 유산소는 "30분 · 5km"
 */
export function exerciseDays(sessions: Session[], recordKey: RecordKey, { inverse = false, limit = DAY_PAGE } = {}) {
  const notes = new Map(noteHistory(sessions, recordKey).map((n) => [n.sessionId, n.note]))
  const history = exerciseHistory(sessions, recordKey)
  return {
    rows: history.slice(0, limit).map((point) => ({
      sessionId: point.sessionId,
      date: point.date,
      summary: point.cardio
        ? `${point.cardio.minutes}분${point.cardio.distanceKm ? ` · ${point.cardio.distanceKm}km` : ''}`
        : setSummary(point.sets, inverse),
      pain: point.pain,
      note: notes.get(point.sessionId),
    })),
    more: history.length > limit,
  }
}

/** 점 설명·제목에 쓰는 그날 e1RM이 가장 큰 실제 세트: "90kg × 10회"(0kg은 "15회") */
export const bestSetText = (point: Pick<StrengthPoint, 'topWeight' | 'maxReps'>) =>
  `${point.topWeight > 0 ? `${formatWeight(point.topWeight)}kg × ` : ''}${point.maxReps}회`

/**
 * 운동별 추이 선(DS7, 사람 결정 2026-12-14): e1RM 점(`e1rmTrend`)이 하나라도 있으면 최대 무게(추정)만.
 * 하나도 없으면(늘 13회 이상만 한 무게 운동) 차트를 없애지 않고 예전 선 — ⓪d `strengthTrend`의 최고 세트 무게(`topWeight`) 그대로, 0kg 날은 뺀다
 */
export function exerciseTrend(sessions: Session[], recordKey: RecordKey): { kind: 'e1rm' | 'weight'; points: StrengthPoint[] } {
  const e1rmPoints = e1rmTrend(sessions, recordKey)
  if (e1rmPoints.length) return { kind: 'e1rm', points: e1rmPoints }
  return { kind: 'weight', points: strengthTrend(sessions, recordKey).filter((point) => point.topWeight > 0) }
}

/**
 * 운동별 보기의 고르는 목록(DS7): 기록이 있는 모든 종목(`allRecordKeys` — 유산소·대체 수행·루틴에서 빠진 종목 포함, 루틴 순서).
 * 추이 차트는 근력 추이를 그리던 종목(`strengthRecordKeys`) 가운데 선의 점(`exerciseTrend`)이 있는 것에만 — 나머지는 날짜별 기록만.
 * 무게를 단 적이 없는 맨몸 종목은 점이 없어 목록만이다
 */
export function analysisExercises(sessions: Session[], routine: RoutineTemplate, isInverse: (recordKey: RecordKey) => boolean) {
  const charted = new Set(strengthRecordKeys(sessions, routine, { includeB: true, isInverse }).map((item) => item.recordKey))
  return allRecordKeys(sessions, routine).map(({ recordKey }) => ({
    recordKey,
    chart: charted.has(recordKey) && exerciseTrend(sessions, recordKey).points.length > 0,
  }))
}

/**
 * 운동별 추이 카드 제목(DS7 6절 "제목은 결론 문장", 사람 결정 2026-12-14). 처음 점보다 마지막 점이 크면
 * 최대 무게(추정) 선은 "벤치프레스 최대 무게(추정)가 4.7kg 늘었어요", 무게 선은 "사이드 레이즈 가장 잘한 세트 무게가 2kg 늘었어요".
 * 아니면(같음·줄음·점 하나) 판단 없이 마지막 점 설명 "벤치프레스 90kg × 10회"
 */
export function trendTitle(name: string, points: Pick<StrengthPoint, 'topWeight' | 'maxReps' | 'e1rm'>[], kind: 'e1rm' | 'weight' = 'e1rm'): string {
  const first = points[0]
  const last = points[points.length - 1]
  if (!first || !last) return name
  if (kind === 'e1rm' && last.e1rm > first.e1rm) return `${name} 최대 무게(추정)가 ${formatWeight(last.e1rm - first.e1rm)}kg 늘었어요`
  if (kind === 'weight' && last.topWeight > first.topWeight) return `${name} 가장 잘한 세트 무게가 ${formatWeight(last.topWeight - first.topWeight)}kg 늘었어요`
  return `${name} ${bestSetText(last)}`
}

/**
 * 한 주 막대의 "목표 n번" 칩 높이(#145, 막대 바닥에서 칩 아래 끝까지): 점선 바로 위(line + gap)가 기본이고, 칩이 덮는 앞 칸(columns)에
 * 막대 위 숫자가 있으면 그 숫자 위로 올린다 — 숫자를 가리지 않게(리뷰 Important). label은 막대 위 숫자 줄 높이, 값 0인 칸은 숫자가 없다
 */
export function goalChipBottom({ line, gap, label, columns }: { line: number; gap: number; label: number; columns: { height: number; value: number }[] }): number {
  return Math.max(line + gap, ...columns.filter((column) => column.value > 0).map((column) => column.height + label + gap))
}

/** 칩(폭 chipWidth)이 덮는 앞 칸 수 — 칸 폭 column, 칸 사이 gap. 아직 재지 않았으면(0) 0 */
export const coveredColumns = (chipWidth: number, column: number, gap: number): number =>
  chipWidth > 0 && column > 0 ? Math.ceil(chipWidth / (column + gap)) : 0

/**
 * 한 주 요약 머리에 루틴 이름을 붙일지(#145 리뷰 Important, 지휘자 결정): 보는 기간(from 주부터) 안에 고른 루틴이 아닌 끝낸 운동이 하나라도 있으면 true.
 * 없으면 고른 루틴이 곧 전체라 시안 그대로 "이번 주"만
 */
export const otherRoutineInPeriod = (sessions: Session[], routineId: string, from: string): boolean =>
  sessions.some((session) => isCompleted(session) && session.date >= from && session.routineId !== routineId)

/**
 * 이번 주 월~일 그날 먹은 열량(#162 분석 › 영양 섭취량 막대). 오늘 탭 식단 카드와 같은 판단(dietDayKnown·summarizeDietDay) —
 * 열량을 모르는 날은 null(0으로 적지 않는다)
 */
export function weekKcal(days: readonly DietDay[], plans: readonly DietPlan[], today: string) {
  return weekDates(today).map((date) => {
    const day = days.find((d) => d.date === date)
    const plan = plans.find((p) => p.id === day?.planId)
    return { date, kcal: dietDayKnown(plan, day).hasCalories ? summarizeDietDay(plan ?? PERSONAL_DIET_PLAN, day).kcal : null, isToday: date === today }
  })
}

/** 식단 발자취(#162 분석 › 습관): 식단을 기록한 날(dietDayRecorded — 식단 메달과 같은 판정)을 운동 발자취와 같은 칸으로 */
export function dietFootprint(days: readonly DietDay[], plans: readonly DietPlan[], today: string, weeks: number) {
  return footprintGrid(new Map(days.filter((day) => dietDayRecorded(day, plans)).map((day) => [day.date, 1])), today, weeks)
}

/**
 * 최근 몸무게 두 기록의 변화(0.1 kg 반올림)와 그 글자 — 오늘 › 몸무게 타일과 분석 › 몸무게 흐름이 같이 쓴다(한 곳에서 판단).
 * text는 화면 글, spoken은 보이스오버 라벨에 붙는 꼬리(변화 0도 말한다), short는 좁은 값 칸 글(식단 최근 몸무게 줄 — 변화가 없으면 빈 글). 기록이 없으면 null
 */
export function weightChange(weights: readonly { date: string; kg: number }[]) {
  const last = weights.at(-1)
  if (!last) return null
  const change = weights.length > 1 ? Math.round((last.kg - weights[weights.length - 2].kg) * 10) / 10 : null
  const sign = change !== null && change > 0 ? '+' : ''
  return {
    last,
    text: change === null ? `${monthDayLabel(last.date)} 기록` : change === 0 ? '지난번과 같아요' : `지난번보다 ${sign}${change} kg`,
    spoken: change === null ? '' : change === 0 ? ', 지난번과 같아요' : `, 지난번보다 ${sign}${change} 킬로그램`,
    short: change === null ? '' : `${sign}${change} kg`,
  }
}

/** 추이 선 값 글자 한 칸(caption 12pt 굵게). 폭은 보수적 어림(실제 숫자 폭 약 7pt보다 넉넉히) — 그리는 칸도 이 폭이라 모자라면 "…"로 잘린다 */
export const TREND_LABEL = { height: 16, gap: 4, charWidth: 8, padding: 4 }
export type TrendLabel = { index: number; center: number; top: number; width: number }

/**
 * 추이 선의 값 글자 자리 — 처음·가장 높은·마지막 점에(중요한 순: 마지막 > 가장 높은 > 처음).
 * 점 위에 놓고, 이미 놓은 글자와 겹치면 점 아래로, 아래도 겹치거나 그래프 밖이면 숨긴다.
 * 가장 높은 글자가 마지막 글자에 밀려 숨거나 점 아래로 가면 마지막을 점 아래로 내려 다시 놓는다(가까운 42·41, 같은 날 두 점).
 * 가장 높은 점은 보이는 글자로 고른다(e1RM 40.83과 40.8은 둘 다 "40.8" — 뒤쪽 점 하나만).
 * 이미 놓은 같은 글자와 겹치는 자리면(…41, 41) 같은 말을 두 번 하지 않게 숨긴다
 */
export function placeTrendLabels(nodes: { x: number; y: number }[], texts: string[], width: number, height: number): TrendLabel[] {
  if (!nodes.length) return []
  const last = nodes.length - 1
  // 가장 높은 점 = y가 가장 작은 점, 같은 글자면 뒤쪽
  const highest = texts.lastIndexOf(texts[nodes.reduce((best, node, i) => node.y < nodes[best].y ? i : best, 0)])
  const order = [...new Set([last, highest, 0])]
  const place = (lastBelow: boolean) => {
    const placed: (TrendLabel & { left: number; right: number })[] = []
    for (const index of order) {
      const w = texts[index].length * TREND_LABEL.charWidth + TREND_LABEL.padding
      const center = Math.min(Math.max(nodes[index].x, w / 2), width - w / 2)
      const box = (top: number) => ({ index, center, top, width: w, left: center - w / 2, right: center + w / 2 })
      const hits = (b: ReturnType<typeof box>) => placed.filter((p) => p.left < b.right && b.left < p.right && p.top < b.top + TREND_LABEL.height && b.top < p.top + TREND_LABEL.height)
      const above = box(nodes[index].y - TREND_LABEL.height - TREND_LABEL.gap)
      const below = box(nodes[index].y + TREND_LABEL.gap + 2)
      if (hits(above).some((p) => texts[p.index] === texts[index])) continue
      const spot = (index === last && lastBelow ? [below, above] : [above, below])
        .find((b) => b.top >= 0 && b.top + TREND_LABEL.height <= height && !hits(b).length)
      if (spot) placed.push(spot)
    }
    return placed.map(({ index, center, top, width: w }) => ({ index, center, top, width: w }))
  }
  // 가장 높은 글자는 점 위가 제자리 — 밀려 숨거나 점 아래로 갔으면 마지막을 내려 본다(높은 점 글자 위, 낮은 점 글자 아래)
  const rank = (list: TrendLabel[]) => {
    const label = list.find((l) => l.index === highest)
    return !label ? 0 : label.top < nodes[highest].y ? 2 : 1
  }
  const labels = place(false)
  if (rank(labels) === 2 || texts[highest] === texts[last]) return labels
  const retry = place(true)
  return rank(retry) > rank(labels) ? retry : labels
}
