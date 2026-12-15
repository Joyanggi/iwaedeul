import { MIN_TOUCH } from '../../ui/theme'
import { cloudAvailable, useCloudStatus } from '../../state/cloudSync'
import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ActivityIndicator, Alert, AppState, Pressable, useWindowDimensions, View } from 'react-native'
import type { BannerId } from '../../core/bannerQueue'
import { pickedIdFor } from '../../core/dayChoice'
import { canSaveWorkout, FREE_DAY_ID } from '../../core/freeWorkout'
import { findDay } from '../../core/derive'
import { dayTitle } from '../../core/weekly'
import { todayLocal, weekdayKo } from '../../core/dates'
import { pickActiveRoutine, pickOpenSession, settingValue } from '../../core/readModel'
import { recoveryLevel } from '../../core/recovery'
import { dayPlanSummary, DELOAD_SET_PCT, MODE_SCREEN_NAME } from '../../core/setPlan'
import { stopRest } from '../../session/rest'
import { startWorkout } from '../../session/startWorkout'
import { currentRecords, finishSession, removeSession, saveRoutine, startFresh, useRecords } from '../../state/store'
import { homeModel, type HomeBubble, type HomeModel } from '../../home/homeModel'
import { PART_LABEL, partOf } from '../../home/bodyRegions'
import { dayPlanParts } from '../../home/dayPlanParts'
import { MuscleMap } from '../../home/MuscleMap'
import { MACRO_LABEL, macroShares } from '../../diet/mealLook'
import { FirstRunStart } from '../../onboarding/GettingStarted'
import { HelpButton } from '../../help/HelpButton'
import { SyncNotice } from '../../home/SyncNotice'
import { WeekDots } from '../../home/WeekDots'
import { Badge, Banner, Bubble, Button, Flame, Icon, IconButton, ListRow, PageSheet, Panel, PartIcon, ProgressBar, Screen, Section, Text, useTheme } from '../../ui'
import type { PartKey } from '../../ui/tones'
import { WorkoutDayPicker } from '../../home/WorkoutDayPicker'

/** 말풍선 한 장의 내용(PLAN v2.9 DS3 B1). 받아들이기·닫기 버튼은 없고, 복귀 선택만 두 동작 버튼이다(R11 — 고른 쪽이 선택 상태로 남는다) */
function BubbleBody({ bubble, applyReturn, setApplyReturn, stacked }: {
  bubble: HomeBubble; applyReturn: boolean; setApplyReturn: (v: boolean) => void; stacked: boolean
}) {
  const t = useTheme()
  if (bubble.kind === 'gap') return <Text>{bubble.message}</Text>
  if (bubble.kind === 'return') return <>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
      <Text strong style={{ flex: 1, minWidth: 0 }}>{bubble.title}</Text>
      <HelpButton topic="return" />
    </View>
    <Text tone="secondary">{bubble.message}</Text>
    <View style={{ flexDirection: stacked ? 'column' : 'row', gap: t.space[2], marginTop: t.space[1] }}>
      {[{ title: '평소대로 할게요', on: !applyReturn, value: false }, { title: '가볍게 할게요', on: applyReturn, value: true }].map((choice) =>
        <View key={choice.title} style={stacked ? undefined : { flex: 1 }}>
          <Button title={choice.title} variant={choice.on ? 'primary' : 'secondary'} selected={choice.on} onPress={() => setApplyReturn(choice.value)} />
        </View>)}
    </View>
  </>
  return <>
    <Text strong>{bubble.title}</Text>
    {bubble.lines.map((line, i) => <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
      {/* 증량 = success.soft + ↑, 감량 = bgSurface + ↓(의미색 없음 — UI-STANDARD 7-2) */}
      <View accessible={false} style={{ width: t.space[5], height: t.space[5], borderRadius: t.radius.pill, alignItems: 'center', justifyContent: 'center',
        backgroundColor: line.down ? t.colors.bgSurface : t.colors.success.soft }}>
        <Icon name={line.down ? 'down' : 'up'} size={t.type.caption1} color={line.down ? t.colors.textSecondary : t.colors.success.text} />
      </View>
      <Text numeric style={{ flex: 1, minWidth: 0 }} accessibilityLabel={`${line.down ? '감량' : '증량'}, ${line.text}`}>{line.text}</Text>
    </View>)}
    {bubble.more > 0 && <Text variant="footnote" tone="secondary">외 {bubble.more}가지</Text>}
  </>
}

