import { type ComponentRef, useLayoutEffect, useRef, useState } from 'react'
import { type LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native'
import { daysBetween } from '../core/dates'
import { coveredColumns, goalChipBottom, placeTrendLabels } from './analysisModel'
import { IconButton, Text, useTheme } from '../ui'
import { MIN_TOUCH } from '../ui/theme'

type BarRow = { label: string; value: number }

const showValue = (value: number) => (Math.round(value * 10) / 10).toLocaleString()
const plotHeight = 135

/**
 * 그래프 칸 폭(점·선 자리를 px로 계산하는 그래프용). onLayout만 믿으면 탭이 처음 붙을 때 폭 0으로 남아 선이 안 그려진다
 * (기기 재현: 앱을 막 켠 중에 분석 탭을 누른 뒤 다시 누르면 근력 향상도 선·글자가 없음) — 그릴 때마다 measure로 다시 잰다
 */
function usePlotWidth() {
  const ref = useRef<ComponentRef<typeof View>>(null)
  const [width, setWidth] = useState(0)
  // 0은 받지 않는다(떼였다 붙는 순간의 0이 마지막 값으로 남지 않게)
  const keep = (measured: number) => { if (measured > 0) setWidth((prev) => prev === measured ? prev : measured) }
  useLayoutEffect(() => { ref.current?.measure((_x: number, _y: number, measured: number) => keep(measured)) })
  return { ref, width, onLayout: (event: LayoutChangeEvent) => keep(event.nativeEvent.layout.width) }
}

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

/** 점선 조각 수 — 가장 넓은 폰(430pt)도 덮는다. 넘치는 조각은 잘린다 */
const DASHES = 48

/**
 * 가로 점선: 짧은 선 조각을 늘어놓는다. iOS는 한 변만 칠한 테두리(borderTopWidth + dashed)를 실선으로 그려서(#145 실기기 — 목표 점선이 안 보였다) 테두리 점선을 쓰지 않는다
 */
function DashedLine({ bottom }: { bottom: number }) {
  const t = useTheme()
  return <View pointerEvents="none" accessible={false} style={{ position: 'absolute', left: 0, right: 0, bottom, height: t.space[0.5], flexDirection: 'row', gap: t.space[1], overflow: 'hidden' }}>
    {Array.from({ length: DASHES }, (_, i) => <View key={i} style={{ width: t.space[1.5], height: t.space[0.5], borderRadius: t.space[0.5], backgroundColor: t.colors.borderEmphasized }} />)}
  </View>
}

/**
 * 주별 막대(PLAN v2.9 DS7 6절, #145 시안): 마지막 칸(이번 주)만 accent.fill, 지난 주는 chart.past, 값은 막대 위 숫자, 0인 주는 옅은 파랑(chart.past) 낮은 막대.
 * 세로축 없음, 목표는 점선과 그 바로 위 흰 칩 "목표 n번"(흰 면 + 얇은 테두리). goal을 주면 칩이 버튼이다(분석: 누르면 볼 루틴 고르기 — #145 지휘자 결정).
 * 보이스오버는 막대 묶음을 한 문장으로 읽고, 목표 칩은 따로 버튼으로 읽는다
 */
export function WeekBars({ rows, unit, target, goal }: { rows: BarRow[]; unit: string; target?: number; goal?: { label: string; onPress: () => void } }) {
  const t = useTheme()
  const { ref: plotRef, width: plotWidth, onLayout: onPlotLayout } = usePlotWidth()
  const [chipWidth, setChipWidth] = useState(0)
  if (!rows.length) return null
  const max = Math.max(1, target ?? 0, ...rows.map((row) => row.value))
  // 막대 위 숫자 한 줄을 남긴 높이
  const barMax = plotHeight - t.space[6]
  const now = rows.length - 1
  const labelEvery = Math.max(1, Math.ceil(rows.length / 5))
  const summary = rows.map(({ label, value }, index) => `${index === now ? '이번 주' : label} ${showValue(value)}${unit}`).join(', ')
  const line = target !== undefined ? target / max * barMax : 0
  const barHeight = (value: number) => Math.max(t.space[1.5], value / max * barMax)
  // 칩은 점선 바로 위 — 덮는 앞 칸의 막대 위 숫자가 있으면 그 위로 올리고, 넘치면 차트 칸을 위로 늘린다(숫자를 가리지 않게)
  const gap = t.space[1.5]
  const covered = coveredColumns(chipWidth, (plotWidth - gap * (rows.length - 1)) / rows.length, gap)
  const chipBottom = goalChipBottom({ line, gap, label: t.space[6], columns: rows.slice(0, covered).map(({ value }) => ({ height: barHeight(value), value })) })
  const chip = <View style={{ minHeight: t.space[6], justifyContent: 'center', paddingHorizontal: t.space[2], borderRadius: t.radius.pill,
    backgroundColor: t.colors.bgCard, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: t.colors.border }}>
    <Text variant="caption" strong tone="secondary">목표 {target}{unit}</Text>
  </View>
  return <View style={{ gap: t.space[2] }}>
    <View style={{ height: Math.max(plotHeight, chipBottom + t.space[6]) }} ref={plotRef} onLayout={onPlotLayout}>
      <View accessible accessibilityRole="image" accessibilityLabel={`${summary}${target !== undefined ? `. 목표 ${target}${unit}` : ''}`}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: t.space[1.5] }}>
        {rows.map(({ label, value }, index) => <View key={`${label}/${index}`} style={{ flex: 1, alignItems: 'center', gap: t.space[1] }}>
          {value > 0 && <Text variant="footnote" strong numeric tone={index === now ? 'accent' : 'secondary'} numberOfLines={1}>{showValue(value)}</Text>}
          <View style={{ width: '100%', maxWidth: t.space[10], height: barHeight(value),
            borderRadius: t.radius.control, backgroundColor: index === now && value > 0 ? t.colors.accent.fill : t.colors.chart.past }} />
        </View>)}
      </View>
      {target !== undefined && <DashedLine bottom={line} />}
      {/* 목표 칩은 점선 바로 위 왼쪽(시안) */}
      {target !== undefined && <View onLayout={(event) => setChipWidth(event.nativeEvent.layout.width)} style={{ position: 'absolute', left: 0, bottom: chipBottom }}>
        {goal ? <Pressable accessibilityRole="button" accessibilityLabel={goal.label} onPress={goal.onPress} hitSlop={(MIN_TOUCH - t.space[6]) / 2}
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>{chip}</Pressable> : <View accessible={false}>{chip}</View>}
      </View>}
    </View>
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', gap: t.space[1.5] }}>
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
  const { ref: plot, width, onLayout } = usePlotWidth()
  const [picked, setPicked] = useState<number | null>(null)
  const shown = points.slice(-12)
  if (!shown.length) return <Text tone="secondary">아직 기록이 없어요.</Text>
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
  const texts = values.map(showValue)
  const labels = width > 0 ? placeTrendLabels(nodes, texts, width, plotHeight) : []

  return <View style={{ gap: t.space[2] }}>
    <ChartFocus label={selected.date.slice(5).replace('-', '/')} value={selected.value} unit={unit} detail={selected.detail}
      index={chosen} count={shown.length} setIndex={setPicked} />
    <Pressable ref={plot} accessible={false} onLayout={onLayout}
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
          {labels.map(({ index, center, top: labelTop, width: labelWidth }) => <Text key={index} variant="caption" strong numeric tone={index === shown.length - 1 ? 'accent' : 'secondary'} numberOfLines={1}
            style={{ position: 'absolute', width: labelWidth, textAlign: 'center', top: labelTop, left: center - labelWidth / 2 }}>{texts[index]}</Text>)}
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

