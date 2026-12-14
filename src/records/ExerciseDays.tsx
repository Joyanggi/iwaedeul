import { Pressable, StyleSheet, View } from 'react-native'
import { calendarDayLabel } from '../core/dates'
import { Button, Chevron, Text, useTheme } from '../ui'
import type { exerciseDays } from './analysisModel'

type Day = ReturnType<typeof exerciseDays>['rows'][number]

/**
 * 날짜별 기록(PLAN v2.9 DS7, 기능 감사 B14): 줄마다 날짜(caption) + 세트 요약 + 통증이 있던 날 danger 점과 "통증"(색만으로 말하지 않는다)
 * + 메모 한 줄. 줄을 누르면 그날 기록 상세, 더 있으면 small "더 보기"
 */
export function ExerciseDays({ rows, more, open, showMore }: { rows: Day[]; more: boolean; open: (sessionId: string) => void; showMore: () => void }) {
  const t = useTheme()
  if (!rows.length) return <Text tone="secondary" style={{ padding: t.space.card }}>완료한 기록이 없어요.</Text>
  return <View>
    {rows.map((row, index) => <View key={row.sessionId}>
      <Pressable accessibilityRole="button" onPress={() => open(row.sessionId)}
        accessibilityLabel={[calendarDayLabel(row.date), row.summary, row.pain && '통증 있음', row.note].filter(Boolean).join(', ')}
        style={({ pressed }) => ({ minHeight: t.size.listRow, flexDirection: 'row', alignItems: 'center', gap: t.space[3],
          paddingHorizontal: t.space[4], paddingVertical: t.space[2], backgroundColor: pressed ? t.colors.overlayPressed : 'transparent' })}>
        <View style={{ flex: 1, minWidth: 0, gap: t.space[0.5] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1.5] }}>
            <Text variant="caption" tone="secondary" numeric>{calendarDayLabel(row.date)}</Text>
            {row.pain && <>
              <View style={{ width: t.space[2], height: t.space[2], borderRadius: t.radius.pill, backgroundColor: t.colors.danger.fill }} />
              <Text variant="caption" tone="error">통증</Text>
            </>}
          </View>
          <Text numeric>{row.summary}</Text>
          {row.note && <Text variant="footnote" tone="secondary" numberOfLines={1}>{row.note}</Text>}
        </View>
        <Chevron />
      </Pressable>
      {index < rows.length - 1 && <View style={{ marginStart: t.space[4], height: StyleSheet.hairlineWidth, backgroundColor: t.colors.border }} />}
    </View>)}
    {more && <View style={{ padding: t.space[3], alignItems: 'center' }}>
      <Button size="small" variant="secondary" title="더 보기" onPress={showMore} />
    </View>}
  </View>
}
