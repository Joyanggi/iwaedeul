// PLAN v2.9 DS1 부품 규칙 — 부품(.tsx)은 RN이 있어야 그려지므로 색·글자 규칙은 tones.ts 순수 함수로 잰다
import { describe, expect, it } from 'vitest'
import { badgeLook, buttonLook, clampRatio, faceFor, sectionFace, textColor, textLook, toneRole, withFace } from './tones'
import { colors, font, radius, size, weight } from './tokens'

describe.each(['light', 'dark'] as const)('DS1 Badge 색(toneRole) — %s', (mode) => {
  const c = colors[mode]
  it('부위·식단·상태 키를 받는다: { chartPart }는 그 부위, { macro }는 그 영양소, 문자열은 3.1 역할', () => {
    expect(toneRole(c, { chartPart: 'back' })).toBe(c.chartPart.back)
    expect(toneRole(c, { chartPart: 'cardio' })).toBe(c.chartPart.cardio)
    expect(toneRole(c, { macro: 'protein' })).toBe(c.macro.protein)
    expect(toneRole(c, 'streak')).toBe(c.streak)
    expect(toneRole(c, 'danger')).toBe(c.danger)
  })
  it('중립 칩은 fillNeutral 면 + textSecondary 글자', () => {
    expect(toneRole(c, 'neutral')).toEqual({ fill: c.textSecondary, text: c.textSecondary, soft: c.fillNeutral })
  })
  it('칩 모양(badgeLook): 카드·바탕 위는 soft 면 + text 글자, hero 위 부위 칩은 흰 면 + accent.fill 글자 + 부위 색 점(DS3)', () => {
    expect(badgeLook(c, { chartPart: 'back' })).toEqual({ face: c.chartPart.back.soft, ink: c.chartPart.back.text })
    expect(badgeLook(c, 'streak', 'body')).toEqual({ face: c.streak.soft, ink: c.streak.text })
    expect(badgeLook(c, { chartPart: 'back' }, 'hero')).toEqual({ face: c.onAccent, ink: c.accent.fill })
  })
  it('info는 지웠다(3.1 "지우는 것") — 토큰에 info·accessoryTint·borderAccent가 없다', () => {
    for (const key of ['info', 'accessoryTint', 'borderAccent']) expect(key in c).toBe(false)
  })
})

describe.each(['light', 'dark'] as const)('DS1 Section 톤 — %s', (mode) => {
  const c = colors[mode]
  it('neutral = bgCard, hero = accent.fill, accent·success·warning = 그 soft', () => {
    expect(sectionFace(c, 'neutral')).toBe(c.bgCard)
    expect(sectionFace(c, 'hero')).toBe(c.accent.fill)
    expect(sectionFace(c, 'accent')).toBe(c.accent.soft)
    expect(sectionFace(c, 'success')).toBe(c.success.soft)
    expect(sectionFace(c, 'warning')).toBe(c.warning.soft)
  })
  it('hero 안의 글자는 톤과 상관없이 onAccent, 밖에서는 톤 색(error = danger.text)', () => {
    for (const tone of ['primary', 'secondary', 'accent', 'success', 'warning', 'error'] as const) expect(textColor(c, tone, true)).toBe(c.onAccent)
    expect(textColor(c, 'primary')).toBe(c.textPrimary)
    expect(textColor(c, 'secondary')).toBe(c.textSecondary)
    expect(textColor(c, 'accent')).toBe(c.accent.text)
    expect(textColor(c, 'error')).toBe(c.danger.text)
  })
})

describe('DS1 Text 위계(3.3)', () => {
  // #152: 둥근 글꼴은 앱 전체(나눔스퀘어라운드)라 위계 표에서 rounded가 빠졌다
  it('display·largeTitle은 800·자간 −0.6, display만 글자 크기 1.4배까지', () => {
    expect(textLook('display')).toEqual({ weight: 'heavy', letterSpacing: -0.6, maxScale: 1.4 })
    expect(textLook('largeTitle')).toEqual({ weight: 'heavy', letterSpacing: -0.6 })
  })
  it('title1은 700·−0.3·1.4배 제한(운동 중 숫자 칸이 넘치지 않게), title2 700·−0.3, title3 700', () => {
    expect(textLook('title1')).toEqual({ weight: 'bold', letterSpacing: -0.3, maxScale: 1.4 })
    expect(textLook('title2')).toEqual({ weight: 'bold', letterSpacing: -0.3 })
    expect(textLook('title3')).toEqual({ weight: 'bold' })
  })
  it('제목이 아니면 strong으로 400/600, 둥근 글꼴은 기본으로 끔', () => {
    for (const v of ['body', 'subhead', 'footnote', 'caption'] as const) {
      expect(textLook(v)).toEqual({ weight: 'normal' })
      expect(textLook(v, true)).toEqual({ weight: 'semibold' })
    }
  })
})

