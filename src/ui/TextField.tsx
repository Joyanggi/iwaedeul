import { TextInput, type TextInputProps } from 'react-native'
import { MIN_TOUCH, useTheme } from './theme'

export function TextField({ style, ...rest }: TextInputProps) {
  const t = useTheme()
  return (
    <TextInput
      placeholderTextColor={t.colors.textSecondary}
      selectionColor={t.colors.textAccent}
      keyboardAppearance={t.scheme}
      {...rest}
      style={[
        { minHeight: MIN_TOUCH, fontSize: t.type.body, color: t.colors.textPrimary, backgroundColor: t.colors.bgSurface, borderColor: t.colors.borderEmphasized, borderWidth: 1, borderRadius: t.radius.element, paddingHorizontal: t.space[3] },
        style,
      ]}
    />
  )
}
