import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { cardioText, completedCardio } from '../../core/cardio'
import { addDays, addMonths, calendarDayLabel, isSameMonth, monthLabel, todayLocal } from '../../core/dates'
import { dietMonthStats } from '../../core/diet'
import { completedSessions, doneSets, findDayForRecord, hasStrengthWork, totalDoneSets, totalVolume } from '../../core/derive'
import { allRecordKeys, calendarCells, exerciseHistory, summarize } from '../../core/history'
import { noteHistory, noteLineText } from '../../core/noteHistory'
import { buildDietData, exerciseLabel, pickActiveRoutine, settingValue } from '../../core/readModel'
import { isInverseKey } from '../../core/weightScale'
import { TrendChart } from '../../records/Charts'
import { useRecords } from '../../state/store'
import { Button, DateStrip, EmptyState, Icon, ListRow, PageSheet, Screen, Section, Segmented, Text, TextField, useTheme } from '../../ui'
import { Panel } from '../../ui/Panel'
import { MIN_TOUCH } from '../../ui/theme'

const HISTORY_METRICS = [
  { label: '최고 중량', key: 'topWeight', unit: 'kg' },
  { label: '반복 수', key: 'totalReps', unit: '회' },
  { label: '운동량', key: 'volume', unit: 'kg' },
] as const
const periods = ['최근 30일', '최근 90일', '전체 기간']
const sorts = ['루틴 순서', '기록 많은 순', '기록 적은 순']

