import { useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { daysBetween } from '../core/dates'
import { Button, Text, useTheme } from '../ui'

type BarRow = { label: string; value: number; detail?: string }

const showValue = (value: number) => (Math.round(value * 10) / 10).toLocaleString()
const showTick = (value: number) => value >= 10_000 ? `${showValue(value / 1000)}천` : showValue(value)
const plotHeight = 135

function ChartFocus({ label, detail, value, unit, index, count, setIndex }: {
  label: string
  detail?: string
  value: number
  unit: string
  index: number
  count: number
  setIndex: (index: number) => void
}) {
  const t = useTheme()
  return <View style={{
    flexDirection: 'row', alignItems: 'center', gap: t.space[1], padding: t.space[2],
    borderRadius: t.radius.element, backgroundColor: t.colors.bgSurface,
  }}>
    {count > 1 && <Button title="이전 기록" variant="plain" icon="previous" iconOnly disabled={index <= 0} onPress={() => setIndex(index - 1)} />}
    <View accessibilityLiveRegion="polite" accessible accessibilityLabel={`${label}, ${showValue(value)} ${unit}${detail ? `, ${detail}` : ''}`}
      style={{ flex: 1, minWidth: 0, gap: t.space[0.5] }}>
      <Text variant="caption1" tone="secondary">{label}</Text>
      <Text variant="title2" strong numeric>{showValue(value)} <Text variant="footnote" tone="secondary">{unit}</Text></Text>
      {detail && <Text variant="footnote" tone="secondary">{detail}</Text>}
    </View>
    {count > 1 && <Button title="다음 기록" variant="plain" icon="next" iconOnly disabled={index >= count - 1} onPress={() => setIndex(index + 1)} />}
  </View>
}

function PlotGrid({ ticks }: { ticks: number[] }) {
  const t = useTheme()
  return <View pointerEvents="none" style={{ position: 'absolute', inset: 0, justifyContent: 'space-between' }}>
    {ticks.map((tick, index) => <View key={index} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
      <Text variant="caption1" tone="secondary" numeric style={{ width: t.space[12], textAlign: 'right' }}>{showTick(tick)}</Text>
      <View style={{ flex: 1, height: 1, backgroundColor: t.colors.border }} />
    </View>)}
  </View>
}

export function BarChart({ rows, unit, target }: { rows: BarRow[]; unit: string; target?: number }) {
  const t = useTheme()
  const [picked, setPicked] = useState<number | null>(null)
  const [width, setWidth] = useState(0)
  const chosen = Math.min(picked ?? rows.length - 1, rows.length - 1)
  if (chosen < 0) return <Text tone="secondary">아직 기록이 없어요. 운동을 마치면 여기에 쌓여요.</Text>
  const selected = rows[chosen]
  const tickStep = Math.ceil(Math.max(1, target ?? 0, ...rows.map((row) => row.value)) / 3)
  const max = tickStep * 3
  const visibleLabelEvery = Math.max(1, Math.ceil(rows.length / 5))
  return <View style={{ gap: t.space[2] }}>
    <ChartFocus label={selected.label} detail={selected.detail} value={selected.value} unit={unit} index={chosen} count={rows.length} setIndex={setPicked} />
    <View style={{ height: plotHeight }}>
      <PlotGrid ticks={[max, 2 * tickStep, tickStep, 0]} />
      <Pressable accessible={false} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        onPress={(event) => { if (width > 0) setPicked(Math.max(0, Math.min(rows.length - 1, Math.floor(event.nativeEvent.locationX / width * rows.length)))) }}
        style={{ flex: 1, marginLeft: t.space[12] + t.space[1], paddingVertical: t.space[1.5] }}>
        <View pointerEvents="none" style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: t.space[1] }}>
          {rows.map(({ label, value }, index) => <View key={`${label}/${index}`} style={{ flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' }}>
            <View style={{ width: '68%', minWidth: 4, maxWidth: 40, height: value > 0 ? `${value / max * 100}%` : 2,
              backgroundColor: value > 0 || index === chosen ? t.colors.accent : t.colors.borderEmphasized,
              opacity: index === chosen || value === 0 ? 1 : t.scheme === 'dark' ? 0.53 : 0.64,
              borderTopLeftRadius: t.radius.inner, borderTopRightRadius: t.radius.inner }} />
          </View>)}
          {target !== undefined && <View style={{ position: 'absolute', width: '100%', bottom: `${target / max * 100}%`,
            borderTopWidth: 1, borderStyle: 'dashed', borderColor: t.colors.textSecondary }} />}
        </View>
      </Pressable>
    </View>
    <View style={{ flexDirection: 'row', marginLeft: t.space[12] + t.space[1] }}>
      {rows.map(({ label }, index) => <View key={`${label}/${index}`} style={{ flex: 1, alignItems: 'center' }}>
        {(index === rows.length - 1 || (index % visibleLabelEvery === 0 && index <= rows.length - 1 - visibleLabelEvery)) && <Text variant="caption1" numeric
          tone={index === chosen ? 'accent' : 'secondary'} numberOfLines={1} style={{ width: t.space[12], textAlign: 'center' }}>{label}</Text>}
      </View>)}
    </View>
    {target !== undefined && <Text variant="footnote" tone="secondary">점선 · 주 {target}{unit} 기준</Text>}
  </View>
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

type TrendPoint = { date: string; value: number; detail?: string }

export function TrendChart({ points, unit }: { points: TrendPoint[]; unit: string }) {
  const t = useTheme()
  const [width, setWidth] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const shown = points.slice(-12)
  if (!shown.length) return <Text tone="secondary">아직 기록이 없어요. 운동을 마치면 여기에 쌓여요.</Text>
  const chosen = Math.min(picked ?? shown.length - 1, shown.length - 1)
  const first = shown[0]
  const last = shown[shown.length - 1]
  const selected = shown[chosen]
  const low = Math.min(...shown.map(({ value }) => value))
  const high = Math.max(...shown.map(({ value }) => value))
  const spread = high - low
  const padding = Math.max(spread * 0.16, 1)
  const minimum = Math.max(0, low - padding)
  const maximum = high + padding
  const duration = daysBetween(first.date, last.date)
  const innerHeight = plotHeight - 12
  const nodes = shown.map(({ date, value }, index) => ({
    x: 6 + (duration > 0 ? daysBetween(first.date, date) / duration : shown.length === 1 ? 0.5 : index / (shown.length - 1)) * Math.max(0, width - 12),
    y: 6 + (maximum - value) / (maximum - minimum) * innerHeight,
  }))

  return <View style={{ gap: t.space[2] }}>
    <ChartFocus label={selected.date.slice(5).replace('-', '/')} value={selected.value} unit={unit} detail={selected.detail}
      index={chosen} count={shown.length} setIndex={setPicked} />
    <View style={{ height: plotHeight }}>
      <PlotGrid ticks={[maximum, (maximum + minimum) / 2, minimum]} />
      <Pressable accessible={false} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        onPress={(event) => {
          const x = event.nativeEvent.locationX
          setPicked(nodes.reduce((best, point, index) => Math.abs(point.x - x) < Math.abs(nodes[best].x - x) ? index : best, 0))
        }} style={{ flex: 1, marginLeft: t.space[12] + t.space[1] }}>
        <View pointerEvents="none" style={{ flex: 1 }}>
          {width > 0 && <>
            <View style={{ position: 'absolute', left: nodes[chosen].x, top: 6, height: innerHeight, width: 1, backgroundColor: t.colors.borderEmphasized }} />
            {nodes.slice(1).map(({ x, y }, i) => {
              const prev = nodes[i]
              const dx = x - prev.x
              const dy = y - prev.y
              const length = Math.hypot(dx, dy)
              return <View key={i} style={{ position: 'absolute', left: (prev.x + x - length) / 2, top: (prev.y + y) / 2 - 1.5,
                width: length, height: 3, backgroundColor: t.colors.accent, transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }] }} />
            })}
            {nodes.map(({ x, y }, i) => {
              const size = chosen === i ? 12 : 6
              return <View key={i} style={{ position: 'absolute', left: x - size / 2, top: y - size / 2,
                width: size, height: size, borderRadius: size / 2, backgroundColor: t.colors.accent,
                borderColor: t.colors.bgCard, borderWidth: chosen === i ? 2 : 0 }} />
            })}
          </>}
        </View>
      </Pressable>
    </View>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: t.space[12] + t.space[1] }}>
      <Text variant="caption1" tone="secondary" numeric>{first.date.slice(5).replace('-', '/')}</Text>
      {last.date !== first.date && <Text variant="caption1" tone="secondary" numeric>{last.date.slice(5).replace('-', '/')}</Text>}
    </View>
  </View>
}

export function RankedBars({ rows, unit = '회' }: { rows: { id: string; label: string; description?: string; value: number }[]; unit?: string }) {
  const t = useTheme()
  const max = Math.max(1, ...rows.map(({ value }) => value))
  return <View style={{ gap: t.space[3] }}>
    {rows.map(({ id, label, description, value }) => <View key={id} style={{ gap: t.space[1] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space[2] }}>
        <Text style={{ flex: 1 }}>{label}</Text>
        <Text variant="footnote" numeric>{value}{unit}</Text>
      </View>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: t.colors.fillNeutral }}>
        <View style={{ width: `${value / max * 100}%`, height: 6, borderRadius: 3, backgroundColor: t.colors.accent }} />
      </View>
      {description && <Text variant="footnote" tone="secondary">{description}</Text>}
    </View>)}
  </View>
}
