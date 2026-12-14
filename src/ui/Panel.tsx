import type { ReactNode } from 'react'
import { View, type ViewStyle } from 'react-native'
import { useTheme } from './theme'

/** 카드 안쪽 여백(space.card) */
export function Panel({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const t = useTheme()
  return <View style={[{ padding: t.space.card, gap: t.space[3] }, style]}>{children}</View>
}
