import { useRouter } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { Alert, Animated, Pressable, View } from 'react-native'
import { cardioText, completedCardio } from '../../core/cardio'
import { addMonths, calendarDayLabel, daysBetween, formatClock, isSameMonth, monthDayLabel, monthLabel, todayLocal } from '../../core/dates'
import { lastDoneText } from '../../core/dayGap'
import { dietMonthStats } from '../../core/diet'
import { completedSessions, doneSets, hasStrengthWork, totalDoneSets, totalVolume } from '../../core/derive'
import { sessionDayName } from '../../core/freeWorkout'
import { calendarCells, summarize } from '../../core/history'
import { buildDietData, deletableRoutineIds, pickActiveRoutine, pickOpenSession, settingValue } from '../../core/readModel'
import type { Session } from '../../core/types'
import { isWeeklyRoutine, weekNumbers } from '../../core/weekly'
import { isInverseKey } from '../../core/weightScale'
import { dayParts, PART_LABEL } from '../../home/bodyRegions'
import { removeRoutine, useRecords } from '../../state/store'
import { Badge, Button, DateStrip, EmptyState, Icon, Mascot, Screen, Section, Segmented, SwipeToDelete, Text, useTheme } from '../../ui'
import type { IconName } from '../../ui/Icon'
import { useSlideIn } from '../../ui/motion'
import { Panel } from '../../ui/Panel'

/** 달력 칸의 작은 칩(애슬로직 실측 — docs/ATHLOGIC-SPEC.md 2절 "운동 탭" 달력: 칩 높이 16 r8, 칸마다 둘까지): 부위는 accent, 식단은 success */
function CellChip({ label, tone }: { label: string; tone: 'accent' | 'success' }) {
  const t = useTheme()
  return <View style={{ height: t.space[4], paddingHorizontal: t.space[1], borderRadius: t.radius.inner, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors[tone].soft }}>
    <Text variant="caption2" strong numberOfLines={1} style={{ color: t.colors[tone].text }}>{label}</Text>
  </View>
}

/** 운동 탭 카드(애슬로직 "내 루틴"·운동 기록 리스트, #162 4차): 왼쪽 원 아이콘 56 + 이름 + 아래 줄, 카드 전체가 버튼. inset = 카드 면 위에 놓인 카드(한 칸 밝게) */
function TileCard({ icon, title, label, inset, onPress, children }: { icon: IconName; title: string; label: string; inset?: boolean; onPress: () => void; children: ReactNode }) {
  const t = useTheme()
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.space[4], padding: t.space[4], borderRadius: t.radius.card,
      backgroundColor: pressed ? t.colors.fillNeutral : inset ? t.colors.bgRow : t.colors.bgCard })}>
    <View style={{ width: t.size.tile.icon, height: t.size.tile.icon, borderRadius: t.radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: inset ? t.colors.bgCard : t.colors.bgRow }}>
      <Icon name={icon} size={t.type.title3} color={t.colors.textSecondary} />
    </View>
    <View style={{ flex: 1, minWidth: 0, gap: t.space[1.5] }}>
      <Text variant="body" strong numberOfLines={1}>{title}</Text>
      {children}
    </View>
  </Pressable>
}

/** 카드 아래 줄의 아이콘 + 짧은 글(애슬로직 "🕐 오늘 · 오후 2:28   ↗ 1세트   ⏱ 0분") */
function Meta({ items }: { items: [IconName, string][] }) {
  const t = useTheme()
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: t.space[3], rowGap: t.space[1] }}>
    {items.map(([icon, text]) => <View key={text} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
      <Icon name={icon} size={t.type.footnote} color={t.colors.textSecondary} />
      <Text variant="footnote" tone="secondary" numeric>{text}</Text>
    </View>)}
  </View>
}

/** 캘린더가 위에서 스르륵 내려온다(애슬로직, #162 4차) — 캘린더로 바꿀 때마다 다시 붙어서 움직인다. 줄이기 설정이면 그대로 */
function SlideDown({ children }: { children: ReactNode }) {
  const t = useTheme()
  const slide = useSlideIn(-t.size.calendarCell * 6)
  return <View style={{ overflow: 'hidden' }}><Animated.View style={slide}>{children}</Animated.View></View>
}

