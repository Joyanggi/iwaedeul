// tokens.ts의 두 테마 대비를 잰다(PLAN v2.9 3.1 대비 표). v2.1 VV6·v2.8 GR2·GR6 검사는 새 이름으로 옮겨 그대로 둔다.
import { describe, expect, it } from 'vitest'
import { colors } from './tokens'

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
/** 섞은 색을 다시 hex로 — 반투명 면을 두 겹 쌓을 때(장식 원 위 보조 버튼) */
const rgbHex = (rgb: Rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
const hue = (hex: string) => {
  const [r, g, b] = solid(hex).map((v) => v / 255)
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return (h * 60 + 360) % 360
}
// info는 PR ②에서 지웠다(3.1 "지우는 것" — 쓰던 부품은 accent로)
const STATUS = ['success', 'warning', 'error'] as const
type Role = { fill: string; text: string; soft: string }

/** { fill, text, soft }를 가진 모든 역할 — 반복문으로 찾아 새 역할이 검사에서 빠지지 않는다(별칭 error는 danger와 같은 객체라 한 번만) */
function roles(node: object, path = ''): [string, Role][] {
  const seen = new Set<object>()
  const walk = (n: object, p: string): [string, Role][] => {
    if (seen.has(n)) return []
    seen.add(n)
    if ('fill' in n && 'text' in n && 'soft' in n) return [[p, n as Role]]
    return Object.entries(n).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? walk(v, p ? `${p}.${k}` : k) : []))
  }
  return walk(node, path)
}
/** 키 경로 목록(배열은 칸까지) */
const shape = (n: unknown, p = ''): string[] =>
  n && typeof n === 'object' ? Object.entries(n).flatMap(([k, v]) => [`${p}${k}`, ...shape(v, `${p}${k}.`)]).sort() : []

describe('tokens: 두 테마의 모양', () => {
  it('라이트에 있는 키 경로는 다크에도 있고 그 반대도 같다(재귀 비교)', () => {
    expect(shape(colors.dark)).toEqual(shape(colors.light))
  })
  it('역할 찾기가 3.1의 역할을 모두 찾는다(헛도는 반복문 막이)', () => {
    expect(roles(colors.light).map(([name]) => name)).toEqual([
      'accent', 'success', 'streak', 'warning', 'danger',
      'chartPart.chest', 'chartPart.back', 'chartPart.shoulders', 'chartPart.arms', 'chartPart.legs', 'chartPart.core', 'chartPart.cardio',
      'macro.carb', 'macro.protein', 'macro.fat',
      'recoveryTone.recovering', 'recoveryTone.just',
    ])
  })
  it('옛 이름은 새 값의 별칭이다(textAccent·accentMuted·error·muted·onMuted)', () => {
    for (const c of [colors.light, colors.dark]) {
      expect(c.textAccent).toBe(c.accent.text)
      expect(c.accentMuted).toBe(c.accent.soft)
      expect(c.error).toBe(c.danger)
      for (const s of [c.success, c.warning, c.danger]) expect([s.muted, s.onMuted]).toEqual([s.soft, s.text])
    }
  })
})

describe('palette: 다크 면 구분 (VV6 → v2.9 화면 값)', () => {
  const d = colors.dark
  it('① 다크 bgCard vs bgBody ≥ 1.1', () => expect(ratio(solid(d.bgCard), solid(d.bgBody))).toBeGreaterThanOrEqual(1.1))
  // v2.9 3.1: 옛 검사는 Astryx 생성값을 쟀고 하한 1.5였다. 화면에 나오는 값을 재도록 옮기며 1.25로(PLAN v2.9 3.1)
  it('② 다크 fillNeutral vs bgCard ≥ 1.25', () => expect(ratio(over(d.fillNeutral, d.bgCard), solid(d.bgCard))).toBeGreaterThanOrEqual(1.25))
  it('③ 다크 border vs bgCard ≥ 1.25', () => expect(ratio(over(d.border, d.bgCard), solid(d.bgCard))).toBeGreaterThanOrEqual(1.25))
  it('④ 다크 border는 fillNeutral과 다른 값이다', () => expect(d.border).not.toBe(d.fillNeutral))
  it('⑤ 다크 bgSurface vs bgCard ≥ 1.15', () => expect(ratio(solid(d.bgSurface), solid(d.bgCard))).toBeGreaterThanOrEqual(1.15))
})

