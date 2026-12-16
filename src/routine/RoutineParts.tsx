import type { ReactNode } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import type { RoutineExercise } from '../core/types'
import { partOf } from '../home/bodyRegions'
import { Badge, Chevron, Icon, PartIcon, Text, useTheme } from '../ui'
import { MIN_TOUCH } from '../ui/theme'

/** 고르는 알약 칩(애슬로직 칩 높이 40 r20 — 운동일·주차). 고르면 accent 면 + accent 글 */
export function ChoiceChip({ label, accessibilityLabel, selected, icon, onPress }: {
  label: string; accessibilityLabel?: string; selected?: boolean; icon?: 'add'; onPress: () => void
}) {
  const t = useTheme()
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: !!selected }} accessibilityLabel={accessibilityLabel ?? label} onPress={onPress}
    style={({ pressed }) => ({
      flexDirection: 'row', alignItems: 'center', gap: t.space[1], minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, paddingHorizontal: t.space[4],
      justifyContent: 'center', borderRadius: t.radius.pill,
      backgroundColor: pressed ? t.colors.overlayPressed : selected ? t.colors.accentMuted : t.colors.fillNeutral,
    })}>
    {icon && <Icon name={icon} size={t.type.footnote} color={t.colors.textSecondary} />}
    <Text variant="footnote" strong numberOfLines={1} tone={selected ? 'accent' : 'primary'}>{label}</Text>
  </Pressable>
}

/** 가로로 흐르는 칩 줄 */
export function ChipRow({ children }: { children: ReactNode }) {
  const t = useTheme()
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
    contentContainerStyle={{ gap: t.space[2] }}>{children}</ScrollView>
}

/** 루틴 종목 처방 칩: 세트·반복 또는 유산소 분 */
export function prescriptionChips(line: RoutineExercise): string[] {
  if (line.cardio) return [`${line.cardio.minutes}분`]
  return [`${line.sets}세트`, line.repMin === line.repMax ? `${line.repMin}회` : `${line.repMin}–${line.repMax}회`]
}

/**
 * 루틴 종목 카드(애슬로직 루틴 상세 — 썸네일 + 이름 + 세트 칩). 썸네일은 동작 그림 대신 부위 미니 그림(동작 그림 보류, 사람 결정 2026-12-16).
 * onPress가 있으면 카드 전체가 버튼, extra는 처방 칩 뒤에 붙는 칩(대체 n개 · 주 부위 선택 필요)
 */
export function ExerciseCard({ line, name, extra = [], onPress }: { line: RoutineExercise; name: string; extra?: string[]; onPress?: () => void }) {
  const t = useTheme()
  const part = line.cardio ? 'cardio' : partOf(line.muscle)
  const chips = [...prescriptionChips(line), ...extra]
  const body = <>
    {part ? <PartIcon part={part} size={t.size.tile.icon} />
      : <View style={{ width: t.size.tile.icon, height: t.size.tile.icon, borderRadius: t.radius.tile, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.bgSurface }}>
        <Icon name="strength" color={t.colors.textSecondary} />
      </View>}
    <View style={{ flex: 1, minWidth: 0, gap: t.space[1.5] }}>
      <Text variant="body" strong numberOfLines={2}>{name}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[1.5] }}>
        {chips.map((chip) => <Badge key={chip} label={chip} />)}
      </View>
    </View>
  </>
  const style = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: t.space[3], padding: t.space[3], borderRadius: t.radius.card }
  if (!onPress) return <View accessible accessibilityLabel={[name, ...chips].join(', ')} style={[style, { backgroundColor: t.colors.bgCard }]}>{body}</View>
  return <Pressable accessibilityRole="button" accessibilityLabel={[name, ...chips].join(', ')} onPress={onPress}
    style={({ pressed }) => [style, { backgroundColor: pressed ? t.colors.fillNeutral : t.colors.bgCard }]}>
    {body}
    <Chevron />
  </Pressable>
}
