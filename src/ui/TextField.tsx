import { useState } from 'react'
import { TextInput, type TextInputProps } from 'react-native'
import { MIN_TOUCH, useTheme } from './theme'

export function TextField({ style, onFocus, onBlur, maxLength = 100, ...rest }: TextInputProps) {
  const t = useTheme()
  const [focused, setFocused] = useState(false)
  return (
    <TextInput
      placeholderTextColor={t.colors.textSecondary}
      selectionColor={t.colors.textAccent}
      keyboardAppearance={t.scheme}
      // 상한 전에 저장된 더 긴 글은 자르지 않는다(안드로이드는 maxLength로 기존 값도 자른다)
      maxLength={Math.max(maxLength, rest.value?.length ?? 0)}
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
