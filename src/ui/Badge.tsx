import { View } from 'react-native'
import { Text } from './Text'
import { useTheme } from './theme'

export type BadgeTone = 'neutral' | 'info' | 'warning'

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const t = useTheme()
  const face = tone === 'neutral' ? t.colors.fillNeutral : t.colors[tone].muted
  return (
    <View style={{ alignSelf: 'flex-start', backgroundColor: face, borderRadius: t.radius.page, paddingHorizontal: t.space[2], paddingVertical: t.space[0.5] }}>
      <Text variant="caption1" strong style={{ color: tone === 'neutral' ? t.colors.textSecondary : t.colors[tone].onMuted }}>
        {label}
      </Text>
    </View>
  )
}