function Home({ m, parts, applyReturn, setApplyReturn, dismiss, actions, stacked, openDiet, openRoutines, openAccount, openHistory, openWhy }: {
  m: HomeModel
  parts: PartKey[]
  applyReturn: boolean
  setApplyReturn: (v: boolean) => void
  dismiss: (id: BannerId) => void
  actions: ReactNode
  /** 좁은 폭·큰 글자 — 나란한 버튼·타일을 세로로 */
  stacked: boolean
  openDiet: () => void
  openRoutines: () => void
  openAccount: () => void
  openHistory: () => void
  openWhy?: () => void
}) {
  const t = useTheme()
  const [bubblesOpen, setBubblesOpen] = useState(false)
  const { header, card, plan, bubbles, backup, recoveryTile, diet } = m
  const macros = diet.macros ? macroShares(diet.macros) : []
  const shown = bubblesOpen ? bubbles : bubbles.slice(0, 1)
  const tiredPart = recoveryTile.muscle ? partOf(recoveryTile.muscle) : undefined
  const tiredLevel = recoveryTile.stage ? recoveryLevel(recoveryTile.stage) : 0
  return (
    <>
      <Section tone="hero">
        <Panel style={{ padding: t.space[5] }}>
          {/* 장식 원(시안 180 · 흰 7%): hero 오른쪽 위 밖으로 잘린다. 꾸밈이라 보이스오버·누름에서 빠진다 */}
          <View accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{ position: 'absolute', width: t.size.heroDecor.size, height: t.size.heroDecor.size,
            right: t.size.heroDecor.right, top: t.size.heroDecor.top, borderRadius: t.radius.pill, backgroundColor: t.colors.heroDecor }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
            <Text variant="subhead" style={{ flex: 1 }}>
              {card.resuming ? '하던 운동 이어 하기' : '오늘 할 운동'}
            </Text>
            <View style={{ flexShrink: 1, maxWidth: '62%' }}>
              <Button size="small" variant="secondary" chevron title={header.routineName} accessibilityLabel={`루틴 변경 · 현재 ${header.routineName}`} onPress={openRoutines} />
            </View>
          </View>
          <Text variant="largeTitle" accessibilityRole="header">{card.dayName}</Text>
          {!card.programDone && parts.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[1.5] }}>
            {parts.map((part) => <Badge key={part} label={PART_LABEL[part]} />)}
          </View>}
          <Text variant="subhead">
            {plan ? [`${plan.exercises}가지 운동`, plan.sets > 0 && `${plan.sets}세트`, plan.minutes > 0 && `약 ${plan.minutes}분`].filter(Boolean).join(' · ') : card.subtitle}
          </Text>
          {actions}
        </Panel>
      </Section>

      {shown.length > 0 && <View style={{ gap: t.space[2] }}>
        {shown.map((bubble, i) => <Bubble key={bubble.kind} mascot={i === 0}>
          <BubbleBody bubble={bubble} applyReturn={applyReturn} setApplyReturn={setApplyReturn} stacked={stacked} />
        </Bubble>)}
        {bubbles.length > 1 && <View style={{ alignSelf: 'flex-start', marginStart: t.size.bubbleMascot + t.space[2] }}>
          <Button size="small" variant="plain" title={bubblesOpen ? '알림 접기' : `다른 알림 ${bubbles.length - 1}개`} onPress={() => setBubblesOpen(!bubblesOpen)} />
        </View>}
      </View>}

      <WeekDots dots={m.week.dots} target={m.week.target} strengthCount={m.week.strengthCount} openHistory={openHistory} />

      {backup && <Section>
        <ListRow icon="cloud" title={backup.title} description={backup.message} divider={false} control={<View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
          {backup.actions.includes('openAccount') && <Button size="small" variant="secondary" title="계정 설정" onPress={openAccount} />}
          {backup.actions.includes('dismiss') && <IconButton title="알림 닫기" icon="close" onPress={() => dismiss(backup.id)} />}
        </View>} />
      </Section>}

      <View style={{ flexDirection: stacked ? 'column' : 'row', gap: t.space[3] }}>
        <View style={stacked ? undefined : { flex: 1 }}><Section><Panel>
          <Text variant="subhead" strong accessibilityRole="header">근육 회복</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
            {tiredPart && <PartIcon part={tiredPart} size={52} tint={tiredLevel ? t.colors.recovery[tiredLevel - 1] : undefined} />}
            <Text variant="subhead" style={{ flex: 1, minWidth: 0 }}>{recoveryTile.text}</Text>
          </View>
        </Panel></Section></View>
        <View style={stacked ? undefined : { flex: 1 }}><Section><Panel>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
            <Text variant="subhead" strong accessibilityRole="header" style={{ flex: 1 }}>오늘 식단</Text>
            <IconButton small title="음식 기록" icon="add" onPress={openDiet} />
          </View>
          <Text variant="title1" numeric tone={diet.kcal === null ? 'secondary' : undefined} accessibilityLabel={diet.kcal === null ? '칼로리 미입력' : `${diet.kcal} kcal${diet.goalKcal ? `, 목표 ${diet.goalKcal} kcal` : ''}`}>
            {diet.kcal === null ? '–' : diet.kcal.toLocaleString()}<Text variant="footnote" tone="secondary"> {diet.goalKcal ? `/ ${diet.goalKcal.toLocaleString()} kcal` : 'kcal'}</Text>
          </Text>
          {macros.length > 0 && <ProgressBar segments={macros.map(({ macro, kcal }) => ({ value: 1, tone: { macro }, share: kcal }))}
            label={macros.map(({ macro, pct }) => `${MACRO_LABEL[macro]} ${pct}%`).join(', ')} />}
          {/* 막대는 같은 값을 글자로 같이 둔다(3.1) — 식단 탭 합계 카드와 같은 점 + 이름 + g */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: t.space[3], rowGap: t.space[1] }}>
            {([['protein', diet.proteinG], ['carb', diet.carbsG], ['fat', diet.fatG]] as const).map(([macro, grams]) =>
              <View key={macro} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1.5] }}>
                <View style={{ width: t.space[2], height: t.space[2], borderRadius: t.radius.pill, backgroundColor: t.colors.macro[macro].fill }} />
                <Text variant="footnote" tone="secondary" accessibilityLabel={grams === null ? `${MACRO_LABEL[macro]} 미입력` : undefined}>
                  {MACRO_LABEL[macro]} {grams === null ? '–' : `${grams.toLocaleString()} g`}
                </Text>
              </View>)}
          </View>
        </Panel></Section></View>
      </View>

      <MuscleMap recovery={m.recovery} everWorked={m.everWorked} />

      {/* 가운데 회색 글자 + ⓘ(시안) — 누름 44 */}
      {openWhy && <Pressable accessibilityRole="button" accessibilityLabel="왜 이 운동이에요?" onPress={openWhy}
        style={({ pressed }) => ({ alignSelf: 'center', minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: t.space[1.5], paddingHorizontal: t.space[3],
          borderRadius: t.radius.pill, backgroundColor: pressed ? t.colors.overlayPressed : 'transparent' })}>
        <Icon name="info" />
        <Text variant="subhead" tone="secondary">왜 이 운동이에요?</Text>
      </Pressable>}
    </>
  )
}

