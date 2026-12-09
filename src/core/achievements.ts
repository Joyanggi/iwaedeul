import { MILESTONES, weekStreak } from './consistency'
import { addDays, weekStart } from './dates'
import { doneSets, isCompleted } from './derive'
import { filterMuscleName } from './exerciseFilters'
import { detectPrs, topPrPerRecord } from './pr'
import { parseRecordKey, type Exercise, type MuscleKey, type RecordKey, type Session } from './types'

/**
 * 업적 (PLAN v2.5 §6). 저장하지 않고 기록에서 매번 계산한다 — 기록을 고치면 업적도 같이 맞는다.
 * 받은 단계는 처음 넘은 날을 함께 돌려주고, 다음 단계까지 남은 수는 화면이 value로 센다.
 */
export type AchievementKind = 'workouts' | 'streak' | 'prs' | 'muscle'

export interface Achievement {
  kind: AchievementKind
  muscle?: MuscleKey
  /** 지금 값. 주 연속만 '지금 이어지는 주'이고 나머지는 누적 */
  value: number
  /** 받은 가장 높은 단계와 처음 넘은 날 */
  reached: { tier: number; date: string } | null
  /** 아직 못 받은 다음 단계. 다 받았으면 null */
  next: number | null
}

const STREAK_TIERS = [2, 4, 8, 12, 26, 52]
const MUSCLE_TIERS = [100, 500, 1000]

/** "10번째 운동" · "4주 연속" · "새 기록 10개" · "가슴 100세트" */
export function achievementLabel(a: Pick<Achievement, 'kind' | 'muscle'>, tier: number): string {
  if (a.kind === 'workouts') return `${tier}번째 운동`
  if (a.kind === 'streak') return `${tier}주 연속`
  if (a.kind === 'prs') return `새 기록 ${tier}개`
  return `${a.muscle} ${tier}세트`
}

export const ACHIEVEMENT_UNIT: Record<AchievementKind, string> = { workouts: '번', streak: '주', prs: '개', muscle: '세트' }

/** timeline은 시간 순 (날짜, 그때까지의 값). 값이 줄 수 있어도(주 연속) 한 번 넘은 단계는 받은 것으로 둔다 */
function progress(base: Pick<Achievement, 'kind' | 'muscle'>, tiers: readonly number[], timeline: { date: string; total: number }[], value: number): Achievement {
  let reached: Achievement['reached'] = null
  for (const point of timeline) {
    const tier = tiers.filter((t) => point.total >= t).at(-1)
    if (tier !== undefined && (!reached || tier > reached.tier)) reached = { tier, date: point.date }
  }
  return { ...base, value, reached, next: tiers.find((t) => t > (reached?.tier ?? 0)) ?? null }
}

export function achievements(sessions: Session[], catalog: Map<string, Exercise>, today: string, isInverse: (key: RecordKey) => boolean): Achievement[] {
  const done = sessions.filter(isCompleted).sort((a, b) => a.startedAt.localeCompare(b.startedAt))
  const out: Achievement[] = []

  out.push(progress({ kind: 'workouts' }, MILESTONES, done.map((s, i) => ({ date: s.date, total: i + 1 })), done.length))

  // 주 연속: 운동한 주를 시간 순으로 걸으며 이어진 길이를 센다. 받은 날은 그 주의 첫 운동일
  const firstDayOfWeek = new Map<string, string>()
  for (const s of done) if (!firstDayOfWeek.has(weekStart(s.date)) || s.date < firstDayOfWeek.get(weekStart(s.date))!) firstDayOfWeek.set(weekStart(s.date), s.date)
  const weeks = [...firstDayOfWeek.keys()].sort()
  let run = 0
  const streakLine = weeks.map((week, i) => {
    run = i > 0 && addDays(weeks[i - 1], 7) === week ? run + 1 : 1
    return { date: firstDayOfWeek.get(week)!, total: run }
  })
  out.push(progress({ kind: 'streak' }, STREAK_TIERS, streakLine, weekStreak(sessions, today)))

  // 새 기록: 완료 보고와 같은 셈(종목당 하나). shortcut: 세션마다 전체 기록을 다시 훑는 O(n²) — 수천 회가 되어 분석 탭이 느려지면 한 번 훑으며 최고값을 들고 가게 바꾼다
  let prs = 0
  const prLine = done.map((s) => ({ date: s.date, total: prs += topPrPerRecord(detectPrs(sessions, s, isInverse)).length }))
  out.push(progress({ kind: 'prs' }, MILESTONES, prLine, prs))

  // 부위 누적 세트: 실제로 한 종목의 카탈로그 주 부위 하나로 센다. 루틴을 지우거나 고쳐도 받은 업적이 그대로이고,
  // 보조 부위까지 세면 같은 세트가 두 번 들어간다
  const muscleLines = new Map<MuscleKey, { date: string; total: number }[]>()
  const totals: Record<MuscleKey, number> = {}
  for (const s of done) {
    for (const entry of s.entries) {
      const n = entry.cardio ? 0 : doneSets(entry).length
      const primary = n > 0 ? catalog.get(parseRecordKey(entry.recordKey).exerciseId)?.catalog?.primary[0] : undefined
      const muscle = primary && filterMuscleName(primary)
      if (!muscle) continue
      totals[muscle] = (totals[muscle] ?? 0) + n
      const line = muscleLines.get(muscle) ?? []
      line.push({ date: s.date, total: totals[muscle] })
      muscleLines.set(muscle, line)
    }
  }
  const muscles = [...muscleLines.entries()]
    .map(([muscle, line]) => progress({ kind: 'muscle', muscle }, MUSCLE_TIERS, line, totals[muscle]))
    .sort((a, b) => b.value - a.value)
  return [...out, ...muscles]
}
