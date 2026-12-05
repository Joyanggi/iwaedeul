import { useIsFocused } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { Button, Text, useTheme } from '../ui'
import { useReduceMotion } from '../ui/useReduceMotion'

import { NativeFormDemo as Demo } from '../ui/NativeFormDemo'


export function ExerciseMotion({ motion, autoPlay = false, cue }: {
  motion: { movement: string; muscle: string }; autoPlay?: boolean; cue?: string
}) {
  const t = useTheme()
  const focused = useIsFocused()
  const reduced = useReduceMotion()
  const [override, setOverride] = useState<boolean>()
  const playing = override ?? (autoPlay && !reduced)
  if (!Demo) return null
  return <View style={{ gap: t.space[2] }}>
    <View style={{ backgroundColor: t.colors.fillNeutral, overflow: 'hidden', borderRadius: t.radius.element }}>
      <Demo movement={motion.movement} playing={playing && focused} style={{ height: 206 }} accessible
        accessibilityLabel={`운동 자세 시범. 강조 부위 ${motion.muscle}`} />
      <View style={{ position: 'absolute', right: t.space[1], bottom: t.space[1] }}>
        <Button title={playing ? '시범 일시 정지' : '시범 재생'} icon={playing ? 'pause' : 'play'} iconOnly variant="secondary"
          onPress={() => setOverride(!playing)} />
      </View>
    </View>
    <Text variant="footnote" tone="secondary">자극 부위 · {motion.muscle}</Text>
    {!!cue && <Text tone="secondary">{cue}</Text>}
  </View>
}
