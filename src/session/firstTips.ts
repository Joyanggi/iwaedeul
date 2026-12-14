import type { Session } from '../core/types'

/** 첫 운동 팁(PLAN v2.9 7절). ①은 "무게와 횟수를 맞추고"로 시작해 ②③으로 이어지는 한 흐름이다 */
export const FIRST_WORKOUT_TIPS = [
  '무게와 횟수를 맞추고',
  "'n세트 완료'를 누르면 세트 끝, 쉬는 시간이 시작돼요",
  "다 하면 오른쪽 위 '마치기'",
] as const

/** 파생 — 끝낸 운동이 하나도 없는 동안 하는 열린 운동일 때만. 저장하는 값이 없다(두 번째 운동부터는 저절로 사라진다) */
export function isFirstWorkout(sessions: Session[], current: Session): boolean {
  return !current.endedAt && sessions.every((session) => session.id === current.id || !session.endedAt)
}

/** 누르면 다음 팁, 마지막이면 닫힘(null) */
export function nextTipIndex(index: number): number | null {
  return index + 1 < FIRST_WORKOUT_TIPS.length ? index + 1 : null
}
