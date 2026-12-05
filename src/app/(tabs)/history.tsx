import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { cardioText } from '../../core/cardio'
import { addMonths, calendarDayLabel, isSameMonth, monthLabel, todayLocal } from '../../core/dates'
import { dietMonthStats } from '../../core/diet'
import { completedSessions, doneSets, findDayForRecord, hasStrengthWork, totalDoneSets, totalVolume } from '../../core/derive'
import { allRecordKeys, calendarCells, exerciseHistory, summarize } from '../../core/history'
import { noteHistory, noteLineText } from '../../core/noteHistory'
import { buildDietData, exerciseLabel, pickActiveRoutine, settingValue } from '../../core/readModel'
import { isInverseKey } from '../../core/weightScale'
import { TrendChart } from '../../records/Charts'
import { useRecords } from '../../state/store'
import { Button, DateStrip, Icon, ListRow, Screen, Section, Segmented, Text, TextField, useTheme } from '../../ui'
import { Panel } from '../../ui/Panel'
import { MIN_TOUCH } from '../../ui/theme'

const HISTORY_METRICS = [
  { label: '최고 중량', key: 'topWeight', unit: 'kg' },
  { label: '반복 수', key: 'totalReps', unit: '회' },
  { label: '운동량', key: 'volume', unit: 'kg' },
] as const

