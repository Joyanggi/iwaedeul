import { useIsFocused } from '@react-navigation/native'
import { useEffect, useState } from 'react'
import { Image, View, useWindowDimensions } from 'react-native'
import { MuscleTargetsFigure } from '../home/MuscleVolumeMap'
import { Button, Text, useTheme } from '../ui'
import { useReduceMotion } from '../ui/useReduceMotion'
import type { ExerciseMotionFrames } from './exerciseMotionAssets'

const frameCount = 32
const columns = 8
const frameMs = 85

export function ExerciseMotion({ motion, machineExample = false, autoPlay = false, cue }: {
  motion: ExerciseMotionFrames
  machineExample?: boolean
  autoPlay?: boolean
  cue?: string
}) {
  const t = useTheme()
  const { width, fontScale } = useWindowDimensions()
  const reduced = useReduceMotion()
  const focused = useIsFocused()
  const [frame, setFrame] = useState(0)
  const [playing, setPlaying] = useState(autoPlay && Boolean(motion.clip))
  const animated = Boolean(motion.clip && playing && !reduced && focused)
  const size = width < 365 ? 138 : 166

  useEffect(() => {
    if (!animated) return
    const timer = setInterval(() => setFrame((value) => (value + 1) % frameCount), frameMs)
    return () => clearInterval(timer)
  }, [animated])

  const visibleFrame = reduced ? 0 : frame
  return <View style={{ gap: t.space[2] }}>
    <View style={{ gap: t.space[3], flexDirection: fontScale > 1.25 ? 'column' : 'row', alignItems: 'center' }}>
      <View accessible accessibilityLabel={motion.clip ? '동작 시범' : '자세 이미지'}
        style={{ width: size, height: size, borderRadius: t.radius.element, overflow: 'hidden', backgroundColor: t.colors.fillNeutral }}>
        {motion.clip ? <Image source={motion.clip.sheet} accessible={false} resizeMode="stretch" style={{
          position: 'absolute', width: size * columns, height: size * (frameCount / columns),
          left: -(visibleFrame % columns) * size, top: -Math.floor(visibleFrame / columns) * size,
        }} /> : <Image source={motion.start} accessible={false} resizeMode="contain" style={{ width: size, height: size }} />}
      </View>
      <View style={{ flex: fontScale > 1.25 ? undefined : 1, minWidth: 0, gap: t.space[2] }}>
        {motion.muscles.length > 0 && <>
          <MuscleTargetsFigure names={motion.muscles} />
          <Text variant="footnote" strong>주로 쓰는 부위</Text>
          <Text variant="footnote" tone="secondary">{motion.muscles.join(' · ')}</Text>
        </>}
        {!!motion.clip && !reduced && <Button title={playing ? '시범 일시 정지' : '시범 재생'} icon={playing ? 'pause' : 'play'}
          iconOnly={fontScale <= 1.25} variant="secondary" onPress={() => setPlaying(!playing)} />}
      </View>
    </View>
    {cue && <Text tone="secondary">{cue}</Text>}
    {machineExample && <Text variant="caption1" tone="secondary">같은 유형의 기구로 시범을 보여줘요.</Text>}
  </View>
}
