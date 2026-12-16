import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState, type ReactNode } from 'react'
import { ActivityIndicator, Alert, Pressable, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { cardioText, completedCardio, intensityHintFor } from '../core/cardio'
import { equipmentTags } from '../core/exerciseFilters'
import { PLATE_BAR_KEY, PLATE_KINDS_KEY, plateText, readPlateSetup } from '../core/plates'
import { calendarDayLabel, mmss, todayLocal } from '../core/dates'
import { applyDayChange, planDayChange } from '../core/dayChange'
import { targetRirText, weekShiftText } from '../core/weekly'
import { doneSets, routineExerciseOfEntry, totalDoneSets, totalVolume, workSetRows } from '../core/derive'
import { canSaveWorkout, EMPTY_FREE_WORKOUT_NOTE, FREE_DAY_ID, sessionDayName, sessionDayOf } from '../core/freeWorkout'
import { healthWorkoutFrom } from '../core/healthWorkout'
import { exerciseHistory } from '../core/history'
import { lastNote } from '../core/noteHistory'
import { hasPain, lastPainChipText } from '../core/pain'
import { buildPrefill } from '../core/prefill'
import { progressionHintsOn } from '../core/progression'
import { buildRoutineBundle, exerciseLabel, pickOpenSession, settingValue } from '../core/readModel'
import { applyAddExercise, applyAddSet, applyCardio, applyEditSet, applyPain, applyPatchSet, applyRemoveSet, applySensoryNote, applySkipped, applySubstitute, applyToggleDone, applyCountedReps } from '../core/sessionOps'
import { MODE_SCREEN_NAME, partialEntries, resolveSessionAdjust, returnRepsFor, returnWeightFor, sessionAdjustText, sessionReturnRirText, sessionSetPlan } from '../core/setPlan'
import { zeroWeightHint } from '../core/setRowState'
import { availableSubstituteKeys, previewSubstitutes, routineSubstitutes } from '../core/substitute'
import { isCompound, makeRecordKey, parseRecordKey, recordDayIdOf, type Session, type SessionEntry, type SetRecord } from '../core/types'
import { buildScaleMap, describeScale, isInverseKey, scaleFor } from '../core/weightScale'
import { celebrate, healthWorkoutStatus, tick, writeHealthWorkout } from '../platform/workoutDevice'
import { changeSession, finishSession, removeSession, saveExerciseNote, saveSetting, useRecords } from '../state/store'
import { Badge, Button, Collapsible, EmptyState, Icon, IconButton, ListRow, PageSheet, PartIcon, PopIn, ProgressBar, ProgressRing, Screen, Section, Segmented, Text, useTheme } from '../ui'
import type { PartKey } from '../ui/tones'
import type { IconName } from '../ui/Icon'
import { LabeledField, NumberField } from '../ui/Fields'
import { Panel } from '../ui/Panel'
import { MIN_TOUCH } from '../ui/theme'
import { CardioFields } from '../session/CardioFields'
import { nextPendingExercise, isPendingExercise, setOrdinal } from '../core/focusNavigation'
import { ExerciseHistoryRows } from '../session/ExerciseHistoryRows'
import { restFor, retimeRest, startRest, stopRest, type RestState } from '../session/rest'
import { RestDock, RestSettingsSheet } from '../session/RestPanel'
import { RepCounterSheet } from '../session/RepCounter'
import { WorkoutSettingsSheet } from '../session/WorkoutSettingsSheet'
import { readRestOverrides, REST_OVERRIDES_KEY, REST_TIMER_KEY, restSecondsFor, withRestOverride } from '../core/restSettings'
import { readTempoOverrides, recommendTempo, TEMPO_OVERRIDES_KEY, withTempoOverride } from '../core/tempo'
import { restNotice } from '../session/nextSet'
import { EXERCISE_STYLE, hasMixedStyles } from '../session/exerciseStyle'
import { SetInputs } from '../session/SetInputs'
import { dayChangeChoices, sameWeek } from '../session/dayChoices'
import { FirstWorkoutTips } from '../session/FirstWorkoutTips'
import { doneButtonLabel } from '../session/firstTips'
import { HelpButton } from '../help/HelpButton'
import { WorkoutSummary } from '../session/WorkoutSummary'
import { ExerciseSheet } from '../session/ExerciseSheet'
import { VerdictLine } from '../session/VerdictLine'
import { FinishReport, prValue } from '../session/FinishReport'
import { detectPrs, PR_LABEL, topPrPerRecord, type PrHit } from '../core/pr'
import { homeModel } from '../home/homeModel'
import { PART_LABEL, partOf } from '../home/bodyRegions'
import { fillOf, isFinished, statusOf, workoutProgress } from '../session/progress'
import { dropMarks, markEdited, shiftMarks, touchedOf, type PrefillMarks } from '../session/prefillMarks'

/** 세트 휴식(owner `세션:종목:세트`)의 종목 키. 직접 시작한 휴식(`세션:manual`)은 없다 */
function restKeyOf(sessionId: string, rest: RestState) {
  if (!rest.id.startsWith(`${sessionId}:`)) return null
  return rest.id.slice(sessionId.length + 1, rest.id.lastIndexOf(':')) || null
}

function restProgress(entry?: SessionEntry) {
  const total = entry ? workSetRows(entry) : 0
  return total > 0 && entry ? { remaining: total - doneSets(entry).length, total } : undefined
}

/** 목표 줄 한 토막: 숫자(6~8·2·1:30)만 굵게, 나머지는 textSecondary(시안 "목표 **6~8**회") */
function GoalText({ text }: { text: string }) {
  return <Text variant="footnote" tone="secondary" numeric>
    {text.split(/([\d.:~]+)/).map((part, index) => index % 2 ? <Text key={index} variant="footnote" strong numeric>{part}</Text> : part)}
  </Text>
}

/** 더보기 안내 한 줄(#162 4차, 애슬로직 "바 + 원판 무게로 입력해요" 줄): 아이콘 + footnote — 목표·통증·새 기록·원판·메모가 같은 모양 */
function InfoLine({ icon, tone = 'secondary', label, children }: { icon: IconName; tone?: 'secondary' | 'warning' | 'streak'; label?: string; children: ReactNode }) {
  const t = useTheme()
  const color = tone === 'warning' ? t.colors.warning.fill : tone === 'streak' ? t.colors.streak.fill : t.colors.textSecondary
  // 줄 안 글은 flexShrink — 새 기록 줄은 가로 줄(PopIn) 안에 있어 flex: 1이면 폭이 0이 된다(실기기)
  return <View accessible accessibilityLabel={label} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1.5], flexShrink: 1 }}>
    <Icon name={icon} size={t.type.footnote} color={color} />
    {typeof children === 'string'
      ? <Text variant="footnote" tone={tone === 'warning' ? 'warning' : 'secondary'} numberOfLines={2}
        style={[{ flexShrink: 1 }, tone === 'streak' && { color: t.colors.streak.text }]}>{children}</Text>
      : <View style={{ flexShrink: 1 }}>{children}</View>}
  </View>
}

/**
 * 헤더 가운데(애슬로직 운동 중 머리): 종목 대시(칸 = 종목, 채움 = 끝낸 세트) + ⌄, 아래 운동한 시간. 누르면 종목 목록 시트.
 * 종목이 없으면(빈 자유 운동) Day 이름. 시간은 시작 시각에서 파생 — 1초마다 이 제목만 다시 그린다
 */
function WorkoutTitle({ title, startedAt, segments, label, onPress }: { title: string; startedAt: string; segments: number[]; label: string; onPress: () => void }) {
  const t = useTheme()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id) }, [])
  const elapsed = mmss((now - new Date(startedAt).getTime()) / 1000)
  const dash = t.size.workoutDash
  return <Pressable accessibilityRole="button" accessibilityLabel={`${label || title}, 운동한 시간 ${elapsed}, 종목 목록 열기`} onPress={onPress} disabled={segments.length === 0}
    hitSlop={t.space[2]} style={({ pressed }) => ({ alignItems: 'center', gap: t.space[1], opacity: pressed ? 0.6 : 1 })}>
    {segments.length > 0 ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1.5] }}>
      <View style={{ width: Math.min(dash.max, segments.length * (dash.width + t.space[1])) }}>
        <ProgressBar thin segments={segments.map((value) => ({ value, tone: 'accent' }))} />
      </View>
      <Icon name="down" size={t.type.caption} color={t.colors.textSecondary} />
    </View> : <Text strong numberOfLines={1}>{title}</Text>}
    <Text variant="caption" tone="secondary" numeric>{elapsed}</Text>
  </Pressable>
}

