import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { daysBetween } from '../core/dates'
import { Badge, IconButton, Text, useTheme } from '../ui'

type BarRow = { label: string; value: number }

const showValue = (value: number) => (Math.round(value * 10) / 10).toLocaleString()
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
    borderRadius: t.radius.control, backgroundColor: t.colors.bgSurface,
  }}>
    {count > 1 && <IconButton title="이전 기록" icon="previous" disabled={index <= 0} onPress={() => setIndex(index - 1)} />}
    <View accessibilityLiveRegion="polite" accessible accessibilityLabel={`${label}, ${showValue(value)} ${unit}${detail ? `, ${detail}` : ''}`}
      style={{ flex: 1, minWidth: 0, gap: t.space[0.5] }}>
      <Text variant="caption" tone="secondary">{label}</Text>
      <Text variant="title2" strong numeric>{showValue(value)} <Text variant="footnote" tone="secondary">{unit}</Text></Text>
      {detail && <Text variant="footnote" tone="secondary">{detail}</Text>}
    </View>
    {count > 1 && <IconButton title="다음 기록" icon="next" disabled={index >= count - 1} onPress={() => setIndex(index + 1)} />}
  </View>
}

/**
 * 주별 막대(PLAN v2.9 DS7 6절): 마지막 칸(이번 주)만 accent.fill, 지난 주는 chart.past, 값은 막대 위 숫자, 0인 주는 낮은 회색 줄.
 * 세로축 없음, 목표는 점선과 그 왼쪽 위 칩 "목표 n번". 보이스오버는 차트 하나를 한 문장으로 읽는다
 */
export function WeekBars({ rows, unit, target }: { rows: BarRow[]; unit: string; target?: number }) {
  const t = useTheme()
  if (!rows.length) return null
  const max = Math.max(1, target ?? 0, ...rows.map((row) => row.value))
  // 막대 위 숫자 한 줄을 남긴 높이
  const barMax = plotHeight - t.space[6]
  const now = rows.length - 1
  const labelEvery = Math.max(1, Math.ceil(rows.length / 5))
  const summary = rows.map(({ label, value }, index) => `${index === now ? '이번 주' : label} ${showValue(value)}${unit}`).join(', ')
  return <View accessible accessibilityRole="image" accessibilityLabel={`${summary}${target !== undefined ? `. 목표 ${target}${unit}` : ''}`} style={{ gap: t.space[2] }}>
    <View style={{ height: plotHeight, flexDirection: 'row', alignItems: 'flex-end', gap: t.space[1.5] }}>
      {rows.map(({ label, value }, index) => <View key={`${label}/${index}`} style={{ flex: 1, alignItems: 'center', gap: t.space[1] }}>
        {value > 0 && <Text variant="footnote" strong rounded numeric tone={index === now ? 'accent' : 'secondary'} numberOfLines={1}>{showValue(value)}</Text>}
        <View style={{ width: '100%', maxWidth: t.space[10], height: value > 0 ? Math.max(t.space[1.5], value / max * barMax) : t.space[1],
          borderRadius: t.radius.control, backgroundColor: value === 0 ? t.colors.borderEmphasized : index === now ? t.colors.accent.fill : t.colors.chart.past }} />
      </View>)}
      {target !== undefined && <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: target / max * barMax, gap: t.space[1] }}>
        <View style={{ alignSelf: 'flex-start' }}><Badge label={`목표 ${target}${unit}`} /></View>
        <View style={{ borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: t.colors.borderEmphasized }} />
      </View>}
    </View>
    <View style={{ flexDirection: 'row', gap: t.space[1.5] }}>
      {rows.map(({ label }, index) => <View key={`${label}/${index}`} style={{ flex: 1, alignItems: 'center' }}>
        {(index === now || (index % labelEvery === 0 && index <= now - labelEvery)) && <Text variant="caption" numeric
          tone={index === now ? 'accent' : 'secondary'} strong={index === now} numberOfLines={1} style={{ width: t.space[12], textAlign: 'center' }}>{index === now ? '이번 주' : label}</Text>}
      </View>)}
    </View>
  </View>
}

