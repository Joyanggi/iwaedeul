import { useColorScheme } from 'react-native'
import { colors, duration, radius, space, type, weight } from './palette.generated'

export type Scheme = 'light' | 'dark'
export type Theme = {
  scheme: Scheme
  colors: (typeof colors)[Scheme]
  space: typeof space
  radius: typeof radius
  type: typeof type
  weight: typeof weight
  duration: typeof duration
}

/** 버튼 등 눌리는 것의 최소 한 변(pt) — HIG */
export const MIN_TOUCH = 44

const themes: Record<Scheme, Theme> = {
  light: { scheme: 'light', colors: colors.light, space, radius, type, weight, duration },
  dark: { scheme: 'dark', colors: colors.dark, space, radius, type, weight, duration },
}

export const themeFor = (scheme: Scheme): Theme => themes[scheme]

/** 시스템 라이트·다크를 따른다 — 선택 UI는 v2.3 */
export function useTheme(): Theme {
  return themes[useColorScheme() === 'dark' ? 'dark' : 'light']
}
