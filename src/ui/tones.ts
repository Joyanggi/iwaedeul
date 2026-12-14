// 부품의 색·글자 규칙(PLAN v2.9 DS1) — 순수 함수라 RN 없이 tones.test.ts가 잰다. 부품(.tsx)은 이 값을 그리기만 한다.
import { font, type colors, type size, type type, type weight } from './tokens'

export type Colors = (typeof colors)['light']
type Role = { fill: string; text: string; soft: string }
export type PartKey = keyof Colors['chartPart']
export type MacroKey = keyof Colors['macro']
/** 칩·막대 색: 상태 키, 부위 차트({ chartPart } — 분석 › 부위 균형만, 22.7), 식단({ macro }) — 3.1 역할 이름 그대로 */
export type ColorTone = 'neutral' | 'accent' | 'success' | 'streak' | 'warning' | 'danger' | { chartPart: PartKey } | { macro: MacroKey }

/** 중립은 누르는 것의 면(fillNeutral) 위 보조 글자 */
export function toneRole(c: Colors, tone: ColorTone): Role {
  if (tone === 'neutral') return { fill: c.textSecondary, text: c.textSecondary, soft: c.fillNeutral }
  if (typeof tone === 'string') return c[tone]
  return 'chartPart' in tone ? c.chartPart[tone.chartPart] : c.macro[tone.macro]
}

/**
 * 칩 면·글자. hero 위에서는 흰 면 + accent.fill 글자(hero 흰 버튼과 같은 쌍 — 다크에서도 테마와 무관하게 읽힌다)(PLAN v2.9 DS3, 지휘자 결정 2026-12-14)
 */
export function badgeLook(c: Colors, tone: ColorTone, surface: Surface = 'neutral'): { face: string; ink: string } {
  const role = toneRole(c, tone)
  return surface === 'hero' ? { face: c.onAccent, ink: c.accent.fill } : { face: role.soft, ink: role.text }
}

/** 카드 세 종류(3.2): card(neutral), soft(accent·success·warning), hero(accent.fill 면 + 흰 글자 — 화면당 하나) */
export type SectionTone = 'neutral' | 'accent' | 'hero' | 'success' | 'warning'
/** 부품이 놓인 면: 화면 바탕(body) 또는 카드 톤 */
export type Surface = 'body' | SectionTone
export const sectionFace = (c: Colors, tone: SectionTone): string =>
  tone === 'neutral' ? c.bgCard : tone === 'hero' ? c.accent.fill : c[tone].soft

export type TextTone = 'primary' | 'secondary' | 'accent' | 'success' | 'warning' | 'error'
/** hero 면 위 글자는 톤과 상관없이 onAccent — accent.fill 위에서 4.5를 넘는 글자 색은 그것뿐이다 */
export function textColor(c: Colors, tone: TextTone, onHero = false): string {
  if (onHero) return c.onAccent
  switch (tone) {
    case 'primary': return c.textPrimary
    case 'secondary': return c.textSecondary
    case 'error': return c.danger.text
    default: return c[tone].text
  }
}

export type TextVariant = keyof typeof type
type Look = { weight: keyof typeof weight; letterSpacing?: number; maxScale?: number }
// 3.3 글자 위계. 제목 다섯은 굵기가 하나로 고정이고 나머지는 strong으로 400/600
const HEADINGS: Partial<Record<TextVariant, Look>> = {
  display: { weight: 'heavy', letterSpacing: -0.6, maxScale: 1.4 },
  largeTitle: { weight: 'heavy', letterSpacing: -0.6 },
  title1: { weight: 'bold', letterSpacing: -0.3, maxScale: 1.4 },
  title2: { weight: 'bold', letterSpacing: -0.3 },
  title3: { weight: 'bold' },
}
export const textLook = (variant: TextVariant, strong = false): Look =>
  HEADINGS[variant] ?? { weight: strong ? 'semibold' : 'normal' }

