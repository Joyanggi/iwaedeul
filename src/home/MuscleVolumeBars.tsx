import { View } from 'react-native'
import type { MuscleBar } from '../core/dashboard'
import { Badge, ProgressBar, Section, Text, useTheme } from '../ui'

/**
 * 주간 부위별 볼륨 (DESIGN.md §5.1). §4 볼륨 예산의 가시화 — 왜 그 Day가 제안됐는지를 숫자로 보여준다.
 * **목표 초과를 문제로 표시하지 않는다** (§5.1). 바는 100%에서 멈추고, 숫자만 초과분을 보여준다.
 */
export function MuscleVolumeBars({ bars, sessionCount, minSessionsToJudge }: { bars: MuscleBar[]; sessionCount: number; minSessionsToJudge: number }) {
  const t = useTheme()
  return (
    <Section title="주간 부위별 볼륨">
      <View style={{ padding: t.space[4], gap: t.space[3] }}>
        {bars.map((bar) => {
          const met = bar.performed >= bar.target
          return (
            <View key={bar.muscle} style={{ gap: t.space[1] }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: t.space[2] }}>
                <Text style={{ flexShrink: 1 }}>{bar.muscle}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
                  <Text variant="footnote" tone="secondary" numeric>
                    {bar.performed}/{bar.target}
                  </Text>
                  <Badge label={`${bar.exposures}x`} tone={bar.underFrequency ? 'warning' : 'neutral'} />
                </View>
              </View>
              <ProgressBar value={bar.target > 0 ? Math.min(bar.performed, bar.target) / bar.target : 0} tone={met ? 'success' : 'accent'} />
            </View>
          )
        })}
        <Text variant="footnote" tone="secondary">
          {sessionCount < minSessionsToJudge
            ? `이번 주 ${sessionCount}회 — ${minSessionsToJudge}회부터 빈도 미달을 표시합니다`
            : '노란 뱃지 = 주 2회 노출이 기대되는데 아직 1회 이하'}
        </Text>
      </View>
    </Section>
  )
}
