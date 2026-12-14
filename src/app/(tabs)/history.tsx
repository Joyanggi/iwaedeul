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
import { dayParts, PART_LABEL } from '../../home/bodyRegions'
import { useRecords } from '../../state/store'
import { Badge, Button, DateStrip, EmptyState, IconButton, ListRow, Screen, Section, Text, useTheme } from '../../ui'
import { Panel } from '../../ui/Panel'
import { MIN_TOUCH } from '../../ui/theme'

/** 달력 칸의 점(PLAN v2.9 DS6): 부위·유산소는 찬 점, 식단은 속 빈 고리 점 — 하체 초록과 모양으로 가른다 */
function Dot({ color, hollow }: { color: string; hollow?: boolean }) {
  const t = useTheme()
  return <View style={{ height: t.space[1.5], width: t.space[1.5], borderRadius: t.radius.pill, borderColor: color, borderWidth: hollow ? 1.5 : 0, backgroundColor: hollow ? 'transparent' : color }} />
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
  const routineOf = (id: string) => routines.get(id)
  const selectedParts = dayParts(selected, routineOf)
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
            const diet = grade && grade !== 'unlogged' || stats.partialDates.has(cell.date)
            const parts = dayParts(cell.sessions, routineOf)
            const strength = cell.sessions.some(hasStrengthWork)
            const cardio = cell.sessions.some((session) => completedCardio(session).length > 0)
            const chosen = date === cell.date
            const isToday = cell.date === today
            const foreground = chosen ? t.colors.onAccent : cell.inMonth ? t.colors.textPrimary : t.colors.textSecondary
            return <Pressable key={cell.date} accessibilityRole="button"
              accessibilityLabel={[cell.date, isToday && '오늘', parts.length ? parts.map((part) => PART_LABEL[part]).join('·') : strength && '근력 운동', cardio && '유산소 운동', diet && '식단 기록'].filter(Boolean).join(', ')}
              accessibilityState={{ selected: chosen }} onPress={() => { setDate(cell.date); if (!isSameMonth(cell.date, month)) setMonth(cell.date) }}
              style={({ pressed }) => ({
                flex: 1, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', gap: t.space[0.5], borderRadius: t.radius.control,
                borderColor: isToday && !chosen ? t.colors.accent.fill : 'transparent', borderWidth: 1.5,
                backgroundColor: chosen ? t.colors.accent.fill : pressed ? t.colors.overlayPressed : 'transparent',
              })}>
              <Text numeric variant="footnote" strong={chosen || isToday} style={{ color: foreground }}>{Number(cell.date.slice(8))}</Text>
              {/* 고른 날은 파란 면 위라 점을 모두 흰색으로 — 부위 이름은 아래 날 카드의 칩이 말한다 */}
              <View style={{ height: t.space[1.5], flexDirection: 'row', gap: t.space[0.5] }}>
                {parts.map((part) => <Dot key={part} color={chosen ? foreground : t.colors.part[part].fill} />)}
                {/* 부위를 못 고른 근력 날(지운 루틴·"전신"·자유 입력 부위)도 운동한 날로 보이게 회색 점 하나 */}
                {strength && parts.length === 0 && <Dot color={chosen ? foreground : t.colors.textSecondary} />}
                {cardio && <Dot color={chosen ? foreground : t.colors.part.cardio.fill} />}
                {diet && <Dot hollow color={chosen ? foreground : t.colors.success.fill} />}
              </View>
            </Pressable>
          })}
        </View>)}
      </View>
      <Panel>
        <Text numeric>{[`${Number(month.slice(5, 7))}월엔 ${trainedDays.length}일 운동했어요`, monthSets > 0 && `${monthSets}세트`].filter(Boolean).join(' · ')}</Text>
      </Panel>
    </Section>
    <Section><Panel>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
        <Text variant="title3" strong accessibilityRole="header" style={{ flex: 1 }}>{calendarDayLabel(date)}</Text>
        <IconButton title="선택한 날의 식단 기록" icon="food" onPress={() => router.navigate({ pathname: '/diet', params: { date } })} />
      </View>
      {selectedParts.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[1.5] }}>
        {selectedParts.map((part) => <Badge key={part} dot label={PART_LABEL[part]} tone={{ part }} />)}
      </View>}
      {selected.length === 0 && <EmptyState title={date > todayLocal() ? '아직 오지 않은 날이에요' : latest ? '이날은 운동 기록이 없어요' : '첫 운동을 시작해 볼까요?'}
        description={date > todayLocal() ? '그날 운동을 마치면 여기에 기록돼요.' : latest ? '쉬는 날도 운동의 일부예요.' : '첫 운동을 마치면 달력에 표시돼요.'}
        action={latest && latest.date !== date ? <Button title="최근 운동일로 이동" accessibilityLabel={`최근 운동일로 이동, ${calendarDayLabel(latest.date)}`}
          icon="calendar" variant="secondary" onPress={() => { setMonth(latest.date); setDate(latest.date) }} />
          : !latest && date <= todayLocal() ? <Button title="오늘 탭에서 시작하기" icon="play" variant="secondary" onPress={() => router.navigate('/')} /> : undefined} />}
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
