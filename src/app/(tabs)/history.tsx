import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { cardioText, completedCardio } from '../../core/cardio'
import { addMonths, calendarDayLabel, isSameMonth, monthLabel, todayLocal } from '../../core/dates'
import { dietMonthStats } from '../../core/diet'
import { completedSessions, doneSets, hasStrengthWork, totalDoneSets, totalVolume } from '../../core/derive'
import { calendarCells, summarize } from '../../core/history'
import { buildDietData } from '../../core/readModel'
import { isInverseKey } from '../../core/weightScale'
import { useRecords } from '../../state/store'
import { Button, DateStrip, EmptyState, Icon, ListRow, Screen, Section, Text, useTheme } from '../../ui'
import { Panel } from '../../ui/Panel'
import { MIN_TOUCH } from '../../ui/theme'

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
  if (!tables) return <Screen title="기록"><Text>기록을 여는 중입니다.</Text></Screen>
  const { sessions } = tables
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
                borderColor: ring && !chosen ? t.colors.accent.fill : 'transparent', borderWidth: 1,
                backgroundColor: chosen ? t.colors.accent.fill : pressed ? t.colors.overlayPressed : 'transparent',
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
              <CalendarMark kind={kind} color={kind === 'diet' ? t.colors.accent.fill : t.colors.textAccent} />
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
  </Screen>
}
