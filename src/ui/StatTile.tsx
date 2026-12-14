import { View } from 'react-native'
import { Badge } from './Badge'
import type { IconName } from './Icon'
import { Text } from './Text'
import type { ColorTone } from './tones'
import { useTheme } from './theme'

/** 통계 타일(PLAN v2.9 DS1): 라벨 + 큰 숫자(둥근) + 변화 칩. 보이스오버는 한 덩어리로 읽는다 */
export function StatTile({ label, value, unit, change }: {
  label: string; value: string; unit?: string; change?: { label: string; tone: ColorTone; icon?: IconName }
}) {
  const t = useTheme()
  return <View accessible accessibilityLabel={[label, `${value}${unit ?? ''}`, change?.label].filter(Boolean).join(', ')}
    style={{ flex: 1, minWidth: 0, gap: t.space[1], padding: t.space.card, borderRadius: t.radius.card, backgroundColor: t.colors.bgCard }}>
    <Text variant="footnote" tone="secondary">{label}</Text>
    <Text variant="title1" rounded numeric numberOfLines={1} adjustsFontSizeToFit>{value}{unit && <Text variant="subhead" strong> {unit}</Text>}</Text>
    {change && <Badge label={change.label} tone={change.tone} icon={change.icon} />}
  </View>
}
