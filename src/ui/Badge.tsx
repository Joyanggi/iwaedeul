import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Icon, type IconName } from './Icon'
import { Text } from './Text'
import { badgeLook, type ColorTone } from './tones'
import { useSurface, useTheme } from './theme'

/**
 * 칩: 높이 28 알약, 면은 그 색의 soft·글자는 text(hero 위는 흰 면 — badgeLook).
 * leading은 아이콘 자리에 그림(오늘 제목 옆 불꽃 칩의 Flame). large면 높이 34 + 15pt 굵은 글자(오늘 "n주 연속" 칩, 시안 #145)
 */
export function Badge({ label, tone = 'neutral', icon, leading, large }: { label: string; tone?: ColorTone; icon?: IconName; leading?: ReactNode; large?: boolean }) {
  const t = useTheme()
  const look = badgeLook(t.colors, tone, useSurface())
  return (
    <View style={{ alignSelf: 'flex-start', maxWidth: '100%', flexShrink: 1, minHeight: large ? t.size.streakBadge.height : t.size.badge, paddingVertical: t.space[0.5], backgroundColor: look.face, borderRadius: t.radius.pill, paddingHorizontal: t.space[3], flexDirection: 'row', alignItems: 'center', gap: t.space[1.5] }}>
      {icon && <Icon name={icon} size={t.type.footnote} color={look.ink} />}
      {leading}
      <Text variant={large ? 'subhead' : 'footnote'} strong style={[{ color: look.ink, flexShrink: 1 }, large && { fontWeight: t.weight.bold }]}>
        {label}
      </Text>
    </View>
  )
}
