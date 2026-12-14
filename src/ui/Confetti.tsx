import { useMemo, useRef, useState, type ComponentRef } from 'react'
import { Animated, useWindowDimensions, View } from 'react-native'
import { CONFETTI_FRAMES, confettiParticles } from './celebrate'
import { useTheme } from './theme'

// shortcut: 44개 고정(9.1), 실기기에서 프레임이 떨어지면 24로 줄인다(9.4 "뒤집는 조건")
const COUNT = 44

/**
 * 완료 화면 색종이(PLAN v2.9 9.3) — 부위 색 + 불꽃 + 강조. progress는 연출 시계 하나(0→1)이고 start부터 입자가 난다.
 * 놓인 자리와 상관없이 창 전체를 덮도록 자기 위치를 재서 창 왼쪽 위로 되돌린다. 누르는 것을 막지 않는다.
 */
export function Confetti({ progress, start, seed }: { progress: Animated.Value; start: number; seed: number }) {
  const t = useTheme()
  const { width, height } = useWindowDimensions()
  const anchor = useRef<ComponentRef<typeof View>>(null)
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null)
  const particles = useMemo(() => confettiParticles(seed, COUNT, width, height), [seed, width, height])
  const palette = [...Object.values(t.colors.chartPart).map((role) => role.fill), t.colors.streak.fill, t.colors.accent.fill]
  const inputRange = CONFETTI_FRAMES.map((u) => start + (1 - start) * u)
  const along = <T extends number | string>(outputRange: T[]) => progress.interpolate<T>({ inputRange, outputRange, extrapolate: 'clamp' })
  return <View ref={anchor} collapsable={false} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={{ position: 'absolute', top: 0, left: 0 }}
    onLayout={() => anchor.current?.measureInWindow((x, y) => setOrigin({ x, y }))}>
    {origin && particles.map((p, i) => <Animated.View key={i} style={{
      position: 'absolute', left: -origin.x, top: -origin.y,
      width: t.space[2], height: p.round ? t.space[2] : t.space[3], borderRadius: p.round ? t.radius.pill : 0,
      backgroundColor: palette[Math.floor(p.hue * palette.length)],
      opacity: along(p.opacity),
      transform: [{ translateX: along(p.x) }, { translateY: along(p.y) }, { rotate: along(p.rotate) }],
    }} />)}
  </View>
}
