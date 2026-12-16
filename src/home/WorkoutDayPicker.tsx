import { FREE_DAY, FREE_DAY_ID } from '../core/freeWorkout'
import { isWeeklyRoutine, weekNumbers } from '../core/weekly'
import type { RoutineDay, RoutineTemplate } from '../core/types'
import { Collapsible, ListRow, PageSheet, Section, Text } from '../ui'

export function WorkoutDayPicker({ routine, currentDayId, recommendedDayId, openDayId, programDone, close, select }: {
  routine: RoutineTemplate
  currentDayId: string
  recommendedDayId: string
  openDayId?: string
  /** WK1. 주차형을 끝까지 마친 상태 — 추천 표시가 없고 첫 Section은 1주차다 */
  programDone?: boolean
  close: () => void
  select: (dayId: string) => void
}) {
  function rows(days: RoutineDay[]) {
    return days.map((day, index) => {
      const status = day.id === openDayId ? '진행 중' : day.id === recommendedDayId && !programDone ? '추천' : undefined
      return <ListRow key={day.id} title={day.name} description={day.subtitle || undefined} value={status} valueTone="accent"
        radio selected={day.id === currentDayId} divider={index < days.length - 1} onPress={() => select(day.id)} />
    })
  }

  const weeks = weekNumbers(routine)
  // 주차형: 지금 차례의 주차를 먼저 두고 나머지는 접는다 (7주 × 6일 = 42행이 한 번에 나오지 않게)
  const nowWeek = programDone ? weeks[0] : routine.days.find((d) => d.id === recommendedDayId)?.week ?? weeks[0]
  const others = weeks.filter((w) => w !== nowWeek)

  return <PageSheet compact title="오늘 할 운동 선택" close={close}>
    <Text tone="secondary">{routine.name}</Text>
    {isWeeklyRoutine(routine) ? <>
      <Section title={programDone ? `${nowWeek}주차` : `${nowWeek}주차 · 지금 차례`}>{rows(routine.days.filter((d) => d.week === nowWeek))}</Section>
      {others.length > 0 && <Collapsible title="다른 주차">
        {others.map((w) => <Section key={w} title={`${w}주차`}>{rows(routine.days.filter((d) => d.week === w))}</Section>)}
      </Collapsible>}
    </> : <Section title="운동일">{rows(routine.days)}</Section>}
    {routine.fallbackDays.length > 0 && <Section title="짧은 운동일">{rows(routine.fallbackDays)}</Section>}
    {/* 자유 운동(#155 B): 맨 아래 한 줄. 고르면 오늘 카드가 "자유 운동"이 되고 같은 "운동 시작"으로 시작한다(AA1) */}
    <Section title="루틴 없이">
      <ListRow title={FREE_DAY.name} description={FREE_DAY.subtitle} radio selected={currentDayId === FREE_DAY_ID}
        value={openDayId === FREE_DAY_ID ? '진행 중' : undefined} valueTone="accent" divider={false} onPress={() => select(FREE_DAY_ID)} />
    </Section>
  </PageSheet>
}
