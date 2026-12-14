import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Text } from './Text'
import { useTheme } from './theme'

export type BannerTone = 'success' | 'warning' | 'error' | 'accent'

/** 상태 soft 면 + text 글. 단추 같은 것은 children으로 */
export function Banner({ tone, title, message, children }: { tone: BannerTone; title: string; message?: string; children?: ReactNode }) {
  const t = useTheme()
  const c = t.colors[tone === 'error' ? 'danger' : tone]
  return (
    <View accessibilityRole="alert" style={{ backgroundColor: c.soft, borderRadius: t.radius.card, padding: t.space.card, gap: t.space[1] }}>
      <Text strong style={{ color: c.text }}>
        {title}
      </Text>
      {message ? <Text variant="footnote" style={{ color: c.text }}>{message}</Text> : null}
      {children}
    </View>
  )
}
