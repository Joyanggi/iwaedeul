import { Pressable, useWindowDimensions, View } from 'react-native'
import { ListRow } from './ListRow'
import { Text } from './Text'
import { MIN_TOUCH, useTheme } from './theme'

/**
 * 하나 고르는 짧은 선택(2~3개, 한 줄): 알약 칩 줄, 고른 칩 = 파란 채움(애슬로직 칩 — iOS 회색 분할 버튼을 걷어냄, #162 사람 결정 2026-12-17).
 * 칩마다 보이스오버 선택 상태를 알린다. 좁은 폭에서 넷 이상이면 하나 고르는 목록(ListRow radio)으로 바꾼다
 */
export function Segmented({ label, values, selectedIndex, onChange }: { label?: string; values: string[]; selectedIndex: number; onChange: (index: number) => void }) {
  const t = useTheme()
  const { width } = useWindowDimensions()
  // 글자 크기는 고정이라(UI-STANDARD 4절) 좁은 폭만 본다
  if (width < 355 && values.length > 3) {
    return <View accessibilityRole="radiogroup" accessibilityLabel={label}
      style={{ borderRadius: t.radius.control, overflow: 'hidden', backgroundColor: t.colors.fillNeutral }}>
      {values.map((value, index) => <ListRow key={`${value}-${index}`} title={value} radio selected={index === selectedIndex}
        onPress={() => onChange(index)} />)}
    </View>
  }
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', gap: t.space[2] }}>
    {values.map((value, index) => {
      const on = index === selectedIndex
      return <Pressable key={`${value}-${index}`} accessibilityRole="button" accessibilityLabel={value} accessibilityState={{ selected: on }}
        onPress={() => onChange(index)}
        style={({ pressed }) => ({ flex: 1, minHeight: MIN_TOUCH, borderRadius: t.radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: t.space[3],
          backgroundColor: on ? t.colors.accent.fill : pressed ? t.colors.overlayPressed : t.colors.fillNeutral })}>
        <Text variant="subhead" strong numberOfLines={1} style={{ color: on ? t.colors.onAccent : t.colors.textPrimary }}>{value}</Text>
      </Pressable>
    })}
  </View>
}
