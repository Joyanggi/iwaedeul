import { Pressable, View } from 'react-native'
import type { SetRecord } from '../core/types'
import { formatWeight, stepDown, stepUp, type WeightScale } from '../core/weightScale'
import { Button, Icon, SwipeToDelete, Text, useTheme } from '../ui'
import { NumberField } from '../ui/Fields'
import { MIN_TOUCH } from '../ui/theme'

export function SetInputs({ set, label, scale, patch, follow, toggle, remove, guide, rir, active, previous }: {
  set: SetRecord
  label: string
  scale: WeightScale
  patch: (patch: Partial<SetRecord>) => void
  /** 무게·반복수를 from→to로 고칠 때 뒤에 남은 같은 값 세트도 함께(운동 중에만) */
  follow?: (field: 'weight' | 'reps', from: number, to: number) => void
  toggle: () => void
  remove?: () => void
  guide?: () => void
  rir?: boolean
  active?: boolean
  /** 지난 운동의 같은 번째 세트 — 세트 줄에 바로 보여 주고, 누르면 그 값으로 채운다 */
  previous?: { weight: number; reps: number }
}) {
  const t = useTheme()
  const showRir = rir && !set.warmup
  const stepper = (field: 'weight' | 'reps') => {
    const weight = field === 'weight'
    const name = weight ? '무게' : '반복수'
    const value = weight ? set.weight : set.reps
    const step = (dir: 1 | -1) => {
      const next = weight ? Math.max(0, dir > 0 ? stepUp(set.weight, scale) : stepDown(set.weight, scale)) : Math.max(0, set.reps + dir)
      if (follow) follow(field, value, next)
      else patch(weight ? { weight: next } : { reps: next })
    }
    const side = (dir: 1 | -1) => <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${name} ${dir > 0 ? '올리기' : '줄이기'}`}
      hitSlop={5} onPress={() => step(dir)} style={({ pressed }) => ({
        width: 34, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.page,
        backgroundColor: pressed ? t.colors.overlayPressed : 'transparent',
      })}>
      <Icon name={dir > 0 ? 'add' : 'remove'} color={t.colors.textAccent} />
    </Pressable>
    return <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', borderRadius: t.radius.page, backgroundColor: t.colors.fillNeutral }}>
      {side(-1)}
      <View style={{ flex: 1, minWidth: 0, alignItems: 'center' }}>
        <NumberField label={`${label} ${name}${weight ? '(kg)' : ''}`} value={value} whole={!weight} onChange={(n) => patch(weight ? { weight: n } : { reps: n })}
          onCommit={follow && ((from, to) => follow(field, from, to))}
          style={{ minWidth: 0, width: '100%', minHeight: 0, paddingHorizontal: 0, paddingVertical: 0, borderWidth: 0, backgroundColor: 'transparent', fontSize: t.type.body, fontWeight: t.weight.bold }} />
        <Text variant="caption2" tone="secondary">{weight ? 'kg' : '회'}</Text>
      </View>
      {side(1)}
    </View>
  }

  const row = <View style={{ gap: t.space[1], padding: t.space[2], borderRadius: t.radius.container, borderWidth: 1.5,
    borderColor: active ? t.colors.accent : 'transparent', backgroundColor: set.done ? t.colors.accentMuted : t.colors.bgSurface }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], minHeight: 28 }}>
      <Text variant="footnote" strong tone={active || set.done ? 'accent' : 'secondary'} style={{ paddingHorizontal: t.space[1] }}>{label}</Text>
      <View style={{ flex: 1, minWidth: 0, flexDirection: 'row' }}>
        {previous && <Pressable accessibilityRole="button" disabled={set.done}
          accessibilityLabel={`지난번 ${formatWeight(previous.weight)}킬로그램 ${previous.reps}회${set.done ? '' : ', 이 값으로 채우기'}`}
          hitSlop={{ top: 8, bottom: 8 }} onPress={() => patch({ weight: previous.weight, reps: previous.reps })}
          style={({ pressed }) => ({ paddingHorizontal: t.space[2], paddingVertical: t.space[0.5], borderRadius: t.radius.page,
            backgroundColor: pressed ? t.colors.overlayPressed : 'transparent' })}>
          <Text variant="caption1" tone="secondary" numeric numberOfLines={1}>지난번 {formatWeight(previous.weight)}kg × {previous.reps}</Text>
        </Pressable>}
      </View>
      {showRir && <>
        <Text variant="caption1" tone="secondary">RIR</Text>
        <View style={{ width: 56 }}><NumberField label={`${label} 남은 반복수`} value={set.rir ?? 0} blank={set.rir === undefined} whole
          style={{ minWidth: 0, paddingHorizontal: 0, borderRadius: t.radius.page }} onChange={(value) => patch({ rir: Math.min(value, 10) })} /></View>
      </>}
      {guide && <Button title={`${label} 템포 가이드`} icon="tempo" iconOnly variant="plain" onPress={guide} />}
    </View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
      {stepper('weight')}
      {stepper('reps')}
      <Pressable accessibilityRole="checkbox" accessibilityLabel={`${label} 완료`} accessibilityState={{ checked: set.done }} onPress={toggle}
        style={({ pressed }) => ({
          minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.page,
          backgroundColor: pressed ? t.colors.overlayPressed : set.done ? t.colors.accent : t.colors.fillNeutral,
        })}>
        <Icon name={set.done ? 'done' : 'circle'} color={set.done ? t.colors.onAccent : t.colors.textAccent} />
      </Pressable>
    </View>
  </View>

  return <SwipeToDelete enabled={!!remove} label={`${label} 삭제`} onDelete={() => remove?.()}>{row}</SwipeToDelete>
}
