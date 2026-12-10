import { useState } from 'react'
import { View } from 'react-native'
import { sensoryTrend, strengthRecordKeys, strengthTrend, substituteUses, weeklyWorkload } from '../../core/analysis'
import { findDayForRecord } from '../../core/derive'
import { judgesByRir } from '../../core/progression'
import { todayLocal } from '../../core/dates'
import { exerciseLabel, pickActiveRoutine, settingValue } from '../../core/readModel'
import { parseRecordKey, type Phase } from '../../core/types'
import { BarChart, RankedBars, ScoreCells, TrendChart } from '../../records/Charts'
import { Achievements } from '../../records/Achievements'
import { BodyWeight } from '../../records/BodyWeight'
import { Footprint } from '../../records/Footprint'
import { isInverseKey } from '../../core/weightScale'
import { useRecords } from '../../state/store'
import { Collapsible, ListRow, PageSheet, Screen, Section, Segmented, Text, TextField, useTheme } from '../../ui'
import { Panel } from '../../ui/Panel'

const WEEK_METRICS = [
  { label: '운동 횟수', key: 'count', unit: '회' },
  { label: '완료 세트', key: 'sets', unit: '세트' },
  { label: '운동량', key: 'volume', unit: 'kg' },
] as const

const METRICS = [
  { label: '무게×횟수', key: 'topLoad', unit: 'kg·회' },
  { label: '운동량', key: 'volume', unit: 'kg' },
  { label: '추정 1RM', key: 'e1rm', unit: 'kg' },
] as const