/** 휴식 시간 고르기: 10초씩 미세 조정하거나 자주 쓰는 시간으로 바로 바꾼다 */
function RestTimeSheet({ title, action, initial, close, onPick }: {
  title: string; action: string; initial: number; close: () => void; onPick: (seconds: number) => void
}) {
  const t = useTheme()
  const [seconds, setSeconds] = useState(initial)
  const presets = [60, 90, 120, 180, 300]
  const step = (delta: number) => setSeconds((value) => Math.min(3600, Math.max(10, value + delta)))
  return <PageSheet compact title={title} close={close} footer={(dismiss) => <Button size="large" title={action} onPress={() => { onPick(seconds); dismiss() }} />}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
      <IconButton title="10초 줄이기" icon="remove" disabled={seconds <= 10} onPress={() => step(-10)} />
      <Text variant="largeTitle" strong numeric accessibilityLiveRegion="polite" style={{ flex: 1, textAlign: 'center' }}>{mmss(seconds)}</Text>
      <IconButton title="10초 늘리기" icon="add" disabled={seconds >= 3600} onPress={() => step(10)} />
    </View>
    <Segmented label="자주 쓰는 휴식 시간" values={presets.map(mmss)} selectedIndex={presets.indexOf(seconds)}
      onChange={(index) => setSeconds(presets[index] ?? seconds)} />
  </PageSheet>
}

