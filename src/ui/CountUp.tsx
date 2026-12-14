import { useEffect, useState } from 'react'
import type { Animated } from 'react-native'
import { countUpValue } from './celebrate'
import { Text, type TextProps } from './Text'

/**
 * 0에서 값까지 세는 숫자(PLAN v2.9 9.3). 연출 시계(progress)의 range 구간에서 리스너로 글자만 바꾼다 — 끝에는 정확한 값.
 * play: null이면 숫자를 그리지 않고(동작 줄이기 값이 오기 전), false면 처음부터 값. 보이스오버는 처음부터 최종 값을 읽는다.
 * children은 숫자 뒤에 붙는 단위 글자.
 */
export function CountUp({ value, format, progress, range, play, accessibilityLabel, children, ...rest }: TextProps & {
  value: number
  format: (n: number) => string
  progress: Animated.Value
  range: readonly [number, number]
  play: boolean | null
}) {
  const [counted, setCounted] = useState<number | null>(0)
  useEffect(() => {
    if (play !== true) return
    const id = progress.addListener(({ value: p }) => setCounted(countUpValue(value, true, (p - range[0]) / (range[1] - range[0]))))
    return () => progress.removeListener(id)
  }, [value, play, progress, range])
  const shown = play === true ? counted : countUpValue(value, play, 1)
  return <Text {...rest} accessibilityLabel={accessibilityLabel ?? format(value)}>{shown === null ? '' : format(shown)}{children}</Text>
}
