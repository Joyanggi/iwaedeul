import { View } from 'react-native'
import type { SetRecord } from '../core/types'
import { stepDown, stepUp, type WeightScale } from '../core/weightScale'
import { Button, Text, useTheme } from '../ui'
import { NumberField } from '../ui/Fields'

export function SetInputs({ set, label, scale, patch, toggle, remove, guide, rir }: {
  set: SetRecord
  label: string
  scale: WeightScale
  patch: (patch: Partial<SetRecord>) => void
  toggle: () => void
  remove?: () => void
  guide?: () => void
  rir?: boolean
}) {
  const t = useTheme()
  return <View style={{ padding: t.space[2], gap: t.space[2], borderRadius: t.radius.element, backgroundColor: set.done && !set.warmup ? t.colors.success.muted : t.colors.bgSurface }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: t.space[1] }}>
      <Text strong variant="footnote">{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
        <NumberField label={`${label} 무게`} value={set.weight} onChange={(weight) => patch({ weight })} /><Text variant="footnote">kg</Text>
        <NumberField label={`${label} 반복수`} value={set.reps} whole onChange={(reps) => patch({ reps })} /><Text variant="footnote">회</Text>
      </View>
      <Button title={set.done ? '완료 ✓' : '체크'} variant={set.done ? 'secondary' : 'primary'} onPress={toggle} />
    </View>
    <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: t.space[1] }}>
      <Button title="− 무게" variant="plain" onPress={() => patch({ weight: stepDown(set.weight, scale) })} />
      <Button title="+ 무게" variant="plain" onPress={() => patch({ weight: stepUp(set.weight, scale) })} />
      {rir && !set.warmup && <>
        <Text variant="footnote">RIR</Text>
        <NumberField label={`${label} 남은 반복수`} value={set.rir ?? 0} blank={set.rir === undefined} whole onChange={(value) => patch({ rir: Math.min(value, 10) })} />
      </>}
      {guide && <Button title="템포" variant="plain" onPress={guide} />}
      {remove && <Button title="삭제" variant="plain" onPress={remove} />}
    </View>
  </View>
}