export default function WorkoutScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const router = useRouter()
  const t = useTheme()
  const { tables } = useRecords()
  const session = tables && (id ? tables.sessions.find((s) => s.id === id) : pickOpenSession(tables.sessions))
  const routine = session && tables?.routines.find((r) => r.id === session.routineId)
  const [finishedId, setFinishedId] = useState<string | null>(null)
  const [finishing, setFinishing] = useState(false)
  const [addKind, setAddKind] = useState<0 | 1 | null>(null)
  const [remap, setRemap] = useState(false)
  const [swapKey, setSwapKey] = useState<string | null>(null)
  const [exportingHealth, setExportingHealth] = useState(false)
  const [healthSaved, setHealthSaved] = useState<boolean | null>(null)
  const [scrollReset, setScrollReset] = useState(0)
  // [더보기 ▾]를 펼친 종목(애슬로직 더보기 칩): 부위·메모·목표·안내 줄·새 기록·워밍업·건너뛰기가 여기 들어간다
  const [moreKey, setMoreKey] = useState<string | null>(null)
  const [focusIndex, setFocusIndex] = useState<number | null>(null)
  const [jumpOpen, setJumpOpen] = useState(false)
  const [restOpen, setRestOpen] = useState(false)
  // 휴식 타이머 시트를 연 종목(휴식 패널 숫자·더보기 휴식 칩)
  const [restKey, setRestKey] = useState<string | null>(null)
  // 직접 시작한 휴식의 시간을 누르면 '지금 휴식 길이' 시트 — 종목 설정(restOverrides)을 건드리지 않는다(사람 결정 2026-12-16 (가))
  // 연 휴식의 at(휴식마다 다르다. 직접 휴식 id는 늘 같다)을 든다 — 그 휴식이 꺼지거나 끝나면 다음 휴식에서 저절로 열리지 않는다(재리뷰 4)
  const [restNowOpen, setRestNowOpen] = useState<number | null>(null)
  // 아래 줄(애슬로직): ⚙ 운동 설정 · 반복수 카운트(템포 가이드)
  const [settingsOpen, setSettingsOpen] = useState(false)
  // 반복수 카운트 시트 — 연 때의 첫 미완료 세트를 잡아 둔다(셀 동안 [N세트 기록]이 그 세트에, #162 5차 5절). undefined = 닫힘, null = 기록할 세트 없음
  const [counter, setCounter] = useState<{ key: string; index: number } | null>()
  const [sharing, setSharing] = useState(false)
  // ⋯ 종목 시트를 연 종목(B5)
  const [sheetKey, setSheetKey] = useState<string | null>(null)
  // 기록 분석 시트를 연 종목(애슬로직 기록 분석 — 이 종목 지난 기록)
  const [historyKey, setHistoryKey] = useState<string | null>(null)
  // 손댄 칸 — 손대지 않은 미리 채운 값은 흐리게(PLAN v2.9 DS4). 화면 상태로만 든다
  const [marks, setMarks] = useState<PrefillMarks>({})
  // 끝난 기록의 편집 상태(PLAN v2.9 24.2 HV1) — 화면 상태라 저장하지 않고, 다시 열면 늘 보기다
  const [edit, setEdit] = useState(false)
  // 편집 완료 = 보기로 돌아가기만(E1, 저장은 입력 즉시) — 열어 둔 Day 바꾸기 시트도 닫는다(다음 편집에서 저절로 열리지 않게)
  const stopEdit = () => { setEdit(false); setRemap(false) }

  const shown = finishedId ? tables?.sessions.find((s) => s.id === finishedId) : session
  const shownRoutine = routine ?? (shown && tables?.routines.find((r) => r.id === shown.routineId))
  if (!tables) return <Screen><ActivityIndicator /></Screen>
  if (!shown) return <Screen><Stack.Screen options={{ headerShown: true, title: '운동', headerTitle: undefined }} /><Text>열려 있는 운동이 없습니다.</Text></Screen>

  const workout = shown
  const editing = Boolean(workout.endedAt)
  // 끝난 기록 보기 — 칸 없이 읽기만. 편집을 누르면 같은 카드에서 칸이 열린다(운동 중 전용 분기는 editing으로 숨는다)
  const viewing = editing && !edit
  const { catalog } = shownRoutine ? buildRoutineBundle(shownRoutine, tables.exercises) : { catalog: new Map(tables.exercises.map((e) => [e.id, e])) }
  // 자유 운동(#155)은 FREE_DAY — 머리줄·마치기 시트·완료 화면이 "자유 운동"이다
  const day = shownRoutine && sessionDayOf(shownRoutine, workout.dayId)
  const title = sessionDayName(shownRoutine, workout.dayId)
  const free = workout.dayId === FREE_DAY_ID
  // 막 마친 운동은 간결한 보고만 보여 주고, 고치기는 기록 탭(?id=)에서만 한다
  if (finishedId) {
    // 홈과 같은 규칙으로 다음 운동을 미리 알려 준다(번핏·짐워크의 '다음 루틴')
    const home = homeModel({ tables, today: todayLocal(), now: new Date(), applyReturn: false, dismissed: {} })
    const next = home.empty ? undefined : { name: home.card.dayName, detail: home.card.programDone ? '오늘 탭에서 다시 시작할 수 있어요' : home.card.subtitle || home.card.exerciseLine }
    // 나가는 길은 아래에 고정한 '완료' 하나(#145 사람 결정). 저장·Apple 건강은 마치기(finishSession)에서 끝나 밀어서 뒤로 가기와 같다
    return <Screen footer={<SafeAreaView edges={['bottom', 'left', 'right']} style={{ paddingHorizontal: t.space.screen, paddingVertical: t.space[2], backgroundColor: t.colors.bgBody }}>
      <Button size="large" title="완료" onPress={() => router.back()} />
    </SafeAreaView>}>
    {/* 운동 화면에서 넘어오면 머리 제목(Day 이름 + 운동한 시간)과 오른쪽 버튼(보기·휴식·마치기)이 남아 있어 비운다. 머리줄은 가운데 제목만 — 뒤로 버튼 없음(#145 사람 결정) */}
    <Stack.Screen options={{ headerShown: true, title: '운동 완료', headerTitle: undefined, headerStyle: { backgroundColor: t.colors.bgBody }, headerTintColor: t.colors.textPrimary, headerShadowVisible: false,
      headerBackVisible: false, headerLeft: () => null, unstable_headerLeftItems: () => [], headerRight: () => null, unstable_headerRightItems: () => [] }} />
    <FinishReport session={workout} sessions={tables.sessions} catalog={catalog} title={title} healthSaved={healthSaved} next={next} weekGoal={home.empty ? 0 : home.week.target} onDone={() => router.back()} />
  </Screen>
  }
  const defaultStep = shownRoutine?.rules.weightIncrementKg ?? 2.5
  const scales = buildScaleMap(tables.exerciseNotes, defaultStep)
  const volume = Math.round(totalVolume(workout, (key) => isInverseKey(catalog, key)) * 10) / 10
  // 운동 중에 세운 새 기록 — 세트를 체크하는 그 순간 종목 위에 띄운다(애슬로직·짐워크)
  const livePrs = (target: Session) => livePrMap(tables.sessions, target, (key) => isInverseKey(catalog, key))
  const prs = editing ? new Map<string, PrHit>() : livePrs(workout)
  const stat = (label: string, value: string) => <View key={label} style={{ flex: 1, minWidth: 105, gap: t.space[1] }}>
    <Text variant="footnote" tone="secondary">{label}</Text>
    <Text variant="title2" strong numeric>{value}</Text>
  </View>
  const rest = restFor(tables.settings)
  const activeRest = !editing && rest?.sessionId === workout.id ? rest : null
  const restTimerOn = settingValue(tables.settings, REST_TIMER_KEY, true)
  const restOverrides = readRestOverrides(settingValue(tables.settings, REST_OVERRIDES_KEY, null))
  const tempoOverrides = readTempoOverrides(settingValue(tables.settings, TEMPO_OVERRIDES_KEY, null))
  const adjust = shownRoutine ? resolveSessionAdjust(workout, shownRoutine, tables.sessions) : null
  const adjustment = shownRoutine && adjust ? sessionAdjustText(workout, sessionSetPlan(workout, shownRoutine, adjust), adjust) : undefined
  const scheduledWork = workout.entries.filter((entry) => !entry.skipped)
  // 진행 막대 칸·헤더 숫자·종목 목록 시트가 같은 셈(workoutProgress)을 쓴다 (PLAN v2.9 DS4)
  const progress = workoutProgress(workout.entries)
  const { doneSets: completedWork, plannedSets: workSetCount, cardioDone: cardioCount, cardioTotal } = progress
  const cardioRecords = completedCardio(workout)
  const statusLine = [
    MODE_SCREEN_NAME[workout.mode],
    workSetCount > 0 && `${completedWork}세트 끝 · ${workSetCount}세트 중`,
    cardioTotal > 0 && `유산소 ${cardioCount}/${cardioTotal}`,
  ].filter(Boolean).join(' · ')
  // 칸·고리 색 = 종목의 주 부위(대체 수행은 원 종목 — T8), 유산소는 하늘. 부위를 모르면(자유 입력) 회색이고 칩은 없다
  const partOfEntry = (entry: SessionEntry): PartKey | undefined => {
    if (entry.cardio) return 'cardio'
    const planned = shownRoutine && routineExerciseOfEntry(shownRoutine, entry, workout.dayId)
    return planned && !planned.cardio ? partOf(planned.muscle) : undefined
  }
  const missing = scheduledWork.filter((entry) => entry.cardio ? !entry.cardio.done : doneSets(entry).length === 0)
  const partial = partialEntries(workout)
  const unfinishedIndex = workout.entries.findIndex(isPendingExercise)
  const visibleIndex = Math.min(focusIndex ?? Math.max(0, unfinishedIndex), workout.entries.length - 1)
  const focusedEntry = workout.entries[visibleIndex]
  const upcoming = nextPendingExercise(workout.entries, visibleIndex)
  const nextEntry = upcoming !== null ? workout.entries[upcoming] : undefined
  const nextPart = nextEntry && partOfEntry(nextEntry)
  const position = workout.entries.length === 0 ? ''
    : unfinishedIndex < 0 ? `${workout.entries.length}가지 모두 끝`
    : `${workout.entries.length}가지 중 ${visibleIndex + 1}번째`
  const restEntry = focusedEntry && !focusedEntry.skipped && !focusedEntry.cardio ? focusedEntry
    : scheduledWork.find((entry) => doneSets(entry).length < workSetRows(entry))
  // 방식(주력·감각·코어)이 섞인 운동에서만 카드에 방식 배지를 붙인다 — 계획 줄을 못 찾은 종목·유산소는 세지 않는다
  const mixedStyles = hasMixedStyles(workout.entries.map((entry) => shownRoutine ? routineExerciseOfEntry(shownRoutine, entry, workout.dayId) : undefined))
  const exerciseName = (key: string) => exerciseLabel(catalog, parseRecordKey(key).exerciseId)
  // 주차형은 같은 주차의 Day만 — 42개 Day가 다 나오지 않게 (WK1). 자유 운동은 주차가 없어 모든 주차가 나오고 같은 자리 Day는 키가 같다 — 키마다 한 번만(첫 주차)
  const addKeys = new Set<string>()
  const addChoices = shownRoutine?.days.filter(sameWeek(day)).flatMap((candidate) => candidate.exercises.flatMap((line) => {
    const key = makeRecordKey(line.exerciseId, recordDayIdOf(candidate))
    if (addKeys.has(key) || workout.entries.some((entry) => entry.recordKey === key)) return []
    addKeys.add(key)
    return [{ key, line, dayName: candidate.name }]
  })) ?? []
  // 기록의 Day 바꾸기 후보 — 주차형은 같은 주차 Day와 짧은 운동일만(종목 추가와 같은 WK1 거르기)
  const dayChoices = shownRoutine ? dayChangeChoices(shownRoutine, day) : []
  const cardioChoices = tables.exercises.filter((exercise) => exercise.cardioType && !exercise.catalogHidden &&
    !workout.entries.some((entry) => parseRecordKey(entry.recordKey).exerciseId === exercise.id))

  function save(change: (s: Session) => Session) {
    try { return changeSession(workout.id, change) } catch { Alert.alert('운동을 저장하지 못했습니다.'); return undefined }
  }

  // 남은 세트가 없으면 묻지 않고 바로 마친다(애슬로직). 남았으면 남은 종목을 보여 주는 시트
  function tryFinish() {
    if (missing.length + partial.length === 0 && canSaveWorkout(workout)) finish()
    else setFinishing(true)
  }
  function finish() {
    try { if (!finishSession(workout.id, setHealthSaved)) return } catch { Alert.alert('운동을 저장하지 못했습니다.'); return }
    stopRest(workout.id)
    setFinishedId(workout.id)
    setFinishing(false)
  }

  function discard() {
    Alert.alert(editing ? '이 운동 기록을 삭제할까요?' : '진행 중인 운동을 버릴까요?', editing ? '삭제한 기록은 되돌릴 수 없어요. 로그인한 다른 기기에서도 지워져요.' : '이 운동의 입력 내용이 삭제됩니다.', [
      { text: '취소', style: 'cancel' },
      { text: editing ? '삭제' : '버리기', style: 'destructive', onPress: () => {
        try { removeSession(workout.id); stopRest(workout.id); setFinishing(false); router.back() } catch { Alert.alert('운동을 삭제하지 못했습니다.') }
      } },
    ])
  }

  async function exportHealth() {
    setExportingHealth(true)
    try {
      if (await writeHealthWorkout(workout, false)) Alert.alert('건강 앱에 운동을 저장했어요')
      else Alert.alert('건강 앱에 저장하지 못했어요', '건강 앱에서 이왜들의 운동 쓰기 권한을 확인해 주세요.')
    } catch {
      Alert.alert('건강 앱에 저장하지 못했어요', '잠시 뒤 다시 시도해 주세요.')
    } finally { setExportingHealth(false) }
  }

  function followCompletion(saved: Session | undefined) {
    if (editing || !saved || !saved.entries[visibleIndex]) return
    const next = nextPendingExercise(saved.entries, visibleIndex)
    if (!isPendingExercise(saved.entries[visibleIndex]) && next !== null) {
      setFocusIndex(next)
      setScrollReset((value) => value + 1)
    } else setFocusIndex(visibleIndex)
  }

  /** 세트 체크. counted = 반복수 카운트의 [세트 기록](센 횟수로 바꾸고 완료, rest가 꺼지면 휴식을 시작하지 않는다 — #162 5차 5절) */
  function replaceSet(entry: SessionEntry, index: number, counted?: { reps: number; rest: boolean }) {
    const key = entry.recordKey
    const next = save((s) => !s.entries.find((e) => e.recordKey === key)?.sets[index] ? s
      : counted ? applyCountedReps(s, key, index, counted.reps, new Date()) : applyToggleDone(s, key, index, new Date()))
    if (!next || editing) return
    followCompletion(next)
    const owner = `${workout.id}:${key}:${index}`
    const line = shownRoutine && routineExerciseOfEntry(shownRoutine, entry, workout.dayId)
    const updated = next.entries.find((entry) => entry.recordKey === key)
    if (updated?.sets[index]?.done) {
      const before = prs.get(key)
      const after = livePrs(next).get(key)
      // 새 기록이 생기거나 더 올라간 세트만 축하 진동, 나머지는 가벼운 체크 진동
      if (after && (!before || after.kind !== before.kind || after.value > before.value)) celebrate()
      else tick()
      // 휴식 끝 알림에는 방금 끝낸 종목 대신 다음에 할 세트를 적는다(Fleek '다음 세트: …')
      // 휴식 타이머를 끈 기기는 쉬지 않는다(휴식 타이머 시트). 길이는 이 종목에 직접 정한 값 → 루틴 줄 권장
      if (restTimerOn && counted?.rest !== false) startRest(workout.id, owner, restSecondsFor(restOverrides, key, line?.restSec), exerciseName(key), restProgress(updated), restNotice(next, catalog))
      else stopRest(workout.id, owner)
    } else stopRest(workout.id, owner)
  }

  const lineOfKey = (key: string) => {
    const entry = workout.entries.find((item) => item.recordKey === key)
    return entry && shownRoutine ? routineExerciseOfEntry(shownRoutine, entry, workout.dayId) : undefined
  }

  // 휴식 타이머 시트 [휴식 시간 적용하기]: 직접 정한 값을 남기고(자동이면 지운다), 이 종목으로 쉬는 중이면 지난 시간을 빼고 새 길이로 다시 센다
  function applyRest(key: string, seconds: number | null) {
    const next = withRestOverride(restOverrides, key, seconds)
    try { saveSetting(REST_OVERRIDES_KEY, next) } catch { Alert.alert('설정을 저장하지 못했습니다.'); return }
    if (activeRest && restKeyOf(workout.id, activeRest) === key) retimeRest(workout.id, activeRest.id, restSecondsFor(next, key, lineOfKey(key)?.restSec))
  }

  function swapSheet(key: string, originKey: string, replacements: string[], select: (replacementKey: string) => void) {
    if (swapKey !== key) return null
    return <PageSheet compact title="대체 운동 선택" close={() => setSwapKey(null)}>
      <Panel style={{ padding: 0, gap: 0 }}>
        {replacements.map((candidate, index) => <ListRow key={candidate} title={exerciseName(candidate)}
          description={candidate === originKey ? '원래 운동' : catalog.get(parseRecordKey(candidate).exerciseId)?.catalog?.equipment}
          divider={index < replacements.length - 1} onPress={() => select(candidate)} />)}
      </Panel>
    </PageSheet>
  }

  function renderCardio(entry: SessionEntry, cardio: NonNullable<SessionEntry['cardio']>) {
    const key = entry.recordKey
    const name = exerciseName(key)
    const originKey = entry.substituteFor ?? key
    const origin = parseRecordKey(originKey)
    const line = shownRoutine && routineExerciseOfEntry(shownRoutine, entry, workout.dayId)
    const options = routineSubstitutes(line ?? undefined, catalog.get(origin.exerciseId))
      .filter((item) => catalog.get(item.exerciseId)?.cardioType)
      .map((item) => makeRecordKey(item.exerciseId, origin.dayId))
    const replacements = editing ? [] : availableSubstituteKeys(entry, workout.entries, options)
    const replace = (replacementKey: string) => {
      const type = catalog.get(parseRecordKey(replacementKey).exerciseId)?.cardioType
      if (!type) return
      const result = save((s) => s.endedAt ? s : applySubstitute(s, key, {
        recordKey: replacementKey, cardio: { type, minutes: line?.cardio?.minutes ?? cardio.minutes },
      }))
      if (result) setSwapKey(null)
    }
    const tools = replacements.length > 0 ? <IconButton title="대체 운동 선택" icon="swap"
      onPress={() => setSwapKey(key)} /> : undefined
    const patch = (value: Partial<typeof cardio>) => save((s) => applyCardio(s, key, value, new Date()))
    // 끝난 기록 보기(HV2): 칸 없이 "20분 · 2.5km" 한 줄 + 강도 한 줄. 건너뛴 유산소는 머리 칩만
    const body = viewing ? !entry.skipped && <Panel style={{ paddingTop: t.space[2], gap: t.space[1] }}>
      {/* 시안: 숫자는 세트 줄처럼 크게, 분·km는 작은 textSecondary. 안 한 유산소는 세트 줄 view처럼 흐리게 + "안 함"(지휘자 결정 (2)와 같은 규칙) */}
      <Text variant="title3" numeric tone={cardio.done ? 'primary' : 'secondary'}
        accessibilityLabel={[`${cardio.minutes}분`, cardio.distanceKm && `${cardio.distanceKm}킬로미터`, !cardio.done && '안 함'].filter(Boolean).join(', ')}>
        <Text variant="title3" strong={cardio.done} numeric tone={cardio.done ? 'primary' : 'secondary'}>{cardio.minutes}</Text><Text variant="footnote" tone="secondary"> 분</Text>
        {cardio.distanceKm ? <>{'  ·  '}<Text variant="title3" strong={cardio.done} numeric tone={cardio.done ? 'primary' : 'secondary'}>{cardio.distanceKm}</Text><Text variant="footnote" tone="secondary"> km</Text></> : null}
      </Text>
      {cardio.note?.trim() && <Text variant="footnote" tone="secondary">강도 · {cardio.note}</Text>}
    </Panel> : <Panel style={editing ? { paddingTop: t.space[2] } : { padding: 0 }}>
      {entry.skipped ? <Button title="건너뛰기 해제" variant="secondary" onPress={() => save((s) => applySkipped(s, key, false))} /> : <>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[3] }}>
          <View style={{ flex: 1, minWidth: 104, gap: t.space[1] }}>
            <Text variant="footnote" tone="secondary">시간(분)</Text>
            <NumberField label="시간(분)" value={cardio.minutes} whole onChange={(minutes) => patch({ minutes })} />
          </View>
          <View style={{ flex: 1, minWidth: 104, gap: t.space[1] }}>
            <Text variant="footnote" tone="secondary">거리(km)</Text>
            <NumberField label="거리(km)" value={cardio.distanceKm ?? 0} blank={cardio.distanceKm === undefined}
              onChange={(distanceKm) => patch({ distanceKm })} onClear={() => patch({ distanceKm: undefined })} />
          </View>
        </View>
        {line?.note && <Text variant="footnote" tone="secondary">{line.note}</Text>}
        <LabeledField label="강도" placeholder={intensityHintFor(cardio.type)} value={cardio.note ?? ''} onChange={(note) => patch({ note })} />
        {/* 세트 카드와 같은 틀(PLAN v2.9 B11): 꽉 찬 large 완료 + small 건너뛰기. 끝낸 뒤에도 크기는 그대로 두고 면만 바꾼다. 끝난 기록 편집은 머리 ✓(HV2 (가)) */}
        {!editing && <Button size="large" title={cardio.done ? '완료 취소' : '완료'} icon={cardio.done ? undefined : 'done'} variant={cardio.done ? 'secondary' : 'primary'}
          onPress={() => { followCompletion(patch({ done: !cardio.done })) }} />}
        {!editing && !cardio.done && <View style={{ flexDirection: 'row' }}>
          <Button size="small" title="건너뛰기" variant="secondary" onPress={() => save((s) => applySkipped(s, key, true))} />
        </View>}
      </>}
      <Collapsible title="지난 기록">
        <ExerciseHistoryRows records={exerciseHistory(tables?.sessions ?? [], key).filter((point) => point.sessionId !== workout.id)} />
      </Collapsible>
    </Panel>
    const parts = <>
      {swapSheet(key, originKey, replacements, replace)}
      <>
        <View style={[{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }, editing && { paddingTop: t.space[4], paddingHorizontal: t.space[4] }]}>
          <View style={{ flex: 1, minWidth: 0, gap: t.space[1] }}>
            <Text variant={editing ? 'title2' : 'largeTitle'} strong accessibilityRole="header">{name}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
              <Badge label={PART_LABEL.cardio} />
              {entry.skipped ? <Badge label="건너뜀" /> : cardio.done ? <Badge tone="success" icon="done" label="완료" /> : null}
            </View>
          </View>
          {tools}
          {/* 끝난 기록 편집(HV2 (가)): 세트 줄 ✓와 같은 체크박스 — 깜빡한 유산소를 고치는 길 */}
          {editing && !viewing && !entry.skipped && <View style={{ alignItems: 'center', gap: t.space[0.5] }}>
            <Pressable accessibilityRole="checkbox" accessibilityLabel="유산소 했음" accessibilityState={{ checked: cardio.done }} onPress={() => patch({ done: !cardio.done })}
              hitSlop={(MIN_TOUCH - t.size.doneMark.size) / 2} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
              <ProgressRing value={0} done={cardio.done} />
            </Pressable>
            <Text variant="caption" tone="secondary">했어요</Text>
          </View>}
        </View>
        {body}
      </>
    </>
    // 운동 중은 근력 종목처럼 화면 바탕에 바로, 끝난 기록은 카드
    return editing ? <Section key={originKey}>{parts}</Section> : <View key={originKey} style={{ gap: t.space[3] }}>{parts}</View>
  }

  function renderEntry(entry: SessionEntry) {
    if (entry.cardio) return renderCardio(entry, entry.cardio)
    const key = entry.recordKey
    const exercise = catalog.get(parseRecordKey(key).exerciseId)
    const line = shownRoutine && routineExerciseOfEntry(shownRoutine, entry, workout.dayId)
    const originKey = entry.substituteFor ?? key
    const originRecord = parseRecordKey(originKey)
    const origin = catalog.get(originRecord.exerciseId)
    const nextSet = editing || entry.skipped ? -1 : entry.sets.findIndex((set) => !set.done)
    const settings = tables?.exerciseNotes.find((s) => s.recordKey === key)
    const inverse = isInverseKey(catalog, key)
    // 이지바·랜드마인·스미스·한쪽만 끼우는 종목은 20kg 양쪽 봉 계산이 틀리므로 원판 줄을 뺀다
    const barbell = equipmentTags(exercise?.catalog?.equipment).includes('바벨') && !/ez-bar|landmine|jammer|smith|one-arm/.test(exercise?.id ?? '')
    const scale = scaleFor(scales, key, defaultStep)
    const prefill = line && shownRoutine ? buildPrefill({
      sessions: tables?.sessions ?? [], routine: shownRoutine, recordKey: key, routineExercise: line, scales, inverse, compound: isCompound(exercise),
      hints: progressionHintsOn(tables?.settings ?? []),
    }) : undefined
    const pain = lastPainChipText(prefill?.lastPain, prefill?.lastVerdict, workout.mode)
    const bodyWeightKg = settingValue<number | undefined>(tables?.settings ?? [], 'bodyWeightKg', undefined)
    const past = tables?.sessions ?? []
    const previousNote = !editing ? lastNote(past, key)?.note : undefined
    const previousSet = (id: string) => exerciseHistory(past.filter((session) => session.id !== workout.id), id)[0]?.sets.reduce<SetRecord | undefined>((best, set) => !best || (isInverseKey(catalog, id) ? set.weight < best.weight : set.weight > best.weight) ? set : best, undefined)
    const dayLine = day && recordDayIdOf(day) === originRecord.dayId
      ? day.exercises.find((item) => item.exerciseId === originRecord.exerciseId)
      : undefined
    const planned = dayLine ?? line ?? undefined
    const alternatives = editing ? [] : previewSubstitutes({
      originalRecordKey: originKey,
      originalBest: previousSet(originKey),
      originalRepMax: line?.repMax ?? 12,
      options: routineSubstitutes(planned, origin),
      catalog,
      lastRecordOf: (candidate) => previousSet(candidate),
      bodyWeightKg,
    })
    const replacements = editing ? [] : availableSubstituteKeys(entry, workout.entries, alternatives.map((option) => option.recordKey))
    function switchExercise(replacementKey: string) {
      const replacement = alternatives.find((option) => option.recordKey === replacementKey)
      const result = save((session) => {
        const current = session.entries.find((item) => item.recordKey === key)
        if (!current || session.endedAt) return session
        const weight = replacementKey === originKey ? previousSet(originKey)?.weight ?? 0 : replacement?.startWeight ?? 0
        const restoredWeight = replacementKey === originKey && session.mode === 'return' && session.modeAdjust
          ? returnWeightFor(weight, session.modeAdjust, { ...scaleFor(scales, originKey, defaultStep), inverse: isInverseKey(catalog, originKey) })
          : weight
        return applySubstitute(session, key, {
          recordKey: replacementKey,
          setCount: current.sets.filter((set) => !set.warmup).length || 1,
          weight: restoredWeight,
          reps: returnRepsFor(planned?.repMin ?? 12, session.modeAdjust),
        })
      })
      if (result && rest?.id.startsWith(`${workout.id}:${key}:`) && !result.entries.some((item) => item.recordKey === key)) {
        stopRest(workout.id, rest.id)
      }
      if (result) { setSwapKey(null); setMarks((m) => dropMarks(m, replacementKey)) }
    }
    const setNote = (patch: { note?: string; weightStepKg?: number; weightLadderKg?: number[] }) => {
      try { saveExerciseNote({ recordKey: key, ...settings, ...patch }) } catch { Alert.alert('기구 설정을 저장하지 못했습니다.') }
    }

    const prHit = prs.get(key)
    // 새 기록 칩(더보기 안). 값이 더 오르면 key가 바뀌어 다시 튄다
    const prChip = prHit && <PopIn key={prValue(prHit)}>
      <InfoLine icon="trophy" tone="streak">{`새 기록 · ${PR_LABEL[prHit.kind]} ${prValue(prHit)}`}</InfoLine>
    </PopIn>
    const name = exerciseName(key)
    const removeAt = (i: number) => {
      const removeSet = () => { stopRest(workout.id); if (save((s) => applyRemoveSet(s, key, i))) setMarks((m) => shiftMarks(m, key, { removed: i })) }
      // 완료한 세트는 기록이라 한 번 더 묻고, 아직 안 한 세트는 바로 지운다
      if (!entry.sets[i].done) removeSet()
      else Alert.alert('완료한 세트를 삭제할까요?', undefined, [{ text: '취소', style: 'cancel' }, { text: '삭제', style: 'destructive', onPress: removeSet }])
    }
    const more = moreKey === key
    // 이름 아래 조작 칩 셋(애슬로직 "기록 분석 · 메모 · 더보기▾", 48 높이로 줄을 나눠 채운다): 기록 분석은 지난 기록 시트, 메모는 ⋯ 종목 시트, 더보기는 아래 펼침
    const tools = !viewing && <View style={{ flexDirection: 'row', gap: t.space[2] }}>
      <View style={{ flex: 1 }}><Button variant="secondary" icon="chart" title="기록 분석" accessibilityLabel={`${name} 기록 분석`} onPress={() => setHistoryKey(key)} /></View>
      <View style={{ flex: 1 }}><Button variant="secondary" icon="edit" title="메모" accessibilityLabel={`${name} 종목 메모와 설정`} onPress={() => setSheetKey(key)} /></View>
      <View style={{ flex: 1 }}><Button variant="secondary" title={more ? '접기' : '더보기'} icon={more ? 'up' : 'down'} accessibilityLabel={more ? '더보기 접기' : '더보기 펼치기'} onPress={() => setMoreKey(more ? null : key)} /></View>
    </View>
    const part = partOfEntry(entry)
    // 더보기 칩: "○○ 대체"·"추가 종목" · 오늘 통증 · 방식(섞였을 때)만 — 부위는 그림이 말한다(#162 4차, 애슬로직처럼 상황만)
    const chips = [
      mixedStyles && line && <Badge key="style" icon={EXERCISE_STYLE[line.group].icon} label={EXERCISE_STYLE[line.group].label} />,
      entry.substituteFor && origin && <Badge key="sub" label={`${origin.shortName} 대체`} />,
      entry.extra && !free && <Badge key="extra" label="추가 종목" />,
      hasPain(entry) && <Badge key="pain" tone="danger" label="통증 있음" />,
      // 접기 제목이 말하던 건너뜀을 끝난 기록 칩으로(지휘자 결정 — 유산소 카드와 같은 칩)
      editing && entry.skipped && <Badge key="skipped" label="건너뜀" />,
    ].filter(Boolean)
    const chipRow = chips.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[1.5] }}>{chips}</View>
    // 적어 둔 이번 메모는 시트를 열지 않아도 한 줄로 보인다
    const memo = entry.sensoryNote || null
    // 안내 줄(③-1, B7) — 있는 것만 이 순서: 통증 다음 날 → 증량·감량 제안 → 복귀 여유 횟수 문구 → 주차 처방 근거
    const returnRir = sessionReturnRirText(workout, entry)
    // 가볍게 하는 날·오랜만이라 가볍게는 칸이 새 무게를 채우지 않아(defaultSetFor는 normal만) 제안과 칸이 어긋난다 — 보통 세션에서만(지휘자 결정 ⑤c-1)
    const shown = !editing && !entry.weekShift && workout.mode === 'normal' ? prefill?.lastVerdict : undefined
    // 통증 다음 날 경고가 "· 증량 보류"까지 말하므로 보류 이유가 통증인 제안 줄은 겹친다 — 숨긴다(실기기 build98)
    const verdict = !editing && pain && shown?.kind === 'hold' && shown.reason.kind === 'pain' ? undefined : shown
    const guides = [
      !editing && pain && <InfoLine key="pain" icon="warning" tone="warning" label={`주의, ${pain}`}>{pain}</InfoLine>,
      verdict && <VerdictLine key="verdict" verdict={verdict} inverse={inverse} />,
      returnRir && <Text key="return" variant="footnote" tone="secondary">{returnRir}</Text>,
      !editing && entry.weekShift && <Text key="week" variant="footnote" tone="secondary" accessibilityLabel={weekShiftText(entry.weekShift).label}>{weekShiftText(entry.weekShift).text}</Text>,
    ].filter(Boolean)
    // 지금 할 세트(바벨 종목)의 원판 조합 — 더보기 안에만(B8)
    const currentSet = entry.sets[nextSet]
    const plates = currentSet && barbell ? plateText(currentSet.weight, readPlateSetup(settingValue(tables?.settings ?? [], PLATE_BAR_KEY, null), settingValue(tables?.settings ?? [], PLATE_KINDS_KEY, null))) : null
    // 더보기 펼침(애슬로직 더보기 칩 — #162 4차): 위는 누르는 칩(휴식 타이머·대체 / 워밍업·건너뛰기), 아래는 아이콘 한 줄씩 같은 모양의 안내
    // (목표 → 통증 다음 날 → 증량·감량 제안 → 복귀·주차 → 새 기록 → 원판 → 이번 메모)
    const restSec = restSecondsFor(restOverrides, key, line?.restSec)
    const restChip = !restTimerOn ? '꺼짐' : restOverrides[key] === undefined ? '자동' : mmss(restSec)
    const goal = line && [line.openReps ? '횟수 자유' : `목표 ${line.repMin}~${line.repMax}회`, line.targetRir && targetRirText(line.targetRir)].filter(Boolean)
    const moreView = more && !viewing && <View style={{ gap: t.space[3], paddingTop: t.space[2] }}>
      {!editing && <View style={{ gap: t.space[2] }}>
        <View style={{ flexDirection: 'row', gap: t.space[2] }}>
          {/* 칩은 설정(자동·직접 정한 길이·꺼짐), 남은 시간은 아래 휴식 패널만 — 둘 다 m:ss면 같은 시계가 두 개로 보였다(애슬로직 '휴식 타이머: 자동', #162 5차) */}
          <View style={{ flex: 1 }}><Button variant="secondary" icon="timer" title={`휴식 타이머: ${restChip}`} accessibilityLabel={`휴식 타이머, ${restChip === '자동' ? `자동 ${mmss(restSec)}` : restChip}`} onPress={() => setRestKey(key)} /></View>
          {replacements.length > 0 && <View style={{ flex: 1 }}><Button variant="secondary" icon="swap" title="대체" accessibilityLabel="대체 운동 선택" onPress={() => setSwapKey(key)} /></View>}
        </View>
        <View style={{ flexDirection: 'row', gap: t.space[2] }}>
          <View style={{ flex: 1 }}><Button variant="secondary" icon="flame" title="워밍업" accessibilityLabel="워밍업 추가" onPress={() => { stopRest(workout.id); if (save((s) => applyAddSet(s, key, { warmup: true }))) setMarks((m) => shiftMarks(m, key, 'prepended')) } } /></View>
          <View style={{ flex: 1 }}><Button variant="secondary" icon="skip" title={entry.skipped ? '건너뛰기 해제' : '건너뛰기'} disabled={entry.sets.some((s) => s.done)} onPress={() => save((s) => applySkipped(s, key, !entry.skipped))} /></View>
        </View>
      </View>}
      {chipRow}
      <View style={{ gap: t.space[2] }}>
        {goal && <InfoLine icon="repeat" label={goal.join(', ')}><GoalText text={goal.join(' · ')} /></InfoLine>}
        {guides}
        {prChip}
        {plates && <InfoLine icon="strength">{`원판 ${plates}`}</InfoLine>}
        {memo && <InfoLine icon="edit">{memo}</InfoLine>}
      </View>
    </View>
    // 운동 중은 화면 바탕에 바로(애슬로직 — 줄 52 + 틈 16), 끝난 기록은 카드 안
    const rows = (
      <Panel key={key} style={editing ? { paddingTop: t.space[2] } : { padding: 0, gap: t.space[4] }}>
        {entry.sets.map((set, i) => {
          const ordinal = setOrdinal(entry.sets, i)
          // 값이 바뀐 칸(뒤로 따라간 세트 포함)을 '만짐'으로 — 편집 앞뒤 세트를 견준다
          const edit = (change: (s: Session) => Session) => {
            const after = save(change)?.entries.find((item) => item.recordKey === key)?.sets
            if (after && !editing) setMarks((m) => markEdited(m, key, entry.sets, after))
          }
          const patch = (p: Partial<SetRecord>) => edit((s) => applyPatchSet(s, key, i, p))
          // 운동 중 무게·반복수를 고치면 뒤에 남은 같은 값 세트도 따라 바뀐다(기록을 고칠 때는 그 세트만).
          // 입력을 마치는 때가 칸이 사라진 뒤일 수 있다 — 그새 세트 수가 바뀌었으면 번째가 어긋나 다른 세트를 고치므로 버린다
          const follow = editing ? undefined : (field: 'weight' | 'reps', from: number, to: number) => edit((s) =>
            s.entries.find((item) => item.recordKey === key)?.sets.length === entry.sets.length ? applyEditSet(s, key, i, field, from, to) : s)
          // 세트에 고유 id가 없어 개수가 바뀌면 다시 그린다 — 밀어 둔 칸이 옆 세트로 옮겨 가지 않게
          return <View key={`${i}/${entry.sets.length}`} style={{ gap: t.space[1] }}>
            <SetInputs set={set} label={`${set.warmup ? '워밍업' : '세트'} ${ordinal}`} ordinal={ordinal} mode={viewing ? 'view' : editing ? 'edit' : 'row'}
              patch={patch} follow={follow} toggle={() => replaceSet(entry, i)} touched={touchedOf(marks, key, i)}
              keyboard={i === nextSet ? { rest: activeRest } : undefined} rir={line?.targetRir !== undefined && line.group !== 'core'}
              remove={viewing || entry.sets.length <= 1 ? undefined : () => removeAt(i)} />
            {zeroWeightHint(set, inverse, exercise?.allowZeroWeight) && <Text variant="footnote" tone="warning">무게가 0kg으로 기록됐어요</Text>}
          </View>
        })}
        {/* 애슬로직 세트 줄 아래 두 버튼: [− 마지막 세트 삭제] [+ 세트 추가] */}
        {!viewing && <View style={{ flexDirection: 'row', gap: t.space[2] }}>
          <View style={{ flex: 1 }}><Button size={editing ? 'small' : 'medium'} variant="secondary" icon="remove" title="마지막 세트 삭제" disabled={entry.sets.length <= 1} onPress={() => removeAt(entry.sets.length - 1)} /></View>
          <View style={{ flex: 1 }}><Button size={editing ? 'small' : 'medium'} variant="secondary" icon="add" title="세트 추가" onPress={() => save((s) => applyAddSet(s, key))} /></View>
        </View>}
      </Panel>
    )
    // ⋯ 종목 시트(B5): 컨디션·종목 메모·지난 기록·기구 설정·자세 팁 — 카드 안 접기 넷과 메모 칸을 옮겼다
    const sheet = sheetKey === key && <ExerciseSheet title={name} entry={entry} close={() => setSheetKey(null)}
      setPain={(value) => save((s) => applyPain(s, key, value))} setMemo={(note) => save((s) => applySensoryNote(s, key, note))}
      routineNote={line?.note} previousNote={previousNote}
      gear={{ title: `기구 설정 · ${describeScale(scale)}`, note: settings?.note ?? '', step: settings?.weightStepKg ?? defaultStep, save: setNote }}
      cueTip={exercise?.cueTip} />
    // 기록 분석(애슬로직): 이 종목의 지난 기록을 날짜마다 — ⋯ 종목 시트에 있던 '지난 기록'을 옮겼다
    const historySheet = historyKey === key && <PageSheet title={`${name} 기록`} close={() => setHistoryKey(null)}>
      <Section><Panel style={{ padding: 0, gap: 0 }}>
        <ExerciseHistoryRows records={exerciseHistory(past, key).filter((point) => point.sessionId !== workout.id)} />
      </Panel></Section>
    </PageSheet>
    const parts = <>
      {swapSheet(key, originKey, replacements, switchExercise)}
      {sheet}
      {historySheet}
      {/* 머리(애슬로직 운동 중): 이름 + ⋯(이름 바로 옆) → 그림 칸 223(지금은 부위 그림 크게, 진짜 동작 그림은 따로) → 조작 칩 셋 → (더보기) → 세트 줄 */}
      <View style={[{ gap: t.space[3] }, editing && { paddingTop: t.space[4], paddingHorizontal: t.space[4] }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
          <Text variant={editing ? 'title2' : 'largeTitle'} strong accessibilityRole="header" style={{ flexShrink: 1, minWidth: 0 }}>{name}</Text>
          {!viewing && <IconButton title={`${name} 종목 메모와 설정`} icon="more" onPress={() => setSheetKey(key)} />}
        </View>
        {!editing && <View accessible={false} style={{ height: t.size.exerciseFigure.height, borderRadius: t.radius.card, backgroundColor: t.colors.bgCard, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {part ? <PartIcon part={part} size={t.size.exerciseFigure.icon} /> : <Icon name="routine" size={t.size.exerciseFigure.icon / 2} color={t.colors.textSecondary} />}
        </View>}
        {viewing && chipRow}
        {viewing && memo}
        {tools}
        {moreView}
      </View>
      {rows}
    </>
    // 운동 중 종목은 카드 겹 없이 화면 바탕에 바로 깔린다(애슬로직, #162 3차). 끝난 기록은 종목마다 카드
    return editing ? <Section key={originKey}>{parts}</Section> : <View key={originKey} style={{ gap: t.space[3] }}>{parts}</View>
  }

  const sessionDetails = <>
    <LabeledField label="운동 메모" value={workout.sessionNote ?? ''} onChange={(sessionNote) => save((s) => ({ ...s, sessionNote }))} multiline />
  </>
  // 아래 줄(애슬로직 운동 중): 왼쪽 ⚙ 운동 설정 · 반복수 카운트, 오른쪽 [+ 추가]. 휴식 중이면 그 위에 붙는다
  const bottomTools = workout.entries.length > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], paddingHorizontal: t.space.screen, paddingVertical: t.space[2] }}>
    <IconButton title="운동 설정" icon="settings" onPress={() => setSettingsOpen(true)} />
    <IconButton title="반복수 카운트" icon="tempo" onPress={() => {
      const index = restEntry ? restEntry.sets.findIndex((set) => !set.done) : -1
      setCounter(restEntry && index >= 0 ? { key: restEntry.recordKey, index } : null)
    }} />
    <View style={{ flex: 1 }} />
    <Button icon="add" title="추가" accessibilityLabel="종목 추가" onPress={() => { setJumpOpen(true); setAddKind(0) }} />
  </View>
  const counterEntry = counter ? workout.entries.find((entry) => entry.recordKey === counter.key) : undefined
  const counterSet = counter ? counterEntry?.sets[counter.index] : undefined
  const footer = editing ? null : <View>
    {bottomTools}
    {activeRest ? <RestDock key={activeRest.at} rest={activeRest} sets={totalDoneSets(workout)} volume={volume}
      openSettings={() => { const key = restKeyOf(workout.id, activeRest); if (key) setRestKey(key); else setRestNowOpen(activeRest.at) }} /> : <SafeAreaView edges={['bottom']} />}
  </View>
  return <Screen scrollReset={scrollReset} footer={footer}>
    <Stack.Screen options={{
      headerShown: true, title: editing ? '운동 기록' : title,
      // 헤더는 시스템 것(뒤로 = 시스템, UI-STANDARD 2절) — 제목 자리만 Day 이름 + 운동한 시간 (PLAN v2.9 DS4 ①)
      headerTitle: editing ? undefined : () => <WorkoutTitle title={title} startedAt={workout.startedAt} segments={progress.rows.map(fillOf)}
        label={['운동 진행', statusLine, position].filter(Boolean).join(', ')} onPress={() => setJumpOpen(true)} />,
      // iOS 26의 화면 어디서나 밀어 뒤로 가기가 세트 칸 밀기(삭제)를 가로채므로 가장자리 밀기만 남긴다
      fullScreenGestureEnabled: false,
      headerStyle: { backgroundColor: t.colors.bgBody }, headerTintColor: t.colors.textPrimary, headerShadowVisible: false,
      headerRight: !editing ? () => <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {workSetCount > 0 && <IconButton title="휴식 직접 시작" icon="timer" onPress={() => setRestOpen(true)} />}
        <Button title="마치기" size="small" onPress={tryFinish} />
      </View> : viewing ? () => <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton title="이 운동 공유" icon="share" onPress={() => setSharing(true)} />
        <Button title="편집" size="small" variant="secondary" onPress={() => setEdit(true)} />
      </View> : () => <Button title="편집 완료" size="small" onPress={stopEdit} />,
      // iOS 26: 한 묶음 유리 캡슐로 붙지 않도록 간격 아이템으로 버튼을 떼어 놓는다(headerRight는 안드로이드용)
      unstable_headerRightItems: !editing ? () => [
        ...(workSetCount > 0 ? [{ type: 'button' as const, label: '휴식 직접 시작', icon: { type: 'sfSymbol' as const, name: 'timer' as const }, onPress: () => setRestOpen(true) },
          { type: 'spacing' as const, spacing: 8 }] : []),
        { type: 'button' as const, label: '마치기', variant: 'prominent' as const, tintColor: t.colors.accent.fill, onPress: tryFinish },
      // 끝난 기록(HV1 ㉠): 보기 = 공유 · 편집, 편집 = 편집 완료(주 캡슐 — 편집 중임이 보인다). 저장은 입력 즉시라 편집 완료는 보기로 돌아가기만(E1)
      ] : viewing ? () => [{ type: 'button' as const, label: '이 운동 공유', icon: { type: 'sfSymbol' as const, name: 'square.and.arrow.up' as const }, onPress: () => setSharing(true) },
        { type: 'spacing' as const, spacing: 8 },
        { type: 'button' as const, label: '편집', onPress: () => setEdit(true) }]
      : () => [{ type: 'button' as const, label: '편집 완료', variant: 'prominent' as const, tintColor: t.colors.accent.fill, onPress: stopEdit }],
    }} />
    {editing ? <>
      <Section tone="accent"><Panel>
        <Text variant="footnote" tone="accent" strong>{calendarDayLabel(workout.date)}</Text>
        <Text variant="title1" strong accessibilityRole="header">{title}</Text>
        {workSetCount > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[4] }}>
          {stat('끝낸 세트', `${totalDoneSets(workout)}세트`)}
          {stat('들어 올린 무게', `${volume.toLocaleString()}kg`)}
        </View>}
        {cardioRecords.map((cardio, index) => <Text key={index} variant="footnote" tone="secondary">{cardioText(cardio)}</Text>)}
      </Panel></Section>
      {/* 자동 저장이 켜져 있으면 마칠 때 이미 저장했으므로 수동 버튼은 자동 저장을 끈 기기에만 보인다 */}
      {healthWorkoutStatus() !== 'unsupported' && healthWorkoutStatus() !== 'on' && healthWorkoutFrom(workout) &&
        <Button title="Apple 건강에 보내기" icon="health" variant="secondary" disabled={exportingHealth} onPress={() => { void exportHealth() }} />}
    </> : workout.entries.length === 0 ? <Section><Panel>
      {/* 빈 운동(#155 자유 운동): 진행 막대 대신 빈 상태 — 종목 목록을 건너뛰고 바로 종목 추가 */}
      <EmptyState title="어떤 운동을 할까요?"
        action={<Button title="종목 추가" icon="add" onPress={() => { setJumpOpen(true); setAddKind(0) }} />} />
    </Panel></Section> : workout.mode !== 'normal' ? <Badge tone="accent" label={MODE_SCREEN_NAME[workout.mode]} /> : null}
    {/* 진행 막대·"n세트 끝 · n세트 중" 줄은 머리 가운데 종목 대시로 옮겼다(애슬로직). 가볍게 하는 날·오랜만이라 가볍게만 칩 하나 */}
    {!editing && <FirstWorkoutTips session={workout} sessions={tables.sessions} doneLabel={workout.entries.slice(visibleIndex).map((entry) => entry.skipped ? null : doneButtonLabel(entry.sets)).find(Boolean) ?? null} />}
    {!editing && settingsOpen && <WorkoutSettingsSheet close={() => setSettingsOpen(false)} timerOff={() => stopRest(workout.id)} />}
    {/* 템포는 보고 있는 종목 것(직접 정한 값 → 추천, #162 5차) — 종목이 없으면 시트가 기기 설정 값을 쓴다 */}
    {!editing && counter !== undefined && <RepCounterSheet initialReps={counterSet?.reps || 10} close={() => setCounter(undefined)}
      record={counter && counterEntry && counterSet && !counterSet.done ? {
        label: counterSet.warmup ? `워밍업 ${setOrdinal(counterEntry.sets, counter.index)}` : `${setOrdinal(counterEntry.sets, counter.index)}세트`,
        save: (reps, rest) => replaceSet(counterEntry, counter.index, { reps, rest }),
      } : null}
      tempo={restEntry ? {
        name: exerciseName(restEntry.recordKey),
        advice: recommendTempo(catalog.get(parseRecordKey(restEntry.recordKey).exerciseId), lineOfKey(restEntry.recordKey)),
        override: tempoOverrides[restEntry.recordKey],
        apply: (sec) => { try { saveSetting(TEMPO_OVERRIDES_KEY, withTempoOverride(tempoOverrides, restEntry.recordKey, sec)) } catch { Alert.alert('설정을 저장하지 못했습니다.') } },
      } : null} />}
    {!editing && restKey && <RestSettingsSheet name={exerciseName(restKey)} recommended={lineOfKey(restKey)?.restSec ?? 90} override={restOverrides[restKey]}
      close={() => setRestKey(null)} apply={(seconds) => applyRest(restKey, seconds)} timerOff={() => stopRest(workout.id)} />}
    {!editing && activeRest && restNowOpen === activeRest.at && <RestSettingsSheet name="지금 휴식 길이" recommended={null} override={activeRest.seconds}
      close={() => setRestNowOpen(null)} apply={(seconds) => { if (seconds !== null) retimeRest(workout.id, activeRest.id, seconds) }} timerOff={() => stopRest(workout.id)} />}
    {!editing && restOpen && <RestTimeSheet title="휴식 직접 시작" action="휴식 시작" initial={90} close={() => setRestOpen(false)}
      onPick={(seconds) => startRest(workout.id, `${workout.id}:manual`, seconds, restEntry ? exerciseName(restEntry.recordKey) : '운동 휴식', restProgress(restEntry), restNotice(workout, catalog))} />}
    {!editing && finishing && <PageSheet title="운동 마치기" close={() => setFinishing(false)}
      footer={<>
        {/* 종목이 0개인 자유 운동은 저장하지 않는다 — 버리기만(사람 결정, canSaveWorkout) */}
        {!canSaveWorkout(workout) && <Text variant="footnote" tone="secondary">{EMPTY_FREE_WORKOUT_NOTE}</Text>}
        <Button size="large" title="운동 저장" onPress={finish} disabled={!canSaveWorkout(workout)} />
      </>}>
      <Section tone="accent"><Panel>
        <Text variant="footnote" tone="accent" strong>{calendarDayLabel(workout.date)}</Text>
        <Text variant="title2" strong>{title}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[4] }}>
          {workSetCount > 0 && stat(`${workSetCount}세트 중`, `${completedWork}세트 끝`)}
          {workSetCount > 0 && stat('들어 올린 무게', `${volume.toLocaleString()}kg`)}
          {cardioTotal > 0 && stat('유산소', `${cardioCount}/${cardioTotal}`)}
        </View>
      </Panel></Section>
      {missing.length + partial.length > 0 && <Section title="아직 남은 종목"><Panel style={{ padding: 0, gap: 0 }}>
        {[...missing.map((entry) => ({ key: entry.recordKey, value: '미수행' })),
          ...partial.map((row) => ({ key: row.recordKey, value: `${row.done}/${row.rows}세트` }))].map((row, index, rows) =>
          <ListRow key={row.key} title={exerciseName(row.key)} value={row.value} valueTone="warning" divider={index < rows.length - 1} />)}
      </Panel></Section>}
      {adjustment && <Text variant="footnote" tone="secondary">{adjustment}</Text>}
      {/* 저장할 수 없는 운동은 버리기만 되므로 메모 칸을 두지 않는다 — 적은 글이 버리기와 함께 사라지지 않게(리뷰 지적) */}
      {canSaveWorkout(workout) && <Section><Panel>{sessionDetails}</Panel></Section>}
      <Button title="운동 버리기" variant="destructive" onPress={discard} />
    </PageSheet>}
    {/* 종목 목록 시트(진행 막대를 누르면): 끝난 종목 ✓, 하는 중 강조 고리, 아직 빈 고리. 맨 아래 종목 추가는 같은 시트에서 내용만 바꾼다(시트를 겹쳐 띄우지 않게) */}
    {!editing && jumpOpen && <PageSheet title={addKind === null ? `종목 ${workout.entries.length}가지` : '종목 추가'} close={() => { setJumpOpen(false); setAddKind(null) }}>
      {addKind === null ? <>
        {statusLine !== '' && <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
          <Text variant="footnote" tone="secondary" numeric style={{ flex: 1, minWidth: 0 }}>{statusLine}</Text>
          {workout.mode !== 'normal' && <HelpButton topic={workout.mode === 'return' ? 'return' : 'lighter'} />}
        </View>}
        {workout.entries.length > 0 && <Section>
          {workout.entries.map((entry, index) => {
            const row = progress.rows[index]
            const part = partOfEntry(entry)
            return <ListRow key={entry.recordKey} title={exerciseName(entry.recordKey)} description={row.cardio || row.skipped ? statusOf(row) : undefined}
              leading={<ProgressRing value={fillOf(row)} done={isFinished(row)} />}
              value={row.cardio || row.skipped ? undefined : `${row.done}/${row.total}`}
              control={part && <View><Badge label={PART_LABEL[part]} /></View>}
              selected={index === visibleIndex} divider={index < workout.entries.length - 1}
              onPress={() => { setFocusIndex(index); setJumpOpen(false) }} />
          })}
        </Section>}
        <Button title="종목 추가" icon="add" variant="secondary" onPress={() => setAddKind(0)} />
      </> : <>
        <Segmented label="추가할 종목 유형" values={['루틴 종목', '유산소']} selectedIndex={addKind}
          onChange={(index) => setAddKind(index === 1 ? 1 : 0)} />
        {addKind === 0 ? <Panel style={{ padding: 0, gap: 0 }}>
          {(!shownRoutine || addChoices.length === 0) && <Text tone="secondary" style={{ padding: t.space[4] }}>추가할 루틴 종목이 없어요.</Text>}
          {shownRoutine && addChoices.map(({ key, line, dayName }) => <ListRow key={key} title={exerciseLabel(catalog, line.exerciseId)}
            description={dayName} onPress={() => {
              const cardio = line.cardio
              const result = save((s) => {
                if (cardio) return applyAddExercise(s, { recordKey: key, cardio })
                const prefill = buildPrefill({ sessions: tables.sessions, routine: shownRoutine, recordKey: key, routineExercise: line, scales, inverse: isInverseKey(catalog, key), compound: isCompound(catalog.get(line.exerciseId)) })
                return applyAddExercise(s, { recordKey: key, setCount: line.sets, reps: prefill.best?.reps ?? line.repMin, weight: prefill.best?.weight ?? 0 })
              })
              if (result) { setFocusIndex(result.entries.length - 1); setAddKind(null); setJumpOpen(false) }
            }} />)}
        </Panel> : <Panel style={{ padding: 0, gap: 0 }}>
          {cardioChoices.length === 0 && <Text tone="secondary" style={{ padding: t.space[4] }}>추가할 유산소 종목이 없어요.</Text>}
          {cardioChoices.flatMap((exercise) => {
            if (!exercise.cardioType) return []
            const key = makeRecordKey(exercise.id, day ? recordDayIdOf(day) : workout.dayId)
            const cardio = { type: exercise.cardioType, minutes: exerciseHistory(tables.sessions, key)[0]?.cardio?.minutes ?? 20 }
            return [<ListRow key={key} title={exercise.name} onPress={() => {
              const result = save((s) => applyAddExercise(s, { recordKey: key, cardio }))
              if (result) { setFocusIndex(result.entries.length - 1); setAddKind(null); setJumpOpen(false) }
            }} />]
          })}
        </Panel>}
      </>}
    </PageSheet>}
    {!editing && focusedEntry ? renderEntry(focusedEntry) : workout.entries.map(renderEntry)}
    {/* 종목 추가는 아래 줄 [+ 추가](애슬로직) 하나 — 자유 운동·루틴 운동 같다(#162 4차) */}
    {/* 다음 운동 카드(8절 ⑥): 하나씩 보기에서 다음에 남은 종목으로 바로 넘어간다 */}
    {!editing && nextEntry && <Section>
      <ListRow leading={nextPart && <PartIcon part={nextPart} />} overline="다음 운동" title={exerciseName(nextEntry.recordKey)} divider={false}
        onPress={() => { setFocusIndex(upcoming); setScrollReset((value) => value + 1) }} />
    </Section>}
    {/* 끝난 기록 순서(HV1): 요약 카드 → 종목 카드 → 부위별 세트·다음 운동 참고 → 운동 메모 → 기록의 Day 바꾸기 → 삭제 */}
    {editing && shownRoutine && workSetCount > 0 && <WorkoutSummary session={workout} sessions={tables.sessions} routine={shownRoutine} catalog={catalog} scales={scales} hints={progressionHintsOn(tables.settings)} />}
    {/* 운동 메모(HV2): 보기는 적어 둔 글·조정 문구만(둘 다 없으면 칸 없음 — 옛 유산소는 요약 카드 줄에 이미 있다), 편집은 칸을 접지 않고 */}
    {viewing && (workout.sessionNote?.trim() || adjustment) && <Section><Panel>
      {workout.sessionNote?.trim() && <View style={{ gap: t.space[1] }}>
        <Text variant="footnote" tone="secondary">운동 메모</Text>
        <Text>{workout.sessionNote}</Text>
      </View>}
      {adjustment && <Text variant="footnote" tone="secondary">{adjustment}</Text>}
    </Panel></Section>}
    {editing && !viewing && <Section><Panel>
      {adjustment && <Text variant="footnote" tone="secondary">{adjustment}</Text>}
      {sessionDetails}
      {workout.cardio && <CardioFields cardio={workout.cardio} sessions={tables.sessions} onChange={(cardio) => save((s) => ({ ...s, cardio }))} />}
    </Panel></Section>}
    {/* 기록의 Day 바꾸기(HV2 D1): 편집에서만, 설명 줄 → 시트에서 Day 고르기 → 확인 창. 판정·저장은 planDayChange·applyDayChange 그대로 */}
    {editing && !viewing && shownRoutine && <Section>
      <ListRow title="기록의 Day 바꾸기" value={title}
        divider={false} onPress={() => setRemap(true)} />
    </Section>}
    {editing && !viewing && shownRoutine && remap && <PageSheet compact title="기록의 Day 바꾸기" close={() => setRemap(false)}>
      <Section>
        {dayChoices.map((candidate, index) => <ListRow key={candidate.id} title={candidate.name} description={candidate.subtitle}
          radio selected={candidate.id === workout.dayId} divider={index < dayChoices.length - 1} onPress={() => {
            if (candidate.id === workout.dayId) return
            const plan = planDayChange(workout, shownRoutine, candidate.id)
            if (!plan) return
            const keys = [...plan.remapped, ...plan.kept, ...plan.unchanged].map((row) => row.to)
            if (new Set(keys).size !== keys.length) { Alert.alert('종목 기록이 겹쳐 Day를 변경할 수 없습니다.'); return }
            Alert.alert(`${candidate.name}(으)로 바꿀까요?`, `${candidate.name} 기록으로 옮기는 종목 ${plan.remapped.length}개 · 지금 기록에 그대로 두는 종목 ${plan.kept.length + plan.unchanged.length}개`, [
              { text: '취소', style: 'cancel' },
              { text: '바꾸기', onPress: () => {
                const next = save((s) => applyDayChange(s, shownRoutine, candidate.id))
                if (next) setRemap(false)
              } },
            ])
          }} />)}
      </Section>
    </PageSheet>}
    {editing && !viewing && <Button title="이 운동 기록 삭제" variant="destructive" onPress={discard} />}
    {viewing && sharing && <PageSheet title="기록 공유" close={() => setSharing(false)}>
      <FinishReport session={workout} sessions={tables.sessions} catalog={catalog} title={title} />
    </PageSheet>}
  </Screen>
}

// 휴식 중에는 0.25초마다 다시 그리므로 같은 기록이면 지난 계산을 쓴다(훅을 둘 수 없는 조기 반환 뒤에서 부른다)
let prCache: { sessions: Session[]; target: Session; result: Map<string, PrHit> } | null = null
function livePrMap(sessions: Session[], target: Session, isInverse: (key: string) => boolean) {
  if (prCache?.sessions === sessions && prCache.target === target) return prCache.result
  const result = new Map(topPrPerRecord(detectPrs(sessions, target, isInverse)).map((hit) => [hit.recordKey, hit]))
  prCache = { sessions, target, result }
  return result
}
