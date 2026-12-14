/** 휴식이 끝난 뒤 막대가 "+m:ss 더 쉬는 중"을 세는 한도 — 운동을 잊고 둔 화면에서 숫자가 끝없이 오르지 않게(PLAN v2.9 DS4) */
export const REST_OVERTIME_MAX_SEC = 5 * 60

/**
 * 휴식 막대 시계. 종료 시각(RestState.at)에서만 파생한다(저장 없음 — 앱을 껐다 켜도 같다).
 * 쉬는 중이면 남은 초, 끝난 뒤에는 지난 초(+0:01부터), 끝난 뒤 5분이 넘으면 null(막대를 거둔다)
 */
export function restClock(at: number, now: number): { remaining: number; over: number } | null {
  if (now < at) return { remaining: Math.ceil((at - now) / 1000), over: 0 }
  const over = Math.max(1, Math.ceil((now - at) / 1000))
  return over > REST_OVERTIME_MAX_SEC ? null : { remaining: 0, over }
}

/** 남은 시간 고리 채움 = 남은/이번에 정한 휴식. 정한 시간을 모르는 옛 휴식(seconds 없음)은 가득 */
export const restRingValue = (remaining: number, seconds: number | undefined) => seconds ? Math.min(1, remaining / seconds) : 1