type TrendPoint = { date: string; value: number; detail?: string }

/** 추이 선(DS7 6절 "축 눈금 줄이기"): 세로축 없음, 처음·마지막·가장 높은 점에만 값 글자. 점을 누르면 위 칸에 그날 값 */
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
  const values = shown.map(({ value }) => value)
  const low = Math.min(...values)
  const high = Math.max(...values)
  const spread = high - low
  const padding = Math.max(spread * 0.16, 1)
  const minimum = Math.max(0, low - padding)
  const maximum = high + padding
  const duration = daysBetween(first.date, last.date)
  // 위쪽은 값 글자 한 줄 자리
  const top = t.space[6]
  const innerHeight = plotHeight - top - 6
  const nodes = shown.map(({ date, value }, index) => ({
    x: 6 + (duration > 0 ? daysBetween(first.date, date) / duration : shown.length === 1 ? 0.5 : index / (shown.length - 1)) * Math.max(0, width - 12),
    y: top + (maximum - value) / (maximum - minimum) * innerHeight,
  }))
  const labelWidth = t.space[12]
  const labeled = [...new Set([0, values.indexOf(high), shown.length - 1])]

  return <View style={{ gap: t.space[2] }}>
    <ChartFocus label={selected.date.slice(5).replace('-', '/')} value={selected.value} unit={unit} detail={selected.detail}
      index={chosen} count={shown.length} setIndex={setPicked} />
    <Pressable accessible={false} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onPress={(event) => {
        const x = event.nativeEvent.locationX
        setPicked(nodes.reduce((best, point, index) => Math.abs(point.x - x) < Math.abs(nodes[best].x - x) ? index : best, 0))
      }} style={{ height: plotHeight }}>
      <View pointerEvents="none" style={{ flex: 1 }}>
        {width > 0 && <>
          <View style={{ position: 'absolute', left: nodes[chosen].x, top, height: innerHeight, width: 1, backgroundColor: t.colors.borderEmphasized }} />
          {nodes.slice(1).map(({ x, y }, i) => {
            const prev = nodes[i]
            const dx = x - prev.x
            const dy = y - prev.y
            const length = Math.hypot(dx, dy)
            return <View key={i} style={{ position: 'absolute', left: (prev.x + x - length) / 2, top: (prev.y + y) / 2 - 1.5,
              width: length, height: 3, backgroundColor: t.colors.accent.fill, transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }] }} />
          })}
          {nodes.map(({ x, y }, i) => {
            const size = chosen === i ? 12 : 6
            return <View key={i} style={{ position: 'absolute', left: x - size / 2, top: y - size / 2,
              width: size, height: size, borderRadius: size / 2, backgroundColor: t.colors.accent.fill,
              borderColor: t.colors.bgCard, borderWidth: chosen === i ? 2 : 0 }} />
          })}
          {labeled.map((i) => <Text key={i} variant="caption" strong rounded numeric tone={i === shown.length - 1 ? 'accent' : 'secondary'} numberOfLines={1}
            style={{ position: 'absolute', width: labelWidth, textAlign: 'center', top: nodes[i].y - t.space[5],
              left: Math.min(Math.max(0, nodes[i].x - labelWidth / 2), width - labelWidth) }}>{showValue(values[i])}</Text>)}
        </>}
      </View>
    </Pressable>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text variant="caption" tone="secondary" numeric>{first.date.slice(5).replace('-', '/')}</Text>
      {last.date !== first.date && <Text variant="caption" tone="secondary" numeric>{last.date.slice(5).replace('-', '/')}</Text>}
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
        <View style={{ width: `${value / max * 100}%`, height: 6, borderRadius: 3, backgroundColor: t.colors.accent.fill }} />
      </View>
      {description && <Text variant="footnote" tone="secondary">{description}</Text>}
    </View>)}
  </View>
}
