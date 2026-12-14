import { findDayForRecord } from './derive'
import type { RoutineDay, RoutineTemplate, Session } from './types'
import { dayTitle } from './weekly'

/**
 * 자유 운동 (PLAN v2.9 24.1 #155, 사람 결정 F1). 루틴 Day 없이 시작하는 운동의 세션 `dayId`.
 * 루틴에 저장하지 않는 가상 Day라 제안·Day 순서·Day 고르기 목록(`findDay`)은 이 값을 모른다.
 * 루틴 Day id를 만드는 길(`nextDayId`)은 `d<n>`만 내 이 값과 겹치지 않는다(속성 테스트).
 */
export const FREE_DAY_ID = 'free'

/** 카드·운동 화면 제목·기록 탭이 같은 말을 쓰게 Day 모양으로 둔다(7절 "같은 것은 같은 말"). 계획 종목·부위가 없다 */
export const FREE_DAY: RoutineDay = {
  id: FREE_DAY_ID, name: '자유 운동', subtitle: '종목을 직접 골라 넣어요', isBuffer: false, muscleSets: {}, exercises: [],
}

export const isFreeSession = (s: Pick<Session, 'dayId'>) => s.dayId === FREE_DAY_ID

/** 세션 Day — 자유 운동이면 `FREE_DAY`, 아니면 과거 기록을 되짚는 조회(`findDayForRecord`) */
export function sessionDayOf(routine: RoutineTemplate, dayId: string): RoutineDay | undefined {
  return dayId === FREE_DAY_ID ? FREE_DAY : findDayForRecord(routine, dayId)
}

/**
 * 화면에 보이는 세션 Day 이름. 세션 `dayId`를 글자로 보이는 곳은 모두 이것을 쓴다 — 자유 운동이 날 글자 "free"로
 * 보이지 않게(지휘자 결정 2026-12-15, `app-scans` "dayId를 글자로"가 지킨다). 루틴에서도 못 찾으면 id 그대로
 */
export function sessionDayName(routine: RoutineTemplate | null | undefined, dayId: string): string {
  const day = dayId === FREE_DAY_ID ? FREE_DAY : routine && findDayForRecord(routine, dayId)
  return day ? dayTitle(day) : dayId
}
