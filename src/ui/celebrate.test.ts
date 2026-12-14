// PLAN v2.9 DS5 — 색종이·숫자 세기의 계산(부품은 RN이 있어야 그려지므로 순수 함수와 소스 스캔으로 잠근다)
import { readFileSync } from 'node:fs'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { CONFETTI_FRAMES, confettiParticles, countUpValue, SCENE } from './celebrate'
import { motion } from './tokens'

const size = fc.integer({ min: 200, max: 1400 })

describe('DS5 confettiParticles', () => {
  it('같은 씨앗이면 같은 결과, 개수는 n', () => {
    fc.assert(fc.property(fc.integer(), fc.integer({ min: 0, max: 80 }), size, size, (seed, n, w, h) => {
      const a = confettiParticles(seed, n, w, h)
      expect(a).toHaveLength(n)
      expect(confettiParticles(seed, n, w, h)).toEqual(a)
    }))
  })

  it('시작점은 화면 아래 모서리 안(왼쪽·오른쪽 반씩), 마지막은 화면 아래 밖 또는 투명도 0', () => {
    fc.assert(fc.property(fc.integer(), size, size, (seed, w, h) => {
      const all = confettiParticles(seed, 44, w, h)
      all.forEach((p, i) => {
        const [x0, y0] = [p.x[0] ?? -1, p.y[0] ?? -1]
        expect(y0).toBeGreaterThanOrEqual(0.85 * h)
        expect(y0).toBeLessThanOrEqual(h)
        if (i % 2 === 0) expect(x0).toBeLessThanOrEqual(0.15 * w)
        else expect(x0).toBeGreaterThanOrEqual(0.85 * w)
        expect(x0).toBeGreaterThanOrEqual(0)
        expect(x0).toBeLessThanOrEqual(w)
        expect((p.opacity.at(-1) ?? 1) === 0 || (p.y.at(-1) ?? 0) > h).toBe(true)
      })
    }))
  })

  it('입자는 쏘기 전에 보이지 않고, 위로 날아올랐다가 떨어지며, 값은 수명 8점(interpolate 입력)이다', () => {
    const [p] = confettiParticles(7, 1, 390, 844)
    expect(CONFETTI_FRAMES).toHaveLength(8)
    expect(p?.x).toHaveLength(8)
    expect(p?.opacity[0]).toBe(0)
    expect(Math.min(...(p?.y ?? []))).toBeLessThan((p?.y[0] ?? 0) - 100)
    expect(p?.opacity.slice(1, 6)).toEqual([1, 1, 1, 1, 1])
  })

  it('색종이 층은 누르는 것을 막지 않고 보이스오버에서 빠진다, 시계 하나를 interpolate한다(JS 프레임 계산 없음)', () => {
    const src = readFileSync('src/ui/Confetti.tsx', 'utf8')
    expect(src).toMatch(/pointerEvents="none"/)
    expect(src).toMatch(/accessibilityElementsHidden/)
    expect(src).toMatch(/progress\.interpolate/)
    expect(src).not.toMatch(/addListener|requestAnimationFrame|setInterval/)
  })
})

describe('DS5 countUpValue', () => {
  it('마지막 표시값 = 목표값(반올림 오차 없음), 세는 동안 목표를 넘지 않고 줄지 않는다', () => {
    // 화면 값은 0.1kg 단위 — fc.double은 0 근처로 쏠려 소수를 거의 만들지 않아 정수 / 10으로 만든다
    const target = fc.integer({ min: 0, max: 2_000_000 }).map((n) => n / 10)
    fc.assert(fc.property(target, fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), (value, a, b) => {
      expect(countUpValue(value, true, 1)).toBe(value)
      const [lo, hi] = a < b ? [a, b] : [b, a]
      const early = countUpValue(value, true, lo) ?? Infinity
      const late = countUpValue(value, true, hi) ?? -Infinity
      expect(early).toBeLessThanOrEqual(late)
      expect(late).toBeLessThanOrEqual(value)
    }))
    expect(countUpValue(16_175.5, true, 0)).toBe(0)
    // 소수 목표의 끝값은 내림이 아니라 목표 그대로, 끝 직전에 반올림으로 목표(10.6)를 넘지 않는다(11이 아니다)
    expect(countUpValue(16_175.5, true, 1)).toBe(16_175.5)
    expect(countUpValue(16_175.5, true, 1.2)).toBe(16_175.5)
    expect(countUpValue(10.6, true, 0.9)).toBe(10)
  })

  it('동작 줄이기·설정 끔(play false)이면 처음부터 목표값, 동작 줄이기 값이 오기 전(null)에는 그리지 않는다', () => {
    expect(countUpValue(1234.5, false, 0)).toBe(1234.5)
    expect(countUpValue(1234.5, null, 0.5)).toBeNull()
  })

  it('CountUp: 보이스오버는 처음부터 최종 값을 읽고, 글자는 countUpValue로만 바뀐다', () => {
    const src = readFileSync('src/ui/CountUp.tsx', 'utf8')
    expect(src).toMatch(/accessibilityLabel=\{accessibilityLabel \?\? format\(value\)\}/)
    expect(src).toMatch(/countUpValue\(value, true, \(p - range\[0\]\)/)
    expect(src).toMatch(/const shown = play === true \? counted : countUpValue\(value, play, 1\)/)
  })
})

describe('DS10 레벨 장면 (완료 화면 연출 시계)', () => {
  const ms = ([from, to]: readonly number[]) => [from * motion.celebrate.maxDuration, (to - from) * motion.celebrate.maxDuration]
  it('숫자 카드가 다 나온 뒤(850ms) 시작한다 — 오늘 칸은 motion.quick, 핀은 motion.settle 길이(지휘자 결정: 시안 420ms 대신 토큰 400ms)', () => {
    expect(SCENE.levelDot[0]).toBe(SCENE.card[1])
    expect(SCENE.levelPin[0]).toBe(SCENE.card[1])
    expect(ms(SCENE.levelDot)[1]).toBeCloseTo(motion.quick.duration)
    expect(ms(SCENE.levelPin)[1]).toBeCloseTo(motion.settle.duration)
    expect(SCENE.levelPin[1]).toBeLessThanOrEqual(1)
  })
})
