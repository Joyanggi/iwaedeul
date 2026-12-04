import { useState } from 'react'
import { View } from 'react-native'
import { sensoryTrend, strengthRecordKeys, strengthTrend, substituteUses, weeklyBars, weeklyWorkload } from '../../core/analysis'
import { findDayForRecord } from '../../core/derive'
import { addDays, todayLocal, weekStart } from '../../core/dates'
import { exerciseLabel, pickActiveRoutine, settingValue } from '../../core/readModel'
import { parseRecordKey, type Phase } from '../../core/types'
import { BarChart, RankedBars, ScoreCells, TrendChart } from '../../records/Charts'
import { isInverseKey } from '../../core/weightScale'
import { useRecords } from '../../state/store'
import { Collapsible, ListRow, Screen, Section, Segmented, Text, useTheme } from '../../ui'
import { Panel } from '../../ui/Panel'

const WEEK_METRICS = [
  { label: '운동 횟수', key: 'count', unit: '회' },
  { label: '완료 본세트', key: 'sets', unit: '세트' },
  { label: '운동량', key: 'volume', unit: 'kg' },
] as const

const METRICS = [
  { label: '무게×횟수', key: 'topLoad', unit: 'kg·회' },
  { label: '볼륨', key: 'volume', unit: 'kg' },
  { label: '추정 1RM', key: 'e1rm', unit: 'kg' },
] as const

export default function AnalysisScreen() {
  const { tables } = useRecords()
  const t = useTheme()
  const [pickedRoutine, setPickedRoutine] = useState<string | null>(null)
  const [pickedKey, setPickedKey] = useState<string | null>(null)
  const [metricIndex, setMetricIndex] = useState(0)
  const [period, setPeriod] = useState(1)
  const [weekMetricIndex, setWeekMetricIndex] = useState(0)
  const routine = tables && pickActiveRoutine(tables.routines, pickedRoutine ?? settingValue<string | null>(tables.settings, 'activeRoutineId', null))
  if (!tables || !routine) return <Screen title="분석"><Text>분석할 기록이 없습니다.</Text></Screen>
  const today = todayLocal()
  const catalog = new Map(tables.exercises.map((exercise) => [exercise.id, exercise]))
  const sessions = tables.sessions.filter((s) => s.routineId === routine.id)
  const phase = settingValue<Phase>(tables.settings, 'currentPhase', 0)
  const keys = strengthRecordKeys(sessions, routine, { includeB: phase >= 2 || routine.program === 'gymbox-v3', isInverse: (key) => isInverseKey(catalog, key) })
  const recordKey = keys.find((k) => k.recordKey === pickedKey)?.recordKey ?? keys[0]?.recordKey
  const points = recordKey ? strengthTrend(sessions, recordKey) : []
  const metric = METRICS[metricIndex]
  const weeks = [4, 8, 12]
  const weekMetric = WEEK_METRICS[weekMetricIndex]
  const weekly = weeklyWorkload(sessions, today, weeks[period], routine.rules.deloadMinSessionsPerWeek, (key) => isInverseKey(catalog, key))
  const [previousWeek, lastWeek] = weeklyBars(sessions, addDays(weekStart(today), -1), 2, routine.rules.deloadMinSessionsPerWeek)
  const sensory = sensoryTrend(sessions, routine, today)
  const substitutions = substituteUses(sessions)
  const label = (key: string) => {
    const { exerciseId, dayId } = parseRecordKey(key)
    return `${exerciseLabel(catalog, exerciseId)} · ${findDayForRecord(routine, dayId)?.name ?? dayId}`
  }

  return <Screen title="분석">
    <Section><Collapsible title={routine.name}>
      {tables.routines.map((r) => <ListRow key={r.id} title={r.name} selected={r.id === routine.id} onPress={() => { setPickedRoutine(r.id); setPickedKey(null) }} />)}
    </Collapsible></Section>
    <Section title="주간 운동"><Panel>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
        <View style={{ flex: 1, gap: t.space[1] }}>
          <Text variant="footnote" tone="secondary">지난주</Text>
          <Text variant="title2" strong numeric>{lastWeek.count}회</Text>
        </View>
        <View style={{ flex: 1, gap: t.space[1] }}>
          <Text variant="footnote" tone="secondary">그 전주</Text>
          <Text variant="title2" strong numeric>{previousWeek.count}회</Text>
        </View>
      </View>
      <Segmented label="주간 운동 기간" values={weeks.map((count) => `최근 ${count}주`)} selectedIndex={period} onChange={setPeriod} />
      <Segmented label="주간 지표" values={WEEK_METRICS.map(({ label }) => label)} selectedIndex={weekMetricIndex} onChange={setWeekMetricIndex} />
      <BarChart key={`${routine.id}/${period}`} rows={weekly.map((row) => ({
        label: row.label, value: row[weekMetric.key],
        detail: WEEK_METRICS.filter(({ key }) => key !== weekMetric.key)
          .map(({ key, unit }) => `${Math.round(row[key]).toLocaleString()}${unit}`).join(' · '),
      }))} unit={weekMetric.unit} target={weekMetric.key === 'count' ? routine.rules.deloadMinSessionsPerWeek : undefined} />
    </Panel></Section>
    <Section title="종목별 추이"><Panel>
      {recordKey ? <>
        <Collapsible title={label(recordKey)}>
          {keys.map((k) => <ListRow key={k.recordKey} title={label(k.recordKey)} onPress={() => setPickedKey(k.recordKey)} />)}
        </Collapsible>
        <Segmented label="분석 지표" values={METRICS.map((m) => m.label)} selectedIndex={metricIndex} onChange={setMetricIndex} />
        {metric.key === 'volume'
          ? <BarChart key={recordKey} rows={points.slice(-12).map((point) => ({
            label: point.date.slice(5).replace('-', '/'), value: point.volume, detail: `${point.topWeight}kg × ${point.maxReps}회`,
          }))} unit={metric.unit} />
          : <TrendChart key={recordKey} points={points.map((point) => ({
            date: point.date, value: point[metric.key], detail: `${point.topWeight}kg × ${point.maxReps}회`,
          }))} unit={metric.unit} />}
      </> : <Text tone="secondary">완료한 세트가 없습니다.</Text>}
    </Panel></Section>
    <Section><Collapsible title="감각 점수 · 4주 평균"><Panel>
      {sensory.recordKeys.length === 0 && <Text tone="secondary">감각 점수 기록이 없습니다.</Text>}
      {sensory.recordKeys.map((key) => <View key={key}>
        <Text variant="footnote" tone="secondary" strong>{label(key)}</Text>
        <ScoreCells cells={sensory.buckets.map((b) => ({ label: b.label, score: b.scores[key], count: b.counts[key] }))} />
      </View>)}
      {sensory.weak.map((row) => <Text key={row.recordKey} tone="secondary">{label(row.recordKey)} · 평균 {row.average}점 ({row.count}회)</Text>)}
    </Panel></Collapsible></Section>
    <Section><Collapsible title="대체 운동">
      <Panel>{substitutions.length === 0
        ? <Text tone="secondary">대체 운동 기록이 없습니다.</Text>
        : <RankedBars rows={substitutions.map((item) => ({
          id: `${item.recordKey}/${item.originRecordKey}`,
          label: label(item.recordKey),
          description: `원 종목 ${label(item.originRecordKey)}`,
          value: item.count,
        }))} />}</Panel>
    </Collapsible></Section>
  </Screen>
}
