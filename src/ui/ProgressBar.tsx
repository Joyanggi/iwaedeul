import { View } from 'react-native'
import { useTheme } from './theme'

export type ProgressTone = 'accent' | 'success' | 'warning'

/** value는 0~1 */
export function ProgressBar({ value, tone = 'accent', thin, label }: { value: number; tone?: ProgressTone; thin?: boolean; label?: string }) {
  const t = useTheme()
  const fill = tone === 'accent' ? t.colors.accent.fill : t.colors[tone].text
  const ratio = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0))
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }} style={{ height: thin ? 3 : t.space[2], borderRadius: t.radius.inner, backgroundColor: t.colors.fillNeutral, overflow: 'hidden' }}>
      <View style={{ width: `${ratio * 100}%`, height: '100%', backgroundColor: fill }} />
    </View>
  )
}