export default function AnalysisScreen() {
  const { tables, failed } = useRecords()
  const t = useTheme()
  const [view, setView] = useState(0)
  const [choosing, setChoosing] = useState<'routine' | 'exercise' | null>(null)
  const [exerciseQuery, setExerciseQuery] = useState('')
  const [pickedRoutine, setPickedRoutine] = useState<string | null>(null)
  const [pickedKey, setPickedKey] = useState<string | null>(null)
  const [metricIndex, setMetricIndex] = useState(0)
  const [period, setPeriod] = useState(1)
  const [weekMetricIndex, setWeekMetricIndex] = useState(0)
  const routine = tables && pickActiveRoutine(tables.routines, pickedRoutine ?? settingValue<string | null>(tables.settings, 'activeRoutineId', null))
  const views = <Segmented label="분석 보기" values={['주간 요약', '종목 추이', '체중', '업적']} selectedIndex={view} onChange={setView} />
  // 체중·업적은 지금 루틴과 상관없다 — 루틴이 없어도 볼 수 있게 먼저 그린다
  if (tables && view === 2) return <Screen title="분석">{views}<BodyWeight settings={tables.settings} /></Screen>
  if (tables && view === 3) return <Screen title="분석">{views}<Achievements tables={tables} /></Screen>
  if (!tables || !routine) return <Screen title="분석">
    {tables && views}
    <Text tone="secondary">{failed ? '기록을 열 수 없어요.' : tables ? '루틴을 만들면 운동 추이를 볼 수 있어요.' : '분석을 여는 중입니다.'}</Text>
  </Screen>
  const today = todayLocal()
  const catalog = new Map(tables.exercises.map((exercise) => [exercise.id, exercise]))
  const sessions = tables.sessions.filter((s) => s.routineId === routine.id)
  const phase = settingValue<Phase>(tables.settings, 'currentPhase', 0)
  const keys = strengthRecordKeys(sessions, routine, { includeB: phase >= 2 || routine.days.some((day) => day.exercises.some((line) => judgesByRir(routine, line))), isInverse: (key) => isInverseKey(catalog, key) })
  const recordKey = keys.find((k) => k.recordKey === pickedKey)?.recordKey ?? keys[0]?.recordKey
  const points = recordKey ? strengthTrend(sessions, recordKey) : []
  const metric = METRICS[metricIndex]
  const weeks = [4, 8, 12]
  const weekMetric = WEEK_METRICS[weekMetricIndex]
  const weekly = weeklyWorkload(sessions, today, weeks[period], routine.rules.deloadMinSessionsPerWeek, (key) => isInverseKey(catalog, key))
  const workoutsInPeriod = weekly.reduce((count, row) => count + row.count, 0)
  const sensory = sensoryTrend(sessions, routine, today)
  const substitutions = substituteUses(sessions)
  const label = (key: string) => {
    const { exerciseId, dayId } = parseRecordKey(key)
    return `${exerciseLabel(catalog, exerciseId)} · ${findDayForRecord(routine, dayId)?.name ?? dayId}`
  }

  const matchingKeys = choosing === 'exercise'
    ? keys.filter((item) => label(item.recordKey).toLowerCase().includes(exerciseQuery.trim().toLowerCase()))
    : keys

  return <Screen title="분석">
    {views}
    <Section>
      <ListRow title="분석할 루틴" icon="routine" description={routine.name} divider={false} onPress={() => setChoosing('routine')} />
    </Section>
    {view === 0 && <Section><Panel><Footprint sessions={tables.sessions} today={today} /></Panel></Section>}
    {view === 0 ? <Section>
      <Panel>
        <View style={{ gap: t.space[1] }}>
          <Text variant="title3" strong accessibilityRole="header">최근 {weeks[period]}주 운동</Text>
          <Text variant="footnote" tone="secondary" numeric>운동 {workoutsInPeriod}회</Text>
        </View>
        <Segmented label="주간 운동 기간" values={weeks.map((count) => `최근 ${count}주`)} selectedIndex={period} onChange={setPeriod} />
        <Segmented label="주간 지표" values={WEEK_METRICS.map(({ label }) => label)} selectedIndex={weekMetricIndex} onChange={setWeekMetricIndex} />
        <BarChart key={`${routine.id}/${period}`} rows={weekly.map((row) => ({
          label: row.label, value: row[weekMetric.key],
          detail: WEEK_METRICS.filter(({ key }) => key !== weekMetric.key)
            .map(({ key, unit }) => `${Math.round(row[key]).toLocaleString()}${unit}`).join(' · '),
        }))} unit={weekMetric.unit} target={weekMetric.key === 'count' ? routine.rules.deloadMinSessionsPerWeek : undefined} />
      </Panel>
    </Section> : <>
    <Section><Panel>
      {recordKey ? <>
        <ListRow title="분석할 운동" description={label(recordKey)} divider={false} onPress={() => {
          setExerciseQuery('')
          setChoosing('exercise')
        }} />
        <Segmented label="분석 지표" values={METRICS.map((m) => m.label)} selectedIndex={metricIndex} onChange={setMetricIndex} />
        {metric.key === 'volume'
          ? <BarChart key={recordKey} rows={points.slice(-12).map((point) => ({
            label: point.date.slice(5).replace('-', '/'), value: point.volume, detail: `${point.topWeight}kg × ${point.maxReps}회`,
          }))} unit={metric.unit} />
          : <TrendChart key={recordKey} points={points.map((point) => ({
            date: point.date, value: point[metric.key], detail: `${point.topWeight}kg × ${point.maxReps}회`,
          }))} unit={metric.unit} />}
      </> : <Text tone="secondary">운동 세트를 완료하면 이곳에서 종목별 변화를 볼 수 있어요.</Text>}
    </Panel></Section>
    {sensory.recordKeys.length > 0 && <Section><Collapsible title="최근 4주 감각 점수"><Panel>
      {sensory.recordKeys.map((key) => <View key={key}>
        <Text variant="footnote" tone="secondary" strong>{label(key)}</Text>
        <ScoreCells cells={sensory.buckets.map((b) => ({ label: b.label, score: b.scores[key], count: b.counts[key] }))} />
      </View>)}
      {sensory.weak.map((row) => <Text key={row.recordKey} tone="secondary">{label(row.recordKey)} · 평균 {row.average}점 ({row.count}회)</Text>)}
    </Panel></Collapsible></Section>}
    {substitutions.length > 0 && <Section><Collapsible title="대체 운동">
      <Panel><RankedBars rows={substitutions.map((item) => ({
          id: `${item.recordKey}/${item.originRecordKey}`,
          label: label(item.recordKey),
          description: `원 종목 ${label(item.originRecordKey)}`,
          value: item.count,
        }))} /></Panel>
    </Collapsible></Section>}
    </>}
    {choosing && <PageSheet title={choosing === 'routine' ? '루틴 선택' : '운동 종목 선택'} close={() => setChoosing(null)}>
      {choosing === 'exercise' && <TextField accessibilityLabel="분석할 종목 검색" placeholder="운동 이름 검색"
        value={exerciseQuery} onChangeText={setExerciseQuery} autoCorrect={false} clearButtonMode="while-editing" />}
      <Section>
        {choosing === 'routine' ? tables.routines.map((item, index) => <ListRow key={item.id} title={item.name}
          radio selected={item.id === routine.id} divider={index < tables.routines.length - 1} onPress={() => {
            if (item.id !== routine.id) { setPickedRoutine(item.id); setPickedKey(null) }
            setChoosing(null)
          }} />) : matchingKeys.map((item, index) => <ListRow key={item.recordKey} title={label(item.recordKey)}
          radio selected={item.recordKey === recordKey} divider={index < matchingKeys.length - 1}
          onPress={() => { setPickedKey(item.recordKey); setChoosing(null) }} />)}
        {choosing === 'exercise' && matchingKeys.length === 0 && <Panel><Text tone="secondary">일치하는 종목이 없어요.</Text></Panel>}
      </Section>
    </PageSheet>}
  </Screen>
}
