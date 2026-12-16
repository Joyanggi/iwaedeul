import SegmentedControl, { type SegmentedControlProps } from '@react-native-segmented-control/segmented-control'
import type { ComponentType } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { ListRow } from './ListRow'
import { MIN_TOUCH, useTheme } from './theme'
import { faceFor } from './tones'
import { useBoldText } from './useBoldText'

// 라이브러리의 .d.ts는 옛 클래스 컴포넌트 모양이라 JSX로 못 쓴다(TS2786) — 같은 props의 컴포넌트로 한 번만 맞춘다
const Control = SegmentedControl as unknown as ComponentType<SegmentedControlProps>

export function Segmented({ label, values, selectedIndex, onChange }: { label?: string; values: string[]; selectedIndex: number; onChange: (index: number) => void }) {
  const t = useTheme()
  const bold = useBoldText()
  const { width } = useWindowDimensions()
  // 글자 크기는 고정이라(UI-STANDARD 4절) 좁은 폭만 본다
  if (width < 355 && values.length > 3) {
    return <View accessibilityRole="radiogroup" accessibilityLabel={label}
      style={{ borderRadius: t.radius.control, overflow: 'hidden', backgroundColor: t.colors.fillNeutral }}>
      {values.map((value, index) => <ListRow key={`${value}-${index}`} title={value} radio selected={index === selectedIndex}
        divider={index < values.length - 1} onPress={() => onChange(index)} />)}
    </View>
  }
  return <Control style={{ minHeight: MIN_TOUCH }} accessibilityLabel={label} values={values} selectedIndex={selectedIndex} appearance="dark"
    // 색·크기는 넘기지 않는다 — 라이브러리 기본(labelColor·13)을 그대로 쓴다(PLAN v2.9 23.3 RF2)
    fontStyle={{ fontFamily: faceFor(t.weight.normal, bold) }} activeFontStyle={{ fontFamily: faceFor(t.weight.semibold, bold) }} onChange={(e) => onChange(e.nativeEvent.selectedSegmentIndex)} />
}
