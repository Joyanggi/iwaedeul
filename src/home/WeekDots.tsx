import { View } from 'react-native'
import { weekdayKo } from '../core/dates'
import type { WeekDot } from '../core/dashboard'
import { Badge, Button, Icon, Panel, Section, Text, useTheme } from '../ui'

export function WeekDots({ dots, target, strengthCount, streak, openHistory }: {
  dots: WeekDot[]; target: number; strengthCount: number; streak: number; openHistory: () => void
}) {
  const t = useTheme()
  const total = dots.reduce((n, d) => n + d.count, 0)
  return <Section>
    <Panel>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: t.space[2] }}>
        <View style={{ flex: 1, minWidth: 120, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: t.space[2] }}>
          <Text strong accessibilityRole="header">이번 주</Text>
          <Text variant="title2" numeric strong tone="accent" accessibilityLabel={`목표 ${target}회 중 ${total}회`}>{total}<Text variant="footnote" tone="secondary"> / {target}회</Text></Text>
          {/* 주 단위 연속: 매일이 아니라 운동한 주가 이어진 만큼(이번 주에 아직 안 했으면 지난주까지) */}
          {streak >= 2 && <Badge label={`${streak}주 연속`} tone="accent" />}
        </View>
        <Button title="기록 보기" accessibilityLabel="운동 기록 보기" icon="calendar" variant="plain" onPress={openHistory} />
      </View>
      <View style={{ flexDirection: 'row', gap: t.space[1] }}>
        {dots.map((dot) => (
          <View key={dot.date} accessible accessibilityLabel={`${weekdayKo(dot.date)}요일${dot.isToday ? ', 오늘' : ''}, 운동 ${dot.count}회`}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: t.space[1], minHeight: t.space[12],
              paddingVertical: t.space[2], borderRadius: t.radius.element,
              backgroundColor: dot.isToday ? t.colors.accentMuted : t.colors.bgSurface }}>
            <Text variant="caption1" tone={dot.isToday ? 'accent' : 'secondary'} strong={dot.isToday}>{weekdayKo(dot.date)}</Text>
            <Text strong numeric tone={dot.isToday ? 'accent' : 'primary'}>{Number(dot.date.slice(8))}</Text>
            <View style={{ height: t.space[4], justifyContent: 'center' }}>
              {dot.count > 1 ? <Text variant="caption2" tone="accent" strong numeric>×{dot.count}</Text>
                : dot.count === 1 ? <Icon name="done" size={t.type.caption2} color={t.colors.textAccent} /> : null}
            </View>
          </View>
        ))}
      </View>
      {total !== strengthCount && <Text variant="footnote" tone="secondary">운동 {total}회 중 근력 {strengthCount}회 · 운동 주기에는 근력만 반영</Text>}
    </Panel>
  </Section>
}
