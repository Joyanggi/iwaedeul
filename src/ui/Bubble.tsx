import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { Chevron } from './Chevron'
import { Mascot } from './Mascot'
import { SurfaceContext, useTheme } from './theme'

/**
 * 마스코트 말풍선(애슬로직 코치 말풍선 — docs/ATHLOGIC-SPEC.md 2절 "오늘"): 왼쪽 마스코트 원 64 + 오른쪽 말풍선 카드(fillNeutral, r16, 작은 왼쪽 꼬리).
 * onPress가 있으면 카드 전체가 버튼이고 오른쪽에 ›. 받아들이기·닫기 버튼은 두지 않는다(UI-STANDARD 7-1). 그림은 Mascot 한 곳에서 바뀐다.
 * 펼친 둘째 말풍선부터는 mascot=false(자리만 비운다)
 */
export function Bubble({ children, onPress, accessibilityLabel, mascot = true }: { children: ReactNode; onPress?: () => void; accessibilityLabel?: string; mascot?: boolean }) {
  const t = useTheme()
  const face = t.colors.fillNeutral
  const card = { minHeight: t.size.bubbleMascot, flexDirection: 'row' as const, alignItems: 'center' as const, gap: t.space[2],
    paddingVertical: t.space[3], paddingHorizontal: t.space[4], borderRadius: t.radius.bubble, borderTopLeftRadius: t.radius.bubbleTail, backgroundColor: face }
  const body = <><View style={{ flex: 1, minWidth: 0, gap: t.space[1] }}>{children}</View>{onPress && <Chevron />}</>
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
    {mascot ? <View accessible={false} style={{ width: t.size.bubbleMascot, height: t.size.bubbleMascot, borderRadius: t.radius.pill, backgroundColor: t.colors.bgCard,
      alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <Mascot size={t.size.bubbleMascot} />
    </View> : <View style={{ width: t.size.bubbleMascot }} />}
    {/* 면 문맥 body — 안의 보조 버튼(복귀 선택)이 fillNeutral 카드 위에서 bgCard 면으로 보이게(buttonLook) */}
    <SurfaceContext.Provider value="body">
      {/* 꼬리: 카드와 같은 면의 작은 마름모를 왼쪽 가운데에 반쯤 내민다 */}
      <View style={{ flex: 1, minWidth: 0, justifyContent: 'center' }}>
        {mascot && <View style={{ position: 'absolute', left: -t.space[1], width: t.space[3], height: t.space[3], backgroundColor: face, transform: [{ rotate: '45deg' }] }} />}
        {onPress
          ? <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress}
              style={({ pressed }) => [card, pressed && { opacity: 0.7 }]}>{body}</Pressable>
          : <View accessible={!!accessibilityLabel} accessibilityLabel={accessibilityLabel} style={card}>{body}</View>}
      </View>
    </SurfaceContext.Provider>
  </View>
}
