import { useEffect, useState, type ReactNode } from 'react'
import { Animated } from 'react-native'
import { useReduceMotion } from './useReduceMotion'

/** 드물고 중요한 순간(새 기록)에만 쓰는 등장 — 살짝 작게 나타나 제자리로 튄다. 동작 줄이기면 바로 보인다 */
export function PopIn({ children }: { children: ReactNode }) {
  const reduceMotion = useReduceMotion()
  const [pop] = useState(() => new Animated.Value(reduceMotion ? 1 : 0))
  useEffect(() => {
    if (reduceMotion) { pop.setValue(1); return }
    Animated.spring(pop, { toValue: 1, useNativeDriver: true, friction: 5, tension: 120 }).start()
  }, [pop, reduceMotion])
  return <Animated.View style={{ flexDirection: 'row', opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }}>
    {children}
  </Animated.View>
}
