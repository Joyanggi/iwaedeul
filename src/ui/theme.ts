import { createContext, useContext } from 'react'
import { useColorScheme } from 'react-native'
import { colors, duration, font, motion, radius, size, space, type, weight } from './tokens'

export type Scheme = 'light' | 'dark'
export type ThemePreference = Scheme | 'system'
export const ThemePreferenceContext = createContext<ThemePreference>('system')
export type Theme = {
  scheme: Scheme
  colors: (typeof colors)[Scheme]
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

const shared = { space, radius, type, weight, duration, font, size, motion }
const themes: Record<Scheme, Theme> = {
  light: { scheme: 'light', colors: colors.light, ...shared },
  dark: { scheme: 'dark', colors: colors.dark, ...shared },
}

export const themeFor = (scheme: Scheme): Theme => themes[scheme]

export function useTheme(): Theme {
  const preference = useContext(ThemePreferenceContext)
  const system = useColorScheme()
  return themes[preference === 'system' ? system === 'dark' ? 'dark' : 'light' : preference]
}
