import { View } from 'react-native'
import type { FootprintDay } from '../core/consistency'
import { Badge, Text, useTheme } from '../ui'

export const FOOTPRINT_WEEKS = 26
const LABEL_WIDTH = 18

/** 최근 6개월 발자취(열 = 주, 행 = 월~일). 운동·식단(#162 분석 › 습관)이 같이 쓴다 — did는 "운동한"·"식단을 기록한". 진할수록 많이 한 날이다 */
export function Footprint({ title, did, grid, streak = 0 }: { title: string; did: string; grid: FootprintDay[][]; streak?: number }) {
  const t = useTheme()
  // 26주를 한 줄에 넣으려고 칸 사이는 가장 작은 여백만 둔다
  const cellGap = t.space[0.5]
  const days = grid.flat().filter((day) => day.count > 0).length
  const activeWeeks = grid.filter((week) => week.some((day) => day.count > 0)).length
  const fill = (count: number, future: boolean) => future ? 'transparent'
    : count === 0 ? t.colors.fillNeutral : t.colors.accent.fill
  return <View style={{ gap: t.space[3] }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space[2] }}>
      <View style={{ flex: 1, gap: t.space[1] }}>
        <Text variant="title3" strong accessibilityRole="header">{title}</Text>
        <Text variant="footnote" tone="secondary" numeric>최근 6개월 · {did} 날 {days}일 · {activeWeeks}/{grid.length}주</Text>
      </View>
      {streak >= 2 && <Badge label={`${streak}주 연속`} tone="streak" icon="flame" />}
    </View>
    <View accessible accessibilityLabel={`최근 6개월 동안 ${did} 날이 ${days}일이에요. ${grid.length}주 중 ${activeWeeks}주에 있어요.`}>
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
  </View>
}
