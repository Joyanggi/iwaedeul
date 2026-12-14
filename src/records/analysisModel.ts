// 분석 화면(PLAN v2.9 DS7)이 그리는 값 — 순수 함수라 RN 없이 analysisModel.test.ts가 잰다. 화면은 이 값을 옮기기만 한다.
import { allRecordKeys, exerciseHistory } from '../core/history'
import { strengthRecordKeys, type StrengthPoint } from '../core/analysis'
import { noteHistory } from '../core/noteHistory'
import { formatWeight } from '../core/weightScale'
import type { MuscleKey, RecordKey, RoutineTemplate, SetRecord, Session } from '../core/types'
import { PART_LABEL, partOf } from '../home/bodyRegions'
import type { IconName } from '../ui/Icon'
import type { ColorTone, PartKey } from '../ui/tones'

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

/**
 * 운동별 보기의 고르는 목록(DS7): 기록이 있는 모든 종목(`allRecordKeys` — 유산소·대체 수행·루틴에서 빠진 종목 포함, 루틴 순서).
 * 추이 차트는 근력 추이를 그리던 종목(`strengthRecordKeys`)에만 — 나머지는 날짜별 기록만.
 * 무게를 단 적이 없는 맨몸 종목도 목록만이다: 0kg 세트는 최대 무게(추정)가 모두 0이라 최고 세트를 고를 수 없고 선이 0에 붙는다
 */
export function analysisExercises(sessions: Session[], routine: RoutineTemplate, isInverse: (recordKey: RecordKey) => boolean) {
  const charted = new Set(strengthRecordKeys(sessions, routine, { includeB: true, isInverse }).map((item) => item.recordKey))
  return allRecordKeys(sessions, routine).map(({ recordKey }) => ({
    recordKey,
    chart: charted.has(recordKey) && exerciseHistory(sessions, recordKey).some((point) => point.topWeight > 0),
  }))
}

/**
 * 운동별 추이 카드 제목(DS7 6절 "제목은 결론 문장"): 선은 가장 잘한 세트(⓪d `strengthTrend`의 최고 세트)의 무게.
 * "늘었다"는 최고 세트를 고른 잣대(최대 무게(추정))가 처음 점보다 마지막 점에서 클 때만 말한다 — 60kg × 12 → 62.5kg × 3은 무게는 올랐어도 나아진 게 아니다.
 * 그때 무게가 늘었으면 "…가 2.5kg 늘었어요", 무게가 같고 횟수가 늘면 "…가 2회 늘었어요", 그 밖(같음·줄음·점 하나·무게를 내리고 횟수를 늘림)은 판단 없이 지금 세트
 */
export function trendTitle(name: string, points: Pick<StrengthPoint, 'topWeight' | 'maxReps' | 'e1rm'>[]): string {
  const first = points[0]
  const last = points[points.length - 1]
  if (!first || !last) return name
  if (!(last.e1rm > first.e1rm)) return `${name} 가장 잘한 세트 ${last.topWeight > 0 ? `${formatWeight(last.topWeight)}kg × ` : ''}${last.maxReps}회`
  if (last.topWeight > first.topWeight) return `${name} 가장 잘한 세트가 ${formatWeight(last.topWeight - first.topWeight)}kg 늘었어요`
  if (last.topWeight === first.topWeight && last.maxReps > first.maxReps) return `${name} 가장 잘한 세트가 ${last.maxReps - first.maxReps}회 늘었어요`
  return `${name} 가장 잘한 세트 ${last.topWeight > 0 ? `${formatWeight(last.topWeight)}kg × ` : ''}${last.maxReps}회`
}
