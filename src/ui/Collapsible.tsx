import { useState, type ReactNode } from 'react'
import { Animated, LayoutAnimation, Pressable, View } from 'react-native'
import { Chevron } from './Chevron'
import { Text } from './Text'
import { MIN_TOUCH, useTheme } from './theme'
import { useReduceMotion } from './useReduceMotion'

export function Collapsible({ title, children, defaultOpen = false, action, description }: { title: string; children: ReactNode; defaultOpen?: boolean; action?: ReactNode; description?: ReactNode }) {
  const t = useTheme()
  const reduced = useReduceMotion()
  const [open, setOpen] = useState(defaultOpen)
  const [turn] = useState(() => new Animated.Value(defaultOpen ? 1 : 0))
  // iOS 기본 앱처럼 내용이 부드럽게 열리고 닫히며, 아래 내용도 함께 밀려난다. 동작 줄이기를 켜면 바로 바뀐다
  function toggle() {
    if (!reduced) {
      LayoutAnimation.configureNext(LayoutAnimation.create(t.duration.medium, 'easeInEaseOut', 'opacity'))
      Animated.timing(turn, { toValue: open ? 0 : 1, duration: t.duration.medium, useNativeDriver: true }).start()
    } else turn.setValue(open ? 0 : 1)
    setOpen(!open)
  }
  // 제목 칸과 화살표 칸이 따로 번쩍이면 다른 버튼처럼 보인다 — 어느 쪽을 눌러도 줄 전체가 같이 번쩍인다(#162)
  const [pressed, setPressed] = useState(false)
  const press = { onPress: toggle, onPressIn: () => setPressed(true), onPressOut: () => setPressed(false) }
  return (
    <View>
      {/* 제목 · (대체 운동 같은) 동작 · 펼치기 화살표 순서. 화살표 칸도 같은 펼치기라 보이스오버에는 제목 하나로 읽힌다 */}
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: pressed ? t.colors.overlayPressed : 'transparent' }}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} {...press}
          style={{ flex: 1, minHeight: MIN_TOUCH, justifyContent: 'center', gap: t.space[1], paddingLeft: t.space[4], paddingRight: t.space[2], paddingVertical: t.space[2] }}>
          <Text strong style={{ minWidth: 0 }}>{title}</Text>
          {description}
        </Pressable>
        {action}
        <Pressable accessible={false} importantForAccessibility="no" {...press}
          style={{ minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={{ transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }] }}>
            <Chevron direction="down" />
          </Animated.View>
        </Pressable>
      </View>
      {open ? children : null}
    </View>
  )
}
