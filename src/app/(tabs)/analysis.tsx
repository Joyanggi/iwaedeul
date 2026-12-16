import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { weeklyWorkload } from '../../core/analysis'
import { muscleBars } from '../../core/dashboard'
import { volumeAnalogy } from '../../core/consistency'
import { completedSessions, weeklyVolume } from '../../core/derive'
import { sessionDayOf } from '../../core/freeWorkout'
import { calendarDayLabel, todayLocal } from '../../core/dates'
import { exerciseLabel, pickActiveRoutine, settingValue } from '../../core/readModel'
import { parseRecordKey } from '../../core/types'
import { isInverseKey } from '../../core/weightScale'
import { PART_LABEL } from '../../home/bodyRegions'
import { MuscleMap } from '../../home/MuscleMap'
import { muscleRecovery } from '../../core/recovery'
import { Achievements } from '../../records/Achievements'
import { DAY_PAGE, analysisExercises, bestSetText, exerciseDays, exerciseTrend, otherRoutineInPeriod, partBalance, setCountText, trendTitle, weekChange } from '../../records/analysisModel'
import { BodyWeight } from '../../records/BodyWeight'
import { TrendChart, WeekBars } from '../../records/Charts'
import { ExerciseDays } from '../../records/ExerciseDays'
import { Footprint } from '../../records/Footprint'
import { HELP_TOPICS } from '../../help/helpTopics'
import { useRecords } from '../../state/store'
import { Badge, Button, Collapsible, HelpSheet, IconButton, ListRow, PageSheet, Screen, Section, Segmented, StatTile, Text, TextField, useTheme } from '../../ui'
import { Panel } from '../../ui/Panel'

const PERIODS = [4, 8, 12]