describe.each(['light', 'dark'] as const)('palette: %s 대비 (v2.9 3.1)', (mode) => {
  const c = colors[mode]
  const card = (hex: string) => over(hex, c.bgCard)
  const all = roles(c)
  // 카드·막대 바탕에 fill을 그리지 않는 역할 — 이름으로 하나씩만 뺀다(새 역할이 같은 길로 빠지지 않게).
  // recoveryTone.*: fill은 몸 색(muscleBase) 위에만 그림, 대비는 회복 지도 검사가 잼(PLAN v2.9 22절)
  const NOT_ON_CARD = ['recoveryTone.recovering', 'recoveryTone.just']
  const painted = all.filter(([n]) => !NOT_ON_CARD.includes(n))
  const SURFACES = { bgCard: card(c.bgCard), bgBody: solid(c.bgBody), bgSurface: card(c.bgSurface), fillNeutral: card(c.fillNeutral), 'accent.soft': card(c.accent.soft) }

  it('textPrimary vs bgCard·bgBody ≥ 7', () => {
    expect(ratio(solid(c.textPrimary), solid(c.bgCard))).toBeGreaterThanOrEqual(7)
    expect(ratio(solid(c.textPrimary), solid(c.bgBody))).toBeGreaterThanOrEqual(7)
  })
  it.each(Object.keys(SURFACES))('모든 글자 역할(textPrimary·textSecondary·역할 text) vs %s ≥ 4.5', (surface) => {
    const inks: [string, string][] = [['textPrimary', c.textPrimary], ['textSecondary', c.textSecondary], ...all.map(([n, r]): [string, string] => [`${n}.text`, r.text])]
    const low = inks.filter(([, ink]) => ratio(solid(ink), SURFACES[surface as keyof typeof SURFACES]) < 4.5).map(([n]) => n)
    expect(low).toEqual([])
  })
  it('모든 역할의 text vs 자기 soft(카드 위) ≥ 4.5', () => {
    expect(all.filter(([, r]) => ratio(solid(r.text), card(r.soft)) < 4.5).map(([n]) => n)).toEqual([])
  })
  it('success.text vs streak.soft(카드 위) ≥ 4.5 — 새 기록 칩의 "+2.5"', () => {
    expect(ratio(solid(c.success.text), card(c.streak.soft))).toBeGreaterThanOrEqual(4.5)
  })
  // v2.9 DS5 완료 화면 연속 주 숫자 배지: 주황 동그라미 위 큰 굵은 숫자(title3 strong)는 바탕색 — 흰 글자는 다크 streak.fill 위 2.6이다
  it('bgBody vs streak.fill ≥ 3 (완료 화면 연속 주 숫자 배지)', () => {
    expect(ratio(solid(c.bgBody), solid(c.streak.fill))).toBeGreaterThanOrEqual(3)
  })
  it('onAccent vs accent.fill ≥ 4.5 (강조 버튼과 선택 날짜의 글자)', () => {
    expect(ratio(solid(c.onAccent), solid(c.accent.fill))).toBeGreaterThanOrEqual(4.5)
  })
  // #145 사람 결정: hero 안 보조 버튼 = 흰색 16% 면, 테두리 없음(시안 B). 위 글자는 굵은 버튼 글자라 UI-STANDARD 3.1 예외 3:1(Apple HIG 'All · Bold 3:1')
  it('hero 보조 버튼: 굵은 onAccent vs onAccentSoft(accent.fill 위) ≥ 3, 장식 원(heroDecor)과 겹쳐도 ≥ 3', () => {
    expect(ratio(solid(c.onAccent), over(c.onAccentSoft, c.accent.fill))).toBeGreaterThanOrEqual(3)
    expect(ratio(solid(c.onAccent), over(c.onAccentSoft, rgbHex(over(c.heroDecor, c.accent.fill))))).toBeGreaterThanOrEqual(3)
  })
  // 꺼진 hero 버튼(6% 면 + 흰 60% 글자)은 대비 기준 밖이다(꺼진 컨트롤, #145 지휘자 결정)
  it('장식 원(heroDecor) 위 hero 글자 ≥ 4.5', () => {
    expect(ratio(solid(c.onAccent), over(c.heroDecor, c.accent.fill))).toBeGreaterThanOrEqual(4.5)
  })
  it('hero 흰 버튼: accent.fill 글자 vs onAccent 면 ≥ 4.5', () => {
    expect(ratio(solid(c.accent.fill), solid(c.onAccent))).toBeGreaterThanOrEqual(4.5)
  })
  // ⑤b 휴식 막대: 어두운 면(inverse) 위 흰 글자·hero 보조 버튼 글자, 초과 시계(warning.fill 원 + inverse 시계)
  it('휴식 막대: onAccent vs inverse·onAccentSoft(inverse 위) ≥ 4.5', () => {
    expect(ratio(solid(c.onAccent), solid(c.inverse))).toBeGreaterThanOrEqual(4.5)
    expect(ratio(solid(c.onAccent), over(c.onAccentSoft, c.inverse))).toBeGreaterThanOrEqual(4.5)
  })
  it('휴식 막대: 초과 시계 원(warning.fill) vs inverse ≥ 3 (그래픽 — 원 위 시계도 같은 두 색)', () => {
    expect(ratio(solid(c.warning.fill), solid(c.inverse))).toBeGreaterThanOrEqual(3)
  })
  it('휴식 막대 면(inverse)이 화면 바탕(bgBody)에서 떨어진다(≥ 1.25)', () => {
    expect(ratio(solid(c.inverse), solid(c.bgBody))).toBeGreaterThanOrEqual(1.25)
  })
  // ⑤c 휴식 막대 고리(시안 44 청록 + 반투명 흰 바탕): 채운 고리가 어두운 면과 바탕 고리에서 보인다
  it('휴식 고리: restRing.fill vs inverse·track(inverse 위) ≥ 3', () => {
    expect(ratio(solid(c.restRing.fill), solid(c.inverse))).toBeGreaterThanOrEqual(3)
    expect(ratio(solid(c.restRing.fill), over(c.restRing.track, c.inverse))).toBeGreaterThanOrEqual(3)
  })
  // ⑤c 증량·감량 제안 칸(20절 H2 A): 증량 success.soft 면 위 글자, 감량 bgSurface 면 위 bgCard 원 안 ↓
  it('고른 기간 칩(chosen): bgCard 글자 vs textPrimary 면 ≥ 4.5(#145)', () => {
    expect(ratio(solid(c.bgCard), solid(c.textPrimary))).toBeGreaterThanOrEqual(4.5)
  })
  // #145 완료 화면 노란 "새 기록" 칸: 제목·설명 글자와 트로피(warning.text, 그래픽 3 — 글자 4.5까지 넘는다)
  it('새 기록 칸: textPrimary·textSecondary·warning.text vs warning.soft(카드 위) ≥ 4.5', () => {
    for (const ink of [c.textPrimary, c.textSecondary, c.warning.text]) expect(ratio(solid(ink), over(c.warning.soft, c.bgCard))).toBeGreaterThanOrEqual(4.5)
  })
  it('제안 칸: textPrimary vs success.soft(카드 위) ≥ 4.5, 감량 ↓ textSecondary vs bgCard ≥ 4.5', () => {
    expect(ratio(solid(c.textPrimary), over(c.success.soft, c.bgCard))).toBeGreaterThanOrEqual(4.5)
    expect(ratio(solid(c.textSecondary), solid(c.bgCard))).toBeGreaterThanOrEqual(4.5)
  })
  it('비활성 버튼 글자(textDisabled) vs fillNeutral·bgCard ≥ 4.5', () => {
    expect(ratio(solid(c.textDisabled), card(c.fillNeutral))).toBeGreaterThanOrEqual(4.5)
    expect(ratio(solid(c.textDisabled), solid(c.bgCard))).toBeGreaterThanOrEqual(4.5)
  })
  it('입력칸 테두리(borderEmphasized) vs bgSurface·fillNeutral ≥ 3', () => {
    expect(ratio(solid(c.borderEmphasized), card(c.bgSurface))).toBeGreaterThanOrEqual(3)
    expect(ratio(solid(c.borderEmphasized), card(c.fillNeutral))).toBeGreaterThanOrEqual(3)
  })
  // ⑤a 실기기: 목록 시트의 보고 있는 줄(accent.soft) 위에서 bgSurface 빈 고리가 1:1로 사라졌다
  it('빈 고리(borderEmphasized) vs bgCard·accent.soft(카드 위) ≥ 3 — ProgressRing 0', () => {
    expect(ratio(solid(c.borderEmphasized), solid(c.bgCard))).toBeGreaterThanOrEqual(3)
    expect(ratio(solid(c.borderEmphasized), card(c.accent.soft))).toBeGreaterThanOrEqual(3)
  })
  it('fill 검사에서 빠지는 역할은 이름으로 적은 둘(recoveryTone.*)뿐이다', () => {
    expect(all.filter((role) => !painted.includes(role)).map(([n]) => n)).toEqual(['recoveryTone.recovering', 'recoveryTone.just'])
  })
  it('모든 역할의 fill vs bgCard ≥ 3 (그래픽, WCAG 1.4.11)', () => {
    expect(painted.filter(([, r]) => ratio(solid(r.fill), solid(c.bgCard)) < 3).map(([n]) => n)).toEqual([])
  })
  // 3이 아니라 2.5: 막대·점·고리는 같은 값을 글자로 같이 둔다(PLAN v2.9 3.1 "막대 하한", 결정 21)
  it('막대·점·고리 채움(모든 fill) vs 막대 바탕 bgSurface ≥ 2.5', () => {
    expect(painted.filter(([, r]) => ratio(solid(r.fill), card(c.bgSurface)) < 2.5).map(([n]) => n)).toEqual([])
  })
  // 역할 fill은 위에서 잰다. 곧 받을 메달 막대는 리본 색이라(Medal.tsx ribbonColor) 역할 밖의 고정 색 ribbon.prs만 따로
  it('메달 리본 고정 색(ribbon.prs) 막대 채움 vs bgSurface ≥ 2.5', () => {
    expect(ratio(solid(c.ribbon.prs), card(c.bgSurface))).toBeGreaterThanOrEqual(2.5)
  })
  // 메달 받은 칸 날짜 줄(시안 초록) — 묶음은 바탕 위, 곧 받을 메달·상세는 카드 위. 위 "모든 글자 역할" 검사와 같은 값을 이름으로 남긴다
  it('success.text(메달 받은 날 줄) vs bgBody·bgCard ≥ 4.5', () => {
    expect(ratio(solid(c.success.text), solid(c.bgBody))).toBeGreaterThanOrEqual(4.5)
    expect(ratio(solid(c.success.text), solid(c.bgCard))).toBeGreaterThanOrEqual(4.5)
  })
  it('chart.past = accent.fill을 bgCard 위에 42% 섞은 값', () => {
    const a = solid(c.accent.fill)
    const b = solid(c.bgCard)
    const mixed = [0, 1, 2].map((i) => Math.round(a[i] * 0.42 + b[i] * 0.58))
    expect(solid(c.chart.past)).toEqual(mixed)
  })
  it('부위 6색끼리 색상환 거리 ≥ 30°(색약 대비는 이름을 같이 써서 지킨다)', () => {
    const p = c.chartPart
    const hues = [p.chest, p.back, p.shoulders, p.arms, p.legs, p.core].map((r) => hue(r.fill))
    for (let i = 0; i < hues.length; i++) for (let j = i + 1; j < hues.length; j++) {
      const d = Math.abs(hues[i] - hues[j])
      expect(Math.min(d, 360 - d)).toBeGreaterThanOrEqual(30)
    }
  })

  // 옛 VV6 검사(새 이름으로 옮김): 강조 글 textAccent = accent.text, accentMuted = accent.soft — 위 표가 이미 재지만 이름을 남긴다
  it.each(['bgCard', 'bgBody', 'bgSurface', 'fillNeutral', 'accentMuted'] as const)('%s에서 본문·보조·강조 글 ≥ 4.5', (surface) => {
    for (const ink of [c.textPrimary, c.textSecondary, c.textAccent]) {
      expect(ratio(solid(ink), card(c[surface]))).toBeGreaterThanOrEqual(4.5)
    }
  })
  it.each(STATUS)('상태색 %s는 배경 및 자신의 옅은 면에서 ≥ 4.5', (status) => {
    for (const surface of [c.bgBody, c.bgCard]) {
      expect(ratio(solid(c[status].text), solid(surface))).toBeGreaterThanOrEqual(4.5)
      expect(ratio(solid(c[status].onMuted), over(c[status].muted, surface))).toBeGreaterThanOrEqual(4.5)
    }
  })
})

