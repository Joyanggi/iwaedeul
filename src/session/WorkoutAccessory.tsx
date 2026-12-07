import { useRouter } from 'expo-router'
import { NativeTabs } from 'expo-router/native-tabs'
import { useMemo } from 'react'
import { Pressable, View } from 'react-native'
import { mmss } from '../core/dates'
import { nextSetOf } from '../core/focusNavigation'
import { buildRoutineBundle, exerciseLabel } from '../core/readModel'
import { parseRecordKey, type Session } from '../core/types'
import { formatWeight } from '../core/weightScale'
import { useRecords } from '../state/store'
import { Icon, Text, useTheme } from '../ui'
import { restFor, useRestCountdown } from './rest'

/** 다른 탭에 있어도 탭 바 위(iOS 26 하단 액세서리)에 진행 중 운동을 띄운다: 휴식 중이면 남은 시간, 아니면 다음 세트 */
export function WorkoutAccessory({ session }: { session: Session }) {
  const t = useTheme()
  const router = useRouter()
  const { tables } = useRecords()
  const placement = NativeTabs.BottomAccessory.usePlacement()
  const rest = tables ? restFor(tables.settings) : null
  const remaining = useRestCountdown(rest?.sessionId === session.id ? rest : null)
  const routine = tables?.routines.find((r) => r.id === session.routineId)
  // 휴식 중에는 0.25초마다 다시 그리므로 종목 목록은 기록이 바뀔 때만 새로 만든다
  const catalog = useMemo(() => routine && tables ? buildRoutineBundle(routine, tables.exercises).catalog : new Map(tables?.exercises.map((e) => [e.id, e])), [routine, tables])
  const next = nextSetOf(session.entries)
  const name = next && exerciseLabel(catalog, parseRecordKey(next.recordKey).exerciseId)
  const nextText = !next ? '모든 세트 완료 · 운동 화면에서 마치기'
    : next.cardio ? `${name} · 유산소 ${next.cardio.minutes}분`
    : `${name} · ${next.set.warmup ? '워밍업' : '세트'} ${next.ordinal} · ${formatWeight(next.set.weight)}kg × ${next.set.reps}회`
  // 휴식이 끝나면(0초) 휴식 표시를 거두고 다음 세트로 돌아간다
  const resting = !!remaining
  const title = remaining ? `휴식 ${mmss(remaining)}` : '운동 중'
  const inline = placement === 'inline'
  return <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${resting ? '다음 ' : ''}${nextText}, 운동 화면 열기`}
    onPress={() => router.push('/workout')}
    style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingHorizontal: t.space[4],
      borderRadius: t.radius.page, backgroundColor: t.colors.accessoryTint }}>
    <Icon name={resting ? 'timer' : 'strength'} color={t.colors.textAccent} />
    {inline
      ? <Text variant="footnote" strong numeric numberOfLines={1} style={{ flex: 1 }}>{resting ? title : nextText}</Text>
      : <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="footnote" strong numeric tone={resting ? 'accent' : 'primary'} numberOfLines={1}>{title}</Text>
        <Text variant="caption1" tone="secondary" numeric numberOfLines={1}>{resting && next ? `다음 · ${nextText}` : nextText}</Text>
      </View>}
  </Pressable>
}
