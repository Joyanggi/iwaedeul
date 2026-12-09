import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { ActivityIndicator, Alert, Pressable, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { cardioText, completedCardio, completedEntryCardio, intensityHintFor } from '../core/cardio'
import { parseCompensation, serializeCompensation } from '../core/compensation'
import { compensationWatches, WATCH_WINDOW, watchFor } from '../core/compensationWatch'
import { equipmentTags } from '../core/exerciseFilters'
import { PLATE_BAR_KEY, PLATE_KINDS_KEY, plateText, readPlateSetup } from '../core/plates'
import { calendarDayLabel, mmss, todayLocal } from '../core/dates'
import { applyDayChange, planDayChange } from '../core/dayChange'
import { dayTitle, weekShiftText } from '../core/weekly'
import { doneSets, doneSetsAll, findDayForRecord, routineExerciseOfEntry, totalDoneSets, totalVolume, workSetRows } from '../core/derive'
import { gymboxAdaptation, gymboxManualWeight } from '../core/gymbox'
import { healthWorkoutFrom } from '../core/healthWorkout'
import { exerciseHistory } from '../core/history'
import { lastNote } from '../core/noteHistory'
import { hasPain, lastPainChipText } from '../core/pain'
import { buildPrefill } from '../core/prefill'
import { holdReasonText } from '../core/progression'
import { buildRoutineBundle, exerciseLabel, pickOpenSession, settingValue } from '../core/readModel'
import { applyAddExercise, applyAddSet, applyCardio, applyCompensation, applyEditSet, applyPain, applyPatchSet, applyRemoveSet, applySensoryNote, applySensoryScore, applySkipped, applySubstitute, applyToggleDone } from '../core/sessionOps'
import { partialEntries, resolveSessionAdjust, returnRepsFor, returnWeightFor, sessionAdjustText, sessionReturnRirText, sessionSetPlan } from '../core/setPlan'
import { zeroWeightHint } from '../core/setRowState'
import { availableSubstituteKeys, previewSubstitutes, routineSubstitutes } from '../core/substitute'
import { DEFAULT_A_ECCENTRIC, DEFAULT_COUNT_IN_SEC, tempoPhasesFor, type AEccentricSec, type CountInSec } from '../core/tempo'
import { makeRecordKey, parseRecordKey, recordDayIdOf, type Phase, type Session, type SessionEntry, type SetRecord } from '../core/types'
import { buildScaleMap, describeScale, isInverseKey, scaleFor } from '../core/weightScale'
import { celebrate, healthWorkoutStatus, tick, writeHealthWorkout } from '../platform/workoutDevice'
import { changeSession, finishSession, removeSession, saveExerciseNote, useRecords } from '../state/store'
import { Badge, Button, Collapsible, Icon, ListRow, PageSheet, PopIn, ProgressBar, Screen, Section, Segmented, Text, TextField, useTheme } from '../ui'
import { ButtonRow, LabeledField, NumberField } from '../ui/Fields'
import { Panel } from '../ui/Panel'
import { CardioFields } from '../session/CardioFields'
import { nextPendingExercise, isPendingExercise, setOrdinal } from '../core/focusNavigation'
import { ExerciseHistoryRows } from '../session/ExerciseHistoryRows'
import { restFor, startRest, stopRest, useRestCountdown, type RestState } from '../session/rest'
import { restNotice } from '../session/nextSet'
import { SetInputs } from '../session/SetInputs'
import { TempoGuide, type GuideRequest } from '../session/TempoGuide'
import { WorkoutSummary } from '../session/WorkoutSummary'
import { FinishReport, prValue } from '../session/FinishReport'
import { detectPrs, PR_LABEL, topPrPerRecord, type PrHit } from '../core/pr'
import { homeModel } from '../home/homeModel'

function restProgress(entry?: SessionEntry) {
  const total = entry ? workSetRows(entry) : 0
  return total > 0 && entry ? { remaining: total - doneSets(entry).length, total } : undefined
}

function RestDock({ rest }: { rest: RestState }) {
  const t = useTheme()
  const remaining = useRestCountdown(rest)
  const [picking, setPicking] = useState(false)
  // 휴식이 끝나면 확인 버튼 없이 그냥 사라진다(종료 알림·소리는 따로 울린다)
  if (!remaining) return null
  const restart = (seconds: number) => startRest(rest.sessionId, rest.id, seconds, rest.label, rest.progress)
  return <SafeAreaView edges={['bottom', 'left', 'right']}
    style={{ backgroundColor: t.colors.accentMuted, paddingHorizontal: t.space[4], paddingTop: t.space[2], paddingBottom: t.space[2] }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[1] }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`휴식 ${mmss(remaining)} 남음, 휴식 시간 바꾸기`} onPress={() => setPicking(true)}
        style={({ pressed }) => ({ flex: 1, minWidth: 118, gap: t.space[0.5], paddingRight: t.space[2], opacity: pressed ? 0.6 : 1 })}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
          <Text variant="title2" tone="accent" strong numeric>{mmss(remaining)}</Text>
          <Icon name="edit" color={t.colors.textAccent} />
        </View>
        <Text variant="footnote" tone="secondary">
          {rest.label}{rest.progress ? ` / 남은 세트 ${rest.progress.remaining}/${rest.progress.total}` : ''}
        </Text>
      </Pressable>
      <Button title="−10초" accessibilityLabel="휴식 10초 줄이기" variant="plain" onPress={() => restart(Math.max(1, remaining - 10))} />
      <Button title="+10초" accessibilityLabel="휴식 10초 늘리기" variant="plain" onPress={() => restart(remaining + 10)} />
      <Button title="휴식 건너뛰기" icon="skip" iconOnly variant="secondary" onPress={() => stopRest(rest.sessionId, rest.id)} />
    </View>
    {rest.alerts === 'off' && <Text variant="caption1" tone="secondary">휴식 종료 알림 꺼짐</Text>}
    {picking && <RestTimeSheet title="휴식 시간 바꾸기" action="이 시간으로 바꾸기" initial={remaining}
      close={() => setPicking(false)} onPick={restart} />}
  </SafeAreaView>
}

