import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Text } from './Text'
import { useTheme } from './theme'

export type BannerTone = 'info' | 'success' | 'warning' | 'error' | 'accent'

/** 상태 muted 면 + onMuted 글. 단추 같은 것은 children으로 */
export function Banner({ tone, title, message, children }: { tone: BannerTone; title: string; message?: string; children?: ReactNode }) {
  const t = useTheme()
  const c = tone === 'accent' ? { muted: t.colors.accentMuted, onMuted: t.colors.textAccent } : t.colors[tone]
  return (
    <View accessibilityRole="alert" style={{ backgroundColor: c.muted, borderRadius: t.radius.container, padding: t.space[4], gap: t.space[1] }}>
      <Text strong style={{ color: c.onMuted }}>
        {title}
      </Text>
      {message ? <Text variant="footnote" style={{ color: c.onMuted }}>{message}</Text> : null}
      {children}
    </View>
  )
}
