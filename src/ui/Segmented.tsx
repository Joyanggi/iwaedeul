import SegmentedControl, { type SegmentedControlProps } from '@react-native-segmented-control/segmented-control'
import type { ComponentType } from 'react'
import { useTheme } from './theme'

// 라이브러리의 .d.ts는 옛 클래스 컴포넌트 모양이라 JSX로 못 쓴다(TS2786) — 같은 props의 컴포넌트로 한 번만 맞춘다
const Control = SegmentedControl as unknown as ComponentType<SegmentedControlProps>

export function Segmented({ values, selectedIndex, onChange }: { values: string[]; selectedIndex: number; onChange: (index: number) => void }) {
  const t = useTheme()
  return <Control values={values} selectedIndex={selectedIndex} appearance={t.scheme} onChange={(e) => onChange(e.nativeEvent.selectedSegmentIndex)} />
}
