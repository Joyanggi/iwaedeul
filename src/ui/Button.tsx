import { Animated, Pressable, StyleSheet, View } from 'react-native'
import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'
import { Text } from './Text'
import { usePressScale } from './motion'
import { buttonLook, type ButtonSize, type ButtonVariant } from './tones'
import { MIN_TOUCH, useSurface, useTheme } from './theme'

type Props = {
  title: string
  onPress: () => void
  variant?: ButtonVariant
  /** 크기 고정표(PLAN v2.9 3.4): large 56(화면당 하나) · medium 48(기본) · small 36(누름 44) */
  size?: ButtonSize
  disabled?: boolean
  accessibilityLabel?: string
  icon?: IconName
  leading?: ReactNode
  /** 선택 목록의 항목이면 고른 상태를 접근성 상태로 알린다(높이는 size로 정해져 고를 때 바뀌지 않는다) */
  selected?: boolean
  /** small의 좌우 여백을 줄인다(14 → 8) — 버튼 셋이 고리·시간과 한 줄에 들어가야 하는 휴식 막대(375pt) */
  tight?: boolean
  /** 글자 뒤 꺾쇠 › — 다른 화면으로 가는 글자 버튼(오늘 hero 루틴 칩·이번 주 "기록 ›", 시안 #145) */
  chevron?: boolean
}

// 아이콘만 있는 버튼은 IconButton이다(44 원)
export function Button({ title, onPress, variant = 'primary', size = 'medium', disabled, accessibilityLabel, icon, leading, selected, tight, chevron }: Props) {
  const t = useTheme()
  const press = usePressScale()
  const { face, ink, bold } = buttonLook(t.colors, variant, { surface: useSurface(), disabled })
  const height = t.size.button[size]
  const small = size === 'small'
  // small은 보이는 높이 36, 누름 영역은 위아래로 늘려 44
  const slop = Math.max(0, (MIN_TOUCH - height) / 2)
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
      hitSlop={slop ? { top: slop, bottom: slop } : undefined}
      style={{ minHeight: height, minWidth: MIN_TOUCH, borderRadius: t.radius.pill, backgroundColor: face, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', flexDirection: 'row',
        gap: small ? t.space[1] : t.space[2], paddingHorizontal: small ? (tight ? t.space[2] : t.size.smallButtonInset) : t.space[4], paddingVertical: small ? t.space[1] : t.space[2]}}
    >
      {({ pressed }) => (
        <>
          {pressed ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: t.colors.overlayPressed }]} /> : null}
          {icon && <Icon name={icon} color={ink} size={small ? t.type.subhead : undefined} />}
          {leading}
          <Text variant={small ? 'subhead' : 'body'} strong numberOfLines={small ? 1 : undefined} style={[{ color: ink, textAlign: 'center', flexShrink: 1 }, bold && { fontWeight: t.weight.bold }]}>{title}</Text>
          {chevron && <Icon name="next" color={ink} size={t.type.caption} />}
        </>
      )}
    </Pressable>
    </Animated.View>
  )
}
