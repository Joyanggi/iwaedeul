import { useState } from 'react'
import { Animated, Easing } from 'react-native'
import { motion } from './tokens'
import { useReduceMotion } from './useReduceMotion'

/** 화면 요소용 강한 ease-out. ease-in은 쓰지 않는다(누른 순간이 늦게 보인다) */
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)

/**
 * 누르는 순간 0.97로 줄었다가 떼면 돌아온다. 손가락이 닿은 즉시 반응해야 눌렀다고 느낀다.
 * transform만 바꿔 네이티브 드라이버로 돈다. 동작 줄이기에서는 움직이지 않는다(눌림 색은 그대로).
 */
export function usePressScale() {
  const [scale] = useState(() => new Animated.Value(1))
  const reduceMotion = useReduceMotion()
  const to = (value: number) => () => {
    if (reduceMotion) return
    Animated.timing(scale, { toValue: value, duration: motion.press.duration, easing: EASE_OUT, useNativeDriver: true }).start()
  }
  return { style: { transform: [{ scale }] }, onPressIn: to(motion.press.scale), onPressOut: to(1) }
}
