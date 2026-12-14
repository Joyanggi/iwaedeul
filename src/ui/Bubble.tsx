import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Mascot } from './Mascot'
import { useTheme } from './theme'

/**
 * 마스코트 말풍선(PLAN v2.9 4절·DS3): 작은 마스코트 + 말풍선 카드. onPress가 있으면 카드 전체가 버튼이다.
 * 받아들이기·닫기 버튼은 두지 않는다(UI-STANDARD 7-1). 그림은 Mascot 한 곳에서 바뀐다(PR ⑫).
 */
export function Bubble({ children, onPress, accessibilityLabel }: { children: ReactNode; onPress?: () => void; accessibilityLabel?: string }) {
  const t = useTheme()
  const card = { flex: 1, minWidth: 0, gap: t.space[1], padding: t.space[4], borderRadius: t.radius.card,
    backgroundColor: t.colors.bgCard, borderWidth: t.scheme === 'dark' ? StyleSheet.hairlineWidth : 0, borderColor: t.colors.cardEdge }
  return <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space[2] }}>
    <Mascot size={t.space[12]} />
    {onPress
      ? <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress}
          style={({ pressed }) => [card, pressed && { backgroundColor: t.colors.fillNeutral }]}>{children}</Pressable>
      : <View accessible={!!accessibilityLabel} accessibilityLabel={accessibilityLabel} style={card}>{children}</View>}
  </View>
}