// PLAN v2.8 GR2 → v2.9 #141 MM3: 회복 지도 색 — 라이트·다크 값이 같아도 각각 잰다(R12).
// 그려지는 순서 = recoveryLevel 0·2·3의 색 [muscleBase, recovery[1], recovery[2]]. recovery[0]은 그리지 않는 칸이라 재지 않는다(PLAN 22.1)
describe.each(['light', 'dark'] as const)('iOS 팔레트: %s 회복 지도 색 (v2.8 GR2, #141 MM3)', (mode) => {
  const c = colors[mode]
  const drawn = [c.muscleBase, c.recovery[1], c.recovery[2]]
  // 라이트 하한 1.15: 몸 색을 #C4C8D1로 어둡게 한 B1 그림(2026-12-10)에서 정한 값. 다크는 1.3
  const floor = mode === 'light' ? 1.15 : 1.3
  it(`그리는 두 단계(회복 중·방금) 각각이 몸 색(muscleBase)과 구분된다(≥ ${floor})`, () => {
    for (const color of drawn.slice(1)) expect(ratio(solid(color), solid(c.muscleBase))).toBeGreaterThanOrEqual(floor)
  })
  it('몸 색(muscleBase)이 근육 지도 바탕(bgSurface)에서 떨어진다(≥ 1.4)', () => {
    expect(ratio(solid(c.muscleBase), solid(c.bgSurface))).toBeGreaterThanOrEqual(1.4)
  })
  it('그려지는 순서의 이웃끼리 구분된다(몸 ↔ 회복 중 ↔ 방금, ≥ 1.5)', () => {
    for (let i = 1; i < drawn.length; i++) expect(ratio(solid(drawn[i]), solid(drawn[i - 1]))).toBeGreaterThanOrEqual(1.5)
  })
  it('지도 아래 칩: 단계마다 text vs soft(카드 위) ≥ 4.5, 고른 칩 bgCard 글 vs text 면 ≥ 4.5, fill은 지도 색과 같은 상수', () => {
    for (const tone of [c.recoveryTone.recovering, c.recoveryTone.just]) {
      expect(ratio(solid(tone.text), over(tone.soft, c.bgCard))).toBeGreaterThanOrEqual(4.5)
      expect(ratio(solid(tone.text), solid(c.bgCard))).toBeGreaterThanOrEqual(4.5)
    }
    expect(c.recoveryTone.recovering.fill).toBe(c.recovery[1])
    expect(c.recoveryTone.just.fill).toBe(c.recovery[2])
  })
})

