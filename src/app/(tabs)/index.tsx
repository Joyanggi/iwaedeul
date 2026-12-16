import { MIN_TOUCH } from '../../ui/theme'
import { readBodyLog } from '../../core/bodyLog'
import { mealSchedule } from '../../core/dietMeals'
import type { DietMeal } from '../../core/types'
import { cloudAvailable, useCloudStatus } from '../../state/cloudSync'
import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ActivityIndicator, Alert, AppState, Pressable, useWindowDimensions, View } from 'react-native'
import type { BannerId } from '../../core/bannerQueue'
import { pickedIdFor } from '../../core/dayChoice'
import { canSaveWorkout, FREE_DAY_ID } from '../../core/freeWorkout'
import { findDay } from '../../core/derive'
import { dayTitle } from '../../core/weekly'
import { monthDayLabel, todayLocal } from '../../core/dates'
import { pickActiveRoutine, pickOpenSession, settingValue } from '../../core/readModel'
import { dayPlanSummary, DELOAD_SET_PCT, MODE_SCREEN_NAME } from '../../core/setPlan'
import { stopRest } from '../../session/rest'
import { startWorkout } from '../../session/startWorkout'
import { currentRecords, finishSession, removeSession, saveRoutine, startFresh, useRecords } from '../../state/store'
import { coachLines, pickCoachLine } from '../../home/coachLine'
import { homeModel, type HomeBubble, type HomeModel } from '../../home/homeModel'
import { PART_LABEL } from '../../home/bodyRegions'
import { dayPlanParts } from '../../home/dayPlanParts'
import { MACRO_LABEL, macroShares, mealIcon } from '../../diet/mealLook'
import { FirstRunStart } from '../../onboarding/GettingStarted'
import { HelpButton } from '../../help/HelpButton'
import { SyncNotice } from '../../home/SyncNotice'
import { Badge, Banner, Bubble, Button, Flame, Icon, IconButton, PageSheet, Panel, ProgressBar, Screen, Section, Text, useTheme } from '../../ui'
import type { PartKey } from '../../ui/tones'
import type { IconName } from '../../ui/Icon'
import { WorkoutDayPicker } from '../../home/WorkoutDayPicker'

