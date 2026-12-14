import { View } from 'react-native'
import { weekStreak, workoutFootprint } from '../core/consistency'
import type { Session } from '../core/types'
import { Badge, Text, useTheme } from '../ui'

const WEEKS = 26
const LABEL_WIDTH = 18

/** 최근 6개월 운동 발자취(열 = 주, 행 = 월~일). 운동한 날이 진할수록 많이 한 날이다 */
export function Footprint({ sessions, today }: { sessions: Session[]; today: string }) {
  const t = useTheme()
  // 26주를 한 줄에 넣으려고 칸 사이는 가장 작은 여백만 둔다
  const cellGap = t.space[0.5]
  const grid = workoutFootprint(sessions, today, WEEKS)
  const days = grid.flat().filter((day) => day.count > 0).length
  const activeWeeks = grid.filter((week) => week.some((day) => day.count > 0)).length
  const streak = weekStreak(sessions, today)
  const fill = (count: number, future: boolean) => future ? 'transparent'
    : count === 0 ? t.colors.fillNeutral : t.colors.accent.fill
  return <View style={{ gap: t.space[3] }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space[2] }}>
      <View style={{ flex: 1, gap: t.space[1] }}>
        <Text variant="title3" strong accessibilityRole="header">운동 발자취</Text>
        <Text variant="footnote" tone="secondary" numeric>최근 6개월 · 운동한 날 {days}일 · {activeWeeks}/{WEEKS}주</Text>
      </View>
      {streak >= 2 && <Badge label={`${streak}주 연속`} tone="streak" icon="flame" />}
    </View>
    <View accessible accessibilityLabel={`최근 6개월 동안 ${days}일 운동했어요. ${WEEKS}주 중 ${activeWeeks}주에 운동했어요.`}>
      <View style={{ flexDirection: 'row', gap: cellGap, marginBottom: t.space[1], paddingLeft: LABEL_WIDTH }}>
        {grid.map((week) => {
          // 1일이 든 주에만 달 이름을 적는다
          const first = week.find((day) => day.date.endsWith('-01'))
          return <View key={week[0].date} style={{ flex: 1, overflow: 'visible' }}>
            {first && <Text variant="caption2" tone="secondary" numberOfLines={1} style={{ width: t.space[10] }}>{Number(first.date.slice(5, 7))}월</Text>}
          </View>
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: cellGap }}>
        {/* 월·수·금만 적어 칸을 가리지 않는다 */}
        <View style={{ width: LABEL_WIDTH - cellGap, gap: cellGap }}>
          {['월', '', '수', '', '금', '', ''].map((label, index) => <View key={index} style={{ flex: 1, justifyContent: 'center' }}>
            <Text variant="caption2" tone="secondary">{label}</Text>
          </View>)}
        </View>
        {grid.map((week) => <View key={week[0].date} style={{ flex: 1, gap: cellGap }}>
          {week.map((day) => <View key={day.date} style={{ aspectRatio: 1, borderRadius: t.radius.inner / 2,
            backgroundColor: fill(day.count, day.future), opacity: day.count === 1 ? 0.6 : 1 }} />)}
        </View>)}
      </View>
    </View>
    <Text variant="caption1" tone="secondary">한 주에 한 번이라도 운동하면 연속이 이어져요. 이번 주는 아직 기회가 남아 있어 끊기지 않아요.</Text>
  </View>
}