// PLAN v2.8 GR6: 메달 색 — 라이트·다크 각각 잰다(R12). 가운데 그림(각인)은 금속·잠금 면 위에 그려진다
describe.each(['light', 'dark'] as const)('iOS 팔레트: %s 메달 색 (v2.8 GR6)', (mode) => {
  const m = colors[mode].medal
  it.each(['bronze', 'silver', 'gold', 'locked'] as const)('각인(ink)이 %s 면에서 읽힌다(≥ 4.5)', (face) => {
    expect(ratio(solid(m.ink), solid(m[face]))).toBeGreaterThanOrEqual(4.5)
  })
  it('은과 잠금 색이 구분된다(≥ 1.5, 잠금은 자물쇠·리본 없음으로도 구분)', () => {
    expect(ratio(solid(m.silver), solid(m.locked))).toBeGreaterThanOrEqual(1.5)
  })
  it('잠금 면이 카드(bgCard)에서 떨어진다(≥ 1.5, 리본·빛이 없어 면 색이 윤곽을 맡는다)', () => {
    expect(ratio(solid(m.locked), solid(colors[mode].bgCard))).toBeGreaterThanOrEqual(1.5)
  })
  // PLAN v2.9 DS11 시안: 메달 묶음은 카드 없이 화면 바탕 위에 놓인다
  it('잠금 면이 화면 바탕(bgBody)에서도 떨어진다(≥ 1.5)', () => {
    expect(ratio(solid(m.locked), solid(colors[mode].bgBody))).toBeGreaterThanOrEqual(1.5)
  })
  // PLAN v2.9 DS11: 잠금도 무엇인지 보이게 가운데 그림을 55%(0x8C)로 흐리게 그린다(Medal.tsx LOCKED_SYMBOL_OPACITY)
  it('잠금 면 위 흐린 각인(55%)도 보인다(≥ 2)', () => {
    expect(ratio(over(`${m.ink}8C`, m.locked), solid(m.locked))).toBeGreaterThanOrEqual(2)
  })
})

