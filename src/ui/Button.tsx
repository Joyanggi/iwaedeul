import { Animated, Pressable, StyleSheet, View } from 'react-native'
import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'
import { Text } from './Text'
import { usePressScale } from './motion'
import { MIN_TOUCH, useTheme } from './theme'

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'plain' | 'destructive'
type Props = {
  title: string
  onPress: () => void
  variant?: ButtonVariant
  disabled?: boolean
  accessibilityLabel?: string
  icon?: IconName
  iconOnly?: boolean
  leading?: ReactNode
  /** 선택 목록의 항목이면 고른 상태를 접근성 상태로 알린다. 높이가 바뀌지 않게 primary여도 52가 아니라 44다 */
  selected?: boolean
}

export function Button({ title, onPress, variant = 'primary', disabled, accessibilityLabel, icon, iconOnly = false, leading, selected }: Props) {
  const t = useTheme()
  const press = usePressScale()
  const variants = {
    primary: { face: disabled ? t.colors.fillNeutral : t.colors.accent.fill, ink: t.colors.onAccent },
    secondary: { face: t.colors.fillNeutral, ink: t.colors.textPrimary },
    outline: { face: t.colors.bgCard, ink: t.colors.textPrimary },
    plain: { face: 'transparent', ink: t.colors.textAccent },
    destructive: { face: 'transparent', ink: t.colors.error.text },
  }
  const { face, ink } = variants[variant]
  const color = disabled ? t.colors.textDisabled : ink
  const border = variant === 'outline' ? {
    borderWidth: 1.5, borderColor: t.colors.borderAccent,
  } : undefined
  return (
    <Animated.View style={press.style}>
    <Pressable
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={[{ minHeight: variant === 'primary' && selected === undefined ? 52 : MIN_TOUCH, minWidth: MIN_TOUCH, borderRadius: t.radius.page, backgroundColor: face, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: t.space[2], paddingHorizontal: iconOnly ? t.space[2] : t.space[4], paddingVertical: t.space[2] }, border]}
    >
      {({ pressed }) => (
        <>
          {pressed ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: t.colors.overlayPressed }]} /> : null}
          {icon && <Icon name={icon} color={color} />}
          {leading}
          {!iconOnly && <Text strong style={{ color, textAlign: 'center', flexShrink: 1 }}>{title}</Text>}
        </>
      )}
    </Pressable>
    </Animated.View>
  )
}
