import { createContext, useContext } from 'react'
import { useColorScheme } from 'react-native'
import { colorsIOS } from './palette.ios'
import { duration, radius as baseRadius, space, type, weight } from './palette.generated'

// 카드는 크게 둥글게, 버튼은 알약형(radius.page) — 문서 같은 각진 인상을 줄인다
const rounded = { ...baseRadius, element: 14, container: 20 } as const

export type Scheme = 'light' | 'dark'
export type ThemePreference = Scheme | 'system'
export const ThemePreferenceContext = createContext<ThemePreference>('system')
export type Theme = {
  scheme: Scheme
  colors: (typeof colorsIOS)[Scheme]
  space: typeof space
  radius: typeof rounded
  type: typeof type
  weight: typeof weight
  duration: typeof duration
}

/** 버튼 등 눌리는 것의 최소 한 변(pt) — HIG */
export const MIN_TOUCH = 44

const themes: Record<Scheme, Theme> = {
  light: { scheme: 'light', colors: colorsIOS.light, space, radius: rounded, type, weight, duration },
  dark: { scheme: 'dark', colors: colorsIOS.dark, space, radius: rounded, type, weight, duration },
}

export const themeFor = (scheme: Scheme): Theme => themes[scheme]

export function useTheme(): Theme {
  const preference = useContext(ThemePreferenceContext)
  const system = useColorScheme()
  return themes[preference === 'system' ? system === 'dark' ? 'dark' : 'light' : preference]
}
