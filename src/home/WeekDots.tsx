import { View } from 'react-native'
import { weekdayKo } from '../core/dates'
import type { WeekDot } from '../core/dashboard'
import { Section, Text, useTheme } from '../ui'

/**
 * 이번 주 월~일 도트 (DESIGN.md §5.1). 완료 = 불꽃, 오늘 = 링. 같은 날 두 세션이면 ×2.
 * **도트는 "헬스장에 간 날"이다** (X3) — 유산소만 한 날도 불꽃이 켜진다.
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
            유산소만 한 날도 불꽃으로 표시합니다 — 디로드·Phase 카운터는 근력 {strengthCount}회로 셉니다.
          </Text>
        )}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {dots.map((dot) => (
            <View key={dot.date} style={{ alignItems: 'center', gap: t.space[1] }}>
              <View
                style={{
                  width: t.space[10],
                  height: t.space[10],
                  borderRadius: t.radius.page,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: dot.count > 0 ? t.colors.accentMuted : t.colors.fillNeutral,
                  borderWidth: dot.isToday ? 2 : 0,
                  borderColor: t.colors.accent,
                  opacity: dot.isFuture ? 0.5 : 1,
                }}
              >
                <Text variant="footnote">{dot.count > 0 ? '🔥' : ''}</Text>
                {dot.count > 1 && (
                  <Text variant="caption2" tone="secondary" numeric>
                    ×{dot.count}
                  </Text>
                )}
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
