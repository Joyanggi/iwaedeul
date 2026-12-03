import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { cardioText } from '../../core/cardio'
import { addMonths, isSameMonth, monthLabel, todayLocal } from '../../core/dates'
import { ADHERENCE_MARK, dietMarkLegend, dietMonthStats } from '../../core/diet'
import { hasStrengthWork, totalDoneSets, totalVolume } from '../../core/derive'
import { allRecordKeys, calendarCells, exerciseHistory, summarize } from '../../core/history'
import { noteHistory, noteLineText } from '../../core/noteHistory'
import { buildDietData, exerciseLabel, pickActiveRoutine, settingValue } from '../../core/readModel'
import { isInverseKey } from '../../core/weightScale'
import { useRecords } from '../../state/store'
import { Button, Collapsible, DateStrip, Divider, ListRow, Screen, Section, Text, useTheme } from '../../ui'
import { Panel } from '../../ui/Panel'
import { MIN_TOUCH } from '../../ui/theme'

export default function HistoryScreen() {
  const router = useRouter()
  const t = useTheme()
  const { tables } = useRecords()
  const [date, setDate] = useState(todayLocal)
  const [month, setMonth] = useState(todayLocal)
  const [key, setKey] = useState<string | null>(null)
  if (!tables) return <Screen title="기록"><Text>기록을 여는 중입니다.</Text></Screen>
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
  const today = todayLocal()
  const labels = ['월', '화', '수', '목', '금', '토', '일']

  function move(amount: number) {
    const next = addMonths(month, amount)
    setMonth(next)
    setDate(next.slice(0, 7) + '-01')
  }

  return <Screen title="기록">
    <Section>
      <DateStrip label={monthLabel(month)} previousLabel="이전 달" nextLabel="다음 달" resetLabel="이번 달"
        onPrevious={() => move(-1)} onNext={() => move(1)}
        onReset={() => { setMonth(today); setDate(today) }} />
      <Divider />
      <View style={{ paddingHorizontal: t.space[2], paddingTop: t.space[3], gap: t.space[1] }}>
        <View style={{ flexDirection: 'row' }}>
          {labels.map((name) => <Text key={name} variant="footnote" tone="secondary" style={{ flex: 1, textAlign: 'center' }}>{name}</Text>)}
        </View>
        {Array.from({ length: days.length / 7 }, (_, row) => <View key={row} style={{ flexDirection: 'row' }}>
          {days.slice(row * 7, row * 7 + 7).map((cell) => {
            const grade = stats.byDate.get(cell.date)
            const dietTone = grade === 'good' ? t.colors.success.text : grade === 'mid' ? t.colors.warning.text : grade === 'poor' ? t.colors.error.text : t.colors.border
            const ring = grade && grade !== 'unlogged' || stats.partialDates.has(cell.date)
            const strength = cell.sessions.some(hasStrengthWork)
            const cardio = cell.sessions.some((session) => session.cardio)
            const chosen = date === cell.date
            const foreground = chosen ? t.colors.onAccent : cell.inMonth ? t.colors.textPrimary : t.colors.textSecondary
            return <Pressable key={cell.date} accessibilityRole="button" accessibilityLabel={`${cell.date}${cell.sessions.length ? ` 운동 ${cell.sessions.length}건` : ''}${ring ? ' 식단 기록 있음' : ''}`}
              accessibilityState={{ selected: chosen }} onPress={() => { setDate(cell.date); if (!isSameMonth(cell.date, month)) setMonth(cell.date) }}
              style={({ pressed }) => ({
                flex: 1, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', gap: t.space[0.5], borderRadius: t.radius.element,
                borderColor: ring && !chosen ? dietTone : 'transparent', borderWidth: 1,
                backgroundColor: chosen ? t.colors.accent : pressed ? t.colors.overlayPressed : 'transparent',
              })}>
              <Text numeric variant="footnote" strong={chosen || cell.date === today} style={{ color: foreground }}>{Number(cell.date.slice(8))}</Text>
              <View style={{ height: t.space[1] }}>
                {(strength || cardio) && <View style={{
                  height: t.space[1], width: strength ? t.space[2] : t.space[1], borderRadius: t.radius.inner, backgroundColor: foreground,
                }} />}
              </View>
            </Pressable>
          })}
        </View>)}
      </View>
      <Collapsible title={`식단 목표 ${stats.good}/${stats.logged}일 · 표시 안내`}><Panel>
        <Text variant="footnote" tone="secondary">막대는 근력, 점은 유산소</Text>
        <Text variant="footnote" tone="secondary">{dietMarkLegend().join(' · ')}</Text>
      </Panel></Collapsible>
    </Section>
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
      <Button title={`식단 ${ADHERENCE_MARK[stats.byDate.get(date) ?? 'unlogged']}`} accessibilityLabel="선택한 날의 식단 기록" icon="food" variant="secondary" onPress={() => router.navigate({ pathname: '/diet', params: { date } })} />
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
