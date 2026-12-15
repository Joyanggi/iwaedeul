import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import type { SetRecord } from '../core/types'
import { formatWeight } from '../core/weightScale'
import { Icon, SwipeToDelete, Text, useTheme } from '../ui'
import { MIN_TOUCH } from '../ui/theme'
import type { PadField } from './Keypad'

/**
 * 세트 줄(애슬로직 실측 — docs/ATHLOGIC-SPEC.md 2절 "운동 중"): 번호 원 36 · 무게 칸 40 r12 + kg · 횟수 칸 + 회 · ✓ 원 44.
 * 칸을 누르면 앱 키패드가 열리고(onFocus), 열린 칸은 강조 테두리. 끝낸 줄은 파란 면(accent.soft) + 파란 번호 원 + 파란 숫자.
 * 손대지 않은 미리 채운 값은 흐리게(textSecondary) — 보이스오버는 "미리 채운 값"을 이름에 붙인다.
 * RIR은 번호 원 오른쪽 위 작은 주황 배지. view = 끝난 기록 읽기(누를 수 없고 줄 하나로 읽는다)
 */
export function SetInputs({ set, label, ordinal, mode, focused, onFocus, toggle, remove, touched, below }: {
  set: SetRecord
  /** 보이스오버 이름 — "세트 3"·"워밍업 1" */
  label: string
  ordinal: number
  mode: 'row' | 'view'
  /** 키패드가 열린 칸 */
  focused?: PadField | null
  onFocus?: (field: PadField) => void
  toggle: () => void
  remove?: () => void
  /** 손댄 칸(미리 채운 값이 아닌 칸) */
  touched?: { weight: boolean; reps: boolean }
  /** 줄 아래에 붙는 것 — 이 세트가 깬 새 기록 칩 */
  below?: ReactNode
}) {
  const t = useTheme()
  const view = mode === 'view'
  const done = set.done
  const faint = (field: PadField) => !done && !touched?.[field]
  const ink = done ? t.colors.accent.text : t.colors.textPrimary
  const cell = (field: PadField) => {
    const weight = field === 'weight'
    const value = weight ? formatWeight(set.weight) : String(set.reps)
    const dim = faint(field) || (view && !done)
    const open = focused === field
    return <View key={field} style={{ flex: weight ? 1.4 : 1, flexDirection: 'row', alignItems: 'center', gap: t.space[1.5] }}>
      <Pressable accessibilityRole="button" disabled={view} accessibilityLabel={[`${label} ${weight ? '무게' : '횟수'}`, `${value}${weight ? '킬로그램' : '회'}`, faint(field) && '미리 채운 값'].filter(Boolean).join(', ')}
        onPress={() => onFocus?.(field)}
        style={{ flex: 1, minHeight: t.size.setField.height, borderRadius: t.size.setField.radius, alignItems: 'center', justifyContent: 'center',
          backgroundColor: done ? 'transparent' : t.colors.bgSurface, borderWidth: 1.5, borderColor: open ? t.colors.accent.fill : 'transparent' }}>
        <Text variant="title3" numeric style={{ color: dim ? t.colors.textSecondary : ink }}>{value}</Text>
      </Pressable>
      <Text variant="footnote" tone="secondary">{weight ? 'kg' : '회'}</Text>
    </View>
  }
  const number = <View style={{ width: t.size.setNumber, height: t.size.setNumber }}>
    <View style={{ width: t.size.setNumber, height: t.size.setNumber, borderRadius: t.radius.pill, alignItems: 'center', justifyContent: 'center',
      backgroundColor: done ? t.colors.accent.fill : t.colors.fillNeutral }}>
      <Text variant="subhead" strong numeric style={{ color: done ? t.colors.onAccent : t.colors.textPrimary }}>{set.warmup ? 'W' : ordinal}</Text>
    </View>
    {set.rir !== undefined && !set.warmup && <View style={{ position: 'absolute', top: -t.space[1], right: -t.space[1], minWidth: t.space[4], height: t.space[4], paddingHorizontal: t.space[0.5],
      borderRadius: t.radius.pill, backgroundColor: t.colors.streak.fill, alignItems: 'center', justifyContent: 'center' }}>
      <Text variant="caption2" strong numeric style={{ color: t.colors.onAccent }}>{set.rir}</Text>
    </View>}
  </View>
  const mark = view
    ? <View style={{ width: MIN_TOUCH, alignItems: 'center' }}>{done && <Icon name="done" color={t.colors.accent.text} />}</View>
    : <Pressable accessibilityRole="checkbox" accessibilityLabel={`${label} 완료`} accessibilityState={{ checked: done }} onPress={toggle}
      style={({ pressed }) => ({ width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: t.radius.pill, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1,
        backgroundColor: done ? t.colors.accent.fill : 'transparent', borderWidth: done ? 0 : 1.5, borderColor: t.colors.borderEmphasized })}>
      <Icon name="done" color={done ? t.colors.onAccent : t.colors.textSecondary} />
    </Pressable>
  const spoken = view ? [label, `${set.weight > 0 ? `${formatWeight(set.weight)}킬로그램 ` : ''}${set.reps}회`,
    set.rir !== undefined && !set.warmup && `힘 ${set.rir}회 남김`, done ? '끝냄' : '안 함'].filter(Boolean).join(', ') : undefined
  const row = <View accessible={view} accessibilityLabel={spoken}
    style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingVertical: t.space[2], paddingHorizontal: t.space[2], borderRadius: t.radius.tile,
      backgroundColor: done ? t.colors.accent.soft : 'transparent' }}>
    {number}
    {cell('weight')}
    {cell('reps')}
    {mark}
  </View>
  return <>
    <SwipeToDelete enabled={!!remove} label={`${label} 삭제`} onDelete={() => remove?.()}>{row}</SwipeToDelete>
    {below && <View style={{ paddingLeft: t.size.setNumber + t.space[4] }}>{below}</View>}
  </>
}
