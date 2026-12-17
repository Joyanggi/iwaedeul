import { Animated, Pressable, StyleSheet, View } from 'react-native'
import { Icon, type IconName } from './Icon'
import { usePressScale } from './motion'
import { buttonLook } from './tones'
import { useSurface, useTheme } from './theme'

/**
 * 아이콘만 있는 버튼(PLAN v2.9 3.4): 44 원, bgCard 면 — 바탕(bgBody·칸) 위에서는 흰 원, 카드 위에서는 기호만 보인다.
 * hero 안에서는 보조 버튼과 같은 흰색 16% 면(꺼지면 6% 면 + 흰 60% 기호 — 회색 기호는 파랑 위에서 사라진다).
 * small이면 카드 제목 줄의 작은 원(보이는 28, 누름 44 hitSlop): accent.soft 면 + accent.text 기호(오늘 식단 +, 시안 #145).
 * title은 보이스오버가 읽는 이름이다(글자로 보이지 않는다).
 */
export function IconButton({ title, icon, onPress, disabled, accessibilityLabel, small, muted }: {
  title: string; icon: IconName; onPress: () => void; disabled?: boolean; accessibilityLabel?: string; small?: boolean
  /** 시트 머리 닫기 ✕: 보이는 36 회색 원(fillNeutral) — 시트 면(bgCard·bgBody) 어디서나 원이 보인다(애슬로직 시트, #162 사람 결정 2026-12-17) */
  muted?: boolean
}) {
  const t = useTheme()
  const surface = useSurface()
  const press = usePressScale()
  const hero = surface === 'hero' ? buttonLook(t.colors, 'secondary', { surface, disabled }) : undefined
  const ink = hero?.ink ?? (disabled ? t.colors.textDisabled : small ? t.colors.accent.text : t.colors.textPrimary)
  const box = small ? t.size.iconButtonSmall : muted ? t.size.button.small : t.size.iconButton
  const slop = (t.size.iconButton - box) / 2
  return (
    <Animated.View style={press.style}>
      <Pressable onPressIn={press.onPressIn} onPressOut={press.onPressOut} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title}
        accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} hitSlop={slop || undefined}
        style={{ width: box, height: box, borderRadius: t.radius.pill, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
          backgroundColor: hero?.face ?? (small ? t.colors.accent.soft : muted ? t.colors.fillNeutral : t.colors.bgCard) }}>
        {({ pressed }) => <>
          {pressed ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: t.colors.overlayPressed }]} /> : null}
          <Icon name={icon} color={ink} size={small || muted ? t.type.subhead : undefined} />
        </>}
      </Pressable>
    </Animated.View>
  )
}
