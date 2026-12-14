// 메달 글자·목록 규칙(PLAN v2.8 GR4) — 그림(Medal.tsx)과 떼어 RN 없이 테스트한다
import { ACHIEVEMENT_UNIT, achievementLabel, achievementTiers, medalMetal, newlyEarned, type Achievement, type AchievementKind, type MedalMetal } from '../core/achievements'
import { isMilestone, workoutOrdinal } from '../core/consistency'
import { calendarDayLabel } from '../core/dates'
import type { Exercise, MuscleKey, Session } from '../core/types'
import { isInverseKey } from '../core/weightScale'

const METAL_LABEL: Record<MedalMetal, string> = { bronze: '동', silver: '은', gold: '금' }

/** 메달 아래 글자 — 등급도 글자로: 받음 "100번 · 은"(등급은 단계 위치, medalMetal), 잠금 "100번" */
export const medalCaption = (kind: AchievementKind, tier: number, earned: boolean) =>
  `${tier.toLocaleString()}${ACHIEVEMENT_UNIT[kind]}${earned ? ` · ${METAL_LABEL[medalMetal(kind, tier)]}` : ''}`

/** 등급 이름 "동메달" */
export const metalName = (kind: AchievementKind, tier: number) => `${METAL_LABEL[medalMetal(kind, tier)]}메달`

/** 보이스오버 이름(10.1): 받음 "10번째 운동, 동메달, 받음, {날짜}" / 잠금 "30번째 운동, 아직 못 받음, 12번 남음" */
export function medalLabel(a: Pick<Achievement, 'kind' | 'muscle' | 'value'>, tier: number, date: string | null) {
  return date !== null
    ? `${achievementLabel(a, tier)}, ${metalName(a.kind, tier)}, 받음, ${calendarDayLabel(date)}`
    : `${achievementLabel(a, tier)}, 아직 못 받음, ${(tier - a.value).toLocaleString()}${ACHIEVEMENT_UNIT[a.kind]} 남음`
}

/** "{다음 단계 이름}까지 {n}{단위}" — 부위는 줄 제목이 부위라 단계만 */
export function nextText(a: Achievement) {
  const unit = ACHIEVEMENT_UNIT[a.kind]
  return a.next === null ? '모든 단계를 받았어요'
    : `${a.kind === 'muscle' ? `${a.next}${unit}` : achievementLabel(a, a.next)}까지 ${(a.next - a.value).toLocaleString()}${unit}`
}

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

/** 완료 보고 메달 아래 글자. 헤드라인이 이미 말한 운동 횟수 메달은 null(새 기록이 헤드라인을 차지하면 말한 적이 없다) */
export const finishCaption = (m: NewMedal, hasPr: boolean) =>
  m.kind === 'workouts' && !hasPr ? null : `${achievementLabel(m, m.tier)} · ${metalName(m.kind, m.tier)}`

/**
 * 색종이·성공 진동을 낼 특별한 순간(PLAN v2.9 9.1·DS5): 새 기록·이정표·이번 주 목표·새 메달·레벨 오름.
 * 연속 주는 입력이 아니다 — 주 1번 이상 하는 사람은 둘째 주부터 늘 2 이상이라 매번 색종이가 난다(결정 4). 레벨 오름은 ⑪(DS10)이 넘긴다
 */
/**
 * 완료 화면 맨 위 그림(사람 결정 Q1 A·B 섞음): 연속 주가 2 이상이면 마스코트가 등장했다 사라지고 불꽃 + 숫자 배지가 남는다.
 * 연속 2 미만이거나 레벨이 오른 날(⑪이 levelUp을 넘긴다 — 힘자랑 마스코트 자리)은 마스코트가 남는다
 */
export const finishFigure = ({ streak, levelUp = false }: { streak: number; levelUp?: boolean }): 'mascot' | 'flame' =>
  streak >= 2 && !levelUp ? 'flame' : 'mascot'

export const finishCheer = ({ hasPr, milestone, weekDone, medals, levelUp = false }: { hasPr: boolean; milestone: boolean; weekDone: boolean; medals: readonly NewMedal[]; levelUp?: boolean }) =>
  hasPr || milestone || weekDone || medals.length > 0 || levelUp
