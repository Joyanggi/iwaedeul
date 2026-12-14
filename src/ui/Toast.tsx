import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AccessibilityInfo, Animated, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { EASE_OUT } from './motion'
import { Text } from './Text'
import { useTheme } from './theme'
import { motion } from './tokens'

/** 보이는 시간(나타남·사라짐 포함) — PLAN v2.9 DS11 식단 메달 토스트 1.5초 */
const SHOWN_MS = 1500

/**
 * 화면 위(상태 막대 아래)에 잠깐 떴다 사라지는 한 줄 알림 — 아래는 탭 막대·운동 중 막대가 가린다. 누를 수 없고(지나가는 소식) 보이스오버는 같은 글을 읽어 준다.
 * 움직임은 페이드뿐이라 동작 줄이기에서도 같다. 다 사라지면 onDone — 감싸는 쪽이 지운다.
 * Screen의 footer 자리처럼 화면을 덮는 곳에 둔다(스크롤과 같이 움직이지 않게)
 */
export function Toast({ text, leading, onDone }: { text: string; leading?: ReactNode; onDone: () => void }) {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const [opacity] = useState(() => new Animated.Value(0))
  // 감싸는 쪽이 다시 그려져 onDone이 새 함수가 되어도 알림을 처음부터 다시 띄우지 않는다
  const done = useRef(onDone)
  useEffect(() => { done.current = onDone }, [onDone])
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(text)
    const fade = (toValue: number) => Animated.timing(opacity, { toValue, duration: motion.quick.duration, easing: EASE_OUT, useNativeDriver: true })
    const run = Animated.sequence([fade(1), Animated.delay(SHOWN_MS - motion.quick.duration * 2), fade(0)])
    run.start(({ finished }) => { if (finished) done.current() })
    return () => run.stop()
  }, [opacity, text])
  return <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={{ position: 'absolute', left: t.space.screen, right: t.space.screen, top: insets.top + t.space[2], opacity }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], padding: t.space[3], borderRadius: t.radius.card,
      backgroundColor: t.colors.bgCard, borderWidth: 1, borderColor: t.colors.border }}>
      {leading}
      <Text strong style={{ flex: 1 }}>{text}</Text>
    </View>
  </Animated.View>
}
