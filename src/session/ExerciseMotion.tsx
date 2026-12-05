import { useEffect, useState } from 'react'
import { Animated, View, useWindowDimensions } from 'react-native'
import { MuscleTargetsFigure } from '../home/MuscleVolumeMap'
import { Button, Icon, Segmented, Text, useTheme } from '../ui'
import { useReduceMotion } from '../ui/useReduceMotion'
import type { ExerciseMotionFrames } from './exerciseMotionAssets'

export function ExerciseMotion({ motion, machineExample = false }: { motion: ExerciseMotionFrames; machineExample?: boolean }) {
  const t = useTheme()
  const { width } = useWindowDimensions()
  const reduced = useReduceMotion()
  const [phase, setPhase] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [transition] = useState(() => new Animated.Value(0))
  const startOpacity = transition.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })

  useEffect(() => {
    if (!playing || reduced) return
    const timer = setInterval(() => setPhase((previous) => 1 - previous), 1250)
    return () => clearInterval(timer)
  }, [playing, reduced])

  useEffect(() => {
    if (reduced) {
      transition.setValue(phase)
      return
    }
    const animation = Animated.timing(transition, { toValue: phase, duration: 150, useNativeDriver: true })
    animation.start()
    return () => animation.stop()
  }, [phase, reduced, transition])

  const wide = width >= 395
  const layer = { width: '100%' as const, height: '100%' as const, position: 'absolute' as const, top: 0, left: 0 }
  return <View style={{ gap: t.space[2] }}>
    <View style={{ gap: t.space[2], flexDirection: wide ? 'row' : 'column' }}>
      <View accessible accessibilityLabel={phase === 0 ? '시작 자세 이미지' : '끝 자세 이미지'}
        accessibilityElementsHidden={playing && !reduced} importantForAccessibility={playing && !reduced ? 'no-hide-descendants' : 'auto'}
        style={{ height: width < 360 ? 176 : 208, flex: wide ? 1 : undefined, minWidth: 0,
          borderRadius: t.radius.element, overflow: 'hidden', backgroundColor: '#101216' }}>
        <Animated.Image accessible={false} source={motion.start} resizeMode="contain" style={[layer, { opacity: startOpacity }]} />
        <Animated.Image accessible={false} source={motion.end} resizeMode="contain" style={[layer, { opacity: transition }]} />
      </View>
      {wide && <View style={{ justifyContent: 'center' }}><MuscleTargetsFigure names={motion.muscles} compact /></View>}
    </View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Segmented label="자세 단계" values={['시작 자세', '끝 자세']} selectedIndex={phase} onChange={(index) => {
          setPlaying(false)
          setPhase(index)
        }} />
      </View>
      {!reduced && <Button title={playing ? '자세 재생 멈춤' : '자세 반복 보기'} icon={playing ? 'pause' : 'play'} iconOnly
        variant="secondary" onPress={() => setPlaying(!playing)} />}
    </View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
      <Icon name="circle" color={t.colors.error.text} size={t.type.footnote} />
      <Text variant="footnote" strong style={{ flex: 1, minWidth: 0 }}>주로 쓰는 부위 · {motion.muscles.join(', ')}</Text>
      {!wide && <MuscleTargetsFigure names={motion.muscles} compact />}
    </View>
    {machineExample && <Text variant="caption1" tone="secondary">같은 유형의 기구로 시범을 보여줘요.</Text>}
  </View>
}
