// 메달 글자·목록 규칙(PLAN v2.8 GR4) — 그림(Medal.tsx)과 떼어 RN 없이 테스트한다
import { achievementLabel, achievementTiers, medalMetal, medalName, newlyEarned, tierText, type Achievement, type AchievementKind, type MedalMetal } from '../core/achievements'
import { isMilestone, volumeAnalogy, workoutOrdinal } from '../core/consistency'
import { calendarDayLabel, monthDayLabel } from '../core/dates'
import type { Exercise, MuscleKey, Session } from '../core/types'
import { isInverseKey } from '../core/weightScale'

const METAL_LABEL: Record<MedalMetal, string> = { bronze: '동', silver: '은', gold: '금' }

/** 메달 아래 글자 — 등급도 글자로: 받음 "100번 · 은"(등급은 단계 위치, medalMetal), 잠금 "100번" */
export const medalCaption = (kind: AchievementKind, tier: number, earned: boolean) =>
  `${tierText(kind, tier)}${earned ? ` · ${METAL_LABEL[medalMetal(kind, tier)]}` : ''}`

/** 등급 이름 "동메달" */
export const metalName = (kind: AchievementKind, tier: number) => `${METAL_LABEL[medalMetal(kind, tier)]}메달`

/**
 * 메달 두 줄(PLAN v2.9 DS11): 이름 "운동이 일상" + 조건 "운동 30번". 이름이 곧 조건이면(꾸준한 주·유산소·새 기록 10개 이상) 한 줄,
 * 누적 무게는 둘째 줄이 비유("경차 1대를 들어 올린 셈이에요")
 */
export function medalLines(a: Pick<Achievement, 'kind' | 'muscle'>, tier: number): { name: string; detail: string | null } {
  const name = medalName(a.kind, tier, a.muscle)
  const condition = achievementLabel(a, tier)
  return { name, detail: a.kind === 'volume' ? volumeAnalogy(tier) : condition === name ? null : condition }
}

/** 보이스오버 이름: 받음 "운동이 일상, 운동 30번, 동메달, 받음, {날짜}" / 잠금 "운동이 일상, 운동 30번, 아직 못 받음, 12번 남음" */
export function medalLabel(a: Pick<Achievement, 'kind' | 'muscle' | 'value'>, tier: number, date: string | null) {
  const { name, detail } = medalLines(a, tier)
  const title = detail === null ? name : `${name}, ${detail}`
  return date !== null
    ? `${title}, ${metalName(a.kind, tier)}, 받음, ${calendarDayLabel(date)}`
    : `${title}, 아직 못 받음, ${tierText(a.kind, tier - a.value, true)} 남음`
}

/** "{다음 단계 조건}까지 {남은 양}" — 부위는 줄 제목이 부위라 단계만. 상세에서 고른 잠긴 단계면 그 단계까지(막대와 같은 목표) */
export function nextText(a: Achievement, tier: number | null = a.next) {
  return tier === null ? '모든 단계를 받았어요'
    : `${a.kind === 'muscle' ? tierText(a.kind, tier) : achievementLabel(a, tier)}까지 ${tierText(a.kind, tier - a.value, true)}`
}

/** "2주 남았어요" — 곧 받을 메달 줄(남은 양은 올림) */
export const remainText = (a: Achievement) => a.next === null ? '모든 단계를 받았어요' : `${tierText(a.kind, a.next - a.value, true)} 남았어요`

/**
 * 곧 받을 메달(PLAN v2.9 DS11): 종류마다 다음 단계 하나(부위는 value ÷ next가 가장 큰 부위 하나 — 지휘자 결정), value ÷ next가 큰 순 3개.
 * 같으면 종류 순서(achievements 순서). 기록이 없으면 앞 종류들의 첫 단계
 */
