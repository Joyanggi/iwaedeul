import { useEffect, useState } from 'react'
import { Animated, Easing } from 'react-native'
import { motion } from './tokens'
import { useReduceMotion } from './useReduceMotion'

/** 화면 요소용 강한 ease-out. ease-in은 쓰지 않는다(누른 순간이 늦게 보인다) */
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)
/** 시트가 올라올 때 — iOS 시트처럼 부드럽게 감속. EASE_OUT은 처음 몇십 ms에 거의 다 움직여 올라오는 게 안 보였다 */
export const SHEET_IN = Easing.bezier(0.32, 0.72, 0, 1)
/** 시트가 나갈 때만 가속(화면 밖으로 떨어지는 것) — 이미 누른 뒤라 늦어 보이지 않는다 */
export const SHEET_OUT = Easing.bezier(0.4, 0, 0.9, 0.6)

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

/**
 * 처음 그릴 때 from(px)만큼 밀린 자리에서 제자리로 미끄러진다 — 아래 시트는 +높이, 위에서 내려오는 판은 −높이.
 * 동작 줄이기에서는 바로 제자리
 */
export function useSlideIn(from: number) {
  const reduceMotion = useReduceMotion()
  const [offset] = useState(() => new Animated.Value(reduceMotion ? 0 : from))
  useEffect(() => {
    if (reduceMotion) { offset.setValue(0); return }
    Animated.timing(offset, { toValue: 0, duration: motion.slide.duration, easing: EASE_OUT, useNativeDriver: true }).start()
  }, [offset, reduceMotion])
  return { transform: [{ translateY: offset }] }
}
