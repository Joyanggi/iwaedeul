// Node에서도 읽을 수 있는 팔레트에서 두 테마의 대비를 검사한다.
import { describe, expect, it } from 'vitest'
import { colors } from './palette.generated'
import { colorsIOS } from './palette.ios'

type Rgb = [number, number, number]
const parse = (hex: string): { rgb: Rgb; a: number } => {
  const h = hex.replace('#', '')
  const n = (i: number) => Number.parseInt(h.slice(i, i + 2), 16)
  return { rgb: [n(0), n(2), n(4)], a: h.length === 8 ? n(6) / 255 : 1 }
}
/** `top`을 불투명한 `base` 위에 얹은 색 */
const over = (top: string, base: string): Rgb => {
  const t = parse(top)
  const b = parse(base).rgb
  return [0, 1, 2].map((i) => t.rgb[i] * t.a + b[i] * (1 - t.a)) as Rgb
}
const lum = ([r, g, b]: Rgb) => {
  const f = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}
const ratio = (a: Rgb, b: Rgb) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
const solid = (hex: string): Rgb => parse(hex).rgb
const STATUS = ['info', 'success', 'warning', 'error'] as const

describe('palette: 다크 면 구분 (VV6)', () => {
  const d = colors.dark
  it('① 다크 bgCard vs bgBody ≥ 1.1', () => expect(ratio(solid(d.bgCard), solid(d.bgBody))).toBeGreaterThanOrEqual(1.1))
  it('② 다크 fillNeutral vs bgCard ≥ 1.5', () => expect(ratio(over(d.fillNeutral, d.bgCard), solid(d.bgCard))).toBeGreaterThanOrEqual(1.5))
  it('③ 다크 border vs bgCard ≥ 1.5', () => expect(ratio(over(d.border, d.bgCard), solid(d.bgCard))).toBeGreaterThanOrEqual(1.5))
  it('④ 다크 border는 fillNeutral과 다른 값이다', () => expect(d.border).not.toBe(d.fillNeutral))
})

describe.each(['light', 'dark'] as const)('palette: %s 글자 대비 (VV6)', (mode) => {
  const c = colors[mode]
  it('textPrimary vs bgCard·bgBody ≥ 7', () => {
    expect(ratio(solid(c.textPrimary), solid(c.bgCard))).toBeGreaterThanOrEqual(7)
    expect(ratio(solid(c.textPrimary), solid(c.bgBody))).toBeGreaterThanOrEqual(7)
  })
  it('textSecondary vs bgCard·bgBody ≥ 4.5', () => {
    expect(ratio(solid(c.textSecondary), solid(c.bgCard))).toBeGreaterThanOrEqual(4.5)
    expect(ratio(solid(c.textSecondary), solid(c.bgBody))).toBeGreaterThanOrEqual(4.5)
  })
  it('onAccent vs accent ≥ 4.5', () => expect(ratio(solid(c.onAccent), solid(c.accent))).toBeGreaterThanOrEqual(4.5))
  it('textAccent vs bgCard ≥ 4.5', () => expect(ratio(solid(c.textAccent), solid(c.bgCard))).toBeGreaterThanOrEqual(4.5))
  it.each(STATUS)('상태 %s: onMuted vs (muted를 bgCard에 합성) ≥ 4.5', (s) => {
    expect(ratio(solid(c[s].onMuted), over(c[s].muted, c.bgCard))).toBeGreaterThanOrEqual(4.5)
  })
  it('textPrimary vs fillNeutral(카드에 합성) ≥ 4.5', () => {
    expect(ratio(solid(c.textPrimary), over(c.fillNeutral, c.bgCard))).toBeGreaterThanOrEqual(4.5)
  })
})


describe.each(['light', 'dark'] as const)('iOS 팔레트: %s 가독성', (mode) => {
  const c = colorsIOS[mode]
  it.each(['bgCard', 'bgBody', 'bgSurface', 'fillNeutral', 'accentMuted'] as const)('%s에서 본문·보조·강조 글 ≥ 4.5', (surface) => {
    for (const ink of [c.textPrimary, c.textSecondary, c.textAccent]) {
      expect(ratio(solid(ink), solid(c[surface]))).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('강조 버튼과 선택 날짜의 글자 ≥ 4.5', () => {
    expect(ratio(solid(c.onAccent), solid(c.accent))).toBeGreaterThanOrEqual(4.5)
  })

  it('비활성 버튼 글자 ≥ 4.5 및 입력칸 테두리 ≥ 3', () => {
    expect(ratio(solid(c.textDisabled), solid(c.fillNeutral))).toBeGreaterThanOrEqual(4.5)
    expect(ratio(solid(c.borderEmphasized), solid(c.bgSurface))).toBeGreaterThanOrEqual(3)
  })

  it.each(STATUS)('상태색 %s는 배경 및 자신의 옅은 면에서 ≥ 4.5', (status) => {
    for (const surface of [c.bgBody, c.bgCard]) {
      expect(ratio(solid(c[status].text), solid(surface))).toBeGreaterThanOrEqual(4.5)
      expect(ratio(solid(c[status].onMuted), over(c[status].muted, surface))).toBeGreaterThanOrEqual(4.5)
    }
  })
})
