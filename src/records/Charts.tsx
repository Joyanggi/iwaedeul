import { ScrollView, View } from 'react-native'
import { Text, useTheme } from '../ui'

export function BarChart({ rows, unit, target }: { rows: { label: string; value: number }[]; unit: string; target?: number }) {
  const t = useTheme()
  const max = Math.max(1, target ?? 0, ...rows.map((r) => r.value))
  return <ScrollView horizontal showsHorizontalScrollIndicator={rows.length > 6}>
    <View style={{ flexDirection: 'row', gap: t.space[2], paddingBottom: t.space[2] }}>
      {rows.map(({ label, value }, index) => <View key={`${label}/${index}`} accessibilityLabel={`${label} ${value}${unit}`} style={{ width: 54, alignItems: 'center', gap: t.space[1] }}>
        <Text numeric variant="footnote">{Math.round(value * 10) / 10}</Text>
        <View style={{ height: 102, width: '100%', justifyContent: 'flex-end', borderBottomWidth: 1, borderBottomColor: t.colors.border, alignItems: 'center' }}>
          <View style={{ width: 26, height: Math.max(1, value / max * 100), backgroundColor: target !== undefined && value >= target ? t.colors.success.text : t.colors.accent, borderRadius: t.radius.element }} />
          {target !== undefined && <View style={{ position: 'absolute', bottom: target / max * 100, width: '100%', borderBottomWidth: 1, borderBottomColor: t.colors.textSecondary }} />}
        </View>
        <Text numeric tone="secondary" variant="footnote">{label}</Text>
      </View>)}
    </View>
  </ScrollView>
}

export function ScoreCells({ cells }: { cells: { label: string; score?: number; count?: number }[] }) {
  const t = useTheme()
  return <ScrollView horizontal>
    <View style={{ flexDirection: 'row', gap: t.space[1] }}>
      {cells.map((cell) => {
        const fill = cell.score === undefined ? t.colors.bgSurface : cell.score >= 2 ? t.colors.success.muted : cell.score <= 1 ? t.colors.error.muted : t.colors.warning.muted
        return <View key={cell.label} accessibilityLabel={`${cell.label} ${cell.score ?? '미기록'}`} style={{ width: 58, alignItems: 'center', padding: t.space[2], gap: t.space[1], borderRadius: t.radius.element, backgroundColor: fill }}>
          <Text variant="footnote" tone="secondary">{cell.label}</Text>
          <Text numeric>{cell.score ?? '—'}</Text>
          {cell.count !== undefined && <Text variant="footnote">{cell.count}회</Text>}
        </View>
      })}
    </View>
  </ScrollView>
}
