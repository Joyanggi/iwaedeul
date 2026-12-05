import { View } from 'react-native'
import { Text } from './Text'
import { useTheme } from './theme'

export type BadgeTone = 'neutral' | 'info' | 'warning' | 'accent'

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const t = useTheme()
  const colors = tone === 'neutral' ? { muted: t.colors.fillNeutral, onMuted: t.colors.textSecondary }
    : tone === 'accent' ? { muted: t.colors.accentMuted, onMuted: t.colors.textAccent } : t.colors[tone]
  return (
    <View style={{ alignSelf: 'flex-start', maxWidth: '100%', flexShrink: 1, backgroundColor: colors.muted, borderRadius: t.radius.page, paddingHorizontal: t.space[2], paddingVertical: t.space[0.5] }}>
      <Text variant="caption1" strong style={{ color: colors.onMuted }}>
        {label}
      </Text>
    </View>
  )
}
