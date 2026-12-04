import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Text } from './Text'
import { useTheme } from './theme'

export function Section({ title, children, tone = 'neutral' }: { title?: string; children: ReactNode; tone?: 'neutral' | 'accent' }) {
  const t = useTheme()
  return (
    <View style={{ gap: t.space[2] }}>
      {title && (
        <Text variant="footnote" tone="secondary" strong accessibilityRole="header" style={{ paddingHorizontal: t.space[3] }}>
          {title}
        </Text>
      )}
      <View style={{ backgroundColor: tone === 'accent' ? t.colors.accentMuted : t.colors.bgCard, borderRadius: t.radius.container, overflow: 'hidden' }}>
        {children}
      </View>
    </View>
  )
}
