/**
 * #120 전의 achievements 구현 그대로(메달 계산 O(n²) 최적화 전). 새 구현이 결과를 한 글자도 바꾸지 않았음을 비교하는 기준이다 — 테스트만 쓴다.
 * 기준을 고치지 않는다: 메달 규칙이 일부러 바뀌면 이 파일이 아니라 그 PLAN이 기대값을 바꾼다.
 */
import { completedCardio } from '../cardio'
import { MILESTONES, weekStreak } from '../consistency'
import { addDays, weekStart } from '../dates'
import { daysSinceLastStrength, doneSets, hasStrengthWork, isCompleted, totalVolume } from '../derive'
import { dietDayRecorded } from '../diet'
import { filterMuscleName } from '../exerciseFilters'
import { detectPrs, topPrPerRecord } from '../pr'
import { RETURN_GAP_DAYS } from '../suggestNextDay'
import { parseRecordKey, type Exercise, type MuscleKey, type RecordKey, type Session } from '../types'
import type { Achievement, AchievementKind, DietInput } from '../achievements'

const OLD_TIERS: Record<AchievementKind, readonly number[]> = {
  workouts: MILESTONES,
  streak: [2, 4, 8, 12, 26, 52],
  steadyWeeks: [1, 4, 12, 26, 52, 104],
  comeback: [1, 3, 5],
  prs: MILESTONES,
  volume: [1_000, 10_000, 100_000, 500_000, 1_000_000],
  muscle: [100, 500, 1000],
  cardio: [60, 600, 3_000, 6_000, 18_000],
  diet: [1, 7, 30, 100, 365],
}

/** timeline은 시간 순 (날짜, 그때까지의 값). 값이 줄 수 있어도(주 연속) 한 번 넘은 단계는 받은 것으로 둔다 */
function oldProgress(base: Pick<Achievement, 'kind' | 'muscle'>, tiers: readonly number[], timeline: { date: string; total: number }[], value: number): Achievement {
  let reached: Achievement['reached'] = null
  const earned: Achievement['earned'] = []
  for (const point of timeline) {
    const tier = tiers.filter((t) => point.total >= t).at(-1)
    if (tier !== undefined && (!reached || tier > reached.tier)) reached = { tier, date: point.date }
    // 단계는 오름차순이라 받은 단계는 늘 목록의 앞부분이다 — 한 점에서 여러 단계를 넘으면 모두 그 날짜
    while (earned.length < tiers.length && point.total >= tiers[earned.length]) earned.push({ tier: tiers[earned.length], date: point.date })
  }
  return { ...base, value, reached, earned, next: tiers.find((t) => t > (reached?.tier ?? 0)) ?? null }
}

/** 같은 timeline을 걸어 받을 단계를 센다 — 누적 값을 timeline으로 만들어 oldProgress에 넘긴다 */
function oldCumulative<T>(items: readonly T[], amount: (item: T) => number, date: (item: T) => string) {
  let total = 0
  const line = items.map((item) => ({ date: date(item), total: total += amount(item) }))
  return { line, total }
}

/**
 * 판정 입력은 객관 기록뿐이다: 완료 세션·끝낸 세트·무게·날짜·유산소 시간·식단 기록 여부(PLAN v2.9 DS11).
 * 설정값(목표·복귀 선택·루틴 단계표)은 받지 않고, 시작 시각은 같은 날짜 안의 순서에만 쓴다 — 시간대·목표를 바꿔도 지난 메달이 그대로다(R18)
 */
