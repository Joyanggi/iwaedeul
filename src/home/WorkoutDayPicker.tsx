import type { RoutineDay, RoutineTemplate } from '../core/types'
import { ListRow, PageSheet, Section, Text } from '../ui'

export function WorkoutDayPicker({ routine, currentDayId, recommendedDayId, openDayId, close, select }: {
  routine: RoutineTemplate
  currentDayId: string
  recommendedDayId: string
  openDayId?: string
  close: () => void
  select: (dayId: string) => void
}) {
  function rows(days: RoutineDay[]) {
    return days.map((day, index) => {
      const status = day.id === openDayId ? '진행 중' : day.id === recommendedDayId ? '추천' : undefined
      return <ListRow key={day.id} title={day.name} description={day.subtitle || undefined} value={status} valueTone="accent"
        radio selected={day.id === currentDayId} divider={index < days.length - 1} onPress={() => select(day.id)} />
    })
  }

  return <PageSheet title="오늘 할 운동 선택" close={close}>
    <Text tone="secondary">{routine.name}</Text>
    <Section title="운동일">{rows(routine.days)}</Section>
    {routine.fallbackDays.length > 0 && <Section title="짧은 운동일">{rows(routine.fallbackDays)}</Section>}
  </PageSheet>
}
