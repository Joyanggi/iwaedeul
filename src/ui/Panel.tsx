import type { ReactNode } from 'react'
import { View, type ViewStyle } from 'react-native'
import { useTheme } from './theme'

export function Panel({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const t = useTheme()
  return <View style={[{ padding: t.space[4], gap: t.space[3] }, style]}>{children}</View>
}
