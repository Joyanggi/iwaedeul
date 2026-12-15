import { useState, type Ref } from 'react'
import { TextInput, type TextInputInstance, type TextInputProps } from 'react-native'
import { useTheme } from './theme'
import { faceFor } from './tones'
import { useBoldText } from './useBoldText'

export function TextField({ style, onFocus, onBlur, maxLength = 100, ...rest }: TextInputProps & { ref?: Ref<TextInputInstance> }) {
  const t = useTheme()
  const bold = useBoldText()
  const [focused, setFocused] = useState(false)
  return (
    <TextInput
      placeholderTextColor={t.colors.textSecondary}
      selectionColor={t.colors.accent.text}
      keyboardAppearance="dark"
      allowFontScaling={false}
      // 상한 전에 저장된 더 긴 글은 자르지 않는다(안드로이드는 maxLength로 기존 값도 자른다)
      maxLength={Math.max(maxLength, rest.value?.length ?? 0)}
      {...rest}
      onFocus={(event) => { setFocused(true); onFocus?.(event) }}
      onBlur={(event) => { setFocused(false); onBlur?.(event) }}
      style={[
        { minHeight: t.size.textField, fontSize: t.type.body, fontFamily: faceFor(t.weight.normal, bold), color: t.colors.textPrimary, backgroundColor: t.colors.fillNeutral, borderColor: focused ? t.colors.accent.text : 'transparent', borderWidth: 1, borderRadius: t.radius.control, paddingHorizontal: t.space[3] },
        style,
      ]}
    />
  )
}
