import { Animated, Pressable, StyleSheet, View } from 'react-native'
import { Icon, type IconName } from './Icon'
import { usePressScale } from './motion'
import { buttonLook } from './tones'
import { useSurface, useTheme } from './theme'

/**
 * 아이콘만 있는 버튼(PLAN v2.9 3.4): 44 원, bgCard 면 — 바탕(bgBody·칸) 위에서는 흰 원, 카드 위에서는 기호만 보인다.
 * hero 안에서는 보조 버튼과 같은 흰색 6% 면 + 흰 테두리(꺼지면 테두리 없이 흰 기호 — 회색 기호는 파랑 위에서 사라진다).
 * title은 보이스오버가 읽는 이름이다(글자로 보이지 않는다).
 */
export function IconButton({ title, icon, onPress, disabled, accessibilityLabel }: {
  title: string; icon: IconName; onPress: () => void; disabled?: boolean; accessibilityLabel?: string
}) {
  const t = useTheme()
  const surface = useSurface()
  const press = usePressScale()
  const hero = surface === 'hero' ? buttonLook(t.colors, 'secondary', { surface, disabled }) : undefined
  const ink = hero?.ink ?? (disabled ? t.colors.textDisabled : t.colors.textPrimary)
  return (
    <Animated.View style={press.style}>
      <Pressable onPressIn={press.onPressIn} onPressOut={press.onPressOut} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title}
        accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
        style={{ width: t.size.iconButton, height: t.size.iconButton, borderRadius: t.radius.pill, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
          backgroundColor: hero?.face ?? t.colors.bgCard, borderWidth: hero?.border ? 1.5 : 0, borderColor: hero?.border }}>
        {({ pressed }) => <>
          {pressed ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: t.colors.overlayPressed }]} /> : null}
          <Icon name={icon} color={ink} />
        </>}
      </Pressable>
    </Animated.View>
  )
}
