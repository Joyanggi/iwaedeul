import type { ReactNode } from 'react'
import { ScrollView } from 'react-native'
import { useTheme } from './theme'

export function Screen({ children }: { children: ReactNode }) {
  const t = useTheme()
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      style={{ flex: 1, backgroundColor: t.colors.bgBody }}
      contentContainerStyle={{ paddingHorizontal: t.space[4], paddingVertical: t.space[4], gap: t.space[4] }}
    >
      {children}
    </ScrollView>
  )
}
