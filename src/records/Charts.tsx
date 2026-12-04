import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import { daysBetween } from '../core/dates'
import { Text, useTheme } from '../ui'

export function BarChart({ rows, unit, target }: { rows: { label: string; value: number }[]; unit: string; target?: number }) {
  const t = useTheme()
  if (!rows.length) return <Text tone="secondary">표시할 기록이 없습니다.</Text>
  const max = Math.max(1, target ?? 0, ...rows.map((r) => r.value))
  const compact = target !== undefined
  const plot = <View style={{ flexDirection: 'row', gap: compact ? t.space[1] : t.space[2], paddingBottom: t.space[2] }}>
    {rows.map(({ label, value }, index) => <View key={`${label}/${index}`} accessible accessibilityLabel={`${label} ${value}${unit}${target !== undefined && value >= target ? ' · 목표 달성' : ''}`} style={{
      width: compact ? undefined : 54, flex: compact ? 1 : undefined, alignItems: 'center', gap: t.space[1],
    }}>
      <Text numeric variant="footnote">{Math.round(value * 10) / 10}</Text>
      <View style={{ height: 102, width: '100%', justifyContent: 'flex-end', borderBottomWidth: 1, borderBottomColor: t.colors.border, alignItems: 'center' }}>
        <View style={{ width: compact ? '68%' : 26, height: value > 0 ? Math.max(1, value / max * 100) : 0, backgroundColor: target !== undefined && value >= target ? t.colors.success.text : t.colors.accent, borderRadius: t.radius.element }} />
        {target !== undefined && <View style={{ position: 'absolute', bottom: target / max * 100, width: '100%', borderBottomWidth: 1, borderBottomColor: t.colors.textSecondary }} />}
      </View>
      <Text numeric tone="secondary" variant={compact ? 'caption1' : 'footnote'} numberOfLines={1}
        style={compact && rows.length > 8 ? { width: t.space[12], textAlign: 'center' } : undefined}>
        {compact && rows.length > 8 && index % 3 !== 0 && index !== rows.length - 1 ? ' ' : label}
      </Text>
    </View>)}
  </View>
  return compact ? plot : <ScrollView horizontal showsHorizontalScrollIndicator={rows.length > 6}>{plot}</ScrollView>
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

type TrendPoint = { date: string; value: number }

export function TrendChart({ points, unit }: { points: TrendPoint[]; unit: string }) {
  const t = useTheme()
  const [width, setWidth] = useState(0)
  if (!points.length) return <Text tone="secondary">표시할 기록이 없습니다.</Text>
  const shown = points.slice(-12)
  const first = shown[0]
  const last = shown[shown.length - 1]
  const low = Math.min(...shown.map(({ value }) => value))
  const high = Math.max(...shown.map(({ value }) => value))
  const duration = daysBetween(first.date, last.date)
  const height = 106
  const nodes = shown.map(({ date, value }, index) => ({
    x: 6 + (duration > 0 ? daysBetween(first.date, date) / duration : shown.length === 1 ? 0.5 : index / (shown.length - 1)) * Math.max(0, width - 12),
    y: 6 + (high === low ? 0.5 : (high - value) / (high - low)) * (height - 12),
  }))

  return <View accessibilityLabel={shown.map(({ date, value }) => `${date.slice(5)} ${value}${unit}`).join(', ')} accessible
    style={{ gap: t.space[1] }}>
    <Text variant="footnote" tone="secondary" numeric>{high}{unit}</Text>
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={{ height }}>
      {[0, 0.5, 1].map((position) => <View key={position}
        style={{ position: 'absolute', top: 6 + position * (height - 12), width: '100%', height: 1, backgroundColor: t.colors.border }} />)}
      {width > 0 && nodes.slice(1).map(({ x, y }, i) => {
        const prev = nodes[i]
        const dx = x - prev.x
        const dy = y - prev.y
        const length = Math.hypot(dx, dy)
        return <View key={i} style={{ position: 'absolute', left: (prev.x + x - length) / 2, top: (prev.y + y) / 2 - 1,
          width: length, height: 2, backgroundColor: t.colors.accent, transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }] }} />
      })}
      {width > 0 && nodes.map(({ x, y }, i) => <View key={i} style={{ position: 'absolute', left: x - 4, top: y - 4,
        width: 8, height: 8, borderRadius: 4, backgroundColor: t.colors.accent }} />)}
    </View>
    {high !== low && <Text variant="footnote" tone="secondary" numeric>{low}{unit}</Text>}
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text variant="footnote" tone="secondary" numeric>{first.date.slice(5)}</Text>
      {last.date !== first.date && <Text variant="footnote" tone="secondary" numeric>{last.date.slice(5)}</Text>}
    </View>
  </View>
}

export function RankedBars({ rows }: { rows: { id: string; label: string; description: string; value: number }[] }) {
  const t = useTheme()
  const max = Math.max(1, ...rows.map(({ value }) => value))
  return <View style={{ gap: t.space[3] }}>
    {rows.map(({ id, label, description, value }) => <View key={id} style={{ gap: t.space[1] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space[2] }}>
        <Text style={{ flex: 1 }}>{label}</Text>
        <Text variant="footnote" numeric>{value}회</Text>
      </View>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: t.colors.fillNeutral }}>
        <View style={{ width: `${value / max * 100}%`, height: 6, borderRadius: 3, backgroundColor: t.colors.accent }} />
      </View>
      <Text variant="footnote" tone="secondary">{description}</Text>
    </View>)}
  </View>
}