/**
 * 작은 선 그래프(오늘 › 몸무게 타일, 분석 › 몸무게 — #162 사람 결정 2026-12-16: 막대 대신 선). 축·글자 없이 모양만, 마지막 점만 강조.
 * 값이 slots보다 적으면 오른쪽에 붙여 그린다(이번 주 막대 7칸과 같은 자리). 보이스오버에는 가린다 — 값은 옆 글자가 말한다
 */
export function Sparkline({ values, slots = 7, height }: { values: number[]; slots?: number; height: number }) {
  const t = useTheme()
  const { ref, width, onLayout } = usePlotWidth()
  const shown = values.slice(-slots)
  const low = Math.min(...shown), high = Math.max(...shown)
  const dot = 8
  const step = slots > 1 ? (width - dot) / (slots - 1) : 0
  const nodes = shown.map((value, i) => ({
    x: dot / 2 + (slots - shown.length + i) * step,
    // 모두 같은 값이면 가운데 한 줄
    y: dot / 2 + (high > low ? (high - value) / (high - low) : 0.5) * (height - dot),
  }))
  return <View accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none"
    ref={ref} onLayout={onLayout} style={{ height }}>
    {width > 0 && <>
      {nodes.slice(1).map(({ x, y }, i) => {
        const prev = nodes[i]
        const length = Math.hypot(x - prev.x, y - prev.y)
        return <View key={i} style={{ position: 'absolute', left: (prev.x + x - length) / 2, top: (prev.y + y) / 2 - 1, width: length, height: 2,
          backgroundColor: t.colors.accent.fill, transform: [{ rotate: `${Math.atan2(y - prev.y, x - prev.x)}rad` }] }} />
      })}
      {nodes.map(({ x, y }, i) => {
        const last = i === nodes.length - 1
        const size = last ? dot : dot / 2
        return <View key={i} style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size / 2,
          backgroundColor: last ? t.colors.accent.fill : t.colors.textSecondary }} />
      })}
    </>}
  </View>
}

const DAY_LABELS = ['월', '화', '수', '목', '금', '토', '일']

/**
 * 이번 주 월~일 작은 막대(오늘 › 이번 주 타일, 분석 › 운동량·영양 섭취량 — 짐워크 '이번주 볼륨', #162 5차). 값이 있는 날은 강조색, 빈 날(0·null)은 낮은 빈 칸.
 * 보이스오버에는 가린다 — 합계는 감싼 타일 라벨이 말한다
 */
export function DayBars({ days }: { days: { date: string; value: number | null; isToday: boolean }[] }) {
  const t = useTheme()
  const max = Math.max(1, ...days.map((d) => d.value ?? 0))
  return <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', gap: t.space[1], marginTop: t.space[1] }}>
    {days.map((d, index) => <View key={d.date} style={{ flex: 1, alignItems: 'center', gap: t.space[1] }}>
      <View style={{ height: t.space[8], width: '100%', justifyContent: 'flex-end' }}>
        <View style={{ height: d.value ? Math.max(t.space[1.5], d.value / max * t.space[8]) : t.space[1], borderRadius: t.radius.control,
          backgroundColor: d.value ? t.colors.accent.fill : t.colors.bgSurface }} />
      </View>
      <Text variant="caption" strong={d.isToday} tone={d.isToday ? 'accent' : 'secondary'}>{DAY_LABELS[index]}</Text>
    </View>)}
  </View>
}
