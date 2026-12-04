import { useState } from 'react'
import { TextInput, type TextInputProps } from 'react-native'
import { MIN_TOUCH, useTheme } from './theme'

export function TextField({ style, onFocus, onBlur, ...rest }: TextInputProps) {
  const t = useTheme()
  const [focused, setFocused] = useState(false)
  return (
    <TextInput
      placeholderTextColor={t.colors.textSecondary}
      selectionColor={t.colors.textAccent}
      keyboardAppearance={t.scheme}
      {...rest}
      onFocus={(event) => { setFocused(true); onFocus?.(event) }}
      onBlur={(event) => { setFocused(false); onBlur?.(event) }}
      style={[
        { minHeight: MIN_TOUCH, fontSize: t.type.body, color: t.colors.textPrimary, backgroundColor: t.colors.fillNeutral, borderColor: focused ? t.colors.textAccent : 'transparent', borderWidth: 1, borderRadius: t.radius.element, paddingHorizontal: t.space[3] },
        style,
      ]}
    />
  )
}