export function upcomingMedals(list: readonly Achievement[]): Achievement[] {
  const ratio = (a: Achievement) => a.value / a.next!
  const best = new Map<AchievementKind, Achievement>()
  for (const a of list) {
    const had = best.get(a.kind)
    if (a.next !== null && (!had || ratio(a) > ratio(had))) best.set(a.kind, a)
  }
  return [...best.values()].sort((a, b) => ratio(b) - ratio(a)).slice(0, 3)
}

/** 진열장 맨 위 주 연속 문장 — 2주 미만이면 없다("0주 연속"은 벌처럼 읽힌다). 숫자는 오늘 탭 불꽃 칩과 같은 weekStreak */
export const streakText = (weeks: number) => weeks >= 2 ? `${weeks}주 연속 운동 중이에요` : null

/** 묶음 안 대표 메달(지휘자 결정 B, 시안 compare-medals): 받은 가장 높은 단계, 받은 게 없으면 다음 단계(잠금) */
export const representative = (a: Achievement): { tier: number; date: string | null } =>
  a.earned.at(-1) ?? { tier: a.next!, date: null }

/** 받은 칸 셋째 줄 "11월 28일 · 동" — 시안은 날짜만이지만 등급을 색만으로 말하지 않는다(GR4) */
export const earnedText = (kind: AchievementKind, tier: number, date: string) => `${monthDayLabel(date)} · ${METAL_LABEL[medalMetal(kind, tier)]}`

/** 진열장 한 종류: 다음 단계(잠금) 뒤로 남은 단계 수 — "+n개" */
export const shelfRest = (a: Achievement) => achievementTiers(a.kind).length - a.earned.length - (a.next === null ? 0 : 1)

export type NewMedal = { kind: AchievementKind; muscle?: MuscleKey; tier: number }

/** 완료 보고의 새 메달: 운동 횟수는 누적 이정표(isMilestone) 하나로, 나머지는 newlyEarned. 지난 운동(finish 아님)은 없다 */
export function finishMedals(sessions: Session[], session: Session, catalog: Map<string, Exercise>, finish: boolean): NewMedal[] {
  if (!finish) return []
  const total = workoutOrdinal(sessions, session)
  return [...total !== null && isMilestone(total) ? [{ kind: 'workouts' as const, tier: total }] : [],
    ...newlyEarned(sessions, session, catalog, session.date, (key) => isInverseKey(catalog, key))]
}

/** 완료 보고 메달 아래 글자 — 진열장과 같은 메달 이름(DS11). 헤드라인이 이미 말한 운동 횟수 메달은 null(새 기록이 헤드라인을 차지하면 말한 적이 없다) */
export const finishCaption = (m: NewMedal, hasPr: boolean) =>
  m.kind === 'workouts' && !hasPr ? null : `${medalLines(m, m.tier).name} · ${metalName(m.kind, m.tier)}`

/**
 * 완료 화면 맨 위 그림(사람 결정 Q1 A·B 섞음): 연속 주가 2 이상이면 마스코트가 등장했다 사라지고 불꽃 + 숫자 배지가 남는다.
 * 연속 2 미만이거나 레벨이 오른 날(⑪이 levelUp을 넘긴다 — 힘자랑 마스코트 자리)은 마스코트가 남는다
 */
export const finishFigure = ({ streak, levelUp = false }: { streak: number; levelUp?: boolean }): 'mascot' | 'flame' =>
  streak >= 2 && !levelUp ? 'flame' : 'mascot'

/**
 * 색종이·성공 진동을 낼 특별한 순간(PLAN v2.9 9.1·DS5): 새 기록·이정표·이번 주 목표·새 메달·레벨 오름.
 * 연속 주는 입력이 아니다 — 주 1번 이상 하는 사람은 둘째 주부터 늘 2 이상이라 매번 색종이가 난다(결정 4). 레벨 오름은 ⑪(DS10)이 넘긴다
 */
export const finishCheer = ({ hasPr, milestone, weekDone, medals, levelUp = false }: { hasPr: boolean; milestone: boolean; weekDone: boolean; medals: readonly NewMedal[]; levelUp?: boolean }) =>
  hasPr || milestone || weekDone || medals.length > 0 || levelUp
