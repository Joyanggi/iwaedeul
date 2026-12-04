import { Text as RNText, type TextProps as RNTextProps } from 'react-native'
import { useTheme, type Theme } from './theme'

export type TextVariant = keyof Theme['type']
export type TextTone = 'primary' | 'secondary' | 'accent' | 'info' | 'success' | 'warning' | 'error'
export type TextProps = RNTextProps & { variant?: TextVariant; tone?: TextTone; numeric?: boolean; strong?: boolean }

export function toneColor(theme: Theme, tone: TextTone): string {
  const c = theme.colors
  switch (tone) {
    case 'primary':
      return c.textPrimary
    case 'secondary':
      return c.textSecondary
    case 'accent':
      return c.textAccent
    default:
      return c[tone].text
  }
}

// 글꼴은 지정하지 않는다(시스템 — SF Pro + Apple SD Gothic Neo). 크기는 시스템 글자 크기를 따른다(allowFontScaling 기본)
export function Text({ variant = 'body', tone = 'primary', numeric, strong, style, ...rest }: TextProps) {
  const theme = useTheme()
  return (
    <RNText
      lineBreakStrategyIOS="hangul-word"
      {...rest}
      style={[
        { fontSize: theme.type[variant], color: toneColor(theme, tone), fontWeight: strong ? theme.weight.semibold : theme.weight.normal },
        (variant === 'largeTitle' || variant === 'title1' || variant === 'title2') && { letterSpacing: -0.3 },
        numeric && { fontVariant: ['tabular-nums'] },
        style,
      ]}
    />
  )
}