/** 근력 막대·유산소 점은 달력 칸과 범례가 같이 쓰는 도형이다. 식단은 칸 전체의 테두리라 범례에서는 같은 색 테두리를 작은 칸으로 그린다(글자 기호는 실제 모양과 달랐다) */
function CalendarMark({ kind, color }: { kind: 'strength' | 'cardio' | 'diet'; color: string }) {
  const t = useTheme()
  if (kind === 'diet') return <View style={{ height: t.space[3], width: t.space[3], borderRadius: t.radius.inner, borderWidth: 1, borderColor: color }} />
  return <View style={{ height: t.space[1], width: kind === 'strength' ? t.space[2] : t.space[1], borderRadius: t.radius.inner, backgroundColor: color }} />
}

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
  const [period, setPeriod] = useState(2)
  const [sort, setSort] = useState(0)
  const [dayFilter, setDayFilter] = useState('')
  const [filterOpen, setFilterOpen] = useState(false)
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
  const start = period < 2 ? addDays(today, period === 0 ? -29 : -89) : null
  const inPeriod = start ? sessions.filter((session) => session.date >= start && session.date <= today) : sessions
  const keys = active ? allRecordKeys(inPeriod, active) : []
  const dayLabel = (dayId: string) => (active && findDayForRecord(active, dayId)?.name)
    ?? tables.routines.map((routine) => findDayForRecord(routine, dayId)?.name).find(Boolean) ?? dayId
  const dayOptions = [...new Set(keys.map((item) => item.dayId))]
  const queryText = query.trim().toLowerCase()
  const nameFor = (exerciseId: string) => exerciseLabel(catalog, exerciseId)
  const hits = keys.filter((item) => (!dayFilter || item.dayId === dayFilter) &&
    ((catalog.get(item.exerciseId)?.name ?? '').toLowerCase().includes(queryText) || nameFor(item.exerciseId).toLowerCase().includes(queryText)))
  if (sort !== 0) hits.sort((a, b) => sort === 1 ? b.sessionCount - a.sessionCount : a.sessionCount - b.sessionCount)
  const chosenExercise = keys.find((item) => item.recordKey === key)
  const points = key ? exerciseHistory(inPeriod, key) : []
  const notes = new Map(key ? noteHistory(sessions, key).map((note) => [note.sessionId, note]) : [])
  const inverse = key ? isInverseKey(catalog, key) : false
  const cardioMetric = points.some((point) => point.cardio)
  const metric = HISTORY_METRICS[inverse ? 1 : metricIndex]
  const filterDetails = [start ? `${start} ~ ${today}` : dayFilter && periods[period], sort !== 0 && sorts[sort]].filter(Boolean).join(' · ')
  const labels = ['월', '화', '수', '목', '금', '토', '일']

  function move(amount: number) {
    const next = addMonths(month, amount)
    setMonth(next)
    setDate(next.slice(0, 7) + '-01')
  }

  return <Screen title="기록">
    <Segmented label="기록 보기" values={['달력', '종목별']} selectedIndex={tab} onChange={setTab} />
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
            const cardio = cell.sessions.some((session) => completedCardio(session).length > 0)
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
              {/* 근력(막대)과 유산소(점)를 함께 한 날은 둘 다 그린다 */}
              <View style={{ height: t.space[1], flexDirection: 'row', gap: t.space[0.5] }}>
                {strength && <CalendarMark kind="strength" color={chosen ? foreground : t.colors.textAccent} />}
                {cardio && <CalendarMark kind="cardio" color={chosen ? foreground : t.colors.textAccent} />}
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
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: t.space[4], rowGap: t.space[1] }}>
            {([['strength', '근력'], ['cardio', '유산소'], ['diet', '식단']] as const).map(([kind, name]) => <View key={kind} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
              <CalendarMark kind={kind} color={kind === 'diet' ? t.colors.accent : t.colors.textAccent} />
              <Text variant="caption1" tone="secondary">{name}</Text>
            </View>)}
          </View>}
      </Panel>
    </Section>
    <Section><Panel>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
        <Text variant="title3" strong accessibilityRole="header" style={{ flex: 1 }}>{calendarDayLabel(date)}</Text>
        <Button title="선택한 날의 식단 기록" icon="food" iconOnly variant="plain" onPress={() => router.navigate({ pathname: '/diet', params: { date } })} />
      </View>
      {selected.length === 0 && <EmptyState title={date > todayLocal() ? '아직 오지 않은 날이에요' : '이날은 운동 기록이 없어요'}
        description={date > todayLocal() ? '그날 운동을 마치면 여기에 기록돼요.' : latest ? '쉬는 날도 운동의 일부예요.' : '첫 운동을 마치면 달력에 표시돼요.'}
        action={latest && latest.date !== date ? <Button title="최근 운동일로 이동" accessibilityLabel={`최근 운동일로 이동, ${calendarDayLabel(latest.date)}`}
          icon="calendar" variant="secondary" onPress={() => { setMonth(latest.date); setDate(latest.date) }} /> : undefined} />}
      {selected.map((s) => {
        const routine = routines.get(s.routineId)
        const excludeFromVolume = (recordKey: string) => isInverseKey(catalog, recordKey)
        const summary = routine ? summarize(s, routine, excludeFromVolume) : { dayName: s.dayId, setCount: totalDoneSets(s), volume: totalVolume(s, excludeFromVolume), durationMin: null }
        return <ListRow key={s.id} title={summary.dayName} value={summary.setCount ? `${summary.setCount}세트` : undefined}
          description={[summary.setCount ? `${Math.round(summary.volume)}kg` : '', summary.durationMin === null ? '' : `총 ${summary.durationMin}분`, ...completedCardio(s).map(cardioText)].filter(Boolean).join(' · ')}
          onPress={() => router.push({ pathname: '/workout', params: { id: s.id } })} />
      })}
    </Panel></Section>
    </> : <View style={{ gap: t.space[3] }}>
      <Text variant="title2" strong accessibilityRole="header">{chosenExercise ? nameFor(chosenExercise.exerciseId) : '종목별 기록'}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2] }}>
        <View style={{ flex: 1, minWidth: 130, gap: t.space[1] }}>
          <Text strong>{dayFilter ? dayLabel(dayFilter) : periods[period]}</Text>
          {!!filterDetails && <Text variant="footnote" tone="secondary">{filterDetails}</Text>}
        </View>
        <Button title="기간과 정렬" icon="filter" variant="secondary" onPress={() => setFilterOpen(true)} />
      </View>
      {filterOpen && <PageSheet title="기간과 정렬" close={() => setFilterOpen(false)}
        footer={<Button title="완료" onPress={() => setFilterOpen(false)} />}>
        <Section title="기간"><Segmented label="기록 기간" values={periods} selectedIndex={period} onChange={(index) => {
          setPeriod(index); setDayFilter(''); setKey(null)
        }} /></Section>
        <Section title="정렬"><Segmented label="종목 정렬" values={sorts} selectedIndex={sort} onChange={setSort} /></Section>
        <Section title="운동일">
          <ListRow title="모든 운동일" radio selected={!dayFilter} onPress={() => { setKey(null); setDayFilter('') }} />
          {dayOptions.map((dayId) => <ListRow key={dayId} title={dayLabel(dayId)} radio selected={dayId === dayFilter}
            onPress={() => { setKey(null); setDayFilter(dayId) }} />)}
        </Section>
      </PageSheet>}
      {keys.length === 0 && <Panel><EmptyState title="이 기간에 완료한 운동이 없어요" description="운동을 마치면 종목별 기록이 여기에 쌓여요." /></Panel>}
      {chosenExercise && <Section><Panel>
        <Button title="종목 목록" icon="previous" variant="plain" onPress={() => setKey(null)} />
        {!inverse && !cardioMetric && <Segmented label="종목 기록 지표" values={HISTORY_METRICS.map(({ label }) => label)} selectedIndex={metricIndex} onChange={setMetricIndex} />}
        {inverse && !cardioMetric && <Text variant="footnote" tone="secondary">완료한 반복 수</Text>}
        {cardioMetric && <Text variant="footnote" tone="secondary">운동 시간</Text>}
        <TrendChart key={key ?? undefined} points={[...points].reverse().map((point) => ({
          date: point.date, value: point.cardio?.minutes ?? point[metric.key],
          detail: point.cardio ? cardioText(point.cardio) : `${point.sets.length}세트 · ${point.totalReps}회`,
        }))} unit={cardioMetric ? '분' : metric.unit} />
      </Panel></Section>}
      {!chosenExercise && keys.length > 0 && <>
        <Panel style={{ padding: 0 }}>
          <TextField accessibilityLabel="기록에서 종목 찾기" placeholder="종목 이름 검색" value={query} onChangeText={setQuery}
            autoCorrect={false} clearButtonMode="while-editing" />
          {hits.length === 0 && <>
            <Text tone="secondary">일치하는 종목이 없어요.</Text>
            <Button title="종목 전체 보기" variant="plain" onPress={() => setQuery('')} />
          </>}
        </Panel>
        {hits.map((info) => <Section key={info.recordKey}>
          <ListRow title={nameFor(info.exerciseId)} description={dayLabel(info.dayId)} divider={false}
            icon={catalog.get(info.exerciseId)?.cardioType ? 'cardio' : 'strength'}
            value={`기록 ${info.sessionCount}회`} valueTone="accent" onPress={() => setKey(info.recordKey)} />
        </Section>)}
      </>}
      {!!key && points.map((point) => <Section key={point.sessionId}><ListRow divider={false} title={calendarDayLabel(point.date)} description={[
        point.cardio ? cardioText(point.cardio) : point.sets.map((s) => `${s.weight}kg×${s.reps}`).join(' · '),
        point.pain ? '통증 기록' : '',
        notes.has(point.sessionId) ? noteLineText(notes.get(point.sessionId)!) : '',
      ].filter(Boolean).join('\n')} value={point.cardio ? undefined : inverse ? `${point.totalReps}회` : `추정 1RM ${Math.round(point.bestE1rm)}kg`}
        onPress={() => router.push({ pathname: '/workout', params: { id: point.sessionId } })} /></Section>)}
    </View>}
  </Screen>
}
