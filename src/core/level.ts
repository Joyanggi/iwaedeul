import { isCompleted } from './derive'
import type { Session } from './types'

/**
 * 내 레벨(PLAN v2.9 DS10). 저장하지 않고 기록에서 센다 — 기록을 고치면 레벨도 같이 맞는다.
 * 운동 7번 = 레벨 1(판 한 장). 점수·경험치·곡선은 두지 않는다
 */
export const LEVEL_STEP = 7

/** level = ⌊완료 운동 수 ÷ 7⌋ + 1, inLevel = 다음 판에 찬 칸(0~6), toNext = 다음 레벨까지 남은 운동 수(1~7) */
export function levelOf(completed: number) {
  const n = Math.max(0, Math.floor(completed))
  const inLevel = n % LEVEL_STEP
  return { level: Math.floor(n / LEVEL_STEP) + 1, inLevel, toNext: LEVEL_STEP - inLevel }
}

/** 마친 운동 수 — 홈의 이번 주 점·누적 이정표와 같은 기준(isCompleted) */
export const completedCount = (sessions: readonly Session[]) => sessions.filter(isCompleted).length

/** 웨이트 스택에 보이는 판 10장(위가 작은 번호). 레벨 7 이하면 1~10번, 그 위로는 지금 판이 위에서 7번째 */
export const STACK_ROWS = 10
export function stackWindow(level: number) {
  const first = Math.max(1, level - 6)
  return Array.from({ length: STACK_ROWS }, (_, i) => first + i)
}

/**
 * 웨이트 스택 판의 모양(그림은 records/LevelArt). lit = 켠 판(1~레벨), next = 다음 판에 찬 비율(0~1), pinRow = 핀이 있는 칸(위에서 0부터).
 * rising이면 레벨이 막 오른 장면: 앞 장면은 지금 판이 다음 판으로 다 찬 모습이고 lighting 판이 켜진다.
 * 레벨 8부터는 창이 한 칸 내려가 판 11장을 주고(shifted — 그리는 쪽이 한 칸 위에서 올려 보낸다), 아니면 핀이 한 칸 내려간다
 */
export function stackPlates(level: number, inLevel: number, rising = false) {
  const shown = stackWindow(level)
  const shifted = rising && stackWindow(level - 1)[0] < shown[0]
  const numbers = shifted ? [shown[0] - 1, ...shown] : shown
  return {
    shifted,
    pinRow: shown.indexOf(level),
    plates: numbers.map((n) => ({
      n,
      lit: n < level || (n === level && !rising),
      lighting: rising && n === level,
      next: rising ? Number(n === level) : n === level + 1 ? inLevel / LEVEL_STEP : 0,
    })),
  }
}
