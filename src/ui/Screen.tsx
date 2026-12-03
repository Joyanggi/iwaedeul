import type { ReactNode } from 'react'
import { ScrollView } from 'react-native'
import { Text } from './Text'
import { useTheme } from './theme'

export function Screen({ children, title }: { children: ReactNode; title?: string }) {
  const t = useTheme()
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      style={{ flex: 1, backgroundColor: t.colors.bgBody }}
      contentContainerStyle={{ paddingHorizontal: t.space[5], paddingTop: t.space[4], paddingBottom: t.space[8], gap: t.space[6] }}
    >
      {title && (
        <Text variant="largeTitle" accessibilityRole="header" style={{ fontWeight: t.weight.bold }}>
          {title}
        </Text>
      )}
      {children}
    </ScrollView>
  )
}