export default function Index() {
  const router = useRouter()
  const t = useTheme()
  const { tables, failed } = useRecords()
  const { status: cloud } = useCloudStatus()
  const [applyReturn, setApplyReturn] = useState(true)
  const { width, fontScale } = useWindowDimensions()
  const stackedActions = width < 355 || fontScale > 1.25
  const [picked, setPicked] = useState<{ routineId: string; dayId: string } | null>(null)
  const [sheet, setSheet] = useState<'day' | 'deload' | 'why' | null>(null)
  const [dismissed, setDismissed] = useState<Partial<Record<BannerId, true>>>({})
  const today = todayLocal()
  const signedIn = cloud.kind === 'active'
  const lastSyncAt = signedIn ? cloud.lastSyncAt : null
  const routine = tables && pickActiveRoutine(tables.routines, settingValue<string | null>(tables.settings, 'activeRoutineId', null))
  const pickedDayId = picked && routine?.id === picked.routineId ? picked.dayId : null
  const open = tables ? pickOpenSession(tables.sessions) : undefined
  // 근육 회복·진행 시간이 멈춰 보이지 않게 탭에 들어올 때와 앱이 앞으로 올 때 시각을 새로 잡는다
  const [now, setNow] = useState(() => new Date())
  useFocusEffect(useCallback(() => setNow(new Date()), []))
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') setNow(new Date()) })
    return () => listener.remove()
  }, [])
  const model = useMemo(() => (tables ? homeModel({
    tables, today, now, applyReturn, dismissed, pickedDayId,
    cloudBackup: { available: cloudAvailable, signedIn, lastSyncAt },
  }) : null), [tables, today, now, applyReturn, dismissed, pickedDayId, signedIn, lastSyncAt])

  function begin(deload = false) {
    if (!model || model.empty) return
    const latest = currentRecords()
    if (!latest) return
    const open = pickOpenSession(latest.sessions)
    const launch = () => {
      try {
        if (startWorkout(currentRecords() ?? latest, model.card.dayId, deload, applyReturn)) {
          setPicked(null)
          setApplyReturn(true)
          setSheet(null)
          router.push('/workout')
        }
      } catch {
        Alert.alert('운동을 시작하지 못했습니다.')
      }
    }
    if (open && model.card.resuming && !deload) {
      router.push('/workout')
      return
    }
    if (!open) {
      launch()
      return
    }
    Alert.alert('진행 중인 운동', '새 운동을 시작하기 전에 현재 운동을 정리하세요.', [
      { text: '이어서 하기', style: 'cancel', onPress: () => {
        setPicked(null)
        router.push('/workout')
      } },
      // 저장할 수 없는 운동(종목 0개 자유 운동)에는 "마치고 시작"이 없다 — 이어서·버리고 시작만(canSaveWorkout)
      ...(canSaveWorkout(open) ? [{ text: '마치고 시작', onPress: () => {
        try {
          if (!finishSession(open.id)) return
          stopRest(open.id)
          launch()
        } catch { Alert.alert('운동을 저장하지 못했습니다.') }
      } }] : []),
      { text: '버리고 시작', style: 'destructive', onPress: () => {
        Alert.alert('진행 중인 기록을 삭제할까요?', '이 운동에 입력한 세트가 삭제됩니다.', [
          { text: '취소', style: 'cancel' },
          { text: '삭제하고 시작', style: 'destructive', onPress: () => {
            try { removeSession(open.id); stopRest(open.id); launch() } catch { Alert.alert('운동을 삭제하지 못했습니다.') }
          } },
        ])
      } },
    ])
  }

  // 완료 카드의 [다시 시작] — 저장하는 것은 시각 하나. 그 뒤에 시작한 운동만 진행 위치를 센다 (WK1 4.4)
  function restart() {
    if (!routine) return
    try { saveRoutine({ ...routine, restartedAt: new Date().toISOString() }) } catch { Alert.alert('다시 시작하지 못했습니다.') }
  }

  // 종목 카탈로그만 넣고 이동한다. 루틴을 만들지 않고 돌아오면 다시 첫 실행 카드다(PLAN v2.7 PD5)
  function setup(next: '/plans' | '/routine-editor' | '/routine-import') {
    try {
      startFresh()
      router.push(next)
    } catch {
      Alert.alert('초기 설정을 저장하지 못했습니다.')
    }
  }

  const home = model && !model.empty ? model : null
  const heroDay = home && routine ? findDay(routine, home.card.dayId) : undefined
  // 가볍게 시트 숫자 — `begin(true)`가 시작하는 Day(= 카드 Day)와 세션을 만들 때와 같은 세트 계산(R7·R9). 표시만 한다
  const lighter = heroDay && dayPlanSummary(heroDay, DELOAD_SET_PCT)
  const usual = heroDay && dayPlanSummary(heroDay, 0)
  // 추천 근거 한 문장(복귀 말풍선이 있으면 빼는 지금 규칙) + 오래 안 한 Day 줄 — "왜 이 운동이에요?" 시트(B4)
  const why = home ? [!home.bubbles.some((b) => b.kind === 'return') && home.card.reason, home.card.staleLine].filter(Boolean) : []
  const streak = home?.week.streak ?? 0
  const [, month, day] = today.split('-')

  return (
    <Screen title="오늘" subtitle={`${Number(month)}월 ${Number(day)}일 ${weekdayKo(today)}요일`} headerAction={<>
      <SyncNotice />
      {/* 연속 주(4절): 2주부터. 좁은 폭·큰 글자에서는 숫자만 */}
      {streak >= 2 && <Pressable accessibilityRole="button" accessibilityLabel={`${streak}주 연속, 운동 기록 보기`} onPress={() => router.navigate('/history')}
        style={({ pressed }) => ({ minHeight: MIN_TOUCH, justifyContent: 'center', borderRadius: t.radius.pill, backgroundColor: pressed ? t.colors.overlayPressed : 'transparent' })}>
        <Badge large tone="streak" label={stackedActions ? `${streak}주` : `${streak}주 연속`} leading={<Flame size={t.size.streakBadge.flame} />} />
      </Pressable>}
    </>}>
      {failed ? <Banner tone="warning" title="기록을 열 수 없습니다." message="앱을 종료한 뒤 다시 열어 주세요." /> : model === null ? <ActivityIndicator /> : model.empty ? (
        <FirstRunStart findPlan={() => setup('/plans')} createRoutine={() => setup('/routine-editor')} importText={() => setup('/routine-import')}
          signIn={cloudAvailable && !signedIn ? () => router.navigate('/settings') : undefined} />
      ) : (
        <View style={{ gap: t.space[6] }}>
          <Home m={model} parts={heroDay ? dayPlanParts(heroDay) : []} stacked={stackedActions} openDiet={() => router.navigate({ pathname: '/diet', params: { date: today } })}
            openAccount={() => router.navigate('/settings')} openHistory={() => router.navigate('/history')}
            openWhy={!model.card.programDone && model.card.dayId !== FREE_DAY_ID && (why.length > 0 || model.scores.length > 0) ? () => setSheet('why') : undefined}
            openRoutines={() => router.push('/routines')} applyReturn={applyReturn} setApplyReturn={setApplyReturn} dismiss={(id) => setDismissed((d) => ({ ...d, [id]: true }))}
            actions={<>
              {model.card.programDone
                ? <Button size="large" title="다시 시작" accessibilityLabel={`다시 시작, ${routine ? dayTitle(routine.days[0]) : ''}부터`} icon="repeat" onPress={restart} />
                : <Button size="large" title={model.card.resuming ? '운동 이어서 하기' : '운동 시작'} accessibilityLabel={model.card.cta} icon="play" onPress={() => begin()} />}
              <View style={{ flexDirection: stackedActions ? 'column' : 'row', gap: t.space[2] }}>
                <View style={stackedActions ? undefined : { flex: 1 }}><Button title="다른 Day" icon="swap" variant="secondary" onPress={() => setSheet('day')} /></View>
                {/* 자유 운동 카드에는 줄일 계획 세트가 없어 가볍게 하기가 없다 — "다른 Day"가 한 줄을 다 쓴다(#155) */}
                {!model.card.programDone && model.card.dayId !== FREE_DAY_ID && <View style={stackedActions ? undefined : { flex: 1 }}><Button title="가볍게 하기" icon="lighter"
                  variant="secondary" onPress={() => setSheet('deload')} disabled={model.card.resuming} /></View>}
              </View>
            </>} />
          {sheet === 'day' && routine && <WorkoutDayPicker routine={routine} currentDayId={model.card.dayId}
            recommendedDayId={model.card.recommendedDayId} openDayId={open?.dayId} programDone={model.card.programDone} close={() => setSheet(null)} select={(dayId) => {
              const next = pickedIdFor(dayId, model.card.recommendedDayId, open?.dayId, model.card.programDone)
              setPicked(next === null ? null : { routineId: routine.id, dayId: next })
              setSheet(null)
            }} />}
          {sheet === 'deload' && <PageSheet compact title={MODE_SCREEN_NAME.deload} close={() => setSheet(null)}
            footer={<Button size="large" title="가벼운 운동 시작" icon="play" onPress={() => { setSheet(null); begin(true) }} />}>
            <Text variant="title2" strong>{model.card.dayName}</Text>
            {lighter && lighter.sets > 0 && <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: t.space[2] }}>
              <Text strong numeric>{lighter.sets}세트 · 약 {lighter.minutes}분</Text>
              <Text variant="footnote" tone="secondary">평소 {usual?.sets}세트</Text>
            </View>}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
              <Text tone="secondary" style={{ flex: 1, minWidth: 0 }}>평소 중량으로 세트 수를 절반 정도로 줄여요.</Text>
              <HelpButton topic="lighter" />
            </View>
          </PageSheet>}
          {sheet === 'why' && <PageSheet title="왜 이 운동이에요?" close={() => setSheet(null)}>
            {why.length > 0 && <Section><Panel><Text>{why.join(' · ')}</Text></Panel></Section>}
            {model.scores.length > 0 && <Section>
              {model.scores.map((s, i) => <ListRow key={s.dayId} title={s.penalized ? `${s.name} · 회복 우선` : s.name} description={s.detail} value={s.scoreText}
                divider={i < model.scores.length - 1} />)}
            </Section>}
            {model.scores.length > 0 && <Text variant="footnote" tone="secondary">★ 이번 주 아직 운동하지 않은 부위</Text>}
          </PageSheet>}
        </View>
      )}
    </Screen>
  )
}
