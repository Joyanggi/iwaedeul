import { Pressable, View } from 'react-native'
import { Text } from './Text'
import { MIN_TOUCH, useTheme } from './theme'

/**
 * 하나 고르는 짧은 선택(2~3개, 한 줄): 알약 칩 줄, 고른 칩 = 파란 채움(애슬로직 칩 — iOS 회색 분할 버튼을 걷어냄, #162 사람 결정 2026-12-17).
 * 칩마다 보이스오버에 하나 고르기(radio)와 선택 상태를 알린다
 */
export function Segmented({ label, values, selectedIndex, onChange }: { label?: string; values: string[]; selectedIndex: number; onChange: (index: number) => void }) {
  const t = useTheme()
  // 셋까지는 같은 폭으로 한 줄, 넷 이상은 글자 폭 칩이 줄을 넘겨 흐른다 — 같은 폭에 넣으면 '1:3…'처럼 잘렸다(리뷰)
  const even = values.length <= 3
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: even ? 'nowrap' : 'wrap', gap: t.space[2] }}>
    {values.map((value, index) => {
      const on = index === selectedIndex
      return <Pressable key={`${value}-${index}`} accessibilityRole="radio" accessibilityLabel={value} accessibilityState={{ checked: on }}
        onPress={() => onChange(index)}
        style={({ pressed }) => ({ flex: even ? 1 : undefined, minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, borderRadius: t.radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: even ? t.space[1] : t.space[4],
          backgroundColor: on ? t.colors.accent.fill : pressed ? t.colors.overlayPressed : t.colors.fillNeutral })}>
        <Text variant="subhead" strong numberOfLines={1} style={{ color: on ? t.colors.onAccent : t.colors.textPrimary }}>{value}</Text>
      </Pressable>
    })}
  </View>
}
