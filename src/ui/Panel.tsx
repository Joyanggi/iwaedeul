import type { ReactNode } from 'react'
import { View } from 'react-native'
import { useTheme } from './theme'

export function Panel({ children }: { children: ReactNode }) {
  const t = useTheme()
  return <View style={{ padding: t.space[4], gap: t.space[3] }}>{children}</View>
}
