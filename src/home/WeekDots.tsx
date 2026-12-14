import { View } from 'react-native'
import { weekdayKo } from '../core/dates'
import type { WeekDot } from '../core/dashboard'
import { Button, Flame, Panel, Section, Text, useTheme } from '../ui'

/**
 * 이번 주 카드(PLAN v2.9 8절 오늘 ④·4절): 큰 불꽃 + "이번 주 n번 했어요" + 목표까지 남은 횟수 + 요일 원 7개.
 * 한 날 = 불꽃 원(streak.soft), 안 한 날 = 날짜 숫자(bgSurface), 오늘 = 강조 고리. 횟수는 끝낸 운동 수(하루 두 번이면 2) — 목표(주 n회)와 같은 셈이다.
 * 연속 주는 제목 옆 불꽃 칩이 말한다(index.tsx)
 */
export function WeekDots({ dots, target, strengthCount, openHistory }: {
  dots: WeekDot[]; target: number; strengthCount: number; openHistory: () => void
}) {
  const t = useTheme()
  const total = dots.reduce((n, d) => n + d.count, 0)
  const left = target - total
  return <Section>
    <Panel>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
        <Flame lit={total > 0} size={t.size.weekFlame.title} />
        <View style={{ flex: 1, minWidth: 0, gap: t.space[0.5] }}>
          <Text variant="title3" accessibilityRole="header">이번 주 {total}번 했어요</Text>
          <Text variant="footnote" tone="secondary">{left > 0 ? `목표 ${target}번까지 ${left}번 남았어요` : `목표 ${target}번을 채웠어요`}</Text>
        </View>
        <Button title="기록" chevron accessibilityLabel="운동 기록 보기" size="small" variant="plain" onPress={openHistory} />
      </View>
      <View style={{ flexDirection: 'row', gap: t.space[1] }}>
        {dots.map((dot) => {
          const done = dot.count > 0
          return <View key={dot.date} accessible accessibilityLabel={`${weekdayKo(dot.date)}요일${dot.isToday ? ', 오늘' : ''}, 운동 ${dot.count}회`}
            style={{ flex: 1, alignItems: 'center', gap: t.space[1] }}>
            <Text variant="caption1" tone={dot.isToday ? 'accent' : 'secondary'} strong={dot.isToday}>{weekdayKo(dot.date)}</Text>
            <View style={{ width: '100%', maxWidth: t.size.weekDay, aspectRatio: 1, borderRadius: t.radius.pill, alignItems: 'center', justifyContent: 'center',
              backgroundColor: done ? t.colors.streak.soft : dot.isToday ? 'transparent' : t.colors.bgSurface,
              borderWidth: dot.isToday ? 2 : 0, borderColor: t.colors.accent.fill }}>
              {done ? <Flame size={t.size.weekFlame.day} />
                : <Text strong numeric tone={dot.isToday ? 'accent' : 'secondary'} numberOfLines={1} adjustsFontSizeToFit>{Number(dot.date.slice(8))}</Text>}
            </View>
          </View>
        })}
      </View>
      {total !== strengthCount && <Text variant="footnote" tone="secondary">근력 {strengthCount}번 · 유산소까지 {total}번</Text>}
    </Panel>
  </Section>
}
