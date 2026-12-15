import { completedCardio } from './cardio'
import { MILESTONES, weekStreak } from './consistency'
import { addDays, weekStart } from './dates'
import { doneSets, hasStrengthWork, isCompleted, strengthGap, totalVolume } from './derive'
import { dietDayRecorded } from './diet'
import { filterMuscleName } from './exerciseFilters'
import { prHitsInOrder, topPrPerRecord } from './pr'
import { RETURN_GAP_DAYS } from './suggestNextDay'
import { parseRecordKey, type DietDay, type DietPlan, type Exercise, type MuscleKey, type RecordKey, type Session } from './types'

/**
 * 업적 (PLAN v2.5 §6). 저장하지 않고 기록에서 매번 계산한다 — 기록을 고치면 업적도 같이 맞는다.
 * 받은 단계는 처음 넘은 날을 함께 돌려주고, 다음 단계까지 남은 수는 화면이 value로 센다.
 */
export type AchievementKind = 'workouts' | 'streak' | 'steadyWeeks' | 'comeback' | 'prs' | 'volume' | 'muscle' | 'cardio' | 'diet'

export interface Achievement {
  kind: AchievementKind
  muscle?: MuscleKey
  /** 지금 값. 주 연속만 '지금 이어지는 주'이고 나머지는 누적 */
  value: number
  /** 받은 가장 높은 단계와 처음 넘은 날 */
  reached: { tier: number; date: string } | null
  /** 받은 단계 전부와 각각 처음 넘은 날(단계 오름차순). 마지막 원소가 reached다 (PLAN v2.8 GR4) */
  earned: { tier: number; date: string }[]
  /** 아직 못 받은 다음 단계. 다 받았으면 null */
  next: number | null
}

