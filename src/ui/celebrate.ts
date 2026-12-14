// 완료 화면 연출의 계산(PLAN v2.9 9.1·9.3) — 그림(Confetti·CountUp)과 떼어 RN 없이 테스트한다

/** 연출 시계(0→1, motion.celebrate 1,600ms)에서 각 장면이 시작·끝나는 자리. 값(크기·투명도)은 FinishReport가 붙인다 */
export const SCENE = {
  // ① 마스코트: 작게 → 스프링처럼 넘쳤다 제자리(motion.settle 400ms, 크기 0.5·1.08·0.97·1)
  mascot: [0, 160 / 1600, 280 / 1600, 400 / 1600],
  // ① 불꽃으로 넘어가는 날(finishFigure)만: 마스코트가 사라지고(페이드 + 0.8배) 같은 자리에서 불꽃이 작게 → 커진 뒤
  // 세 번 일렁이고 1.6초에 멈춘다(반복 없음). 숫자 배지는 불꽃이 다 커질 때 톡 튄다
  mascotOut: [600 / 1600, 850 / 1600],
  flame: [750 / 1600, 950 / 1600, 1050 / 1600],
  flicker: [1050 / 1600, 1140 / 1600, 1230 / 1600, 1320 / 1600, 1410 / 1600, 1500 / 1600, 1],
  streakBadge: [950 / 1600, 1100 / 1600, 1200 / 1600],
  confetti: 150 / 1600,
  title: [250 / 1600, 450 / 1600],
  // 새 메달은 제목이 보인 뒤 톡 튀어나온다(0.8 → 1.08 → 1)
  medal: [300 / 1600, 480 / 1600, 600 / 1600],
  card: [450 / 1600, 850 / 1600],
  count: [450 / 1600, 1150 / 1600],
  // 내 레벨(DS10): 숫자 카드가 다 나온 뒤(850ms) 오늘 칸이 차고(motion.quick 200ms), 레벨이 오른 날은 핀이 한 칸 내려간다(motion.settle 400ms)
  levelDot: [850 / 1600, 1050 / 1600],
  levelPin: [850 / 1600, 1250 / 1600],
} as const

/** 입자 한 개의 수명(0→1) 위 8점 — 마지막 두 칸에서 사라진다(1.25초부터) */
export const CONFETTI_FRAMES = [0, 0.15, 0.3, 0.45, 0.6, (1250 - 150) / (1600 - 150), 0.88, 1]
const FADE_FROM = CONFETTI_FRAMES[5]

export interface ConfettiParticle {
  x: number[]
  y: number[]
  rotate: string[]
  opacity: number[]
  /** 0~1 — 그리는 쪽이 팔레트에서 색을 고른다 */
  hue: number
  round: boolean
}

/** 같은 씨앗이면 같은 수열(mulberry32) */
function random(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let r = Math.imul(a ^ (a >>> 15), 1 | a)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * 색종이 n개: 반은 왼쪽 아래, 반은 오른쪽 아래 모서리에서 안쪽 위로 쏘아 올리고 중력으로 떨어진다.
 * 위치는 수명 8점의 포물선 값이라 그리는 쪽은 interpolate만 한다(JS 프레임마다 계산하지 않는다).
 */
export function confettiParticles(seed: number, count: number, width: number, height: number): ConfettiParticle[] {
  const next = random(seed)
  const between = (lo: number, hi: number) => lo + (hi - lo) * next()
  return Array.from({ length: count }, (_, i) => {
    const left = i % 2 === 0
    const x0 = left ? between(0, 0.1) * width : between(0.9, 1) * width
    const y0 = between(0.88, 1) * height
    const vx = (left ? 1 : -1) * between(0.2, 0.6) * width
    const vy = -between(1.1, 1.6) * height
    const gravity = between(2.6, 3.2) * height
    const spin = between(-2, 2) * 360
    return {
      x: CONFETTI_FRAMES.map((u) => x0 + vx * u),
      y: CONFETTI_FRAMES.map((u) => y0 + vy * u + 0.5 * gravity * u * u),
      rotate: CONFETTI_FRAMES.map((u) => `${spin * u}deg`),
      // 쏘기 전(수명 0)에는 보이지 않는다
      opacity: CONFETTI_FRAMES.map((u) => u === 0 ? 0 : u <= FADE_FROM ? 1 : (1 - u) / (1 - FADE_FROM)),
      hue: next(),
      round: next() < 0.3,
    }
  })
}

/**
 * 숫자 세기의 한 장면. play: null = 동작 줄이기 값이 아직 안 옴(그리지 않는다), false = 처음부터 목표값.
 * 세는 동안은 내림이라 목표를 넘지 않고, 끝(progress ≥ 1)에는 목표값 그대로다(반올림 오차 없음).
 */
export function countUpValue(target: number, play: boolean | null, progress: number): number | null {
  if (play === null) return null
  if (!play || progress >= 1) return target
  if (progress <= 0) return 0
  return Math.floor(target * (1 - (1 - progress) ** 3))
}