describe.each(['light', 'dark'] as const)('DS1 Button 모양 — %s', (mode) => {
  const c = colors[mode]
  it('outline 변형이 없다 — 어느 면에서도 버튼에 테두리가 없다(#145: hero 보조 버튼도 테두리를 뺐다)', () => {
    for (const surface of ['neutral', 'hero'] as const) for (const v of ['primary', 'secondary', 'plain', 'destructive'] as const) {
      expect(Object.keys(buttonLook(c, v, { surface })).filter((k) => k !== 'bold').sort()).toEqual(['face', 'ink'])
    }
  })
  it('기본: primary = accent.fill + onAccent, secondary = fillNeutral + textPrimary, plain = accent.text, destructive = danger.text', () => {
    expect(buttonLook(c, 'primary')).toEqual({ face: c.accent.fill, ink: c.onAccent })
    expect(buttonLook(c, 'secondary')).toEqual({ face: c.fillNeutral, ink: c.textPrimary })
    expect(buttonLook(c, 'plain').ink).toBe(c.accent.text)
    expect(buttonLook(c, 'destructive').ink).toBe(c.danger.text)
  })
  // 리뷰 반영(PR ②): outline을 secondary로 옮기자 accent.soft 카드·화면 바탕 위에서 fillNeutral 면이 1.0~1.1:1로 사라졌다
  it('보조 면은 카드(neutral) 위에서만 fillNeutral, 화면 바탕·옅은 색 카드 위에서는 bgCard', () => {
    expect(buttonLook(c, 'secondary').face).toBe(c.fillNeutral)
    expect(buttonLook(c, 'secondary', { surface: 'neutral' }).face).toBe(c.fillNeutral)
    for (const surface of ['body', 'accent', 'success', 'warning'] as const) expect(buttonLook(c, 'secondary', { surface }).face).toBe(c.bgCard)
  })
  it('chosen(고른 기간 칩) = textPrimary 면 + bgCard 글자 — 라이트는 검정 면 흰 글자, 다크는 흰 면 검은 글자(#145 분석 시안)', () => {
    expect(buttonLook(c, 'chosen')).toEqual({ face: c.textPrimary, ink: c.bgCard })
  })
  it('꺼진 버튼은 textDisabled 글자, 꺼진 primary는 fillNeutral 면', () => {
    expect(buttonLook(c, 'primary', { disabled: true })).toEqual({ face: c.fillNeutral, ink: c.textDisabled })
    expect(buttonLook(c, 'secondary', { disabled: true }).ink).toBe(c.textDisabled)
  })
  it('hero 안(onHero): primary = 흰 면 + accent.fill 글자, secondary = 흰색 16% 면 + 굵은(700) 흰 글자, 테두리 없음(#145 사람 결정 — 시안 B, 3:1 예외는 굵은 글자만)', () => {
    expect(buttonLook(c, 'primary', { surface: 'hero' })).toEqual({ face: c.onAccent, ink: c.accent.fill })
    expect(buttonLook(c, 'secondary', { surface: 'hero' })).toEqual({ face: c.onAccentSoft, ink: c.onAccent, bold: true })
    expect(buttonLook(c, 'secondary').bold).toBeUndefined()
    expect(buttonLook(c, 'plain', { surface: 'hero' }).ink).toBe(c.onAccent)
  })
  it('hero 안에서 꺼진 버튼은 6% 면(onAccentFaint) + 흰 60% 글자(onAccentDim) — 켜진 16%·흰 글자와 구분(#145 지휘자 결정)', () => {
    expect(buttonLook(c, 'secondary', { surface: 'hero', disabled: true })).toEqual({ face: c.onAccentFaint, ink: c.onAccentDim })
    expect(buttonLook(c, 'primary', { surface: 'hero', disabled: true })).toEqual({ face: c.onAccentFaint, ink: c.onAccentDim })
    expect(c.onAccentFaint).not.toBe(c.onAccentSoft)
  })
})

describe('DS1 크기 고정표(3.4)', () => {
  // #162 애슬로직 실측(docs/ATHLOGIC-SPEC.md 3절): 1차 알약 52, 세트 칸 40·r12, 번호 원 36, 키 48
  it('버튼 large 52 · medium 48 · small 36, IconButton 44, 칩 28, 세트 칸 40·반경 12, 번호 원 36, 키 48, 증감 기호 20·16', () => {
    expect(size.button).toEqual({ large: 52, medium: 48, small: 36 })
    expect(size.iconButton).toBe(44)
    expect(size.badge).toBe(28)
    expect(size.setField).toEqual({ height: 40, radius: 12 })
    expect(size.setNumber).toBe(36)
    expect(size.key).toEqual({ height: 48, gap: 6, side: 54, rir: 30 })
    expect(size.stepGlyph).toEqual({ field: 20, small: 16 })
  })
})

describe('DS1 ProgressBar 값', () => {
  it('0~1로 자르고 NaN·무한은 0', () => {
    expect([clampRatio(-0.2), clampRatio(0.4), clampRatio(1.7), clampRatio(Number.NaN), clampRatio(Number.POSITIVE_INFINITY)]).toEqual([0, 0.4, 1, 0, 0])
  })
})