/** 종류별 단계 — 누적 무게는 kg(1·10·100·500·1000톤), 유산소는 분(1·10·50·100·300시간). 글자는 tierText가 바꾼다 */
const TIERS: Record<AchievementKind, readonly number[]> = {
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

/** 종류별 단계 목록 — 화면(진열장)과 메달 등급이 같이 쓴다 */
export function achievementTiers(kind: AchievementKind): readonly number[] {
  return TIERS[kind]
}

export type MedalGroup = 'steady' | 'strength' | 'body' | 'diet'

/** 메달 묶음 = 진열장 Section이자 메달 모양(꾸준함 원·힘 방패·몸 둥근 사각·식단 물결, PLAN v2.9 DS11) */
export const MEDAL_GROUP: Record<AchievementKind, MedalGroup> = {
  workouts: 'steady', streak: 'steady', steadyWeeks: 'steady', comeback: 'steady',
  prs: 'strength', volume: 'strength', muscle: 'body', cardio: 'body', diet: 'diet',
}

export type MedalMetal = 'bronze' | 'silver' | 'gold'

/** 메달 등급: 그 종류의 단계 목록을 셋으로 나눠 아래부터 동·은·금 (PLAN v2.8 GR4). 목록 밖 단계는 던진다 */
export function medalMetal(kind: AchievementKind, tier: number): MedalMetal {
  const tiers = achievementTiers(kind)
  const i = tiers.indexOf(tier)
  if (i < 0) throw new Error(`${kind}에 ${tier} 단계가 없다`)
  return i < tiers.length / 3 ? 'bronze' : i < tiers.length * 2 / 3 ? 'silver' : 'gold'
}

export const ACHIEVEMENT_UNIT: Record<AchievementKind, string> = {
  workouts: '번', streak: '주', steadyWeeks: '번', comeback: '번', prs: '개', volume: '톤', muscle: '세트', cardio: '시간', diet: '일',
}

/** 누적 무게(kg)는 톤, 유산소(분)는 시간으로 소수 한 자리까지 */
const SCALE: Partial<Record<AchievementKind, number>> = { volume: 1000, cardio: 60 }

/**
 * 값·단계 글자 하나: "30번" · "1.5톤" · "10시간". 단계·남은 양·지금 값 모두 이것으로 쓴다 (PLAN v2.9 DS11).
 * 지금 값은 내림(넘지 않은 단계를 넘은 듯 보이지 않게), 남은 양은 `up`으로 올림(남았는데 "0톤 남음"이 되지 않게)
 */
export function tierText(kind: AchievementKind, amount: number, up = false): string {
  return `${tierNumber(kind, amount, up)}${ACHIEVEMENT_UNIT[kind]}`
}

/** tierText의 숫자만 — 메달 면에 얹는 단계 숫자("1,000", 누적 무게는 톤) */
export function tierNumber(kind: AchievementKind, amount: number, up = false): string {
  return ((up ? Math.ceil : Math.floor)(amount * 10 / (SCALE[kind] ?? 1)) / 10).toLocaleString()
}

/** 조건 글자 — "운동 30번" · "4주 연속" · "누적 새 기록 10개" · "가슴 100세트" · "누적 10톤" */
export function achievementLabel(a: Pick<Achievement, 'kind' | 'muscle'>, tier: number): string {
  const amount = tierText(a.kind, tier)
  if (a.kind === 'workouts') return `운동 ${amount}`
  if (a.kind === 'streak') return `${amount} 연속`
  if (a.kind === 'steadyWeeks') return `꾸준한 주 ${amount}`
  if (a.kind === 'comeback') return `다시 시작 ${amount}`
  if (a.kind === 'prs') return `누적 새 기록 ${amount}`
  if (a.kind === 'volume') return `누적 ${amount}`
  if (a.kind === 'cardio') return `유산소 ${amount}`
  if (a.kind === 'diet') return `식단 기록 ${amount}`
  return `${a.muscle} ${amount}`
}

const NAMES: Partial<Record<AchievementKind, readonly string[]>> = {
  workouts: ['첫 출석', '열 번 출석', '운동이 일상', '반백 번', '백 번 출석', '이백 번 출석', '삼백 번 출석', '오백 번 출석', '천 번 출석'],
  streak: ['불씨', '불이 붙었어요', '두 달째 활활', '한 계절 내내', '반년 내내', '일 년 내내'],
  comeback: ['다시 시작', '또 돌아왔어요', '오뚝이'],
  diet: ['식단 첫 기록', '식단 일주일', '식단 한 달', '식단 백 일', '식단 일 년'],
}
const MUSCLE_NAMES = ['입문', '단골', '장인']

/** 메달 이름(PLAN v2.9 DS11 B·C 표, 사람 결정 14). 이름이 따로 없는 단계는 조건 글자가 이름이다 */
export function medalName(kind: AchievementKind, tier: number, muscle?: MuscleKey): string {
  const i = TIERS[kind].indexOf(tier)
  if (kind === 'muscle') return `${muscle} ${MUSCLE_NAMES[i]}`
  if (kind === 'prs' && tier === 1) return '한계 돌파'
  return NAMES[kind]?.[i] ?? achievementLabel({ kind, muscle }, tier)
}

/** timeline은 시간 순 (날짜, 그때까지의 값). 값이 줄 수 있어도(주 연속) 한 번 넘은 단계는 받은 것으로 둔다 */
function progress(base: Pick<Achievement, 'kind' | 'muscle'>, tiers: readonly number[], timeline: { date: string; total: number }[], value: number): Achievement {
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

/** 식단 메달의 입력 — 캘린더와 같은 정규화된 날(`buildDietData(...).days`)과 식단표 */
export interface DietInput { plans: readonly DietPlan[]; days: readonly DietDay[] }

/** 같은 timeline을 걸어 받을 단계를 센다 — 누적 값을 timeline으로 만들어 progress에 넘긴다 */
function cumulative<T>(items: readonly T[], amount: (item: T) => number, date: (item: T) => string) {
  let total = 0
  const line = items.map((item) => ({ date: date(item), total: total += amount(item) }))
  return { line, total }
}

/**
 * 판정 입력은 객관 기록뿐이다: 완료 세션·끝낸 세트·무게·날짜·유산소 시간·식단 기록 여부(PLAN v2.9 DS11).
 * 설정값(목표·복귀 선택·루틴 단계표)은 받지 않고, 시작 시각은 같은 날짜 안의 순서에만 쓴다 — 시간대·목표를 바꿔도 지난 메달이 그대로다(R18)
 */
export function achievements(sessions: Session[], catalog: Map<string, Exercise>, today: string, isInverse: (key: RecordKey) => boolean, diet: DietInput): Achievement[] {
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
  out.push(progress({ kind: 'streak' }, TIERS.streak, streakLine, weekStreak(sessions, today)))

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
  out.push(progress({ kind: 'steadyWeeks' }, TIERS.steadyWeeks, steadyLine, steadyLine.length))

  // 다시 시작: 앞선 근력 세션과 RETURN_GAP_DAYS 이상 떨어진 근력 세션 — 앱 복귀 판정과 같은 식(derive.strengthGap — daysSinceLastStrength도 이것을 쓴다).
  // 앞선 = 날짜 순으로 앞(같은 날 먼저 시작한 것 포함 — 공백 0이라 그날 둘째 운동은 세지 않는다, 앱도 그때는 복귀로 보지 않는다).
  // 유산소만 한 세션은 공백을 끊지도, 세지도 않는다.
  // byDate는 날짜·시작 시각 순이라 앞선 마지막 근력 세션은 지나온 것 중 마지막 하나 — 한 번 훑는다(#120)
  const comebackLine: { date: string; total: number }[] = []
  let lastStrength: Session | undefined
  for (const s of byDate) {
    if (!hasStrengthWork(s)) continue
    const gap = strengthGap(lastStrength, s.date)
    if (gap !== null && gap >= RETURN_GAP_DAYS) comebackLine.push({ date: s.date, total: comebackLine.length + 1 })
    lastStrength = s
  }
  out.push(progress({ kind: 'comeback' }, TIERS.comeback, comebackLine, comebackLine.length))

  // 새 기록: 완료 보고와 같은 셈(종목당 하나). prHitsInOrder는 세션마다 detectPrs를 부른 것과 같은 결과를 한 번 훑어 얻는다(#120)
  let prs = 0
  const prHits = prHitsInOrder(done, isInverse)
  const prLine = done.map((s, i) => ({ date: s.date, total: prs += topPrPerRecord(prHits[i]).length }))
  out.push(progress({ kind: 'prs' }, MILESTONES, prLine, prs))

  // 누적 무게: 완료 보고와 같은 셈(어시스트 종목 제외, isInverse)
  const volume = cumulative(byDate, (s) => totalVolume(s, isInverse), (s) => s.date)
  out.push(progress({ kind: 'volume' }, TIERS.volume, volume.line, volume.total))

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
    .map(([muscle, line]) => progress({ kind: 'muscle', muscle }, TIERS.muscle, line, totals[muscle]))
    .sort((a, b) => b.value - a.value)

  // 유산소: 완료 세션의 유산소 분 누적(건너뛴 줄은 completedCardio가 뺀다)
  const cardio = cumulative(byDate, (s) => completedCardio(s).reduce((m, r) => m + r.minutes, 0), (s) => s.date)
  out.push(progress({ kind: 'cardio' }, TIERS.cardio, cardio.line, cardio.total))
  // 식단: 기록이 있는 날(dietDayRecorded — 월 통계와 같은 판정)을 날짜 순으로
  const recorded = diet.days.filter((d) => dietDayRecorded(d, diet.plans)).sort((a, b) => a.date.localeCompare(b.date))
  out.push(progress({ kind: 'diet' }, TIERS.diet, recorded.map((d, i) => ({ date: d.date, total: i + 1 })), recorded.length))
  return [...out, ...muscles]
}

const NO_DIET: DietInput = { plans: [], days: [] }

/**
 * 이 운동으로 새로 받은 메달 — 지금 계산과 "이 운동을 뺀 계산"의 earned 차이(저장 없음, PLAN v2.8 GR4).
 * 운동 횟수는 넣지 않는다: 그 답은 완료 보고의 isMilestone(workoutOrdinal(…)) 하나로 둔다.
 * 식단은 빈 값으로 넘긴다 — 식단 메달은 완료 화면이 아니라 식단 저장 토스트(newDietTier)가 알린다(DS11)
 */
export function newlyEarned(sessions: Session[], session: Session, catalog: Map<string, Exercise>, today: string, isInverse: (key: RecordKey) => boolean): { kind: AchievementKind; muscle?: MuscleKey; tier: number }[] {
  const before = achievements(sessions.filter((s) => s.id !== session.id), catalog, today, isInverse, NO_DIET)
  return achievements(sessions, catalog, today, isInverse, NO_DIET)
    .filter((a) => a.kind !== 'workouts')
    .flatMap((a) => {
      const had = before.find((b) => b.kind === a.kind && b.muscle === a.muscle)?.earned.length ?? 0
      return a.earned.slice(had).map(({ tier }) => ({ kind: a.kind, ...(a.muscle !== undefined && { muscle: a.muscle }), tier }))
    })
}

/**
 * 식단 저장 직후 새로 받은 식단 메달 단계(PLAN v2.9 DS11) — 저장 전·후 식단(둘 다 buildDietData로 정규화한 날)의 식단 메달 차이.
 * 기록한 날이 늘어(그날 기록 없음 → 있음) 단계에 닿았을 때만 돌려준다. 이미 기록한 날을 고치거나 다시 열면 null
 */
export function newDietTier(before: DietInput, after: DietInput): number | null {
  const count = (diet: DietInput) => diet.days.filter((d) => dietDayRecorded(d, diet.plans)).length
  const total = count(after)
  return total > count(before) && TIERS.diet.includes(total) ? total : null
}