export function achievementsBefore120(sessions: Session[], catalog: Map<string, Exercise>, today: string, isInverse: (key: RecordKey) => boolean, diet: DietInput): Achievement[] {
  const done = sessions.filter(isCompleted).sort((a, b) => a.startedAt.localeCompare(b.startedAt))
  const out: Achievement[] = []

  out.push(oldProgress({ kind: 'workouts' }, MILESTONES, done.map((s, i) => ({ date: s.date, total: i + 1 })), done.length))

  // 주 연속: 운동한 주를 시간 순으로 걸으며 이어진 길이를 센다. 받은 날은 그 주의 첫 운동일
  const firstDayOfWeek = new Map<string, string>()
  for (const s of done) if (!firstDayOfWeek.has(weekStart(s.date)) || s.date < firstDayOfWeek.get(weekStart(s.date))!) firstDayOfWeek.set(weekStart(s.date), s.date)
  const weeks = [...firstDayOfWeek.keys()].sort()
  let run = 0
  const streakLine = weeks.map((week, i) => {
    run = i > 0 && addDays(weeks[i - 1], 7) === week ? run + 1 : 1
    return { date: firstDayOfWeek.get(week)!, total: run }
  })
  out.push(oldProgress({ kind: 'streak' }, OLD_TIERS.streak, streakLine, weekStreak(sessions, today)))

  // 새 종류(DS11)는 날짜 순으로 걷는다 — 시작 시각은 같은 날 안의 순서에만 쓴다. 나중에 적은 지난 기록도 그 날짜 자리에 들어간다.
  // (위 세 종류와 아래 새 기록·부위는 시작 시각 순 그대로 둔다 — 지난 메달 날짜가 바뀌지 않게, R18)
  const byDate = [...done].sort((a, b) => a.date.localeCompare(b.date) || a.startedAt.localeCompare(b.startedAt))

  // 꾸준한 주: 월~일 한 주에 운동을 2번 이상 마친 주의 누적 수. 운동 횟수 메달·레벨과 같은 셈(같은 날 두 번도 2번). 받은 날은 그 주의 둘째 운동 날
  const perWeek = new Map<string, number>()
  const steadyLine: { date: string; total: number }[] = []
  for (const s of byDate) {
    const n = (perWeek.get(weekStart(s.date)) ?? 0) + 1
    perWeek.set(weekStart(s.date), n)
    if (n === 2) steadyLine.push({ date: s.date, total: steadyLine.length + 1 })
  }
  out.push(oldProgress({ kind: 'steadyWeeks' }, OLD_TIERS.steadyWeeks, steadyLine, steadyLine.length))

  // 다시 시작: 앞선 근력 세션과 RETURN_GAP_DAYS 이상 떨어진 근력 세션 — 앱 복귀 판정과 같은 함수(daysSinceLastStrength).
  // 앞선 = 날짜 순으로 앞(같은 날 먼저 시작한 것 포함 — 공백 0이라 그날 둘째 운동은 세지 않는다, 앱도 그때는 복귀로 보지 않는다).
  // 유산소만 한 세션은 공백을 끊지도, 세지도 않는다.
  // shortcut: 세션마다 앞 기록을 다시 거르는 O(n²) — 새 기록 메달과 같은 크기라 같이 느려지면 그때 한 번 훑기로 바꾼다
  const comebackLine: { date: string; total: number }[] = []
  for (const [i, s] of byDate.entries()) {
    if (!hasStrengthWork(s)) continue
    const gap = daysSinceLastStrength(byDate.slice(0, i), s.date)
    if (gap !== null && gap >= RETURN_GAP_DAYS) comebackLine.push({ date: s.date, total: comebackLine.length + 1 })
  }
  out.push(oldProgress({ kind: 'comeback' }, OLD_TIERS.comeback, comebackLine, comebackLine.length))

  // 새 기록: 완료 보고와 같은 셈(종목당 하나). shortcut: 세션마다 전체 기록을 다시 훑는 O(n²) — 수천 회가 되어 분석 탭이 느려지면 한 번 훑으며 최고값을 들고 가게 바꾼다
  let prs = 0
  const prLine = done.map((s) => ({ date: s.date, total: prs += topPrPerRecord(detectPrs(sessions, s, isInverse)).length }))
  out.push(oldProgress({ kind: 'prs' }, MILESTONES, prLine, prs))

  // 누적 무게: 완료 보고와 같은 셈(어시스트 종목 제외, isInverse)
  const volume = oldCumulative(byDate, (s) => totalVolume(s, isInverse), (s) => s.date)
  out.push(oldProgress({ kind: 'volume' }, OLD_TIERS.volume, volume.line, volume.total))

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
    .map(([muscle, line]) => oldProgress({ kind: 'muscle', muscle }, OLD_TIERS.muscle, line, totals[muscle]))
    .sort((a, b) => b.value - a.value)

  // 유산소: 완료 세션의 유산소 분 누적(건너뛴 줄은 completedCardio가 뺀다)
  const cardio = oldCumulative(byDate, (s) => completedCardio(s).reduce((m, r) => m + r.minutes, 0), (s) => s.date)
  out.push(oldProgress({ kind: 'cardio' }, OLD_TIERS.cardio, cardio.line, cardio.total))
  // 식단: 기록이 있는 날(dietDayRecorded — 월 통계와 같은 판정)을 날짜 순으로
  const recorded = diet.days.filter((d) => dietDayRecorded(d, diet.plans)).sort((a, b) => a.date.localeCompare(b.date))
  out.push(oldProgress({ kind: 'diet' }, OLD_TIERS.diet, recorded.map((d, i) => ({ date: d.date, total: i + 1 })), recorded.length))
  return [...out, ...muscles]
}

