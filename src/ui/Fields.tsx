import { useEffect, useRef, useState, type Ref } from 'react'
import { Pressable, View, type StyleProp, type TextInputInstance, type TextStyle } from 'react-native'
import { Button } from './Button'
import { Icon, type IconName } from './Icon'
import { Text } from './Text'
import { TextField } from './TextField'
import { MIN_TOUCH, useTheme } from './theme'
import { faceFor } from './tones'
import { useBoldText } from './useBoldText'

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

export function NumberField({ label, value, onChange, onCommit, whole = false, blank = false, style, onClear, onStep, unit, note, inputRef, accessoryId }: {
  label: string
  value: number
  onChange: (value: number) => void
  /** 입력을 마쳤을 때(포커스를 잃을 때) 처음 값과 마지막 값. 값이 바뀌었을 때만 부른다 */
  onCommit?: (from: number, to: number) => void
  whole?: boolean
  blank?: boolean
  onClear?: () => void
  style?: StyleProp<TextStyle>
  /** 주면 세트 숫자 칸(PLAN v2.9 3.4 결정 20): 높이 64·fillNeutral 면, 숫자 title1 둥근, 칸 안 양 끝 −/+ 기호(누름 44 × 64) */
  onStep?: (dir: 1 | -1) => void
  /** 숫자 아래 작은 단위(kg·회) — 세트 숫자 칸에서만 */
  unit?: string
  /** 칸 보이스오버 이름 끝에 붙이는 말(예: "미리 채운 값" — 색만으로 가르지 않는다). −/+ 이름에는 붙이지 않는다 */
  note?: string
  /** 다른 칸에서 이 칸으로 초점을 옮길 때(키보드 도구 줄 [다음 칸]) */
  inputRef?: Ref<TextInputInstance>
  /** 숫자 키보드 위 도구 줄(InputAccessoryView nativeID, iOS) */
  accessoryId?: string
}) {
  const t = useTheme()
  const bold = useBoldText()
  const [draft, setDraft] = useState<string | null>(null)
  const [start, setStart] = useState<number | null>(null)
  // 입력 중에 칸이 사라지면(세트 완료로 현재 세트 줄이 한 줄로 접힘) blur가 오지 않는다 — 그때도 입력을 한 번 마친다
  const unfinished = useRef<(() => void) | undefined>(undefined)
  useEffect(() => { unfinished.current = start !== null && start !== value && onCommit ? () => onCommit(start, value) : undefined })
  useEffect(() => () => unfinished.current?.(), [])
  const field = <TextField ref={inputRef} inputAccessoryViewID={accessoryId} accessibilityLabel={[unit ? `${label}(${unit})` : label, note].filter(Boolean).join(', ')} value={draft ?? (blank ? '' : String(value))} placeholder={blank ? '–' : undefined} keyboardType={whole ? 'number-pad' : 'decimal-pad'} maxLength={whole ? 4 : LIMIT.number}
    autoComplete="off" textContentType="none" selectTextOnFocus maxFontSizeMultiplier={onStep ? 1.4 : undefined}
    onFocus={() => setStart(value)}
    onBlur={() => { setDraft(null); if (start !== null && start !== value) onCommit?.(start, value); setStart(null) }} onChangeText={(text) => {
      const normalized = text.replace(',', '.')
      if (!(whole ? /^\d*$/ : /^\d*(\.\d*)?$/).test(normalized)) return
      setDraft(text)
      if (normalized === '') onClear?.()
      const n = Number(normalized)
      if (normalized !== '' && Number.isFinite(n)) onChange(n)
    }} style={[{ minWidth: 55, textAlign: 'center' }, onStep && {
      minWidth: 0, width: '100%', minHeight: 0, paddingHorizontal: 0, paddingVertical: 0, borderWidth: 0, backgroundColor: 'transparent',
      fontSize: t.type.title1, fontFamily: faceFor(t.weight.bold, bold), fontVariant: ['tabular-nums'],
    }, style]} />
  if (!onStep) return field
  const side = (dir: 1 | -1) => <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${dir > 0 ? '올리기' : '줄이기'}`}
    onPress={() => { setDraft(null); onStep(dir) }} style={({ pressed }) => ({ width: MIN_TOUCH, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center',
      backgroundColor: pressed ? t.colors.overlayPressed : 'transparent' })}>
    <Icon name={dir > 0 ? 'add' : 'remove'} size={t.size.stepGlyph.field} color={t.colors.textPrimary} />
  </Pressable>
  return <View style={{ flex: 1, minWidth: 0, minHeight: t.size.setField.height, flexDirection: 'row', alignItems: 'center', overflow: 'hidden',
    borderRadius: t.size.setField.radius, backgroundColor: t.colors.fillNeutral }}>
    {side(-1)}
    <View style={{ flex: 1, minWidth: 0, alignItems: 'center' }}>
      {field}
      {unit && <Text variant="caption" tone="secondary">{unit}</Text>}
    </View>
    {side(1)}
  </View>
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