export default function AnalysisScreen() {
  const { tables, failed } = useRecords()
  const t = useTheme()
  const router = useRouter()
  // 오늘 탭 몸무게 타일에서 오면 몸무게 보기로. 탭은 한 번 뜨면 남아 있어서, 누를 때마다 바뀌는 at으로 새로 온 것을 알아본다
  const params = useLocalSearchParams<{ view?: string; at?: string }>()
  const [view, setView] = useState(params.view === 'weight' ? 2 : 0)
  const [arrived, setArrived] = useState(params.at)
  if (params.at !== arrived) {
    setArrived(params.at)
    if (params.view === 'weight') setView(2)
  }
  const [choosing, setChoosing] = useState<'routine' | 'exercise' | null>(null)
  const [help, setHelp] = useState<'week' | 'trend' | null>(null)
  const [exerciseQuery, setExerciseQuery] = useState('')
  const [pickedRoutine, setPickedRoutine] = useState<string | null>(null)
  const [pickedKey, setPickedKey] = useState<string | null>(null)
  const [period, setPeriod] = useState(1)
  const [dayPages, setDayPages] = useState(1)
  const routine = tables && pickActiveRoutine(tables.routines, pickedRoutine ?? settingValue<string | null>(tables.settings, 'activeRoutineId', null))
  const views = <Segmented label="분석 보기" values={['한 주 요약', '운동별', '몸무게', '메달']} selectedIndex={view} onChange={setView} />
  // 몸무게·메달은 지금 루틴과 상관없다 — 루틴이 없어도 볼 수 있게 먼저 그린다
  if (tables && view === 2) return <Screen title="분석">{views}<BodyWeight settings={tables.settings} /></Screen>
  if (tables && view === 3) return <Screen title="분석">{views}<Achievements tables={tables} /></Screen>
  if (!tables || !routine) return <Screen title="분석">
    {tables && views}
    <Text tone="secondary">{failed ? '기록을 열 수 없어요.' : tables ? '루틴이 없어요.' : '분석을 여는 중입니다.'}</Text>
  </Screen>
  const today = todayLocal()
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

  const routineRow = <Section>
    <ListRow title="볼 루틴" icon="routine" description={routine.name} divider={false} onPress={() => setChoosing('routine')} />
  </Section>

  let body
  if (view === 0) {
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
    body = <>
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
      <Section><Panel><Footprint sessions={tables.sessions} today={today} /></Panel></Section>
      {/* 근육 지도(회복 단계) — 오늘 탭에서 옮겨 왔다(#162 애슬로직 틀: 홈은 말풍선·오늘의 운동·식단·2열 타일만) */}
      <MuscleMap recovery={muscleRecovery(sessions, routine, new Date()).filter((r) => r.stage !== 'recovered')} everWorked={completedSessions(sessions).length > 0} />
    </>
  } else if (!picked) {
    body = <Section><Panel><Text tone="secondary">아직 기록이 없어요.</Text></Panel></Section>
  } else {
    const trend = picked.chart ? exerciseTrend(sessions, picked.recordKey) : undefined
    const points = trend?.points.slice(-12) ?? []
    const byWeight = trend?.kind === 'weight'
    const helpTitle = byWeight ? '가장 잘한 세트 무게가 뭔가요?' : HELP_TOPICS.e1rm.title
    const days = exerciseDays(sessions, picked.recordKey, { inverse: isInverse(picked.recordKey), limit: DAY_PAGE * dayPages })
    const latest = points[points.length - 1]
    body = <>
      <Section>
        <ListRow title="볼 운동" description={label(picked.recordKey)} divider={false} onPress={() => {
          setExerciseQuery('')
          setChoosing('exercise')
        }} />
      </Section>
      {latest && <Section><Panel>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
          <Text variant="title3" accessibilityRole="header" style={{ flex: 1 }}>{trendTitle(exerciseLabel(catalog, parseRecordKey(picked.recordKey).exerciseId), points, trend?.kind)}</Text>
          <IconButton title={helpTitle} icon="info" onPress={() => setHelp('trend')} />
        </View>
        <TrendChart key={picked.recordKey} points={points.map((point) => ({
          date: point.date, value: byWeight ? point.topWeight : point.e1rm, detail: bestSetText(point),
        }))} unit="kg" />
      </Panel></Section>}
      <Section title="날짜별 기록">
        <ExerciseDays rows={days.rows} more={days.more} showMore={() => setDayPages(dayPages + 1)}
          open={(id) => router.push({ pathname: '/workout', params: { id } })} />
      </Section>
      {help === 'trend' && latest && byWeight && <HelpSheet title={helpTitle} close={() => setHelp(null)} lines={['12회 넘게 한 세트만 있어 무게로 보여 줘요.']} />}
      {help === 'trend' && latest && !byWeight && <HelpSheet title={helpTitle} close={() => setHelp(null)}
        chips={[...(HELP_TOPICS.e1rm.chips ?? []), '들어 올린 무게 = 세트 × 횟수 × 무게']}
        lines={[HELP_TOPICS.e1rm.lines[0], '12회를 넘는 세트는 어림이 어긋나 빼고, 1회 세트는 든 무게 그대로예요. 13회 이상만 한 날은 점을 찍지 않아요.', HELP_TOPICS.e1rm.lines[1],
          `${calendarDayLabel(latest.date)}엔 가장 잘한 세트가 ${bestSetText(latest)}, 모두 ${Math.round(latest.volume).toLocaleString()}kg을 들어 올렸어요.`]} />}
    </>
  }

  const matching = choosing === 'exercise'
    ? exercises.filter((item) => label(item.recordKey).toLowerCase().includes(exerciseQuery.trim().toLowerCase()))
    : exercises

  return <Screen title="분석">
    {views}
    {/* 한 주 요약은 목표 칩이 볼 루틴을 고른다 — 이 줄은 운동별 보기에만(#145) */}
    {view === 1 && routineRow}
    {body}
    {help === 'week' && <HelpSheet {...HELP_TOPICS.volume} close={() => setHelp(null)} lines={[HELP_TOPICS.volume.lines[0], '워밍업 세트는 넣지 않아요.', HELP_TOPICS.volume.lines[1]]} />}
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
  </Screen>
}
