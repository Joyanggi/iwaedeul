import { createContext, useContext } from 'react'
import { colors, duration, font, motion, radius, size, space, type, weight } from './tokens'
import type { Surface } from './tones'

/**
 * 부품이 놓인 면 — Section이 자기 톤을, PageSheet가 시트 면을 알린다(기본은 화면 바탕). hero 안이면 Text·Icon·Button이
 * 흰 글자·흰 면으로, 카드가 아닌 면에서는 보조 버튼이 bgCard 면으로 바뀐다(PLAN v2.9 DS1)
 */
export const SurfaceContext = createContext<Surface>('body')
export const useSurface = () => useContext(SurfaceContext)
/** 큰 제목 아래인지(시트 제목·분석 묶음 이름) — 그 아래 Section 제목은 한 단계 작게(title2), 위계가 뒤집히지 않게 */
export const SubSectionContext = createContext(false)
export type Theme = {
  colors: typeof colors
  space: typeof space
  radius: typeof radius
  type: typeof type
  weight: typeof weight
  duration: typeof duration
  font: typeof font
  size: typeof size
  motion: typeof motion
}

/** 버튼 등 눌리는 것의 최소 한 변(pt) — HIG */
export const MIN_TOUCH = 44

// 테마는 다크 하나(사람 결정 2026-12-15, 애슬로직처럼) — 시스템 설정을 따르지 않는다
const theme: Theme = { colors, space, radius, type, weight, duration, font, size, motion }

export const useTheme = (): Theme => theme
