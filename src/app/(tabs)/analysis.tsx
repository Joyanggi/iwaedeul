import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { weeklyWorkload } from '../../core/analysis'
import { readBodyLog } from '../../core/bodyLog'
import { muscleBars, weekDots } from '../../core/dashboard'
import { volumeAnalogy, weekStreak, workoutFootprint } from '../../core/consistency'
import { completedSessions, weeklyVolume } from '../../core/derive'
import { DIET_GOALS_KEY, readDietGoals } from '../../core/dietGoals'
import { sessionDayOf } from '../../core/freeWorkout'
import { calendarDayLabel, todayLocal } from '../../core/dates'
import { buildDietData, exerciseLabel, pickActiveRoutine, settingValue } from '../../core/readModel'
import { parseRecordKey } from '../../core/types'
import { isInverseKey } from '../../core/weightScale'
import { PART_LABEL } from '../../home/bodyRegions'
import { MuscleMap } from '../../home/MuscleMap'
import { muscleRecovery } from '../../core/recovery'
import { Achievements } from '../../records/Achievements'
import { DAY_PAGE, analysisExercises, bestSetText, dietFootprint, exerciseDays, exerciseTrend, otherRoutineInPeriod, partBalance, setCountText, trendTitle, weekChange, weekKcal, weightChange } from '../../records/analysisModel'
import { BodyWeight } from '../../records/BodyWeight'
import { DayBars, Sparkline, TrendChart, WeekBars } from '../../records/Charts'
import { ExerciseDays } from '../../records/ExerciseDays'
import { FOOTPRINT_WEEKS, Footprint } from '../../records/Footprint'
import { HELP_TOPICS } from '../../help/helpTopics'
import { useRecords } from '../../state/store'
import { Badge, Button, Collapsible, HelpSheet, Icon, IconButton, ListRow, PageSheet, Screen, Section, StatTile, Text, TextField, useTheme } from '../../ui'
import type { IconName } from '../../ui/Icon'
import { Panel } from '../../ui/Panel'

const PERIODS = [4, 8, 12]

type Tables = NonNullable<ReturnType<typeof useRecords>['tables']>

/** 절 제목(애슬로직 분석: 운동 · 식단 · 습관) — 아래 카드들의 묶음 이름 */
function GroupTitle({ children }: { children: string }) {
  const t = useTheme()
  return <Text variant="title2" accessibilityRole="header" style={{ marginTop: t.space[2], paddingHorizontal: t.space[1] }}>{children}</Text>
}

