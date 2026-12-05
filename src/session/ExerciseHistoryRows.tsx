import { View } from 'react-native'
import { cardioText } from '../core/cardio'
import { calendarDayLabel } from '../core/dates'
import type { HistoryPoint } from '../core/history'
import { formatWeight } from '../core/weightScale'
import { ListRow, Text, useTheme } from '../ui'

export function ExerciseHistoryRows({ records }: { records: HistoryPoint[] }) {
  const t = useTheme()
  if (!records.length) return <Text tone="secondary" style={{ padding: t.space[4] }}>완료한 기록이 없어요.</Text>
  return <View>
    {records.map((record, index) => <ListRow key={record.sessionId} title={calendarDayLabel(record.date)}
      description={record.cardio ? cardioText(record.cardio) : record.sets.map((set) => `${formatWeight(set.weight)} × ${set.reps}회`).join(' / ')}
      value={index === 0 ? '가장 최근' : undefined} valueTone="accent" divider={index < records.length - 1} />)}
  </View>
}
