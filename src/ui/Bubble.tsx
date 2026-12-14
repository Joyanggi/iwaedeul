import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Mascot } from './Mascot'
import { SurfaceContext, useTheme } from './theme'

/**
 * 마스코트 말풍선(PLAN v2.9 4절·DS3): 작은 마스코트 + 말풍선 카드. onPress가 있으면 카드 전체가 버튼이다.
 * 받아들이기·닫기 버튼은 두지 않는다(UI-STANDARD 7-1). 그림은 Mascot 한 곳에서 바뀐다(PR ⑫).
 * 말풍선은 왼쪽 위 꼬리(radius.bubbleTail 4), 나머지 모서리 18, 마스코트 64(시안 notices B, #145).
 * 카드는 흰 면(neutral) 문맥이다 — 안의 보조 버튼이 카드에서 보이는 면을 고른다. 펼친 둘째 말풍선부터는 mascot=false(자리만 비운다)
 */
export function Bubble({ children, onPress, accessibilityLabel, mascot = true }: { children: ReactNode; onPress?: () => void; accessibilityLabel?: string; mascot?: boolean }) {
  const t = useTheme()
  const card = { flex: 1, minWidth: 0, gap: t.space[1], paddingVertical: t.space[3], paddingHorizontal: t.space[4],
    borderRadius: t.radius.bubble, borderTopLeftRadius: t.radius.bubbleTail,
    backgroundColor: t.colors.bgCard, borderWidth: t.scheme === 'dark' ? StyleSheet.hairlineWidth : 0, borderColor: t.colors.cardEdge }
  return <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space[2] }}>
    {mascot ? <Mascot size={t.size.bubbleMascot} /> : <View style={{ width: t.size.bubbleMascot }} />}
    <SurfaceContext.Provider value="neutral">
      {onPress
        ? <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress}
            style={({ pressed }) => [card, pressed && { backgroundColor: t.colors.fillNeutral }]}>{children}</Pressable>
        : <View accessible={!!accessibilityLabel} accessibilityLabel={accessibilityLabel} style={card}>{children}</View>}
    </SurfaceContext.Provider>
  </View>
}