// #145 시안 맞추기 — 오늘 화면 값(시안 mock.html·notices.html B). 값이 바뀌면 시안과 다시 견준다
describe('#145 오늘 시안 값', () => {
  it('말풍선: 마스코트 64, 꼬리 없는 r16(#162 애슬로직)', () => {
    expect(size.bubbleMascot).toBe(64)
    expect([radius.bubbleTail, radius.bubble]).toEqual([16, 16])
  })
  it('이번 주 불꽃 제목 옆 38 · 요일 원 안 26, "n주 연속" 칩 높이 34 · 불꽃 20', () => {
    expect(size.weekFlame).toEqual({ title: 38, day: 26 })
    expect(size.streakBadge).toEqual({ height: 34, flame: 20 })
  })
  it('식단 + 작은 원 28(누름은 iconButton 44를 hitSlop으로 채운다)', () => {
    expect(size.iconButtonSmall).toBe(28)
    expect((size.iconButton - size.iconButtonSmall) / 2).toBe(8)
  })
  it('hero 장식 원은 투명(#162 애슬로직 카드엔 장식이 없다), 보조 버튼 면 흰 16%', () => {
    for (const mode of ['light', 'dark'] as const) {
      expect(colors[mode].heroDecor).toBe('#FFFFFF00')
      expect(colors[mode].onAccentSoft).toBe('#FFFFFF29')
    }
  })
})

// PLAN v2.9 23.3 RF2: 앱 굵기 → 나눔스퀘어라운드 한 벌. SF보다 한 단계 가벼워 한 칸씩 올려 잇는다
describe('#152 RF2 글꼴 굵기 연결(faceFor·withFace)', () => {
  it('font.face: 네 굵기 400·600·700·800이 R·B·EB·EB', () => {
    expect(font.face).toEqual({ '400': 'NanumSquareRoundOTFR', '600': 'NanumSquareRoundOTFB', '700': 'NanumSquareRoundOTFEB', '800': 'NanumSquareRoundOTFEB' })
    expect(Object.keys(font.face).sort()).toEqual(Object.values(weight).sort())
  })
  it('faceFor: 400 R · 600 B · 700 EB · 800 EB', () => {
    expect(faceFor('400')).toBe('NanumSquareRoundOTFR')
    expect(faceFor('600')).toBe('NanumSquareRoundOTFB')
    expect(faceFor('700')).toBe('NanumSquareRoundOTFEB')
    expect(faceFor('800')).toBe('NanumSquareRoundOTFEB')
  })
  it('faceFor: 표에 없는 굵기는 가까운 아래 굵기(500 → R, 650 → B, 900 → EB), 400보다 가벼우면·이름이면 R, bold는 700', () => {
    expect(faceFor('500')).toBe('NanumSquareRoundOTFR')
    expect(faceFor(650)).toBe('NanumSquareRoundOTFB')
    expect(faceFor('900')).toBe('NanumSquareRoundOTFEB')
    expect(faceFor('300')).toBe('NanumSquareRoundOTFR')
    expect(faceFor('normal')).toBe('NanumSquareRoundOTFR')
    expect(faceFor(undefined)).toBe('NanumSquareRoundOTFR')
    expect(faceFor('bold')).toBe('NanumSquareRoundOTFEB')
  })
  it('withFace: style의 fontWeight가 기본 굵기를 이기고, 결과에 fontWeight가 없다(가짜 굵게 없음)', () => {
    const out = withFace({ fontWeight: weight.heavy, color: 'x' }, weight.normal)
    expect(out).toEqual({ color: 'x', fontFamily: 'NanumSquareRoundOTFEB' })
    expect(out).not.toHaveProperty('fontWeight')
    expect(withFace({ fontWeight: weight.normal }, weight.semibold)).toEqual({ fontFamily: 'NanumSquareRoundOTFR' })
  })
  it('faceFor 볼드체 텍스트: 한 벌씩 올린다 R→B, B→EB, EB→EB(가장 굵은 것은 그대로)', () => {
    expect(faceFor('400', true)).toBe('NanumSquareRoundOTFB')
    expect(faceFor('500', true)).toBe('NanumSquareRoundOTFB')
    expect(faceFor('600', true)).toBe('NanumSquareRoundOTFEB')
    expect(faceFor('700', true)).toBe('NanumSquareRoundOTFEB')
    expect(faceFor('800', true)).toBe('NanumSquareRoundOTFEB')
    expect(faceFor('600', false)).toBe('NanumSquareRoundOTFB')
  })
  it('withFace 볼드체 텍스트: style의 fontWeight로 고른 뒤 한 벌 올린다', () => {
    expect(withFace({ fontWeight: weight.normal }, weight.bold, true)).toEqual({ fontFamily: 'NanumSquareRoundOTFB' })
    expect(withFace(undefined, weight.semibold, true)).toEqual({ fontFamily: 'NanumSquareRoundOTFEB' })
  })
  it('withFace: style이 없으면(null·undefined) 기본 굵기', () => {
    expect(withFace(undefined, weight.semibold)).toEqual({ fontFamily: 'NanumSquareRoundOTFB' })
    expect(withFace(null, weight.bold)).toEqual({ fontFamily: 'NanumSquareRoundOTFEB' })
  })
})