/** 2열 카드(애슬로직 분석 193×245): 아이콘 + 제목 줄, 큰 값, 아래 그림. 누르면 상세(시트·다른 탭) */
function Tile({ icon, title, value, label, onPress, children }: { icon: IconName; title: string; value: string; label: string; onPress: () => void; children?: ReactNode }) {
  const t = useTheme()
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ flex: 1, minWidth: 0, opacity: pressed ? 0.7 : 1 })}>
    <Section grow><Panel style={{ minHeight: t.size.analysisTile, gap: t.space[1], justifyContent: 'space-between' }}>
      <View style={{ gap: t.space[1] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
          <Icon name={icon} color={t.colors.accent.text} />
          <Text variant="subhead" strong numberOfLines={1} style={{ flexShrink: 1 }}>{title}</Text>
        </View>
        <Text variant="title2" strong numeric numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      </View>
      {children}
    </Panel></Section>
  </Pressable>
}

/**
 * 분석 탭(#162 애슬로직 틀 — docs/ATHLOGIC-SPEC.md 1절 "분석"): 운동(근육 회복 · 운동 횟수/들어 올린 무게 2열 · 근력 향상도) → 식단(영양 섭취량/몸무게 흐름 2열) → 습관(운동·식단 발자취 · 메달).
 * 옛 보기(한 주 요약·운동별·몸무게·메달 Segmented)는 카드를 누르면 여는 시트로 내렸다. 회복 점수·활동 대사량·수면·의견 보내기는 데이터가 없어 만들지 않는다
 */
export default function AnalysisScreen() {
  const { tables, failed } = useRecords()
  const t = useTheme()
  const router = useRouter()
  // 오늘 탭 몸무게 타일에서 오면 몸무게 시트를 연다. 탭은 한 번 뜨면 남아 있어서, 누를 때마다 바뀌는 at으로 새로 온 것을 알아본다
  const params = useLocalSearchParams<{ view?: string; at?: string }>()
  const [sheet, setSheet] = useState<'weight' | 'medal' | null>(params.view === 'weight' ? 'weight' : null)
  const [arrived, setArrived] = useState(params.at)
  if (params.at !== arrived) {
    setArrived(params.at)
    if (params.view === 'weight') setSheet('weight')
  }
  if (!tables) return <Screen title="분석">
    <Text tone="secondary">{failed ? '기록을 열 수 없어요.' : '분석을 여는 중입니다.'}</Text>
  </Screen>
  const today = todayLocal()
  // 식단은 한 읽기 길(buildDietData — 옛 나눈 식단표의 훈련일 바로잡기)을 거친다. 식단 탭·오늘·메달과 같은 날을 같은 값으로 본다
  const diet = buildDietData({ plans: tables.dietPlans, rawDays: tables.dietDays, settings: tables.settings, sessions: tables.sessions })
  const kcal = weekKcal(diet.days, diet.plans, today)
  const known = kcal.filter((d) => d.kcal !== null)
  const averageKcal = known.length ? Math.round(known.reduce((sum, d) => sum + (d.kcal ?? 0), 0) / known.length) : null
  const goalKcal = readDietGoals(settingValue(tables.settings, DIET_GOALS_KEY, null)).kcal
  const weights = readBodyLog(tables.settings).slice(-7)
  const change = weightChange(weights)

  return <Screen title="분석">
    <GroupTitle>운동</GroupTitle>
    <WorkoutAnalysis tables={tables} today={today} />

    <GroupTitle>식단</GroupTitle>
    <View style={{ flexDirection: 'row', gap: t.space.gap }}>
      <Tile icon="food" title="영양 섭취량" value={averageKcal === null ? '–' : `${averageKcal.toLocaleString()} kcal`}
        label={`영양 섭취량, ${averageKcal === null ? '이번 주 기록 없음' : `오늘 포함 이번 주 하루 평균 ${averageKcal} kcal`}${goalKcal ? `, 목표 ${goalKcal} kcal` : ''}, 식단 열기`}
        onPress={() => router.navigate('/diet')}>
        <Text variant="caption" tone="secondary" numberOfLines={1}>{goalKcal ? `오늘 포함 하루 평균 · 목표 ${goalKcal.toLocaleString()}` : '오늘 포함 하루 평균'}</Text>
        <DayBars days={kcal.map((d) => ({ date: d.date, value: d.kcal, isToday: d.isToday }))} />
      </Tile>
      <Tile icon="weight" title="몸무게 흐름" value={change ? `${change.last.kg} kg` : '–'}
        label={change ? `몸무게 흐름, 최근 ${change.last.kg} 킬로그램${change.spoken}, 몸무게 기록 열기` : '몸무게 흐름, 아직 기록 없음, 몸무게 기록 열기'}
        onPress={() => setSheet('weight')}>
        {change ? <View style={{ gap: t.space[1] }}>
          <Sparkline values={weights.map((w) => w.kg)} height={t.space[12]} />
          <Text variant="caption" tone="secondary" numeric numberOfLines={1}>{change.text}</Text>
        </View> : <Text variant="caption" tone="secondary">눌러서 기록해요</Text>}
      </Tile>
    </View>

    <GroupTitle>습관</GroupTitle>
    <Section><Panel><Footprint title="운동 발자취" did="운동한" grid={workoutFootprint(tables.sessions, today, FOOTPRINT_WEEKS)} streak={weekStreak(tables.sessions, today)} /></Panel></Section>
    <Section><Panel><Footprint title="식단 발자취" did="식단을 기록한" grid={dietFootprint(diet.days, diet.plans, today, FOOTPRINT_WEEKS)} /></Panel></Section>
    {/* 메달·레벨은 애슬로직 마이 자리 — 이왜들은 분석 › 습관 아래 시트(7절 "유지한 것") */}
    <Section><ListRow title="메달" icon="trophy" divider={false} onPress={() => setSheet('medal')} /></Section>

    {sheet === 'weight' && <PageSheet title="몸무게" close={() => setSheet(null)}><BodyWeight settings={tables.settings} /></PageSheet>}
    {sheet === 'medal' && <PageSheet title="메달" close={() => setSheet(null)}><Achievements tables={tables} /></PageSheet>}
  </Screen>
}

/** 운동 절: 볼 루틴의 기록만 센다(#145). 근육 회복 → 2열(운동 횟수 · 들어 올린 무게, 누르면 한 주 요약 시트) → 근력 향상도(볼 운동 추이, 날짜별 기록 시트) */
function WorkoutAnalysis({ tables, today }: { tables: Tables; today: string }) {
  const t = useTheme()
  const router = useRouter()
  const [sheet, setSheet] = useState<'week' | 'days' | null>(null)
  const [choosing, setChoosing] = useState<'routine' | 'exercise' | null>(null)
  const [help, setHelp] = useState<'week' | 'trend' | null>(null)
  const [exerciseQuery, setExerciseQuery] = useState('')
  const [pickedRoutine, setPickedRoutine] = useState<string | null>(null)
  const [pickedKey, setPickedKey] = useState<string | null>(null)
  const [period, setPeriod] = useState(1)
  const [dayPages, setDayPages] = useState(1)
  const routine = pickActiveRoutine(tables.routines, pickedRoutine ?? settingValue<string | null>(tables.settings, 'activeRoutineId', null))
  if (!routine) return <Section><Panel><Text tone="secondary">루틴이 없어요.</Text></Panel></Section>
  const catalog = new Map(tables.exercises.map((exercise) => [exercise.id, exercise]))
  const isInverse = (key: string) => isInverseKey(catalog, key)
  const sessions = tables.sessions.filter((s) => s.routineId === routine.id)
  const label = (key: string) => {
    const { exerciseId, dayId } = parseRecordKey(key)
    return `${exerciseLabel(catalog, exerciseId)} · ${sessionDayOf(routine, dayId)?.name ?? dayId}`
  }
  const exercises = analysisExercises(sessions, routine, isInverse)
  const picked = exercises.find((item) => item.recordKey === pickedKey) ?? exercises.find((item) => item.chart) ?? exercises[0]
  const pick = (key: string | null) => { setPickedKey(key); setDayPages(1) }

  // 주 목표는 오늘 탭 이번 주 카드·완료 화면과 같은 값(homeModel `week.target`) — 옛 분석은 디로드 판정 값(deloadMinSessionsPerWeek)을 썼다
  const target = routine.weeklySessions ?? routine.days.length
  const weekly = weeklyWorkload(sessions, today, PERIODS[period], target, isInverse)
  const [before, now] = weekly.slice(-2)
  const volume = Math.round(now.volume)
  const countChange = weekChange(now.count, before.count, (diff) => `지난주보다 ${diff}번 더`)
  const analogy = volumeAnalogy(volume)
  const week = weeklyVolume(sessions, routine, today)
  const parts = partBalance(week.sets)
  const bars = muscleBars(sessions, routine, today).bars

  const trend = picked?.chart ? exerciseTrend(sessions, picked.recordKey) : undefined
  const points = trend?.points.slice(-12) ?? []
  const byWeight = trend?.kind === 'weight'
  const helpTitle = byWeight ? '가장 잘한 세트 무게가 뭔가요?' : HELP_TOPICS.e1rm.title
  const latest = points[points.length - 1]

  const matching = choosing === 'exercise'
    ? exercises.filter((item) => label(item.recordKey).toLowerCase().includes(exerciseQuery.trim().toLowerCase()))
    : exercises
  // 시트 위 시트는 열린 시트 안에서 그린다(목표 칩·ⓘ가 한 주 요약 시트 안에 있다) — 형제 Modal은 iOS가 띄우지 못한다
  const overlays = <>
    {help === 'week' && <HelpSheet {...HELP_TOPICS.volume} close={() => setHelp(null)} lines={[HELP_TOPICS.volume.lines[0], '워밍업 세트는 넣지 않아요.', HELP_TOPICS.volume.lines[1]]} />}
    {help === 'trend' && latest && byWeight && <HelpSheet title={helpTitle} close={() => setHelp(null)} lines={['12회 넘게 한 세트만 있어 무게로 보여 줘요.']} />}
    {help === 'trend' && latest && !byWeight && <HelpSheet title={helpTitle} close={() => setHelp(null)}
      chips={[...(HELP_TOPICS.e1rm.chips ?? []), '들어 올린 무게 = 세트 × 횟수 × 무게']}
      lines={[HELP_TOPICS.e1rm.lines[0], '12회를 넘는 세트는 어림이 어긋나 빼고, 1회 세트는 든 무게 그대로예요. 13회 이상만 한 날은 점을 찍지 않아요.', HELP_TOPICS.e1rm.lines[1],
        `${calendarDayLabel(latest.date)}엔 가장 잘한 세트가 ${bestSetText(latest)}, 모두 ${Math.round(latest.volume).toLocaleString()}kg을 들어 올렸어요.`]} />}
    {choosing && <PageSheet compact={choosing === 'routine'} title={choosing === 'routine' ? '루틴 선택' : '운동 종목 선택'} close={() => setChoosing(null)}>
      {choosing === 'exercise' && <TextField accessibilityLabel="볼 운동 검색" placeholder="운동 이름 검색"
        value={exerciseQuery} onChangeText={setExerciseQuery} autoCorrect={false} clearButtonMode="while-editing" />}
      <Section>
        {choosing === 'routine' ? tables.routines.map((item, index) => <ListRow key={item.id} title={item.name}
          radio selected={item.id === routine.id} divider={index < tables.routines.length - 1} onPress={() => {
            if (item.id !== routine.id) { setPickedRoutine(item.id); pick(null) }
            setChoosing(null)
          }} />) : matching.map((item, index) => <ListRow key={item.recordKey} title={label(item.recordKey)}
          radio selected={item.recordKey === picked?.recordKey} divider={index < matching.length - 1}
          onPress={() => { pick(item.recordKey); setChoosing(null) }} />)}
        {choosing === 'exercise' && matching.length === 0 && <Panel><Text tone="secondary">일치하는 종목이 없어요.</Text></Panel>}
      </Section>
    </PageSheet>}
  </>

  const days = picked && exerciseDays(sessions, picked.recordKey, { inverse: isInverse(picked.recordKey), limit: DAY_PAGE * dayPages })
  return <>
    {/* 근육 지도(회복 단계) — 오늘 탭에서 옮겨 온 분석 탭 첫 카드(ATHLOGIC-SPEC 7절: 애슬로직 근육 자극도 자리) */}
    <MuscleMap recovery={muscleRecovery(sessions, routine, new Date()).filter((r) => r.stage !== 'recovered')} everWorked={completedSessions(sessions).length > 0} />
    <View style={{ flexDirection: 'row', gap: t.space.gap }}>
      <Tile icon="calendar" title="운동 횟수" value={`${now.count} / ${target}번`}
        label={`${routine.name}, 이번 주 운동 ${now.count}번, 목표 ${target}번, 끝낸 세트 ${now.sets}세트, 한 주 요약 열기`} onPress={() => setSheet('week')}>
        <View style={{ gap: t.space[2], alignItems: 'flex-start' }}>
          {/* 볼 루틴만 센다 — 오늘 › 이번 주(모든 근력 운동)와 숫자가 다를 수 있어 루틴 이름을 붙인다(리뷰) */}
          <Text variant="caption" tone="secondary" numberOfLines={1}>{routine.name}</Text>
          {countChange && <Badge {...countChange} />}
          <Text variant="caption" tone="secondary" numeric>이번 주 끝낸 세트 {now.sets.toLocaleString()}</Text>
          {parts.length > 0 && <View style={{ flexDirection: 'row', gap: t.space[0.5], height: t.space[2], alignSelf: 'stretch', borderRadius: t.radius.pill, overflow: 'hidden' }}>
            {parts.map(({ part, percent }) => <View key={part} style={{ flex: percent, backgroundColor: t.colors.chartPart[part].fill }} />)}
          </View>}
          {parts.length > 0 && <Text variant="caption" tone="secondary" numberOfLines={1}>{PART_LABEL[parts[0].part]} {parts[0].percent}%로 가장 많이</Text>}
        </View>
      </Tile>
      <Tile icon="strength" title="들어 올린 무게" value={`${volume.toLocaleString()} kg`}
        label={`이번 주 들어 올린 무게 ${volume} 킬로그램${analogy ? `, ${analogy}` : ''}, 한 주 요약 열기`} onPress={() => setSheet('week')}>
        {analogy && <Text variant="caption" tone="secondary" numberOfLines={2}>{analogy}</Text>}
        <DayBars days={weekDots(sessions, today, isInverse).map((d) => ({ date: d.date, value: d.volume, isToday: d.isToday }))} />
      </Tile>
    </View>

    {/* 근력 향상도(애슬로직 선 그래프): 옛 "운동별" 보기 — 볼 루틴·볼 운동 고르기, 추이 선, 날짜별 기록은 시트 */}
    <Section title="근력 향상도">
      <ListRow title="볼 루틴" icon="routine" description={routine.name} onPress={() => setChoosing('routine')} />
      {picked ? <>
        <ListRow title="볼 운동" description={label(picked.recordKey)} onPress={() => {
          setExerciseQuery('')
          setChoosing('exercise')
        }} />
        {latest && <Panel>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
            <Text variant="title3" accessibilityRole="header" style={{ flex: 1 }}>{trendTitle(exerciseLabel(catalog, parseRecordKey(picked.recordKey).exerciseId), points, trend?.kind)}</Text>
            <IconButton title={helpTitle} icon="info" onPress={() => setHelp('trend')} />
          </View>
          <TrendChart key={picked.recordKey} points={points.map((point) => ({
            date: point.date, value: byWeight ? point.topWeight : point.e1rm, detail: bestSetText(point),
          }))} unit="kg" />
        </Panel>}
        <ListRow title="날짜별 기록" divider={false} onPress={() => setSheet('days')} />
      </> : <Panel><Text tone="secondary">아직 기록이 없어요.</Text></Panel>}
    </Section>

    {sheet !== 'week' && overlays}
    {sheet === 'week' && <PageSheet title="한 주 요약" close={() => setSheet(null)}>
      <Section><Panel>
        <View style={{ gap: t.space[1] }}>
          {/* 보는 기간에 다른 루틴 운동이 있으면 무엇을 센 숫자인지 루틴 이름을 붙인다(한 줄 말줄임, #145) */}
          <Text variant="subhead" strong tone="secondary" numberOfLines={1}>{otherRoutineInPeriod(tables.sessions, routine.id, weekly[0].weekStart) ? `이번 주 · ${routine.name}` : '이번 주'}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2] }}>
            <Text variant="title2" accessibilityRole="header" accessibilityLabel={`이번 주 ${now.count}번 운동했어요`}>{now.count}번 운동했어요</Text>
            {countChange && <Badge {...countChange} />}
          </View>
          <Text variant="footnote" tone="secondary">{PERIODS[period]}주 동안 목표(주 {target}번)를 {weekly.filter((row) => row.met).length}번 채웠어요</Text>
        </View>
        {/* 볼 루틴은 목표 칩을 눌러 고른다 — 목표가 그 루틴의 주 n번이다(#145 지휘자 결정) */}
        <WeekBars key={`${routine.id}/${period}`} rows={weekly.map((row) => ({ label: row.label, value: row.count }))} unit="번" target={target}
          goal={{ label: `목표 주 ${target}번, ${routine.name}, 볼 루틴 바꾸기`, onPress: () => setChoosing('routine') }} />
        <View style={{ flexDirection: 'row', gap: t.space[2] }}>
          {PERIODS.map((count, index) => <Button key={count} size="small" title={`${count}주`} accessibilityLabel={`최근 ${count}주`}
            variant={index === period ? 'chosen' : 'secondary'} selected={index === period} onPress={() => setPeriod(index)} />)}
        </View>
      </Panel></Section>
      {/* 두 타일 폭 1 : 1.35, 비유는 무게 타일 안, 설명 ⓘ는 무게 타일 라벨 끝(시안·#145 지휘자 결정) */}
      <View style={{ flexDirection: 'row', gap: t.space.gap }}>
        <StatTile label="끝낸 세트" value={now.sets.toLocaleString()} change={weekChange(now.sets, before.sets, (diff) => `${diff}세트`)} />
        <StatTile grow={1.35} label="들어 올린 무게" value={volume.toLocaleString()} unit="kg" change={weekChange(volume, Math.round(before.volume), (diff) => `${diff}kg`)}
          note={analogy} info={{ title: '들어 올린 무게가 뭔가요?', onPress: () => setHelp('week') }} />
      </View>
      {parts.length > 0 ? <Section><Panel>
        <Text variant="title3" accessibilityRole="header">{PART_LABEL[parts[0].part]} 운동을 가장 많이 했어요</Text>
        <View accessible accessibilityRole="image" accessibilityLabel={parts.map(({ part, percent }) => `${PART_LABEL[part]} ${percent}%`).join(', ')}
          style={{ flexDirection: 'row', gap: t.space[0.5], height: t.space[3], borderRadius: t.radius.pill, overflow: 'hidden' }}>
          {parts.map(({ part, percent }) => <View key={part} style={{ flex: percent, backgroundColor: t.colors.chartPart[part].fill }} />)}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[1.5] }}>
          {/* 점 없이 이름 + %(글자가 있어 색만으로 말하지 않는다, 시안·#145) */}
          {parts.map(({ part, percent }) => <Badge key={part} tone={{ chartPart: part }} label={`${PART_LABEL[part]} ${percent}%`} />)}
        </View>
      </Panel></Section> : now.sets === 0 && <Section><Panel>
        {/* 근력 세트 0인 주도 자리를 남긴다(#141 MM1) — 빈 막대는 ProgressBar 빈 칸 색, 보이스오버는 제목만.
            빈 주는 위 '끝낸 세트' 타일과 같은 값(now.sets)으로 가른다: 부위가 없는 이름("전신")·루틴 밖 추가 종목만 한 주는
            세트가 있는데 부위 막대가 비어 문장이 틀리므로 카드가 없다(리뷰 반영) */}
        <Text variant="title3" accessibilityRole="header">이번 주엔 근력 운동이 없어요</Text>
        <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ height: t.space[3], borderRadius: t.radius.pill, backgroundColor: t.colors.bgSurface }} />
      </Panel></Section>}
      {/* 근육별 주간 목표(#141 V1, 옛 오늘 탭 볼륨 보기) — 부위 균형과 같은 범위(볼 루틴의 세션). 세트 0인 주에도 목표를 보인다 */}
      {bars.length > 0 && <Section><Collapsible title="부위별 세트와 목표"><Panel style={{ padding: 0, gap: 0 }}>
        {bars.map(({ muscle, performed, target, exposures }, index) => <ListRow key={muscle} title={muscle} value={`${setCountText(performed)}/${target}세트`}
          description={`이번 주 ${exposures}회`} divider={index < bars.length - 1} />)}
      </Panel></Collapsible></Section>}
      {overlays}
    </PageSheet>}
    {sheet === 'days' && picked && days && <PageSheet title={label(picked.recordKey)} close={() => setSheet(null)}>
      <Section title="날짜별 기록">
        {/* 운동 화면은 스택 화면이라 시트를 닫고 연다 — 시트(Modal)가 그 위를 덮는다 */}
        <ExerciseDays rows={days.rows} more={days.more} showMore={() => setDayPages(dayPages + 1)}
          open={(id) => { setSheet(null); router.push({ pathname: '/workout', params: { id } }) }} />
      </Section>
    </PageSheet>}
  </>
}
