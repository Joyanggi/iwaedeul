import { View } from 'react-native'
import { Icon, type IconName } from './Icon'
import { Text } from './Text'
import { toneRole, type ColorTone } from './tones'
import { useTheme } from './theme'

/** 칩: 높이 28 알약, 면은 그 색의 soft·글자는 text. dot이면 앞에 그 색(fill) 점 — 부위 칩은 점 + 이름(색만으로 말하지 않는다) */
export function Badge({ label, tone = 'neutral', icon, dot }: { label: string; tone?: ColorTone; icon?: IconName; dot?: boolean }) {
  const t = useTheme()
  const colors = toneRole(t.colors, tone)
  return (
    <View style={{ alignSelf: 'flex-start', maxWidth: '100%', flexShrink: 1, minHeight: t.size.badge, paddingVertical: t.space[0.5], backgroundColor: colors.soft, borderRadius: t.radius.pill, paddingHorizontal: t.space[3], flexDirection: 'row', alignItems: 'center', gap: t.space[1.5] }}>
      {dot && <View style={{ width: t.space[2], height: t.space[2], borderRadius: t.radius.pill, backgroundColor: colors.fill }} />}
      {icon && <Icon name={icon} size={t.type.footnote} color={colors.text} />}
      <Text variant="footnote" strong style={{ color: colors.text, flexShrink: 1 }}>
        {label}
      </Text>
    </View>
  )
}