/** 휴식 시간 고르기: 10초씩 미세 조정하거나 자주 쓰는 시간으로 바로 바꾼다 */
function RestTimeSheet({ title, action, initial, close, onPick }: {
  title: string; action: string; initial: number; close: () => void; onPick: (seconds: number) => void
}) {
  const t = useTheme()
  const [seconds, setSeconds] = useState(initial)
  const presets = [60, 90, 120, 180, 300]
  const step = (delta: number) => setSeconds((value) => Math.min(3600, Math.max(10, value + delta)))
  return <PageSheet compact title={title} close={close} footer={<Button title={action} onPress={() => { onPick(seconds); close() }} />}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
      <Button title="10초 줄이기" icon="remove" iconOnly variant="secondary" disabled={seconds <= 10} onPress={() => step(-10)} />
      <Text variant="largeTitle" strong numeric accessibilityLiveRegion="polite" style={{ flex: 1, textAlign: 'center' }}>{mmss(seconds)}</Text>
      <Button title="10초 늘리기" icon="add" iconOnly variant="secondary" disabled={seconds >= 3600} onPress={() => step(10)} />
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
  const [guide, setGuide] = useState<GuideRequest | null>(null)
  const closeGuide = useCallback(() => setGuide(null), [])
  const [finishedId, setFinishedId] = useState<string | null>(null)
  const [finishing, setFinishing] = useState(false)
  const [addKind, setAddKind] = useState<0 | 1 | null>(null)
  const [remap, setRemap] = useState(false)
  const [swapKey, setSwapKey] = useState<string | null>(null)
  const [exportingHealth, setExportingHealth] = useState(false)
  const [healthSaved, setHealthSaved] = useState<boolean | null>(null)
  const [scrollReset, setScrollReset] = useState(0)
  const [focus, setFocus] = useState(true)
  const [focusIndex, setFocusIndex] = useState<number | null>(null)
  const [jumpOpen, setJumpOpen] = useState(false)
  const [restOpen, setRestOpen] = useState(false)
  const [sharing, setSharing] = useState(false)

  const shown = finishedId ? tables?.sessions.find((s) => s.id === finishedId) : session
  const shownRoutine = routine ?? (shown && tables?.routines.find((r) => r.id === shown.routineId))
  if (!tables) return <Screen><ActivityIndicator /></Screen>
  if (!shown) return <Screen><Stack.Screen options={{ headerShown: true, title: '운동' }} /><Text>열려 있는 운동이 없습니다.</Text></Screen>

  const workout = shown
  const editing = Boolean(workout.endedAt)
  const { catalog, allDays } = shownRoutine ? buildRoutineBundle(shownRoutine, tables.exercises) : { catalog: new Map(tables.exercises.map((e) => [e.id, e])), allDays: [] }
  const day = shownRoutine && findDayForRecord(shownRoutine, workout.dayId)
  const title = day ? dayTitle(day) : workout.dayId
  // 막 마친 운동은 간결한 보고만 보여 주고, 고치기는 기록 탭(?id=)에서만 한다
  if (finishedId) {
    // 홈과 같은 규칙으로 다음 운동을 미리 알려 준다(번핏·짐워크의 '다음 루틴')
    const home = homeModel({ tables, today: todayLocal(), now: new Date(), applyReturn: false, dismissed: {} })
    const next = home.empty ? undefined : { name: home.card.dayName, detail: home.card.programDone ? '오늘 탭에서 다시 시작할 수 있어요' : home.card.subtitle || home.card.exerciseLine }
    return <Screen>
    {/* 운동 화면에서 넘어오면 머리 오른쪽 버튼(휴식·마치기)이 남아 있어 비운다 */}
    <Stack.Screen options={{ headerShown: true, title: '운동 완료', headerStyle: { backgroundColor: t.colors.bgBody }, headerTintColor: t.colors.textPrimary, headerShadowVisible: false,
      headerRight: () => null, unstable_headerRightItems: () => [] }} />
    <FinishReport session={workout} sessions={tables.sessions} catalog={catalog} title={title} healthSaved={healthSaved} next={next} weekGoal={home.empty ? 0 : home.week.target} onDone={() => router.back()} />
  </Screen>
  }
  const gymbox = shownRoutine?.program === 'gymbox-v3'
  const defaultStep = shownRoutine?.rules.weightIncrementKg ?? 2.5
  const scales = buildScaleMap(tables.exerciseNotes, defaultStep)
  const watches = compensationWatches(tables.sessions)
  const volume = Math.round(totalVolume(workout, (key) => isInverseKey(catalog, key)) * 10) / 10
  // 운동 중에 세운 새 기록 — 세트를 체크하는 그 순간 종목 위에 띄운다(애슬로직·짐워크)
  const livePrs = (target: Session) => livePrMap(tables.sessions, target, (key) => isInverseKey(catalog, key))
  const prs = editing ? new Map<string, PrHit>() : livePrs(workout)
  const stat = (label: string, value: string) => <View key={label} style={{ flex: 1, minWidth: 105, gap: t.space[1] }}>
    <Text variant="footnote" tone="secondary">{label}</Text>
    <Text variant="title2" strong numeric>{value}</Text>
  </View>
  const phase = settingValue<Phase>(tables.settings, 'currentPhase', 0)
  const rest = restFor(tables.settings)
  const activeRest = !editing && rest?.sessionId === workout.id ? rest : null
  const adjust = shownRoutine ? resolveSessionAdjust(workout, shownRoutine, tables.sessions) : null
  const adjustment = shownRoutine && adjust ? sessionAdjustText(workout, sessionSetPlan(workout, shownRoutine, adjust), adjust) : undefined
  const scheduledWork = workout.entries.filter((entry) => !entry.skipped)
  const completedWork = scheduledWork.reduce((total, entry) => total + doneSets(entry).length, 0)
  const workSetCount = scheduledWork
    .reduce((total, entry) => total + workSetRows(entry), 0)
  const cardioEntries = scheduledWork.filter((entry) => entry.cardio)
  const cardioCount = cardioEntries.filter(completedEntryCardio).length
  const cardioRecords = completedCardio(workout)
  const completedUnits = completedWork + cardioCount
  const plannedUnits = workSetCount + cardioEntries.length
  const statusLine = [
    workout.mode === 'deload' ? '디로드' : workout.mode === 'normal' ? '' : '복귀 조정',
    workSetCount > 0 && `본세트 ${completedWork}/${workSetCount}`,
    cardioEntries.length > 0 && `유산소 ${cardioCount}/${cardioEntries.length}`,
  ].filter(Boolean).join(' · ')
  const missing = finishing ? scheduledWork.filter((entry) => entry.cardio ? !entry.cardio.done : doneSets(entry).length === 0) : []
  const partial = finishing ? partialEntries(workout) : []
  const unfinishedIndex = workout.entries.findIndex(isPendingExercise)
  const openIndex = unfinishedIndex < 0 ? 0 : unfinishedIndex // 다 끝난 기록을 고칠 때는 첫 종목을 편다
  const visibleIndex = Math.min(focusIndex ?? Math.max(0, unfinishedIndex), workout.entries.length - 1)
  const focusedEntry = workout.entries[visibleIndex]
  const upcoming = nextPendingExercise(workout.entries, visibleIndex)
  const restEntry = focus && focusedEntry && !focusedEntry.skipped && !focusedEntry.cardio ? focusedEntry
    : scheduledWork.find((entry) => doneSets(entry).length < workSetRows(entry))
  const exerciseName = (key: string) => exerciseLabel(catalog, parseRecordKey(key).exerciseId)
  // 주차형은 같은 주차의 Day만 — 42개 Day가 다 나오지 않게 (WK1)
  const addChoices = shownRoutine?.days.filter((candidate) => day?.week === undefined || candidate.week === day.week).flatMap((candidate) => candidate.exercises.flatMap((line) => {
    const key = makeRecordKey(line.exerciseId, recordDayIdOf(candidate))
    return workout.entries.some((entry) => entry.recordKey === key) ? [] : [{ key, line, dayName: candidate.name }]
  })) ?? []
  const cardioChoices = tables.exercises.filter((exercise) => exercise.cardioType && !exercise.catalogHidden &&
    !workout.entries.some((entry) => parseRecordKey(entry.recordKey).exerciseId === exercise.id))

  function save(change: (s: Session) => Session) {
    try { return changeSession(workout.id, change) } catch { Alert.alert('운동을 저장하지 못했습니다.'); return undefined }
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
    if (!focus || editing || !saved || !saved.entries[visibleIndex]) return
    const next = nextPendingExercise(saved.entries, visibleIndex)
    if (!isPendingExercise(saved.entries[visibleIndex]) && next !== null) {
      setFocusIndex(next)
      setScrollReset((value) => value + 1)
    } else setFocusIndex(visibleIndex)
  }

  function replaceSet(entry: SessionEntry, index: number, reps?: number) {
    const key = entry.recordKey
    const next = save((s) => {
      const row = s.entries.find((e) => e.recordKey === key)?.sets[index]
      if (!row) return s
      const patched = reps === undefined ? s : applyPatchSet(s, key, index, { reps })
      return reps !== undefined && row.done ? patched : applyToggleDone(patched, key, index, new Date())
    })
    if (!next || editing || (reps !== undefined && entry.sets[index]?.done)) return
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
      startRest(workout.id, owner, line?.restSec ?? 90, exerciseName(key), restProgress(updated), restNotice(next, catalog))
    } else stopRest(workout.id, owner)
  }

  function swapSheet(key: string, originKey: string, replacements: string[], select: (replacementKey: string) => void) {
    if (swapKey !== key) return null
    return <PageSheet title="대체 운동 선택" close={() => setSwapKey(null)}>
      <Panel style={{ padding: 0, gap: 0 }}>
        {replacements.map((candidate, index) => <ListRow key={candidate} title={exerciseName(candidate)}
          description={candidate === originKey ? '원래 운동' : catalog.get(parseRecordKey(candidate).exerciseId)?.catalog?.equipment}
          divider={index < replacements.length - 1} onPress={() => select(candidate)} />)}
      </Panel>
    </PageSheet>
  }

  function renderCardio(entry: SessionEntry, cardio: NonNullable<SessionEntry['cardio']>, index: number) {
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
    const tools = replacements.length > 0 ? <Button title="대체 운동 선택" icon="swap" iconOnly variant={focus ? "secondary" : "plain"}
      onPress={() => setSwapKey(key)} /> : undefined
    const focused = focus && !editing
    const status = entry.skipped ? '건너뜀' : cardio.done ? '완료' : '유산소'
    const patch = (value: Partial<typeof cardio>) => save((s) => applyCardio(s, key, value, new Date()))
    const body = <Panel style={focused ? { paddingTop: t.space[2] } : undefined}>
      {entry.skipped ? <Button title="건너뛰기 해제" variant="secondary" onPress={() => save((s) => applySkipped(s, key, false))} /> : <>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[3] }}>
          <View style={{ flex: 1, minWidth: 104, gap: t.space[1] }}>
            <Text variant="footnote" tone="secondary">시간(분)</Text>
            <NumberField label="시간(분)" value={cardio.minutes} whole onChange={(minutes) => patch({ minutes })} />
          </View>
          <View style={{ flex: 1, minWidth: 104, gap: t.space[1] }}>
            <Text variant="footnote" tone="secondary">거리(km) · 선택</Text>
            <NumberField label="거리(km)" value={cardio.distanceKm ?? 0} blank={cardio.distanceKm === undefined}
              onChange={(distanceKm) => patch({ distanceKm })} onClear={() => patch({ distanceKm: undefined })} />
          </View>
        </View>
        {line?.note && <Text variant="footnote" tone="secondary">{line.note}</Text>}
        <LabeledField label="강도 · 선택" placeholder={intensityHintFor(cardio.type)} value={cardio.note ?? ''} onChange={(note) => patch({ note })} />
        <Button title={cardio.done ? '완료 취소' : '완료'} icon={cardio.done ? undefined : 'done'} variant={cardio.done ? 'secondary' : 'primary'}
          onPress={() => { followCompletion(patch({ done: !cardio.done })) }} />
        {!editing && !cardio.done && <Button title="건너뛰기" variant="plain" onPress={() => save((s) => applySkipped(s, key, true))} />}
      </>}
      <Collapsible title="지난 기록">
        <ExerciseHistoryRows records={exerciseHistory(tables?.sessions ?? [], key).filter((point) => point.sessionId !== workout.id)} />
      </Collapsible>
    </Panel>
    return <Section key={originKey}>
      {swapSheet(key, originKey, replacements, replace)}
      {focused ? <>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: t.space[4], paddingHorizontal: t.space[4], gap: t.space[2] }}>
          <View style={{ flex: 1, minWidth: 0, gap: t.space[1] }}>
            <Text variant="title2" strong accessibilityRole="header">{name}</Text>
            <Text variant="footnote" tone="accent">{status}</Text>
          </View>
          {tools}
        </View>
        {body}
      </> : <Collapsible key={String(index === openIndex)} title={`${name} · ${status}`} defaultOpen={index === openIndex} action={tools}>{body}</Collapsible>}
    </Section>
  }

  function renderEntry(entry: SessionEntry, entryIndex: number) {
    if (entry.cardio) return renderCardio(entry, entry.cardio, entryIndex)
    const key = entry.recordKey
    const exercise = catalog.get(parseRecordKey(key).exerciseId)
    const line = shownRoutine && routineExerciseOfEntry(shownRoutine, entry, workout.dayId)
    const originKey = entry.substituteFor ?? key
    const originRecord = parseRecordKey(originKey)
    const origin = catalog.get(originRecord.exerciseId)
    const nextSet = editing || entry.skipped ? -1 : entry.sets.findIndex((set) => !set.done)
    const settings = tables?.exerciseNotes.find((s) => s.recordKey === key)
    const inverse = isInverseKey(catalog, key)
    // 다음에 할 세트 아래에만 원판 조합을 보인다 — 세트마다 달면 줄이 너무 길어진다.
    // 이지바·랜드마인·스미스·한쪽만 끼우는 종목은 20kg 양쪽 봉 계산이 틀리므로 뺀다
    const barbell = equipmentTags(exercise?.catalog?.equipment).includes('바벨') && !/ez-bar|landmine|jammer|smith|one-arm/.test(exercise?.id ?? '')
    const scale = scaleFor(scales, key, defaultStep)
    const signs = exercise?.compensationSigns ?? []
    const comp = parseCompensation(entry.compensation, signs)
    const watch = watchFor(watches, key)
    const prefill = line && shownRoutine ? buildPrefill({
      sessions: tables?.sessions ?? [], routine: shownRoutine, recordKey: key, routineExercise: line, phase, scales, inverse,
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
      if (result) setSwapKey(null)
    }
    const setNote = (patch: { note?: string; weightStepKg?: number; weightLadderKg?: number[] }) => {
      try { saveExerciseNote({ recordKey: key, ...settings, ...patch }) } catch { Alert.alert('기구 설정을 저장하지 못했습니다.') }
    }
    const rirHint = gymbox && line && line.group !== 'core'
      ? gymboxAdaptation(workout.date) <= 1 ? 'RIR 3~4' : gymboxManualWeight(line) ? (line.group === 'A' ? 'RIR 3 이상 · 하체 중량 제한 우선' : 'RIR 2~3 · 하체 중량 제한 우선') : 'RIR 1~2'
      : undefined

    const focused = focus && !editing
    const prHit = prs.get(key)
    const setStatus = entry.skipped ? '건너뜀' : `${doneSetsAll(entry).length}/${entry.sets.length}세트`
    const tools = replacements.length > 0 ? <Button title="대체 운동 선택" icon="swap" iconOnly variant={focus ? "secondary" : "plain"}
      onPress={() => setSwapKey(key)} /> : undefined
    const rows = (
      <Panel key={key} style={focused ? { paddingTop: t.space[2] } : undefined}>
        {/* 값이 더 오르면 key가 바뀌어 다시 튄다 */}
        {prHit && <PopIn key={prValue(prHit)}>
          <Badge tone="accent" label={`새 기록 · ${PR_LABEL[prHit.kind]} ${prValue(prHit)}`} />
        </PopIn>}
        {line && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
          <Badge label={line.openReps ? '횟수 자유' : `목표 ${line.repMin}~${line.repMax}회`} />
          {line.targetRir && <Badge label={line.targetRir.min === line.targetRir.max ? `RIR ${line.targetRir.min}` : `RIR ${line.targetRir.min}~${line.targetRir.max}`} />}
          <Badge label={`휴식 ${mmss(line.restSec)}`} />
          {rirHint && <Badge label={rirHint} />}
        </View>}
        {sessionReturnRirText(workout, entry) && <Text variant="footnote" tone="secondary">{sessionReturnRirText(workout, entry)}</Text>}
        {!editing && entry.weekShift && <Text variant="footnote" tone="secondary" accessibilityLabel={weekShiftText(entry.weekShift).label}>{weekShiftText(entry.weekShift).text}</Text>}
        {entry.substituteFor && origin ? <Badge label={`${origin.shortName} 대체`} /> : null}
        {entry.extra ? <Badge label="추가 종목" /> : null}
        {!editing && pain && <Text variant="footnote" tone="error">{pain}</Text>}
        {!editing && watch && <Text variant="footnote" tone="error">{watch.streak >= 2 ? `보상작용 ${watch.streak}회 연속` : `보상작용 최근 ${WATCH_WINDOW}회 중 ${watch.count}회`}</Text>}
        {!editing && prefill?.bGroup?.kind === 'revert' && <Text variant="footnote" tone="error">감각 저하로 이전 무게 {prefill.bGroup.to}kg 권장</Text>}
        {entry.sets.map((set, i) => {
          const ordinal = setOrdinal(entry.sets, i)
          const patch = (p: Partial<SetRecord>) => save((s) => applyPatchSet(s, key, i, p))
          // 운동 중 무게·반복수를 고치면 뒤에 남은 같은 값 세트도 따라 바뀐다(기록을 고칠 때는 그 세트만)
          const follow = editing ? undefined : (field: 'weight' | 'reps', from: number, to: number) => save((s) => applyEditSet(s, key, i, field, from, to))
          // 세트에 고유 id가 없어 개수가 바뀌면 다시 그린다 — 밀어 둔 칸이 옆 세트로 옮겨 가지 않게
          return <View key={`${i}/${entry.sets.length}`} style={{ gap: t.space[1] }}>
            <SetInputs set={set} label={`${set.warmup ? '워밍업' : '세트'} ${ordinal}`} scale={scale} patch={patch} follow={follow}
              previous={editing || set.warmup ? undefined : prefill?.lastSets[ordinal - 1]}
              toggle={() => replaceSet(entry, i)} active={i === nextSet} rir={(gymbox || line?.targetRir !== undefined) && line?.group !== 'core'}
              guide={!editing && line && settingValue(tables?.settings ?? [], 'tempoGuide', false) ? () => {
                stopRest(workout.id)
                setGuide({
                  label: `${exerciseName(key)} · ${set.warmup ? '워밍업' : '세트'} ${ordinal}`,
                  phases: tempoPhasesFor(exercise?.tempo, line.group, settingValue<AEccentricSec>(tables?.settings ?? [], 'aEccentricSec', DEFAULT_A_ECCENTRIC)),
                  max: line.repMax,
                  countIn: settingValue<CountInSec>(tables?.settings ?? [], 'tempoCountInSec', DEFAULT_COUNT_IN_SEC),
                  onDone: (reps) => { setGuide(null); replaceSet(entry, i, reps) },
                })
              } : undefined}
              remove={entry.sets.length <= 1 ? undefined : () => {
                const removeSet = () => { stopRest(workout.id); save((s) => applyRemoveSet(s, key, i)) }
                // 완료한 세트는 기록이라 한 번 더 묻고, 아직 안 한 세트는 바로 지운다
                if (!set.done) removeSet()
                else Alert.alert('완료한 세트를 삭제할까요?', undefined, [{ text: '취소', style: 'cancel' }, { text: '삭제', style: 'destructive', onPress: removeSet }])
              }} />
            {zeroWeightHint(set, inverse, exercise?.allowZeroWeight) && <Text variant="footnote" tone="error">무게가 0kg으로 기록됐어요.</Text>}
            {(() => { const plates = i === nextSet && barbell ? plateText(set.weight, readPlateSetup(settingValue(tables?.settings ?? [], PLATE_BAR_KEY, null), settingValue(tables?.settings ?? [], PLATE_KINDS_KEY, null))) : null
              return plates && <Text variant="footnote" tone="secondary" numeric>{plates}</Text> })()}
          </View>
        })}
        <ButtonRow items={[
          { title: '세트 추가', icon: 'add', onPress: () => save((s) => applyAddSet(s, key)) },
          { title: '워밍업', accessibilityLabel: '워밍업 추가', onPress: () => { stopRest(workout.id); save((s) => applyAddSet(s, key, { warmup: true })) } },
          { title: entry.skipped ? '건너뛰기 해제' : '건너뛰기', onPress: () => save((s) => applySkipped(s, key, !entry.skipped)), disabled: entry.sets.some((s) => s.done) },
        ]} />
        <LabeledField label="종목 메모" placeholder="자극, 자세, 기구 상태 등" value={entry.sensoryNote ?? ''} onChange={(note) => save((s) => applySensoryNote(s, key, note))} maxLength={200} />
        {((!focused && exercise?.cueTip) || previousNote || entry.performedOrder !== null || line?.note || (!editing && prefill?.lastSets.length)) && <Collapsible title="자세와 직전 세트"><Panel>
          {!focused && exercise?.cueTip && <Text tone="secondary">{exercise.cueTip}</Text>}
          {line?.note && <Text variant="footnote" tone="secondary">{line.note}</Text>}
          {!editing && !!prefill?.lastSets.length && <Text variant="footnote" tone="secondary">직전 {prefill.lastSets.map((set) => `${set.weight}kg×${set.reps}`).join(' · ')}</Text>}
          {!editing && !entry.weekShift && prefill?.lastVerdict?.kind === 'hold' && <Text variant="footnote" tone="secondary">{holdReasonText(prefill.lastVerdict.reason)}</Text>}
          {!editing && prefill?.lastVerdict?.kind === 'up' && gymbox && <Text variant="footnote" tone="accent">
            {line && gymboxManualWeight(line) ? '반복수·RIR 조건 충족 · 하체 중량 제한과 발 상태 우선' : '반복수·RIR 조건 충족 · 기구 최소 단위로 증량 검토'}
          </Text>}
          {!editing && prefill?.bGroup?.kind === 'recover' && <Text variant="footnote" tone="accent">감각 유지 · 다음 무게 회복 검토</Text>}
          {previousNote && <Text variant="footnote" tone="secondary">{previousNote}</Text>}
          {entry.performedOrder !== null && <Text variant="footnote" tone="secondary">수행 순서 {entry.performedOrder}</Text>}
        </Panel></Collapsible>}
        <Collapsible title={`컨디션${entry.pain ? ' · 통증 있음' : ''}`}>
          <Panel style={{ padding: 0, gap: 0 }}>
            <ListRow title="통증" description={entry.pain ? '있음 · 아래에 부위와 느낌을 적어요' : '없음 · 아프면 눌러서 표시해요'} checked={hasPain(entry)} divider={false}
              onPress={() => save((s) => applyPain(s, key, entry.pain ? undefined : { note: '' }))} />
          </Panel>
          <Panel>
            {entry.pain && <LabeledField label="통증 메모" placeholder="예: 왼쪽 어깨 앞쪽, 찌릿함" maxLength={100} value={entry.pain.note} onChange={(note) => save((s) => applyPain(s, key, { note }))} />}
            {line?.group === 'B' && <ButtonRow items={([0, 1, 2, 3] as const).map((score) => ({
              title: `감각 ${score}${entry.sensoryScore === score ? ' ✓' : ''}`,
              onPress: () => save((s) => applySensoryScore(s, key, score)),
            }))} />}
            <Text variant="footnote" tone="secondary">보상작용</Text>
            {signs.length > 0 && <ButtonRow items={signs.map((sign) => ({
              title: `${comp.signs.includes(sign) ? '✓ ' : ''}${sign}`,
              onPress: () => save((s) => applyCompensation(s, key, serializeCompensation({ ...comp, signs: comp.signs.includes(sign) ? comp.signs.filter((x) => x !== sign) : [...comp.signs, sign] }))),
            }))} />}
            <DraftField label="보상작용 직접 입력" value={comp.free} onChange={(free) => save((s) => applyCompensation(s, key, serializeCompensation({ ...comp, free })))} />
          </Panel>
        </Collapsible>
        <Collapsible title="지난 기록">
          <ExerciseHistoryRows records={exerciseHistory(past, key).filter((point) => point.sessionId !== workout.id)} />
        </Collapsible>
        {/* 기구 세팅은 한 번 맞추면 잘 안 바꾸니 컨디션과 떼어 맨 아래에 둔다 */}
        <Collapsible title={`기구 설정 · ${describeScale(scale)}`}>
          <Panel>
            <LabeledField label="기구 설정 메모" maxLength={200} placeholder="예: 시트 3칸, 등받이 2번" value={settings?.note ?? ''} onChange={(note) => setNote({ note })} multiline />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
              <Text tone="secondary" style={{ flex: 1 }}>무게 증감 단위(kg)</Text>
              <View style={{ width: 96 }}>
                <NumberField label="무게 증감 단위(kg)" value={settings?.weightStepKg ?? defaultStep} onChange={(weightStepKg) => { if (weightStepKg > 0) setNote({ weightStepKg, weightLadderKg: [] }) }} />
              </View>
            </View>
          </Panel>
        </Collapsible>
      </Panel>
    )
    // 현재 종목이 바뀌면 이 접기만 새로 그려 지난 종목은 접고 다음 종목을 편다
    const current = entryIndex === openIndex
    return <Section key={focused ? `focus-${originKey}` : originKey}>
      {swapSheet(key, originKey, replacements, switchExercise)}
      {focused ? <>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2],
          paddingTop: t.space[4], paddingHorizontal: t.space[4] }}>
          <View style={{ flex: 1, minWidth: 0, gap: t.space[1] }}>
            <Text variant="title2" strong accessibilityRole="header">{exerciseName(key)}</Text>
            <Text variant="footnote" numeric tone="accent">{setStatus}</Text>
          </View>
          {tools}
        </View>
        {exercise?.cueTip && <Panel><Text tone="secondary">{exercise.cueTip}</Text></Panel>}
        {rows}
      </> : <Collapsible key={String(current)} title={`${exercise?.shortName ?? key} · ${setStatus}`} defaultOpen={current} action={tools}>
        {rows}
      </Collapsible>}
    </Section>
  }

  const sessionDetails = <>
    <LabeledField label="운동 메모" value={workout.sessionNote ?? ''} onChange={(sessionNote) => save((s) => ({ ...s, sessionNote }))} multiline />
  </>
  return <Screen scrollReset={scrollReset} footer={activeRest ? <RestDock key={activeRest.at} rest={activeRest} /> : null}>
    <Stack.Screen options={{
      headerShown: true, title: editing ? '운동 기록' : title,
      // iOS 26의 화면 어디서나 밀어 뒤로 가기가 세트 칸 밀기(삭제)를 가로채므로 가장자리 밀기만 남긴다
      fullScreenGestureEnabled: false,
      headerStyle: { backgroundColor: t.colors.bgBody }, headerTintColor: t.colors.textPrimary, headerShadowVisible: false,
      headerRight: !editing ? () => <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {workSetCount > 0 && <Button title="휴식 직접 시작" icon="timer" iconOnly variant="plain" onPress={() => setRestOpen(true)} />}
        <Button title="마치기" variant="plain" onPress={() => setFinishing(true)} />
      </View> : () => <Button title="이 운동 공유" icon="share" iconOnly variant="plain" onPress={() => setSharing(true)} />,
      // iOS 26: 한 묶음 유리 캡슐로 붙지 않도록 간격 아이템으로 두 버튼을 떼어 놓는다(headerRight는 안드로이드용)
      unstable_headerRightItems: !editing ? () => [
        ...(workSetCount > 0 ? [{ type: 'button' as const, label: '휴식 직접 시작', icon: { type: 'sfSymbol' as const, name: 'timer' as const }, onPress: () => setRestOpen(true) },
          { type: 'spacing' as const, spacing: 8 }] : []),
        { type: 'button' as const, label: '마치기', variant: 'prominent' as const, tintColor: t.colors.accent, onPress: () => setFinishing(true) },
        // 지난 기록은 Planfit처럼 공유 카드로 내보낼 수 있다
      ] : () => [{ type: 'button' as const, label: '이 운동 공유', icon: { type: 'sfSymbol' as const, name: 'square.and.arrow.up' as const }, onPress: () => setSharing(true) }],
    }} />
    {editing ? <>
      <Section tone="accent"><Panel>
        <Text variant="footnote" tone="accent" strong>{calendarDayLabel(workout.date)}</Text>
        <Text variant="title1" strong accessibilityRole="header">{title}</Text>
        {workSetCount > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[4] }}>
          {stat('완료 세트', `${totalDoneSets(workout)}세트`)}
          {stat('운동량', `${volume.toLocaleString()}kg`)}
        </View>}
        {cardioRecords.map((cardio, index) => <Text key={index} variant="footnote" tone="secondary">{cardioText(cardio)}</Text>)}
      </Panel></Section>
      {/* 자동 저장이 켜져 있으면 마칠 때 이미 저장했으므로 수동 버튼은 자동 저장을 끈 기기에만 보인다 */}
      {healthWorkoutStatus() !== 'unsupported' && healthWorkoutStatus() !== 'on' && healthWorkoutFrom(workout) &&
        <Button title="Apple 건강에 보내기" icon="health" variant="secondary" disabled={exportingHealth} onPress={() => { void exportHealth() }} />}
    </> : <View style={{ gap: t.space[2] }}>
      <ProgressBar thin label="운동 진행" value={plannedUnits > 0 ? completedUnits / plannedUnits : 0} />
      {/* 디로드·복귀 조정은 헤더 제목이 잘려도 보이도록 여기 적는다 */}
      {statusLine !== '' && <Text variant="footnote" tone={workout.mode === 'normal' ? 'secondary' : 'accent'} numeric>{statusLine}</Text>}
    </View>}
    {!editing && restOpen && <RestTimeSheet title="휴식 직접 시작" action="휴식 시작" initial={90} close={() => setRestOpen(false)}
      onPick={(seconds) => startRest(workout.id, `${workout.id}:manual`, seconds, restEntry ? exerciseName(restEntry.recordKey) : '운동 휴식', restProgress(restEntry), restNotice(workout, catalog))} />}
    {!editing && finishing && <PageSheet title="운동 마치기" close={() => setFinishing(false)}
      footer={<Button title="운동 저장" onPress={finish} />}>
      <Section tone="accent"><Panel>
        <Text variant="footnote" tone="accent" strong>{calendarDayLabel(workout.date)}</Text>
        <Text variant="title2" strong>{title}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[4] }}>
          {workSetCount > 0 && stat('본세트', `${completedWork}/${workSetCount}`)}
          {workSetCount > 0 && stat('운동량', `${volume.toLocaleString()}kg`)}
          {cardioEntries.length > 0 && stat('유산소', `${cardioCount}/${cardioEntries.length}`)}
        </View>
      </Panel></Section>
      {missing.length + partial.length > 0 && <Section title="아직 남은 종목"><Panel style={{ padding: 0, gap: 0 }}>
        {[...missing.map((entry) => ({ key: entry.recordKey, value: '미수행' })),
          ...partial.map((row) => ({ key: row.recordKey, value: `${row.done}/${row.rows}세트` }))].map((row, index, rows) =>
          <ListRow key={row.key} title={exerciseName(row.key)} value={row.value} valueTone="warning" divider={index < rows.length - 1} />)}
      </Panel></Section>}
      {adjustment && <Text variant="footnote" tone="secondary">{adjustment}</Text>}
      <Section><Panel>{sessionDetails}</Panel></Section>
      <Button title="운동 버리기" variant="destructive" onPress={discard} />
    </PageSheet>}
    {editing && shownRoutine && workSetCount > 0 && <WorkoutSummary session={workout} sessions={tables.sessions} routine={shownRoutine} catalog={catalog} phase={phase} scales={scales} />}
    {editing && <Section><Collapsible title={workout.cardio ? '운동 메모와 이전 유산소 기록' : '운동 메모'}><Panel>
      {adjustment && <Text variant="footnote" tone="secondary">{adjustment}</Text>}
      {sessionDetails}
      {workout.cardio && <CardioFields cardio={workout.cardio} gymbox={gymbox} onChange={(cardio) => save((s) => ({ ...s, cardio }))} />}
    </Panel></Collapsible></Section>}
    {!editing && workout.entries.length > 1 && <View style={{ gap: t.space[2] }}>
      <Segmented label="운동 화면" values={['전체 종목', '한 종목씩']} selectedIndex={focus ? 1 : 0} onChange={(index) => {
        if (index === 1) setFocusIndex(null)
        setFocus(index === 1)
      }} />
      {focus && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Button title="이전 종목" icon="previous" iconOnly variant="secondary" disabled={visibleIndex === 0}
          onPress={() => setFocusIndex(visibleIndex - 1)} />
        <View style={{ flex: 1, minWidth: 0, marginHorizontal: t.space[2] }}>
          <Button title={`종목 목록 ${visibleIndex + 1}/${workout.entries.length}`}
            accessibilityLabel={`종목 선택, ${workout.entries.length}개 중 ${visibleIndex + 1}번째`} icon="routine" variant="outline"
            onPress={() => setJumpOpen(true)} />
        </View>
        <Button title="다음 종목" icon="next" iconOnly variant="secondary" disabled={visibleIndex === workout.entries.length - 1}
          onPress={() => setFocusIndex(visibleIndex + 1)} />
      </View>}
      {focus && <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>
        {upcoming !== null ? `다음 · ${exerciseName(workout.entries[upcoming].recordKey)}` : '마지막 종목'}
      </Text>}
    </View>}
    {!editing && focus && jumpOpen && <PageSheet title="운동할 종목 선택" close={() => setJumpOpen(false)}>
      <Section>
        {workout.entries.map((entry, index) => {
          const completed = entry.cardio ? Number(entry.cardio.done) : doneSets(entry).length
          const total = entry.cardio ? 1 : workSetRows(entry)
          const status = entry.skipped ? '건너뜀' : completed >= total && total > 0 ? '완료'
            : completed > 0 ? `${completed}/${total}세트` : '대기 중'
          return <ListRow key={entry.recordKey} title={exerciseName(entry.recordKey)}
            description={`${index + 1}번째 · ${status}`} radio selected={index === visibleIndex}
            divider={index < workout.entries.length - 1} onPress={() => { setFocusIndex(index); setJumpOpen(false) }} />
        })}
      </Section>
    </PageSheet>}
    {!editing && focus && focusedEntry ? renderEntry(focusedEntry, 0) : workout.entries.map(renderEntry)}
    {!editing && <Button title="종목 추가" icon="add" variant="secondary" onPress={() => setAddKind(0)} />}
    {!editing && addKind !== null && <PageSheet title="종목 추가" close={() => setAddKind(null)}>
      <Segmented label="추가할 종목 유형" values={['루틴 종목', '유산소']} selectedIndex={addKind}
        onChange={(index) => setAddKind(index === 1 ? 1 : 0)} />
      {addKind === 0 ? <Panel style={{ padding: 0, gap: 0 }}>
        {(!shownRoutine || addChoices.length === 0) && <Text tone="secondary" style={{ padding: t.space[4] }}>추가할 루틴 종목이 없어요.</Text>}
        {shownRoutine && addChoices.map(({ key, line, dayName }) => <ListRow key={key} title={exerciseLabel(catalog, line.exerciseId)}
          description={dayName} onPress={() => {
            const cardio = line.cardio
            const result = save((s) => {
              if (cardio) return applyAddExercise(s, { recordKey: key, cardio })
              const prefill = buildPrefill({ sessions: tables.sessions, routine: shownRoutine, recordKey: key, routineExercise: line, phase, scales, inverse: isInverseKey(catalog, key) })
              return applyAddExercise(s, { recordKey: key, setCount: line.sets, reps: prefill.best?.reps ?? line.repMin, weight: prefill.best?.weight ?? 0 })
            })
            if (result) { setFocusIndex(result.entries.length - 1); setAddKind(null) }
          }} />)}
      </Panel> : <Panel style={{ padding: 0, gap: 0 }}>
        {cardioChoices.length === 0 && <Text tone="secondary" style={{ padding: t.space[4] }}>추가할 유산소 종목이 없어요.</Text>}
        {cardioChoices.flatMap((exercise) => {
          if (!exercise.cardioType) return []
          const key = makeRecordKey(exercise.id, day ? recordDayIdOf(day) : workout.dayId)
          const cardio = { type: exercise.cardioType, minutes: exerciseHistory(tables.sessions, key)[0]?.cardio?.minutes ?? 20 }
          return [<ListRow key={key} title={exercise.name} onPress={() => {
            const result = save((s) => applyAddExercise(s, { recordKey: key, cardio }))
            if (result) { setFocusIndex(result.entries.length - 1); setAddKind(null) }
          }} />]
        })}
      </Panel>}
    </PageSheet>}
    {editing && shownRoutine && <Section><Panel>
      <Button title={remap ? 'Day 선택 닫기' : '기록의 Day 변경'} variant="secondary" onPress={() => setRemap(!remap)} />
      {remap && allDays.filter((candidate) => candidate.id !== workout.dayId).map((candidate) => <ListRow key={candidate.id} title={candidate.name}
        description={candidate.subtitle} onPress={() => {
          const plan = planDayChange(workout, shownRoutine, candidate.id)
          if (!plan) return
          const keys = [...plan.remapped, ...plan.kept, ...plan.unchanged].map((row) => row.to)
          if (new Set(keys).size !== keys.length) { Alert.alert('종목 기록이 겹쳐 Day를 변경할 수 없습니다.'); return }
          Alert.alert(`${candidate.name}(으)로 변경할까요?`, `새 Day로 옮기는 종목 ${plan.remapped.length}개 · 현재 기록 줄을 유지하는 종목 ${plan.kept.length + plan.unchanged.length}개`, [
            { text: '취소', style: 'cancel' },
            { text: '변경', onPress: () => {
              const next = save((s) => applyDayChange(s, shownRoutine, candidate.id))
              if (next) setRemap(false)
            } },
          ])
        }} />)}
    </Panel></Section>}
    {editing && <Button title="완료" onPress={() => router.back()} />}
    {editing && <Button title="이 운동 기록 삭제" variant="destructive" onPress={discard} />}
    {guide && <TempoGuide request={guide} close={closeGuide} />}
    {editing && sharing && <PageSheet title="기록 공유" close={() => setSharing(false)}>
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

// 저장값은 앞뒤 공백을 다듬고 ', '로 나눠 접으므로, 입력 중에는 친 글자 그대로 보여 준다
function DraftField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const t = useTheme()
  const [draft, setDraft] = useState<string | null>(null)
  return <View style={{ gap: t.space[1] }}>
    <Text variant="footnote" tone="secondary">{label}</Text>
    <TextField accessibilityLabel={label} value={draft ?? value} maxLength={100} autoComplete="off" textContentType="none"
      onChangeText={(text) => { setDraft(text); onChange(text) }} onBlur={() => setDraft(null)} />
  </View>
}
