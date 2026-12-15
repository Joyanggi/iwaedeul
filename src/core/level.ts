import { isCompleted } from './derive'
import type { Session } from './types'

/**
 * 내 레벨(PLAN v2.9 DS10). 저장하지 않고 기록에서 센다 — 기록을 고치면 레벨도 같이 맞는다.
 * 운동 7번마다 레벨이 1 오른다. 점수·경험치·곡선은 두지 않는다
 */
export const LEVEL_STEP = 7

/** level = ⌊완료 운동 수 ÷ 7⌋ + 1, inLevel = 다음 레벨까지 찬 칸(0~6), toNext = 다음 레벨까지 남은 운동 수(1~7) */
export function levelOf(completed: number) {
  const n = Math.max(0, Math.floor(completed))
  const inLevel = n % LEVEL_STEP
  return { level: Math.floor(n / LEVEL_STEP) + 1, inLevel, toNext: LEVEL_STEP - inLevel }
}

/** 마친 운동 수 — 홈의 이번 주 점·누적 이정표와 같은 기준(isCompleted) */
export const completedCount = (sessions: readonly Session[]) => sessions.filter(isCompleted).length

/** 국제 원판(kg, 큰 판부터) */
export const BARBELL_KG = [25, 20, 15, 10, 5, 2.5, 1.25] as const
/** 봉 한쪽에 들어가는 무게 — 25kg 8장(레벨 161)에서 봉이 찬다 */
const BARBELL_FULL_STEPS = 160
/**
 * 바벨 한쪽 원판(kg, 큰 판부터 = 안쪽부터). 레벨마다 한쪽 1.25kg어치를 실제로 끼우는 조합(큰 판부터 채움).
 * 그림에만 쓰고 kg 글자는 어디에도 쓰지 않는다(PLAN 1.7 — 레벨이 무게로 읽히지 않게)
 */
export function barbellPlates(level: number) {
  // 1.25kg을 한 칸으로 정수로 센다 — 소수 뺄셈 오차 없이
  let steps = Math.min(Math.max(0, Math.floor(level) - 1), BARBELL_FULL_STEPS)
  const plates: number[] = []
  for (const kg of BARBELL_KG) {
    const size = kg / 1.25
    while (steps >= size) { plates.push(kg); steps -= size }
  }
  return plates
}

/** 레벨이 막 올랐을 때 그림에서 바뀌는 것(오름 문구): more = 원판을 더 끼움, full = 봉이 차서 숫자만 */
export function levelRise(level: number) {
  return barbellPlates(level).join() === barbellPlates(level - 1).join() ? 'full' : 'more'
}

/**
 * 바벨 그림 장면. now = 한쪽 원판(안쪽부터), kept = 안쪽부터 앞 장면과 같아 그대로 두는 판 수(rising이 아니면 전부).
 * now[kept..]는 새로 커지며 나타나고, leaving(앞 장면의 바깥 판)은 사라진다 — 판이 합쳐지는 레벨은 작은 판들이 사라지고 큰 판이 나타난다
 */
export function barbellScene(level: number, rising = false) {
  const now = barbellPlates(level)
  const before = rising ? barbellPlates(level - 1) : now
  let kept = 0
  while (kept < now.length && now[kept] === before[kept]) kept++
  return { now, kept, leaving: before.slice(kept) }
}