/** 말풍선 한 장의 내용(PLAN v2.9 DS3 B1). 받아들이기·닫기 버튼은 없고, 복귀 선택만 두 동작 버튼이다(R11 — 고른 쪽이 선택 상태로 남는다) */
function BubbleBody({ bubble, applyReturn, setApplyReturn, stacked }: {
  bubble: HomeBubble; applyReturn: boolean; setApplyReturn: (v: boolean) => void; stacked: boolean
}) {
  const t = useTheme()
  if (bubble.kind === 'gap') return <Text variant="subhead" strong>{bubble.message}</Text>
  // 복귀 선택: 묻는 글 한 줄 + ⓘ + 동작 버튼 둘(이름 "오랜만이라 가볍게"는 ⓘ 시트가 말한다)
  if (bubble.kind === 'return') return <>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
      <Text variant="subhead" strong style={{ flex: 1, minWidth: 0 }}>{bubble.message}</Text>
      <HelpButton topic="return" />
    </View>
    <View style={{ flexDirection: stacked ? 'column' : 'row', gap: t.space[2], marginTop: t.space[1] }}>
      {[{ title: '평소대로 할게요', on: !applyReturn, value: false }, { title: '가볍게 할게요', on: applyReturn, value: true }].map((choice) =>
        <View key={choice.title} style={stacked ? undefined : { flex: 1 }}>
          <Button title={choice.title} variant={choice.on ? 'primary' : 'secondary'} selected={choice.on} onPress={() => setApplyReturn(choice.value)} />
        </View>)}
    </View>
  </>
  return <>
    <Text variant="subhead" strong>{bubble.title}</Text>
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

/** 앱을 켤 때 한 번 — 말풍선 후보 중 무엇을 말할지 */
const COACH_SEED = Math.random()

/** weekDots 순서(월~일) — 요일 막대 아래 글자 */
const DAY_LABELS = ['월', '화', '수', '목', '금', '토', '일']

/**
 * 오늘 화면(애슬로직 틀 — docs/ATHLOGIC-SPEC.md 2절 "오늘"): 말풍선 하나 → 오늘의 운동 카드 → 식단 카드(끼니 4타일) → 2열 타일(몸무게 · 이번 주).
 * 요일 점 카드·회복 타일·근육 지도·"왜 이 운동이에요?"·백업 줄은 뺐다(7절 "뺀 기능과 이유") — 근육 지도는 분석 탭으로
 */
function Home({ m, parts, meals, weights, weighedToday, applyReturn, setApplyReturn, actions, stacked, openDiet, openRoutines, openHistory, openWeight }: {
  m: HomeModel
  parts: PartKey[]
  meals: string[]
  /** 최근 몸무게(오래된 것부터, 최대 7개) */
  weights: { date: string; kg: number }[]
  weighedToday: boolean
  applyReturn: boolean
  setApplyReturn: (v: boolean) => void
  actions: ReactNode
  /** 좁은 폭 — 나란한 버튼·타일을 세로로 */
  stacked: boolean
  openDiet: () => void
  openRoutines: () => void
  openHistory: () => void
  openWeight: () => void
}) {
  const t = useTheme()
  const { header, card, plan, bubbles, diet, week } = m
  const macros = diet.macros ? macroShares(diet.macros) : []
  // 말풍선은 한 장(애슬로직 코치 말풍선) — 복귀 선택은 답을 받아야 하니 있으면 그것을 먼저.
  // 판정 알림이 없으면 오늘 상황 한 줄(켤 때마다 다른 말), 그것도 없으면 숨긴다(사람 결정 2026-12-16)
  const bubble = bubbles.find((b) => b.kind === 'return') ?? bubbles[0]
  const coach = pickCoachLine(coachLines({
    dayName: card.resuming || card.programDone || card.dayId === FREE_DAY_ID ? undefined : card.dayName,
    trainedToday: week.dots.some((d) => d.isToday && d.count > 0),
    strengthCount: week.strengthCount, target: week.target, streak: week.streak,
    kcal: diet.kcal, goalKcal: diet.goalKcal, weighedToday,
  }), COACH_SEED)
  const coachPress = coach?.action && { diet: openDiet, weight: openWeight, history: openHistory }[coach.action]
  // 2열 타일(애슬로직 체중·수면): 아이콘 + 제목 줄, 아래 값
  const tile = (icon: IconName, title: string, value: string, label: string, onPress: () => void, extra?: ReactNode) => <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => [stacked ? undefined : { flex: 1 }, { opacity: pressed ? 0.7 : 1 }]}>
    <Section grow={!stacked}><Panel style={{ gap: t.space[1] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
        <Icon name={icon} color={t.colors.accent.text} />
        <Text variant="subhead" strong>{title}</Text>
      </View>
      <Text variant="title2" strong numeric>{value}</Text>
      {extra}
    </Panel></Section>
  </Pressable>
  // 요일 막대(짐워크 '이번주 볼륨', #162 5차): 월~일 그 날 들어 올린 무게. 운동한 날은 강조색, 빈 날은 낮은 빈 칸. 무게 합은 타일 라벨이 말한다
  const maxVolume = Math.max(1, ...week.dots.map((d) => d.volume))
  const weekVolume = Math.round(week.dots.reduce((sum, d) => sum + d.volume, 0))
  const dayBars = <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', gap: t.space[1], marginTop: t.space[1] }}>
    {week.dots.map((d, index) => <View key={d.date} style={{ flex: 1, alignItems: 'center', gap: t.space[1] }}>
      <View style={{ height: t.space[8], width: '100%', justifyContent: 'flex-end' }}>
        <View style={{ height: d.volume > 0 ? Math.max(t.space[1.5], d.volume / maxVolume * t.space[8]) : t.space[1], borderRadius: t.radius.control,
          backgroundColor: d.volume > 0 ? t.colors.accent.fill : t.colors.bgSurface }} />
      </View>
      <Text variant="caption" strong={d.isToday} tone={d.isToday ? 'accent' : 'secondary'}>{DAY_LABELS[index]}</Text>
    </View>)}
  </View>
  // 몸무게 타일(사람 검토 2026-12-16): 옆 '이번 주' 타일 막대 높이만큼 빈 칸이 생겨 최근 기록 막대로 채운다. 마지막(지금 값)만 강조색
  const last = weights.at(-1)
  const weightKg = last?.kg ?? null
  const kgs = weights.map((w) => w.kg)
  const low = Math.min(...kgs), high = Math.max(...kgs)
  const change = kgs.length > 1 ? Math.round((kgs[kgs.length - 1] - kgs[kgs.length - 2]) * 10) / 10 : null
  const weightBars = last && <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ gap: t.space[1], marginTop: t.space[1] }}>
    <View style={{ height: t.space[8], flexDirection: 'row', alignItems: 'flex-end', gap: t.space[1] }}>
      {/* 이번 주 타일처럼 7칸 — 기록이 적으면 앞 칸은 낮은 빈 칸 */}
      {[...Array<null>(7 - kgs.length).fill(null), ...kgs].map((kg, index) => <View key={index} style={{ flex: 1, borderRadius: t.radius.control,
        height: kg === null ? t.space[1] : high > low ? t.space[2] + (kg - low) / (high - low) * t.space[6] : t.space[4],
        backgroundColor: index === 6 ? t.colors.accent.fill : t.colors.bgSurface }} />)}
    </View>
    <Text variant="caption" tone="secondary" numeric>{change === null ? `${monthDayLabel(last.date)} 기록` : change === 0 ? '지난번과 같아요' : `지난번보다 ${change > 0 ? '+' : ''}${change} kg`}</Text>
  </View>
  return (
    <>
      {bubble ? <Bubble key={bubble.kind}>
        <BubbleBody bubble={bubble} applyReturn={applyReturn} setApplyReturn={setApplyReturn} stacked={stacked} />
      </Bubble> : coach && <Bubble key="coach" accessibilityLabel={coach.text} onPress={coachPress || undefined}>
        <Text variant="subhead" strong>{coach.text}</Text>
      </Bubble>}

      {/* 오늘의 운동 카드(애슬로직): 카드 안 제목 줄(아이콘 + 이름 + 루틴 칩 ›) → Day 이름·부위 칩·계획 줄·버튼. 식단 카드와 같은 틀. 파란 hero 카드는 뺐다(#162 사람 결정 2026-12-15) */}
      <Section>
        <Panel>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
            <Icon name="strength" color={t.colors.accent.text} />
            <Text variant="subhead" strong accessibilityRole="header" style={{ flex: 1 }}>{card.resuming ? '하던 운동 이어 하기' : '오늘의 운동'}</Text>
            <View style={{ flexShrink: 1, maxWidth: '62%' }}>
              <Button size="small" variant="secondary" chevron title={header.routineName} accessibilityLabel={`루틴 변경 · 현재 ${header.routineName}`} onPress={openRoutines} />
            </View>
          </View>
          <Text variant="title1" accessibilityRole="header">{card.dayName}</Text>
          {!card.programDone && parts.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[1.5] }}>
            {parts.map((part) => <Badge key={part} label={PART_LABEL[part]} />)}
          </View>}
          <Text variant="subhead">
            {plan ? [`${plan.exercises}가지 운동`, plan.sets > 0 && `${plan.sets}세트`, plan.minutes > 0 && `약 ${plan.minutes}분`].filter(Boolean).join(' · ') : card.subtitle}
          </Text>
          {actions}
        </Panel>
      </Section>

      {/* 식단 카드(애슬로직): 제목 줄 · "0 / 2224 kcal" · 끼니 타일 4개(85×101, 누르면 식단 탭) · 탄단지 막대(이왜들) */}
      <Section><Panel>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
          <Icon name="food" color={t.colors.accent.text} />
          <Text variant="subhead" strong accessibilityRole="header" style={{ flex: 1 }}>식단</Text>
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
        <View style={{ flexDirection: 'row', gap: t.space[2] }}>
          {meals.map((name) => <Pressable key={name} accessibilityRole="button" accessibilityLabel={`${name} 음식 추가`} onPress={openDiet}
            style={({ pressed }) => ({ flex: 1, minHeight: t.size.mealTile, borderRadius: t.radius.tile, padding: t.space[2], justifyContent: 'space-between',
              backgroundColor: pressed ? t.colors.fillNeutral : t.colors.bgSurface })}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <View style={{ width: t.space[6], height: t.space[6], borderRadius: t.radius.pill, backgroundColor: t.colors.fillNeutral, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="add" size={t.type.footnote} />
              </View>
              <Icon name={mealIcon(name)} color={t.colors.textSecondary} />
            </View>
            <Text variant="footnote" strong numberOfLines={1}>{name}</Text>
          </Pressable>)}
        </View>
      </Panel></Section>

      <View style={{ flexDirection: stacked ? 'column' : 'row', gap: t.space[3] }}>
        {tile('weight', '몸무게', weightKg === null ? '–' : `${weightKg} kg`, weightKg === null ? '몸무게, 아직 기록 없음, 몸무게 기록 열기' : `몸무게 ${weightKg} 킬로그램${change ? `, 지난번보다 ${change > 0 ? '+' : ''}${change} 킬로그램` : ''}, 몸무게 기록 열기`, openWeight, weightBars)}
        {tile('calendar', '이번 주', `${week.strengthCount} / ${week.target}번`,
          `이번 주 운동 ${week.strengthCount}번, 목표 ${week.target}번${weekVolume > 0 ? `, 들어 올린 무게 ${weekVolume.toLocaleString()}킬로그램` : ''}, 운동 기록 열기`, openHistory, dayBars)}
      </View>
    </>
  )
}