type FontWeight = string | number | undefined
const FACE_WEIGHTS = (Object.keys(font.face) as (keyof typeof font.face)[]).sort((a, b) => Number(b) - Number(a))
/** 가벼운 것부터 R·B·EB — 볼드체 텍스트가 켜지면 여기서 한 칸 오른쪽(마지막은 그대로) */
const FACES = [...new Set([...FACE_WEIGHTS].reverse().map((w) => font.face[w]))]
/**
 * 앱 굵기 → 나눔스퀘어라운드 한 벌(PLAN v2.9 23.3 RF2). 표에 없는 굵기(500 등)는 가까운 아래 굵기, 400보다 가벼우면 400.
 * bold: iOS 볼드체 텍스트가 켜져 있으면 한 벌 올린다(R→B, B→EB, EB→EB — 시스템 글꼴이 하던 일, #152 지휘자 결정)
 */
export function faceFor(weight: FontWeight, bold = false): string {
  const n = weight === 'bold' ? 700 : Number(weight) || 400
  const face = font.face[FACE_WEIGHTS.find((w) => Number(w) <= n) ?? '400']
  return bold ? FACES[Math.min(FACES.indexOf(face) + 1, FACES.length - 1)] ?? face : face
}
/** Text의 글꼴: style의 fontWeight가 기본 굵기를 이기고, 결과에는 fontWeight가 없다(iOS가 가짜 굵게를 더하지 않게) */
export function withFace<S extends { fontWeight?: FontWeight }>(style: S | null | undefined, base: FontWeight, bold = false): Omit<S, 'fontWeight'> & { fontFamily: string } {
  const { fontWeight, ...rest } = style ?? ({} as S)
  return { ...rest, fontFamily: faceFor(fontWeight ?? base, bold) }
}

/** chosen = 고른 기간 칩(검정 면 + 흰 글자, 다크는 흰 면 + 검은 글자 — 분석 시안, #145) */
export type ButtonVariant = 'primary' | 'secondary' | 'plain' | 'destructive' | 'chosen'
export type ButtonSize = keyof typeof size.button
/**
 * 버튼 면·글자·테두리. hero 안에서는 흰 면(primary)과 흰색 16% 면(그 밖, 테두리 없음 — 시안, #145 사람 결정)으로 바뀐다.
 * 16% 위 흰 글자는 3.86이라 UI-STANDARD 3.1 예외(파란 면 위 굵은 버튼 글자 3:1)다 — 그래서 이 글자만 bold(700)다(Apple HIG "All · Bold").
 * 꺼진 hero 버튼은 6% 면 + 흰 60% 글자(꺼진 컨트롤은 대비 기준 밖, #145 지휘자 결정).
 * 보조(secondary) 면은 카드(bgCard) 위에서만 fillNeutral이고 화면 바탕·옅은 색 카드 위에서는 bgCard다 — fillNeutral은
 * bgBody·accent.soft와 1.0~1.1:1이라 버튼 면이 사라진다(지운 outline의 흰 면 자리).
 */
export function buttonLook(c: Colors, variant: ButtonVariant, { surface = 'neutral', disabled = false }: { surface?: Surface; disabled?: boolean } = {}): { face: string; ink: string; bold?: boolean } {
  if (surface === 'hero') {
    if (disabled) return { face: c.onAccentFaint, ink: c.onAccentDim }
    if (variant === 'primary') return { face: c.onAccent, ink: c.accent.fill }
    if (variant === 'secondary') return { face: c.onAccentSoft, ink: c.onAccent, bold: true }
    return { face: 'transparent', ink: c.onAccent }
  }
  const look = {
    primary: { face: disabled ? c.fillNeutral : c.accent.fill, ink: c.onAccent },
    secondary: { face: surface === 'neutral' ? c.fillNeutral : c.bgCard, ink: c.textPrimary },
    plain: { face: 'transparent', ink: c.accent.text },
    chosen: { face: c.textPrimary, ink: c.bgCard },
    destructive: { face: 'transparent', ink: c.danger.text },
  }[variant]
  return disabled ? { ...look, ink: c.textDisabled } : look
}

/** 막대 칸: 값은 0~1로 자른다(NaN·무한은 0) */
export const clampRatio = (value: number): number => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0))
