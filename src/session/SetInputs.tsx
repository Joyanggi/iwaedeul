import { View } from 'react-native'
import type { SetRecord } from '../core/types'
import { stepDown, stepUp, type WeightScale } from '../core/weightScale'
import { Button, ListRow, Text, useTheme } from '../ui'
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
  return <View style={{ gap: t.space[1], borderRadius: t.radius.element, backgroundColor: t.colors.bgSurface }}>
    <ListRow title={label} checked={set.done} onPress={toggle} divider={false} />
    <View style={{ paddingHorizontal: t.space[3], paddingBottom: t.space[2], gap: t.space[1] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: t.space[2] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
          <NumberField label={`${label} 무게`} value={set.weight} onChange={(weight) => patch({ weight })} />
          <Text variant="footnote" tone="secondary">kg</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
          <NumberField label={`${label} 반복수`} value={set.reps} whole onChange={(reps) => patch({ reps })} />
          <Text variant="footnote" tone="secondary">회</Text>
        </View>
        {rir && !set.warmup && <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
          <NumberField label={`${label} 남은 반복수`} value={set.rir ?? 0} blank={set.rir === undefined} whole onChange={(value) => patch({ rir: Math.min(value, 10) })} />
          <Text variant="footnote" tone="secondary">RIR</Text>
        </View>}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
        <Button title={`${label} 무게 줄이기`} icon="remove" iconOnly variant="plain" onPress={() => patch({ weight: stepDown(set.weight, scale) })} />
        <Button title={`${label} 무게 올리기`} icon="add" iconOnly variant="plain" onPress={() => patch({ weight: stepUp(set.weight, scale) })} />
        {guide && <Button title={`${label} 템포 가이드`} icon="timer" iconOnly variant="plain" onPress={guide} />}
        {remove && <Button title={`${label} 삭제`} icon="trash" iconOnly variant="destructive" onPress={remove} />}
      </View>
    </View>
  </View>
}
