import { Text as RNText, StyleSheet, type TextProps as RNTextProps } from 'react-native'
import { textColor, textLook, withFace, type TextTone, type TextVariant } from './tones'
import { useSurface, useTheme } from './theme'
import { useBoldText } from './useBoldText'

export type { TextTone } from './tones'
export type TextProps = RNTextProps & { variant?: TextVariant; tone?: TextTone; numeric?: boolean; strong?: boolean }

// 글꼴은 나눔스퀘어라운드 하나(PLAN v2.9 23.3) — 굵기는 fontWeight가 아니라 글꼴 한 벌(font.face)로 고르고, 볼드체 텍스트면 한 벌 올린다. 크기는 아이폰 글자 크기 설정을 따르지 않는다(애슬로직처럼 고정 — 사람 결정 2026-12-15)
export function Text({ variant = 'body', tone = 'primary', numeric, strong, style, ...rest }: TextProps) {
  const theme = useTheme()
  const onHero = useSurface() === 'hero'
  const bold = useBoldText()
  const look = textLook(variant, strong)
  return (
    <RNText
      lineBreakStrategyIOS="hangul-word"
      allowFontScaling={false}
      {...rest}
      style={[
        { fontSize: theme.type[variant], color: textColor(theme.colors, tone, onHero), letterSpacing: look.letterSpacing },
        numeric && { fontVariant: ['tabular-nums'] },
        withFace(StyleSheet.flatten(style), theme.weight[look.weight], bold),
      ]}
    />
  )
}
