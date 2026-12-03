import { View } from 'react-native'
import { weekdayKo } from '../core/dates'
import type { WeekDot } from '../core/dashboard'
import { Section, Text, useTheme } from '../ui'

/**
 * 이번 주 월~일 도트 (DESIGN.md §5.1). 완료 = 주황 점, 오늘 = 링. 같은 날 두 세션이면 ×2.
 * **도트는 "헬스장에 간 날"이다** (X3) — 유산소만 한 날도 완료로 표시된다.
 * 디로드·Phase 카운터는 근력 세션만 센다. 두 숫자가 갈릴 때만 그 사실을 한 줄로 알린다.
 */
export function WeekDots({ dots, target, strengthCount }: { dots: WeekDot[]; target: number; strengthCount: number }) {
  const t = useTheme()
  const total = dots.reduce((n, d) => n + d.count, 0)
  return (
    <Section title="이번 주">
      <View style={{ padding: t.space[4], gap: t.space[3] }}>
        <Text strong numeric>
          {total}/{target}회
        </Text>
        {total !== strengthCount && (
          <Text variant="footnote" tone="secondary">
            유산소도 주간 운동에 포함합니다. 디로드·Phase에는 근력 {strengthCount}회를 반영합니다.
          </Text>
        )}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {dots.map((dot) => (
            <View key={dot.date} accessible accessibilityLabel={`${weekdayKo(dot.date)}요일${dot.isToday ? ', 오늘' : ''}, 운동 ${dot.count}회`}
              style={{ alignItems: 'center', gap: t.space[1], flex: 1 }}>
              <View
                style={{
                  width: t.space[8],
                  height: t.space[8],
                  borderRadius: t.radius.page,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: dot.count > 0 ? t.colors.accentMuted : t.colors.fillNeutral,
                  borderWidth: dot.isToday ? 2 : 0,
                  borderColor: t.colors.accent,

                }}
              >
                {dot.count > 1 ? (
                  <Text variant="caption1" tone="accent" strong numeric>{dot.count}</Text>
                ) : dot.count === 1 ? (
                  <View style={{ width: t.space[2], height: t.space[2], borderRadius: t.radius.inner, backgroundColor: t.colors.accent }} />
                ) : null}
              </View>
              <Text variant="footnote" tone="secondary">
                {weekdayKo(dot.date)}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </Section>
  )
}
