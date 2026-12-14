import { Text as RNText, type TextProps as RNTextProps } from 'react-native'
import { textColor, textLook, type TextTone, type TextVariant } from './tones'
import { useSurface, useTheme } from './theme'

export type { TextTone } from './tones'
/** rounded: 둥근 숫자(SF Pro Rounded). display·largeTitle은 기본으로 켜져 있다(PLAN v2.9 3.3) */
export type TextProps = RNTextProps & { variant?: TextVariant; tone?: TextTone; numeric?: boolean; strong?: boolean; rounded?: boolean }

// 글꼴은 시스템(SF Pro + Apple SD Gothic Neo). 둥근 글꼴도 시스템 것이라 한글은 기본 글꼴로 떨어진다. 크기는 시스템 글자 크기를 따른다
export function Text({ variant = 'body', tone = 'primary', numeric, strong, rounded, style, ...rest }: TextProps) {
  const theme = useTheme()
  const onHero = useSurface() === 'hero'
  const look = textLook(variant, strong)
  return (
    <RNText
      lineBreakStrategyIOS="hangul-word"
      maxFontSizeMultiplier={look.maxScale}
      {...rest}
      style={[
        { fontSize: theme.type[variant], color: textColor(theme.colors, tone, onHero), fontWeight: theme.weight[look.weight], letterSpacing: look.letterSpacing },
        (rounded ?? look.rounded) && { fontFamily: theme.font.rounded },
        numeric && { fontVariant: ['tabular-nums'] },
        style,
      ]}
    />
  )
}