// PLAN v2.9 DS10: 내 레벨 웨이트 스택 — 판 열 장이 카드 위에서 또렷하고(빈 판 ≥ 1.5), 판 번호(8pt)가 작은 글자 기준으로 읽힌다(≥ 4.5)
describe.each(['light', 'dark'] as const)('iOS 팔레트: %s 레벨 웨이트 스택 (v2.9 DS10)', (mode) => {
  const c = colors[mode]
  it('빈 판이 카드(bgCard)에서 떨어진다(≥ 1.5)', () => {
    expect(ratio(solid(c.levelStack.plate), solid(c.bgCard))).toBeGreaterThanOrEqual(1.5)
  })
  it('빈 판 번호가 빈 판 위에서 읽힌다(≥ 4.5)', () => {
    expect(ratio(solid(c.levelStack.number), solid(c.levelStack.plate))).toBeGreaterThanOrEqual(4.5)
  })
  it('켠 판 번호(onAccent)가 켠 판(accent.fill) 위에서 읽힌다(≥ 4.5)', () => {
    expect(ratio(solid(c.onAccent), solid(c.accent.fill))).toBeGreaterThanOrEqual(4.5)
  })
  if (mode === 'dark') it('다크 번호는 textSecondary와 같은 값이다(지휘자 결정)', () => expect(c.levelStack.number).toBe(c.textSecondary))
})

