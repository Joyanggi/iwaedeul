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

/** 레벨 그림(사람 결정 11) — 기기 설정 levelArt. 그림만 고르고 레벨 숫자·규칙은 셋이 같다 */
export const LEVEL_ART_KEY = 'levelArt'
export type LevelArtKind = 'stack' | 'kettlebell' | 'barbell'
/** 모르는 값(옛 값·다른 형식)은 기본 웨이트 스택 */
export const readLevelArt = (value: unknown): LevelArtKind => value === 'kettlebell' || value === 'barbell' ? value : 'stack'

/** 케틀벨 단계 수 — 레벨 1~12는 한 단계씩 커지고 13부터는 최대 크기에서 멈춘다 */
export const KETTLEBELL_STAGES = 12
/** size = 1~12 크기 단계, done = 옆에 놓인 다 키운 케틀벨 수 ⌊(레벨−1)÷12⌋ */
export function kettlebellStage(level: number) {
  const lv = Math.max(1, Math.floor(level))
  return { size: Math.min(lv, KETTLEBELL_STAGES), done: Math.floor((lv - 1) / KETTLEBELL_STAGES) }
}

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

/**
 * 레벨이 막 올랐을 때 그림에서 바뀌는 것(오름 연출·문구). pin = 핀이 내려감, grow = 케틀벨이 한 단계 커짐,
 * done = 케틀벨 하나를 다 키워 옆 줄로, number = 케틀벨 숫자만 바뀜(14~24 등, 크기는 최대), more = 원판을 더 끼움, full = 봉이 차서 숫자만
 */
export function levelRise(art: LevelArtKind, level: number) {
  if (art === 'kettlebell') {
    const now = kettlebellStage(level)
    const before = kettlebellStage(level - 1)
    return now.done > before.done ? 'done' : now.size > before.size ? 'grow' : 'number'
  }
  if (art === 'barbell') return barbellPlates(level).join() === barbellPlates(level - 1).join() ? 'full' : 'more'
  return 'pin'
}