export default function HistoryScreen() {
  const router = useRouter()
  const t = useTheme()
  const { tables } = useRecords()
  const [date, setDate] = useState(todayLocal)
  const [month, setMonth] = useState(todayLocal)
  // 운동 기록 보기: 0 캘린더 · 1 리스트(애슬로직 토글)
  const [view, setView] = useState(0)
  if (!tables) return <Screen title="운동"><Text>기록을 여는 중입니다.</Text></Screen>
  const { sessions } = tables
  const active = pickActiveRoutine(tables.routines, settingValue<string | null>(tables.settings, 'activeRoutineId', null))
  const myRoutines = active ? [active, ...tables.routines.filter((r) => r.id !== active.id)] : tables.routines
  // 진행 중인 운동이 있으면 루틴을 만들거나 바꾸지 않는다(루틴 화면과 같은 규칙)
  const blocked = Boolean(pickOpenSession(sessions))
  const deletable = deletableRoutineIds(tables.routines, sessions, active?.id)
  const catalog = new Map(tables.exercises.map((e) => [e.id, e]))
  const routines = new Map(tables.routines.map((r) => [r.id, r]))
  const diet = buildDietData({ plans: tables.dietPlans, rawDays: tables.dietDays, settings: tables.settings, sessions })
  const stats = dietMonthStats(diet.days, diet.plans, month)
  const days = calendarCells(sessions, month)
  const selected = days.find((cell) => cell.date === date)?.sessions ?? []
  const routineOf = (id: string) => routines.get(id)
  const selectedParts = dayParts(selected, routineOf)
  const today = todayLocal()
  const done = completedSessions(sessions)
  const latest = done.find((session) => session.date <= today)
  const trainedDays = days.filter((cell) => cell.inMonth && cell.sessions.length > 0)
  const monthSets = trainedDays.flatMap(({ sessions }) => sessions.flatMap(({ entries }) => entries))
    .reduce((total, entry) => total + doneSets(entry).length, 0)
  const labels = ['월', '화', '수', '목', '금', '토', '일']
  const excludeFromVolume = (recordKey: string) => isInverseKey(catalog, recordKey)
  const summaryOf = (s: Session) => {
    const routine = routines.get(s.routineId)
    return routine ? summarize(s, routine, excludeFromVolume) : { dayName: sessionDayName(undefined, s.dayId), setCount: totalDoneSets(s), volume: totalVolume(s, excludeFromVolume), durationMin: null }
  }
  const openSession = (s: Session) => router.push({ pathname: '/workout', params: { id: s.id } })

  function move(amount: number) {
    const next = addMonths(month, amount)
    setMonth(next)
    setDate(next.slice(0, 7) + '-01')
  }

  const calendar = <SlideDown>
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
          // 칩 둘까지: 부위(없으면 근력/유산소) 먼저, 식단은 마지막 — 넘치면 "+n"
          const chips = [...(parts.length ? parts.map((part) => PART_LABEL[part]) : [strength && '근력', cardio && '유산소'].filter((x): x is string => !!x)).map((label) => ({ label, tone: 'accent' as const })),
            ...(diet ? [{ label: '식단', tone: 'success' as const }] : [])]
          const shown = chips.length > 2 ? [chips[0], { label: `+${chips.length - 1}`, tone: 'accent' as const }] : chips
          return <Pressable key={cell.date} accessibilityRole="button"
            accessibilityLabel={[cell.date, isToday && '오늘', parts.length ? parts.map((part) => PART_LABEL[part]).join('·') : strength && '근력 운동', cardio && '유산소 운동', diet && '식단 기록'].filter(Boolean).join(', ')}
            accessibilityState={{ selected: chosen }} onPress={() => { setDate(cell.date); if (!isSameMonth(cell.date, month)) setMonth(cell.date) }}
            style={({ pressed }) => ({
              flex: 1, minHeight: t.size.calendarCell, alignItems: 'stretch', paddingTop: t.space[1], paddingHorizontal: t.space[0.5], gap: t.space[0.5], borderRadius: t.radius.tile,
              backgroundColor: chosen ? t.colors.accent.soft : pressed ? t.colors.overlayPressed : 'transparent',
            })}>
            {/* 오늘 = 파란 원 숫자(애슬로직), 고른 날 = 연한 파란 칸 */}
            <View style={{ alignSelf: 'center', width: t.space[6], height: t.space[6], borderRadius: t.radius.pill, alignItems: 'center', justifyContent: 'center',
              backgroundColor: isToday ? t.colors.accent.fill : 'transparent' }}>
              <Text numeric variant="footnote" strong={chosen || isToday} style={{ color: isToday ? t.colors.onAccent : cell.inMonth ? t.colors.textPrimary : t.colors.textSecondary }}>{Number(cell.date.slice(8))}</Text>
            </View>
            {shown.map((chip) => <CellChip key={chip.label} label={chip.label} tone={chip.tone} />)}
          </Pressable>
        })}
      </View>)}
    </View>
    <Panel>
      <Text numeric>{[`${Number(month.slice(5, 7))}월엔 ${trainedDays.length}일 운동했어요`, monthSets > 0 && `${monthSets}세트`].filter(Boolean).join(' · ')}</Text>
    </Panel>
  </SlideDown>

  // 리스트(애슬로직): 이 달에 끝낸 운동을 최근 것부터 카드로 — 부위 칩 + 날짜·시각 · 세트 · 시간
  const monthDone = done.filter((s) => isSameMonth(s.date, month))
  const list = <View style={{ padding: t.space[3], gap: t.space[3] }}>
    {monthDone.length === 0 && <EmptyState title="이 달은 운동 기록이 없어요" />}
    {monthDone.map((s) => {
      const summary = summaryOf(s)
      const parts = dayParts([s], routineOf)
      const meta: [IconName, string][] = [['calendar', `${monthDayLabel(s.date)} · ${formatClock(s.startedAt)}`]]
      if (summary.setCount) meta.push(['strength', `${summary.setCount}세트`])
      if (summary.durationMin !== null) meta.push(['timer', `${summary.durationMin}분`])
      return <TileCard key={s.id} inset icon={parts.length ? 'strength' : 'cardio'} title={summary.dayName}
        label={[summary.dayName, ...parts.map((part) => PART_LABEL[part]), ...meta.map(([, text]) => text), ...completedCardio(s).map(cardioText)].join(', ')}
        onPress={() => openSession(s)}>
        {parts.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[1.5] }}>
          {parts.map((part) => <Badge key={part} label={PART_LABEL[part]} />)}
        </View>}
        <Meta items={meta} />
      </TileCard>
    })}
  </View>

  {/* 운동 탭(애슬로직: 내 루틴 → 운동 프로그램 → 운동 기록 [캘린더|리스트]). 탭 이름만 "운동"이고 경로 /history는 그대로(사람 결정 2026-12-15) */}
  return <Screen title="운동">
    <Section title="내 루틴" card={false}>
      <View style={{ gap: t.space[3] }}>
        {myRoutines.map((r) => {
          const last = done.find((s) => s.routineId === r.id && s.date <= today)
          const lastText = lastDoneText(last ? daysBetween(last.date, today) : null)
          const shape = isWeeklyRoutine(r) ? `${weekNumbers(r).length}주 · 주 ${r.weeklySessions ?? r.days.length}일` : `운동일 ${r.days.length}개`
          // 누르면 그 루틴의 상세(옛 루틴 관리 화면 삭제, 사람 결정 2026-12-16). 삭제는 목록 항목 삭제 규칙대로 밀기(UI-STANDARD 2절)
          return <SwipeToDelete key={r.id} enabled={deletable.has(r.id)} label={`${r.name} 삭제`}
            onDelete={() => Alert.alert('루틴을 삭제할까요?', r.name, [
              { text: '취소', style: 'cancel' },
              { text: '삭제', style: 'destructive', onPress: () => {
                try { removeRoutine(r.id) } catch (e) { Alert.alert('루틴을 삭제하지 못했습니다.', e instanceof Error ? e.message : undefined) }
              } },
            ])}><TileCard icon="routine" title={r.name} label={[r.name, r.id === active?.id && '사용 중', shape, lastText].filter(Boolean).join(', ')}
            onPress={() => router.push({ pathname: '/routine', params: { id: r.id } })}>
            {/* 두 줄: 이름 / 칩 + 마지막 운동(사람 지적 2026-12-16) */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[1.5] }}>
              {r.id === active?.id && <Badge tone="accent" label="사용 중" />}
              <Badge label={shape} />
              <Meta items={[['timer', lastText]]} />
            </View>
          </TileCard></SwipeToDelete>
        })}
        <View style={{ alignSelf: 'center' }}>
          <Button variant="secondary" icon="add" title="루틴 직접 만들기" disabled={blocked} onPress={() => router.push('/routine-editor')} />
        </View>
      </View>
    </Section>
    <Section title="운동 프로그램" card={false}>
      {/* 애슬로직 "프로그램 둘러보기" 카드: 우리 기본 플랜(목표·날 수에 맞춘 루틴)을 고르는 곳 — 둘러보기는 운동 중에도 된다(시작은 플랜 화면이 막는다) */}
      <Pressable accessibilityRole="button" accessibilityLabel="프로그램 둘러보기, 목표와 운동 날 수에 맞춘 기본 플랜을 골라요"
        onPress={() => router.push({ pathname: '/plans', params: { start: 'browse' } })}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingLeft: t.space[4], paddingRight: t.space[3], paddingVertical: t.space[3],
          borderRadius: t.radius.card, backgroundColor: pressed ? t.colors.fillNeutral : t.colors.bgCard })}>
        <View style={{ flex: 1, minWidth: 0, gap: t.space[1] }}>
          <Text variant="body" strong>프로그램 둘러보기</Text>
          <Text variant="footnote" tone="secondary">목표와 운동 날 수에 맞춘 기본 플랜을 골라요</Text>
        </View>
        <Mascot size={t.size.tile.mascot} />
      </Pressable>
    </Section>
    <Section title="운동 기록" trailing={<View style={{ width: t.size.segmentedInline }}>
      <Segmented label="운동 기록 보기" values={['캘린더', '리스트']} selectedIndex={view} onChange={setView} />
    </View>}>
      <DateStrip label={monthLabel(month)} previousLabel="이전 달" nextLabel="다음 달" resetLabel="이번 달"
        onPrevious={() => move(-1)} onNext={() => move(1)}
        onReset={() => { setMonth(today); setDate(today) }} />
      {view === 0 ? calendar : list}
    </Section>
    {view === 0 && <Section><Panel>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
        <Text variant="title3" strong accessibilityRole="header" style={{ flex: 1 }}>{calendarDayLabel(date)}</Text>
        <Button size="small" variant="secondary" icon="food" title="식단" accessibilityLabel="선택한 날의 식단 기록" onPress={() => router.navigate({ pathname: '/diet', params: { date } })} />
      </View>
      {selectedParts.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[1.5] }}>
        {selectedParts.map((part) => <Badge key={part} label={PART_LABEL[part]} />)}
      </View>}
      {selected.length === 0 && <EmptyState title={date > todayLocal() ? '아직 오지 않은 날이에요' : latest ? '이날은 운동 기록이 없어요' : '첫 운동을 시작해 볼까요?'}
        action={latest && latest.date !== date ? <Button title="최근 운동일로 이동" accessibilityLabel={`최근 운동일로 이동, ${calendarDayLabel(latest.date)}`}
          icon="calendar" variant="secondary" onPress={() => { setMonth(latest.date); setDate(latest.date) }} />
          : !latest && date <= todayLocal() ? <Button title="오늘 탭에서 시작하기" icon="play" variant="secondary" onPress={() => router.navigate('/')} /> : undefined} />}
      {selected.map((s) => {
        const summary = summaryOf(s)
        const meta: [IconName, string][] = [['calendar', formatClock(s.startedAt)]]
        if (summary.setCount) meta.push(['strength', `${summary.setCount}세트 · ${Math.round(summary.volume)}kg`])
        if (summary.durationMin !== null) meta.push(['timer', `${summary.durationMin}분`])
        for (const text of completedCardio(s).map(cardioText)) meta.push(['cardio', text])
        return <TileCard key={s.id} inset icon={hasStrengthWork(s) ? 'strength' : 'cardio'} title={summary.dayName}
          label={[summary.dayName, ...meta.map(([, text]) => text)].join(', ')} onPress={() => openSession(s)}>
          <Meta items={meta} />
        </TileCard>
      })}
    </Panel></Section>}
  </Screen>
}