// PLAN v2.9 DS10 옵션(⑪b): 바벨 원판은 기구의 실제 색이라 라이트·다크가 같고, 봉·케틀벨 바닥 선이 카드에서 떨어진다
describe.each(['light', 'dark'] as const)('iOS 팔레트: %s 레벨 그림 바벨 (v2.9 ⑪b)', (mode) => {
  const c = colors[mode]
  it('원판 색은 BARBELL_KG 7종, 라이트·다크가 같다(국제 원판 색 — 정보가 아니다)', () => {
    expect(c.levelBarbell.plates).toHaveLength(7)
    expect(c.levelBarbell.plates).toEqual(colors.light.levelBarbell.plates)
  })
  it('봉이 카드(bgCard)에서 떨어진다(≥ 1.5)', () => {
    expect(ratio(solid(c.levelBarbell.bar), solid(c.bgCard))).toBeGreaterThanOrEqual(1.5)
  })
})

// PLAN v2.9 22.7 MM4: 부위 그림 빨강·유산소 기호·달력 점 — 라이트·다크 각각(R12)
describe.each(['light', 'dark'] as const)('palette: %s 목표 근육 빨강·달력 점 (#141 MM4)', (mode) => {
  const c = colors[mode]
  it('① 부위 그림의 빨강(recovery[2]) vs 몸(muscleBase) ≥ 3', () => {
    expect(ratio(solid(c.recovery[2]), solid(c.muscleBase))).toBeGreaterThanOrEqual(3)
  })
  it('② 유산소 기호(recoveryTone.just.text) vs 칸(bgSurface) ≥ 3', () => {
    expect(ratio(solid(c.recoveryTone.just.text), solid(c.bgSurface))).toBeGreaterThanOrEqual(3)
  })
  it('③ 달력 점(accent.fill) vs bgCard ≥ 3', () => {
    expect(ratio(solid(c.accent.fill), solid(c.bgCard))).toBeGreaterThanOrEqual(3)
  })
})
// 깨지면 설계자에게 — PLAN v2.9 22.7 바탕 규칙: 두 테마 모두 3을 넘으면 PartIcon 칸을 투명으로 바꿀 수 있다는 뜻이다
it('④ PartIcon 칸이 bgSurface인 근거: 두 테마 중 하나라도 몸(muscleBase) vs bgCard < 3 (깨지면 설계자에게 — PLAN v2.9 22.7 바탕 규칙)', () => {
  expect((['light', 'dark'] as const).some((mode) => ratio(solid(colors[mode].muscleBase), solid(colors[mode].bgCard)) < 3)).toBe(true)
})
