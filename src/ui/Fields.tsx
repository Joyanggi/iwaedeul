import { useEffect, useRef, useState, type ComponentProps, type Ref } from 'react'
import { View, type StyleProp, type TextInputInstance, type TextStyle } from 'react-native'
import { Button } from './Button'
import type { IconName } from './Icon'
import { Segmented } from './Segmented'
import { Text } from './Text'
import { TextField } from './TextField'
import { useTheme } from './theme'

// 글자 수 상한: 짧은 이름·숫자는 한 줄에 보이게, 메모는 넉넉히. 필요한 곳만 maxLength로 좁힌다
const LIMIT = { line: 60, multiline: 500, number: 7 }

/** 선택 줄이 여러 개 이어질 때도 각 줄이 무엇을 묻는지 보이게 한다. */
export function LabeledSegmented({ label, hint, ...props }: ComponentProps<typeof Segmented> & { label: string; hint?: string }) {
  const t = useTheme()
  return <View style={{ gap: t.space[1] }}>
    <Text variant="subhead" strong>{label}</Text>
    {hint && <Text variant="footnote" tone="secondary">{hint}</Text>}
    <Segmented label={label} {...props} />
  </View>
}

export function LabeledField({ label, value, onChange, onFocus, multiline, numeric, placeholder, maxLength }: {
  label: string
  value: string
  onChange: (value: string) => void
  onFocus?: () => void
  multiline?: boolean
  numeric?: boolean
  placeholder?: string
  maxLength?: number
}) {
  const t = useTheme()
  return (
    <View style={{ gap: t.space[1] }}>
      <Text variant="footnote" tone="secondary">{label}</Text>
      <TextField accessibilityLabel={label} placeholder={placeholder} value={value} onChangeText={onChange} onFocus={onFocus} multiline={multiline}
        keyboardType={numeric ? 'decimal-pad' : 'default'} autoComplete="off" textContentType="none"
        maxLength={maxLength ?? (numeric ? LIMIT.number : multiline ? LIMIT.multiline : LIMIT.line)}
        style={multiline ? { minHeight: 84, paddingVertical: t.space[2], textAlignVertical: 'top' } : undefined} />
    </View>
  )
}

/** 숫자 글 칸(시스템 숫자 키보드, main 방식 — 사람 결정 2026-12-15). 세트 칸은 style로 애슬로직 칸 모양(40 r12)을 입힌다 */
export function NumberField({ label, value, onChange, onCommit, whole = false, blank = false, style, onClear, note, inputRef, accessoryId }: {
  label: string
  value: number
  onChange: (value: number) => void
  /** 입력을 마쳤을 때(포커스를 잃을 때) 처음 값과 마지막 값. 값이 바뀌었을 때만 부른다 */
  onCommit?: (from: number, to: number) => void
  whole?: boolean
  blank?: boolean
  onClear?: () => void
  style?: StyleProp<TextStyle>
  /** 칸 보이스오버 이름 끝에 붙이는 말(예: "미리 채운 값" — 색만으로 가르지 않는다) */
  note?: string
  /** 다른 칸에서 이 칸으로 초점을 옮길 때(키보드 도구 줄 [다음 칸]) */
  inputRef?: Ref<TextInputInstance>
  /** 숫자 키보드 위 도구 줄(InputAccessoryView nativeID, iOS) */
  accessoryId?: string
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const [start, setStart] = useState<number | null>(null)
  // 입력 중에 칸이 사라지면(세트 완료로 줄이 바뀜) blur가 오지 않는다 — 그때도 입력을 한 번 마친다
  const unfinished = useRef<(() => void) | undefined>(undefined)
  useEffect(() => { unfinished.current = start !== null && start !== value && onCommit ? () => onCommit(start, value) : undefined })
  useEffect(() => () => unfinished.current?.(), [])
  return <TextField ref={inputRef} inputAccessoryViewID={accessoryId} accessibilityLabel={[label, note].filter(Boolean).join(', ')} value={draft ?? (blank ? '' : String(value))} placeholder={blank ? '–' : undefined} keyboardType={whole ? 'number-pad' : 'decimal-pad'} maxLength={whole ? 4 : LIMIT.number}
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

export function ButtonRow({ items, size }: { size?: 'small'; items: {
  title: string
  onPress: () => void
  disabled?: boolean
  accessibilityLabel?: string
  icon?: IconName
  /** 고른 항목은 채움 색(primary)과 접근성 선택 상태로 보인다 — 제목에 ✓를 붙이면 누를 때 버튼 폭이 변한다 */
  selected?: boolean
}[] }) {
  const t = useTheme()
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
    {items.map(({ title, selected, ...item }) => <Button key={title} title={title} variant={selected ? 'primary' : 'secondary'} selected={selected} size={size} {...item} />)}
  </View>
}
