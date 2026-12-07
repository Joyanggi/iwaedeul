import { useState } from 'react'
import { Pressable, View } from 'react-native'
import type { SetRecord } from '../core/types'
import { stepDown, stepUp, type WeightScale } from '../core/weightScale'
import { Button, Icon, Text, useTheme } from '../ui'
import { NumberField } from '../ui/Fields'
import { MIN_TOUCH } from '../ui/theme'

export function SetInputs({ set, label, scale, patch, toggle, remove, guide, rir, active }: {
  set: SetRecord
  label: string
  scale: WeightScale
  patch: (patch: Partial<SetRecord>) => void
  toggle: () => void
  remove?: () => void
  guide?: () => void
  rir?: boolean
  active?: boolean
}) {
  const t = useTheme()
  const [expanded, setExpanded] = useState<boolean | null>(null)
  const showTools = expanded ?? !!active
  const showRir = rir && !set.warmup
  const digits = { minWidth: 0, width: '100%' as const, paddingHorizontal: t.space[1], fontSize: t.type.title3, fontWeight: t.weight.bold, borderRadius: t.radius.page }
  return <View style={{
    borderRadius: t.radius.container, padding: t.space[2],
    backgroundColor: set.done ? t.colors.accentMuted : t.colors.bgSurface,
    borderWidth: 1.5, borderColor: active ? t.colors.accent : 'transparent',
  }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
      <View style={{ flex: 1, minWidth: 0, gap: t.space[1] }}>
        <Text variant="footnote" strong tone={active || set.done ? 'accent' : 'secondary'} style={{ paddingHorizontal: t.space[1] }}>{label}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
          <View style={{ flex: 1 }}><NumberField label={`${label} 무게(kg)`} value={set.weight} style={digits} onChange={(weight) => patch({ weight })} /></View>
          <Text variant="caption1" tone="secondary">kg</Text>
          <View style={{ flex: 1 }}><NumberField label={`${label} 반복수`} value={set.reps} whole style={digits} onChange={(reps) => patch({ reps })} /></View>
          <Text variant="caption1" tone="secondary">회</Text>
          {showRir && <>
            <View style={{ flex: 1 }}><NumberField label={`${label} 남은 반복수`} value={set.rir ?? 0} blank={set.rir === undefined}
              whole style={digits} onChange={(value) => patch({ rir: Math.min(value, 10) })} /></View>
            <Text variant="caption1" tone="secondary">RIR</Text>
          </>}
        </View>
      </View>
      <Button title={`${label} 세트 도구 ${showTools ? '닫기' : '열기'}`} icon="more" iconOnly variant="plain" onPress={() => setExpanded(!showTools)} />
      <Pressable accessibilityRole="checkbox" accessibilityLabel={`${label} 완료`} accessibilityState={{ checked: set.done }} onPress={toggle}
        style={({ pressed }) => ({
          minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.page,
          backgroundColor: pressed ? t.colors.overlayPressed : set.done ? t.colors.accent : t.colors.fillNeutral,
        })}>
        <Icon name={set.done ? 'done' : 'circle'} color={set.done ? t.colors.onAccent : t.colors.textAccent} />
      </Pressable>
    </View>
    {showTools && <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
      <Button title={`${label} 무게 줄이기`} icon="remove" iconOnly variant="plain" onPress={() => patch({ weight: stepDown(set.weight, scale) })} />
      <Button title={`${label} 무게 올리기`} icon="add" iconOnly variant="plain" onPress={() => patch({ weight: stepUp(set.weight, scale) })} />
      {guide && <Button title={`${label} 템포 가이드`} icon="timer" iconOnly variant="plain" onPress={guide} />}
      {remove && <Button title={`${label} 삭제`} icon="trash" iconOnly variant="destructive" onPress={remove} />}
    </View>}
  </View>
}
