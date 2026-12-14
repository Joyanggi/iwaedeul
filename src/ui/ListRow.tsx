import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Chevron } from './Chevron'
import { Icon, type IconName } from './Icon'
import { Text, type TextTone } from './Text'
import { useTheme } from './theme'

type Props = {
  title: string
  description?: string
  value?: string
  valueTone?: TextTone
  divider?: boolean
  onPress?: () => void
  control?: ReactNode
  icon?: IconName
  /** 줄 맨 앞 그림(진행 고리·부위 미니 그림) — 꾸밈이라 보이스오버는 제목·설명·값만 읽는다 */
  leading?: ReactNode
  checked?: boolean
  selected?: boolean
  radio?: boolean
}

export function ListRow({ title, description, value, valueTone = 'secondary', divider = true, onPress, control, icon, leading, checked, selected, radio }: Props) {
  const t = useTheme()
  const label = [title, description, value].filter(Boolean).join(', ')
  const marked = radio ? selected ?? false : checked
  const role = radio || checked === undefined ? 'button' : 'checkbox'
  const row = (
    <View style={{
      minHeight: t.size.listRow,
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space[3],
      paddingHorizontal: t.space[4],
      paddingVertical: t.space[2],
    }}>
      {leading}
      {icon && <Icon name={icon} color={selected ? t.colors.accent.text : undefined} />}
      <View style={{ flex: 1, minWidth: 0, gap: t.space[1] }}>
        <Text tone={selected ? 'accent' : 'primary'} strong={selected}>{title}</Text>
        {description && <Text variant="footnote" tone="secondary">{description}</Text>}
      </View>
      {value !== undefined && <Text numeric tone={valueTone} style={{ flexShrink: 1, maxWidth: '46%', textAlign: 'right' }}>{value}</Text>}
      {control}
      {onPress && marked === undefined && <Chevron />}
      {marked !== undefined && <View accessible={false} style={{
        height: t.space[5], width: t.space[5], borderRadius: t.radius.pill,
        borderWidth: 1.5, borderColor: marked ? t.colors.accent.fill : t.colors.borderEmphasized,
        backgroundColor: marked ? t.colors.accent.fill : 'transparent',
        alignItems: 'center', justifyContent: 'center',
      }}>
        {marked && <View style={{
          width: t.space[1.5], height: t.space[2], borderRightWidth: 2, borderBottomWidth: 2,
          borderColor: t.colors.onAccent, transform: [{ rotate: '45deg' }],
        }} />}
      </View>}
    </View>
  )
  const separator = divider && <View style={{ marginStart: t.space[4], height: StyleSheet.hairlineWidth, backgroundColor: t.colors.border }} />
  return (
    <View>
      {onPress
        ? <Pressable accessibilityRole={role} accessibilityLabel={label}
            accessibilityState={radio || checked === undefined ? { selected } : { checked }} onPress={onPress}
            style={({ pressed }) => ({ backgroundColor: pressed ? t.colors.overlayPressed : selected ? t.colors.accent.soft : 'transparent' })}>{row}</Pressable>
        : row}
      {separator}
    </View>
  )
}
