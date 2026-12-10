import { useState } from 'react'
import { View, type StyleProp, type TextStyle } from 'react-native'
import { Button } from './Button'
import { Text } from './Text'
import { TextField } from './TextField'
import type { IconName } from './Icon'
import { useTheme } from './theme'

// 글자 수 상한: 짧은 이름·숫자는 한 줄에 보이게, 메모는 넉넉히. 필요한 곳만 maxLength로 좁힌다
const LIMIT = { line: 60, multiline: 500, number: 7 }

export function LabeledField({ label, value, onChange, multiline, numeric, placeholder, maxLength }: {
  label: string
  value: string
  onChange: (value: string) => void
  multiline?: boolean
  numeric?: boolean
  placeholder?: string
  maxLength?: number
}) {
  const t = useTheme()
  return (
    <View style={{ gap: t.space[1] }}>
      <Text variant="footnote" tone="secondary">{label}</Text>
      <TextField accessibilityLabel={label} placeholder={placeholder} value={value} onChangeText={onChange} multiline={multiline}
        keyboardType={numeric ? 'decimal-pad' : 'default'} autoComplete="off" textContentType="none"
        maxLength={maxLength ?? (numeric ? LIMIT.number : multiline ? LIMIT.multiline : LIMIT.line)}
        style={multiline ? { minHeight: 84, paddingVertical: t.space[2], textAlignVertical: 'top' } : undefined} />
    </View>
  )
}

export function NumberField({ label, value, onChange, onCommit, whole = false, blank = false, style, onClear }: {
  label: string
  value: number
  onChange: (value: number) => void
  /** 입력을 마쳤을 때(포커스를 잃을 때) 처음 값과 마지막 값. 값이 바뀌었을 때만 부른다 */
  onCommit?: (from: number, to: number) => void
  whole?: boolean
  blank?: boolean
  onClear?: () => void
  style?: StyleProp<TextStyle>
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const [start, setStart] = useState<number | null>(null)
  return <TextField accessibilityLabel={label} value={draft ?? (blank ? '' : String(value))} placeholder={blank ? '–' : undefined} keyboardType={whole ? 'number-pad' : 'decimal-pad'} maxLength={whole ? 4 : LIMIT.number}
    autoComplete="off" textContentType="none" selectTextOnFocus
    onFocus={() => setStart(value)}
    onBlur={() => { setDraft(null); if (start !== null && start !== value) onCommit?.(start, value); setStart(null) }} onChangeText={(text) => {
      const normalized = text.replace(',', '.')
      if (!(whole ? /^\d*$/ : /^\d*(\.\d*)?$/).test(normalized)) return
      setDraft(text)
      if (normalized === '') onClear?.()
      const n = Number(normalized)
      if (normalized !== '' && Number.isFinite(n)) onChange(n)
    }} style={[{ minWidth: 55, textAlign: 'center' }, style]} />
}

export function ButtonRow({ items }: { items: {
  title: string
  onPress: () => void
  disabled?: boolean
  accessibilityLabel?: string
  icon?: IconName
  iconOnly?: boolean
  /** 고른 항목은 채움 색(primary)과 접근성 선택 상태로 보인다 — 제목에 ✓를 붙이면 누를 때 버튼 폭이 변한다 */
  selected?: boolean
}[] }) {
  const t = useTheme()
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
    {items.map(({ title, selected, ...item }) => <Button key={title} title={title} variant={selected ? 'primary' : 'secondary'} selected={selected} {...item} />)}
  </View>
}
