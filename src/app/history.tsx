import { Stack, useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { cardioText } from '../core/cardio'
import { addMonths, isSameMonth, monthLabel, todayLocal } from '../core/dates'
import { ADHERENCE_MARK, dietMarkLegend, dietMonthStats } from '../core/diet'
import { hasStrengthWork, totalDoneSets, totalVolume } from '../core/derive'
import { allRecordKeys, calendarCells, exerciseHistory, summarize } from '../core/history'
import { noteHistory, noteLineText } from '../core/noteHistory'
import { buildDietData, exerciseLabel, pickActiveRoutine, settingValue } from '../core/readModel'
import { isInverseKey } from '../core/weightScale'
import { useRecords } from '../state/store'
import { Button, Collapsible, ListRow, Screen, Section, Text, useTheme } from '../ui'
import { ButtonRow } from '../ui/Fields'
import { Panel } from '../ui/Panel'

export default function HistoryScreen() {
  const router = useRouter()
  const t = useTheme()
  const { tables } = useRecords()
  const [date, setDate] = useState(todayLocal)
  const [month, setMonth] = useState(todayLocal)
  const [key, setKey] = useState<string | null>(null)
  const header = <Stack.Screen options={{ headerShown: true, title: '기록' }} />
  if (!tables) return <Screen>{header}<Text>기록을 여는 중입니다.</Text></Screen>
  const { sessions } = tables
  const active = pickActiveRoutine(tables.routines, settingValue<string | null>(tables.settings, 'activeRoutineId', null))
  const catalog = new Map(tables.exercises.map((e) => [e.id, e]))
  const routines = new Map(tables.routines.map((r) => [r.id, r]))
  const diet = buildDietData({ plans: tables.dietPlans, rawDays: tables.dietDays, settings: tables.settings, sessions })
  const stats = dietMonthStats(diet.days, diet.plans, month)
  const days = calendarCells(sessions, month)
  const selected = days.find((cell) => cell.date === date)?.sessions ?? []
  const keys = active ? allRecordKeys(sessions, active) : []
  const points = key ? exerciseHistory(sessions, key) : []
  const notes = new Map(key ? noteHistory(sessions, key).map((note) => [note.sessionId, note]) : [])
  const labels = ['월', '화', '수', '목', '금', '토', '일']

  function move(amount: number) {
    const next = addMonths(month, amount)
    setMonth(next)
    setDate(next.slice(0, 7) + '-01')
  }

  return <Screen>{header}
    <ButtonRow items={[
      { title: '이전 달', onPress: () => move(-1) },
      { title: '이번 달', onPress: () => { const today = todayLocal(); setMonth(today); setDate(today) } },
      { title: '다음 달', onPress: () => move(1) },
    ]} />
    <Section title={monthLabel(month)}><Panel>
      <View style={{ flexDirection: 'row' }}>
        {labels.map((name) => <Text key={name} variant="footnote" tone="secondary" style={{ flex: 1, textAlign: 'center' }}>{name}</Text>)}
      </View>
      {Array.from({ length: days.length / 7 }, (_, row) => <View key={row} style={{ flexDirection: 'row' }}>
        {days.slice(row * 7, row * 7 + 7).map((cell) => {
          const grade = stats.byDate.get(cell.date)
          const dietTone = grade === 'good' ? t.colors.success.text : grade === 'mid' ? t.colors.warning.text : grade === 'poor' ? t.colors.error.text : t.colors.border
          const ring = grade && grade !== 'unlogged' || stats.partialDates.has(cell.date)
          const strength = cell.sessions.some(hasStrengthWork)
          return <Pressable key={cell.date} accessibilityRole="button" accessibilityLabel={`${cell.date}${cell.sessions.length ? ` 운동 ${cell.sessions.length}건` : ''}${ring ? ' 식단 기록 있음' : ''}`}
            accessibilityState={{ selected: date === cell.date }} onPress={() => { setDate(cell.date); if (!isSameMonth(cell.date, month)) setMonth(cell.date) }}
            style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.element, borderColor: ring ? dietTone : t.colors.bgCard, borderWidth: ring ? 1 : 0, backgroundColor: date === cell.date ? t.colors.fillNeutral : t.colors.bgCard }}>
            <Text numeric variant="footnote" tone={cell.inMonth ? 'primary' : 'secondary'}>{Number(cell.date.slice(8))}</Text>
            <Text variant="footnote">{strength ? '🔥' : cell.sessions.some((s) => s.cardio) ? '○' : ' '}</Text>
          </Pressable>
        })}
      </View>)}
      <Text variant="footnote" tone="secondary">식단 목표 달성 {stats.good}/{stats.logged}일 · {dietMarkLegend().join(' · ')}</Text>
    </Panel></Section>
    <Section title={date}><Panel>
      {selected.length === 0 && <Text tone="secondary">운동 기록이 없습니다.</Text>}
      {selected.map((s) => {
        const routine = routines.get(s.routineId)
        const inverse = (recordKey: string) => isInverseKey(catalog, recordKey)
        const summary = routine ? summarize(s, routine, inverse) : { dayName: s.dayId, setCount: totalDoneSets(s), volume: totalVolume(s, inverse), durationMin: null }
        return <ListRow key={s.id} title={summary.dayName} value={`${summary.setCount}세트`}
          description={[`${Math.round(summary.volume)}kg`, summary.durationMin === null ? '' : `${summary.durationMin}분`, s.cardio ? cardioText(s.cardio) : ''].filter(Boolean).join(' · ')}
          onPress={() => router.push({ pathname: '/workout', params: { id: s.id } })} />
      })}
      <Button title={`식단 기록 열기 ${ADHERENCE_MARK[stats.byDate.get(date) ?? 'unlogged']}`} variant="secondary" onPress={() => router.push({ pathname: '/diet', params: { date } })} />
    </Panel></Section>
    <Section><Collapsible title="종목별 기록"><Panel>
      {keys.length === 0 && <Text tone="secondary">완료한 세트가 없습니다.</Text>}
      {key && <Button title="종목 목록" variant="plain" onPress={() => setKey(null)} />}
      {!key && keys.map((info) => <ListRow key={info.recordKey} title={exerciseLabel(catalog, info.exerciseId)} description={info.dayId} value={`${info.sessionCount}회`} onPress={() => setKey(info.recordKey)} />)}
      {!!key && points.map((point) => <ListRow key={point.sessionId} title={point.date} description={[
        point.sets.map((s) => `${s.weight}kg×${s.reps}`).join(' · '),
        point.pain ? '통증 기록' : '',
        notes.has(point.sessionId) ? noteLineText(notes.get(point.sessionId)!) : '',
      ].filter(Boolean).join('\n')} value={`e1RM ${Math.round(point.bestE1rm)}`}
        onPress={() => router.push({ pathname: '/workout', params: { id: point.sessionId } })} />)}
    </Panel></Collapsible></Section>
  </Screen>
}
