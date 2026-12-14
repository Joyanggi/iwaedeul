import { Pressable, View } from 'react-native'
import { Badge } from './Badge'
import { Icon, type IconName } from './Icon'
import { Text } from './Text'
import type { ColorTone } from './tones'
import { MIN_TOUCH, useTheme } from './theme'

/**
 * 통계 타일(PLAN v2.9 DS1): 라벨 + 큰 숫자(둥근) + 변화 칩 + 아래 작은 글(note — 무게 타일의 비유, #145 시안). 보이스오버는 숫자 묶음을 한 덩어리로 읽는다.
 * info를 주면 라벨 끝 ⓘ 버튼(누름 44) — 라벨 줄은 숫자 묶음 밖이라 ⓘ가 따로 버튼으로 읽힌다(분석 "들어 올린 무게 ⓘ", #145 지휘자 결정). grow는 폭 비율(기본 1)
 */
export function StatTile({ label, value, unit, change, note, info, grow = 1 }: {
  label: string; value: string; unit?: string; change?: { label: string; tone: ColorTone; icon?: IconName }; note?: string | null
  info?: { title: string; onPress: () => void }; grow?: number
}) {
  const t = useTheme()
  return <View style={{ flex: grow, minWidth: 0, gap: t.space[1], padding: t.space.card, borderRadius: t.radius.card, backgroundColor: t.colors.bgCard }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
      <Text variant="footnote" strong tone="secondary" accessibilityElementsHidden importantForAccessibility="no" style={{ flexShrink: 1 }}>{label}</Text>
      {info && <Pressable accessibilityRole="button" accessibilityLabel={info.title} onPress={info.onPress} hitSlop={(MIN_TOUCH - t.type.footnote) / 2}
        style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
        <Icon name="info" size={t.type.footnote} />
      </Pressable>}
    </View>
    <View accessible accessibilityLabel={[label, `${value}${unit ?? ''}`, change?.label, note].filter(Boolean).join(', ')} style={{ gap: t.space[1] }}>
      <Text variant="title1" rounded numeric numberOfLines={1} adjustsFontSizeToFit>{value}{unit && <Text variant="subhead" strong> {unit}</Text>}</Text>
      {change && <Badge label={change.label} tone={change.tone} icon={change.icon} />}
      {note && <Text variant="footnote" tone="secondary">{note}</Text>}
    </View>
  </View>
}
