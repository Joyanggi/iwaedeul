import { Pressable, StyleSheet, View } from 'react-native'
import { Text } from './Text'
import { MIN_TOUCH, useTheme } from './theme'

export type ButtonVariant = 'primary' | 'secondary' | 'plain'
type Props = { title: string; onPress: () => void; variant?: ButtonVariant; disabled?: boolean }

export function Button({ title, onPress, variant = 'primary', disabled }: Props) {
  const t = useTheme()
  const face = variant === 'primary' ? t.colors.accent : variant === 'secondary' ? t.colors.fillNeutral : 'transparent'
  const ink = disabled ? t.colors.textDisabled : variant === 'primary' ? t.colors.onAccent : variant === 'secondary' ? t.colors.textPrimary : t.colors.textAccent
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{ minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, borderRadius: t.radius.element, backgroundColor: face, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingHorizontal: t.space[4] }}
    >
      {({ pressed }) => (
        <>
          {pressed ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: t.colors.overlayPressed }]} /> : null}
          <Text strong style={{ color: ink }}>
            {title}
          </Text>
        </>
      )}
    </Pressable>
  )
}