export default function HistoryScreen() {
  const router = useRouter()
  const t = useTheme()
  const { tables } = useRecords()
  const [date, setDate] = useState(todayLocal)
  const [month, setMonth] = useState(todayLocal)
  const [key, setKey] = useState<string | null>(null)
  const [tab, setTab] = useState(0)
  const [query, setQuery] = useState('')
  const [metricIndex, setMetricIndex] = useState(0)
  if (!tables) return <Screen title="기록"><Text>기록을 여는 중입니다.</Text></Screen>
  const { sessions } = tables
  const active = pickActiveRoutine(tables.routines, settingValue<string | null>(tables.settings, 'activeRoutineId', null))
  const catalog = new Map(tables.exercises.map((e) => [e.id, e]))
  const routines = new Map(tables.routines.map((r) => [r.id, r]))
  const diet = buildDietData({ plans: tables.dietPlans, rawDays: tables.dietDays, settings: tables.settings, sessions })
  const stats = dietMonthStats(diet.days, diet.plans, month)
  const days = calendarCells(sessions, month)
  const selected = days.find((cell) => cell.date === date)?.sessions ?? []
  const today = todayLocal()
  const latest = completedSessions(sessions).find((session) => session.date <= today)
  const trainedDays = days.filter((cell) => cell.inMonth && cell.sessions.length > 0)
  const monthSets = trainedDays.flatMap(({ sessions }) => sessions.flatMap(({ entries }) => entries))
    .reduce((total, entry) => total + doneSets(entry).length, 0)
  const keys = active ? allRecordKeys(sessions, active) : []
  const queryText = query.trim().toLowerCase()
  const nameFor = (exerciseId: string) => exerciseLabel(catalog, exerciseId)
  const hits = keys.filter((item) => (catalog.get(item.exerciseId)?.name ?? '').toLowerCase().includes(queryText) ||
    nameFor(item.exerciseId).toLowerCase().includes(queryText))
  const chosenExercise = keys.find((item) => item.recordKey === key)
  const points = key ? exerciseHistory(sessions, key) : []
  const notes = new Map(key ? noteHistory(sessions, key).map((note) => [note.sessionId, note]) : [])
  const inverse = key ? isInverseKey(catalog, key) : false
  const metric = HISTORY_METRICS[inverse ? 1 : metricIndex]
  const labels = ['월', '화', '수', '목', '금', '토', '일']

  function move(amount: number) {
    const next = addMonths(month, amount)
    setMonth(next)
    setDate(next.slice(0, 7) + '-01')
  }

  return <Screen title="기록">
    <Segmented label="기록 보기" values={['달력', '종목']} selectedIndex={tab} onChange={setTab} />
    {tab === 0 ? <>
    <Section>
      <DateStrip label={monthLabel(month)} previousLabel="이전 달" nextLabel="다음 달" resetLabel="이번 달"
        onPrevious={() => move(-1)} onNext={() => move(1)}
        onReset={() => { setMonth(today); setDate(today) }} />
      <View style={{ paddingHorizontal: t.space[2], paddingTop: t.space[1], gap: t.space[1] }}>
        <View style={{ flexDirection: 'row' }}>
          {labels.map((name) => <Text key={name} variant="footnote" tone="secondary" style={{ flex: 1, textAlign: 'center' }}>{name}</Text>)}
        </View>
        {Array.from({ length: days.length / 7 }, (_, row) => <View key={row} style={{ flexDirection: 'row' }}>
          {days.slice(row * 7, row * 7 + 7).map((cell) => {
            const grade = stats.byDate.get(cell.date)
            const ring = grade && grade !== 'unlogged' || stats.partialDates.has(cell.date)
            const strength = cell.sessions.some(hasStrengthWork)
            const cardio = cell.sessions.some((session) => session.cardio)
            const chosen = date === cell.date
            const foreground = chosen ? t.colors.onAccent : cell.inMonth ? t.colors.textPrimary : t.colors.textSecondary
            return <Pressable key={cell.date} accessibilityRole="button" accessibilityLabel={[cell.date, strength && '근력 운동', cardio && '유산소 운동', ring && '식단 기록'].filter(Boolean).join(', ')}
              accessibilityState={{ selected: chosen }} onPress={() => { setDate(cell.date); if (!isSameMonth(cell.date, month)) setMonth(cell.date) }}
              style={({ pressed }) => ({
                flex: 1, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', gap: t.space[0.5], borderRadius: t.radius.element,
                borderColor: ring && !chosen ? t.colors.accent : 'transparent', borderWidth: 1,
                backgroundColor: chosen ? t.colors.accent : pressed ? t.colors.overlayPressed : 'transparent',
              })}>
              <Text numeric variant="footnote" strong={chosen || cell.date === today} style={{ color: foreground }}>{Number(cell.date.slice(8))}</Text>
              <View style={{ height: t.space[1] }}>
                {(strength || cardio) && <View style={{
                  height: t.space[1], width: strength ? t.space[2] : t.space[1], borderRadius: t.radius.inner, backgroundColor: chosen ? foreground : t.colors.textAccent,
                }} />}
              </View>
            </Pressable>
          })}
        </View>)}
      </View>
      <Panel>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: t.space[4], rowGap: t.space[1] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
            <Icon name="strength" size={t.type.footnote} color={t.colors.textAccent} />
            <Text variant="footnote" tone="secondary" numeric><Text strong>{trainedDays.length}일</Text> 운동</Text>
          </View>
          <Text variant="footnote" tone="secondary" numeric><Text strong>{monthSets}세트</Text> 완료</Text>
        </View>
        {days.some((cell) => cell.sessions.length > 0 || stats.partialDates.has(cell.date) || (stats.byDate.has(cell.date) && stats.byDate.get(cell.date) !== 'unlogged')) &&
          <Text variant="caption1" tone="secondary">━ 근력 · • 유산소 · □ 식단</Text>}
      </Panel>
    </Section>
    <Section><Panel>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
        <Text variant="title3" strong accessibilityRole="header" style={{ flex: 1 }}>{calendarDayLabel(date)}</Text>
        <Button title="선택한 날의 식단 기록" icon="food" iconOnly variant="plain" onPress={() => router.navigate({ pathname: '/diet', params: { date } })} />
      </View>
      {selected.length === 0 && <>
        <Text variant="footnote" tone="secondary">이날은 운동 기록이 없어요.</Text>
        {latest && latest.date !== date && <Button title="최근 운동일로 이동" accessibilityLabel={`최근 운동일로 이동, ${calendarDayLabel(latest.date)}`}
          icon="calendar" variant="secondary" onPress={() => { setMonth(latest.date); setDate(latest.date) }} />}
      </>}
      {selected.map((s) => {
        const routine = routines.get(s.routineId)
        const excludeFromVolume = (recordKey: string) => isInverseKey(catalog, recordKey)
        const summary = routine ? summarize(s, routine, excludeFromVolume) : { dayName: s.dayId, setCount: totalDoneSets(s), volume: totalVolume(s, excludeFromVolume), durationMin: null }
        return <ListRow key={s.id} title={summary.dayName} value={`${summary.setCount}세트`}
          description={[`${Math.round(summary.volume)}kg`, summary.durationMin === null ? '' : `${summary.durationMin}분`, s.cardio ? cardioText(s.cardio) : ''].filter(Boolean).join(' · ')}
          onPress={() => router.push({ pathname: '/workout', params: { id: s.id } })} />
      })}
    </Panel></Section>
    </> : <Section title={chosenExercise ? nameFor(chosenExercise.exerciseId) : '종목별 기록'}>
      {keys.length === 0 && <Panel><Text tone="secondary">완료한 세트가 없습니다.</Text></Panel>}
      {chosenExercise && <Panel>
        <Button title="종목 목록" icon="previous" variant="plain" onPress={() => setKey(null)} />
        {!inverse && <Segmented label="종목 기록 지표" values={HISTORY_METRICS.map(({ label }) => label)} selectedIndex={metricIndex} onChange={setMetricIndex} />}
        {inverse && <Text variant="footnote" tone="secondary">완료한 반복 수</Text>}
        <TrendChart key={key ?? undefined} points={[...points].reverse().map((point) => ({
          date: point.date, value: point[metric.key], detail: `${point.sets.length}세트 · ${point.totalReps}회`,
        }))} unit={metric.unit} />
      </Panel>}
      {!chosenExercise && keys.length > 0 && <>
        <Panel>
          <TextField accessibilityLabel="기록에서 종목 찾기" placeholder="종목 이름 검색" value={query} onChangeText={setQuery}
            autoCorrect={false} clearButtonMode="while-editing" />
          {hits.length === 0 && <>
            <Text tone="secondary">일치하는 종목이 없어요.</Text>
            <Button title="종목 전체 보기" variant="plain" onPress={() => setQuery('')} />
          </>}
        </Panel>
        {hits.map((info, index) => <ListRow key={info.recordKey} title={nameFor(info.exerciseId)}
          description={(active && findDayForRecord(active, info.dayId)?.name) ?? undefined} value={`${info.sessionCount}회`}
          divider={index < hits.length - 1} onPress={() => setKey(info.recordKey)} />)}
      </>}
      {!!key && points.map((point) => <ListRow key={point.sessionId} title={calendarDayLabel(point.date)} description={[
        point.sets.map((s) => `${s.weight}kg×${s.reps}`).join(' · '),
        point.pain ? '통증 기록' : '',
        notes.has(point.sessionId) ? noteLineText(notes.get(point.sessionId)!) : '',
      ].filter(Boolean).join('\n')} value={inverse ? `${point.totalReps}회` : `추정 1RM ${Math.round(point.bestE1rm)}kg`}
        onPress={() => router.push({ pathname: '/workout', params: { id: point.sessionId } })} />)}
    </Section>}
  </Screen>
}
