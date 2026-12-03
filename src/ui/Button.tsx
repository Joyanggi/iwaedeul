import { Pressable, StyleSheet, View } from 'react-native'
import { Text } from './Text'
import { MIN_TOUCH, useTheme } from './theme'

export type ButtonVariant = 'primary' | 'secondary' | 'plain' | 'destructive'
type Props = { title: string; onPress: () => void; variant?: ButtonVariant; disabled?: boolean }

export function Button({ title, onPress, variant = 'primary', disabled }: Props) {
  const t = useTheme()
  const variants = {
    primary: { face: disabled ? t.colors.fillNeutral : t.colors.accent, ink: t.colors.onAccent },
    secondary: { face: t.colors.fillNeutral, ink: t.colors.textPrimary },
    plain: { face: 'transparent', ink: t.colors.textAccent },
    destructive: { face: 'transparent', ink: t.colors.error.text },
  }
  const { face, ink } = variants[variant]
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{ minHeight: variant === 'primary' ? t.space[12] : MIN_TOUCH, minWidth: MIN_TOUCH, borderRadius: t.radius.element, backgroundColor: face, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingHorizontal: t.space[4], paddingVertical: t.space[2] }}
    >
      {({ pressed }) => (
        <>
          {pressed ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: t.colors.overlayPressed }]} /> : null}
          <Text strong style={{ color: disabled ? t.colors.textDisabled : ink, textAlign: 'center' }}>
            {title}
          </Text>
        </>
      )}
    </Pressable>
  )
}
