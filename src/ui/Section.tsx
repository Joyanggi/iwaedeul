import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { Text } from './Text'
import { useTheme } from './theme'

export function Section({ title, children, tone = 'neutral' }: { title?: string; children: ReactNode; tone?: 'neutral' | 'accent' }) {
  const t = useTheme()
  return (
    <View style={{ gap: t.space[2] }}>
      {title && (
        <Text variant="title3" strong accessibilityRole="header" style={{ paddingHorizontal: t.space[1], letterSpacing: -0.2 }}>
          {title}
        </Text>
      )}
      <View style={{ backgroundColor: tone === 'accent' ? t.colors.accentMuted : t.colors.bgCard, borderRadius: t.radius.container, overflow: 'hidden',
        borderWidth: t.scheme === 'dark' ? StyleSheet.hairlineWidth : 0, borderColor: t.colors.cardEdge }}>
        {children}
      </View>
    </View>
  )
}