export default function Index() {
  const router = useRouter()
  const t = useTheme()
  const { tables, failed } = useRecords()
  const { status: cloud } = useCloudStatus()
  const [applyReturn, setApplyReturn] = useState(true)
  const { width } = useWindowDimensions()
  // 글자 크기는 고정이라(UI-STANDARD 4절) 좁은 폭만 본다
  const stackedActions = width < 355
  const [picked, setPicked] = useState<{ routineId: string; dayId: string } | null>(null)
  const [sheet, setSheet] = useState<'day' | 'deload' | null>(null)
  // 닫는 배너(백업 줄)가 오늘 화면에서 빠져 닫은 것이 없다 — homeModel 입력 모양만 지킨다
  const [dismissed] = useState<Partial<Record<BannerId, true>>>({})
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
          finishSession(open.id)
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
  function setup(next: '/plans' | '/routine-editor') {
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
  const meals = tables ? mealSchedule(undefined, settingValue<DietMeal[] | undefined>(tables.settings, 'dietMealSchedule', undefined)).map((meal) => meal.name) : []
  const bodyLog = tables ? readBodyLog(tables.settings) : []
  const lastWeight = bodyLog.at(-1)
  const streak = home?.week.streak ?? 0

  return (
    <Screen title="오늘" headerAction={<>
      <SyncNotice />
      {/* 연속 주(4절): 2주부터. 좁은 폭·큰 글자에서는 숫자만 */}
      {streak >= 2 && <Pressable accessibilityRole="button" accessibilityLabel={`${streak}주 연속, 운동 기록 보기`} onPress={() => router.navigate('/history')}
        style={({ pressed }) => ({ minHeight: MIN_TOUCH, justifyContent: 'center', borderRadius: t.radius.pill, backgroundColor: pressed ? t.colors.overlayPressed : 'transparent' })}>
        <Badge large tone="streak" label={stackedActions ? `${streak}주` : `${streak}주 연속`} leading={<Flame size={t.size.streakBadge.flame} />} />
      </Pressable>}
    </>}>
      {failed ? <Banner tone="warning" title="기록을 열 수 없습니다." message="앱을 종료한 뒤 다시 열어 주세요." /> : model === null ? <ActivityIndicator /> : model.empty ? (
        <FirstRunStart findPlan={() => setup('/plans')} createRoutine={() => setup('/routine-editor')}
          signIn={cloudAvailable && !signedIn ? () => router.navigate('/settings') : undefined} />
      ) : (
        <View style={{ gap: t.space[6] }}>
          <Home m={model} parts={heroDay ? dayPlanParts(heroDay) : []} meals={meals} weights={bodyLog.slice(-7)} weighedToday={lastWeight?.date === today} stacked={stackedActions}
            openDiet={() => router.navigate({ pathname: '/diet', params: { date: today } })} openHistory={() => router.navigate('/history')}
            openWeight={() => router.navigate({ pathname: '/analysis', params: { view: 'weight', at: String(Date.now()) } })}
            openRoutines={() => router.navigate('/history')} applyReturn={applyReturn} setApplyReturn={setApplyReturn}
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
            {/* 설명 문장은 ⓘ 시트로(문구 덜어내기, #162) — 줄인 세트와 평소 세트만 */}
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: t.space[2] }}>
              {lighter && lighter.sets > 0 && <Text strong numeric>{lighter.sets}세트 · 약 {lighter.minutes}분</Text>}
              {lighter && lighter.sets > 0 && <Text variant="footnote" tone="secondary">평소 {usual?.sets}세트</Text>}
              <HelpButton topic="lighter" />
            </View>
          </PageSheet>}
        </View>
      )}
    </Screen>
  )
}
