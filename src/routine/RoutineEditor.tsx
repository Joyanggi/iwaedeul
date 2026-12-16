import { useState } from 'react'
import { Alert, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Stack } from 'expo-router'
import type { BackupTables } from '../core/backup'
import { exerciseCatalogName } from '../core/exerciseSearch'
import { appendWeekCopy, blankRoutine, DEFAULT_ROUTINE_RULES, finalizeRoutine, routineLineFor, nextDayId, takenDayIds, toDraft, uniqueId, usedKeys, USER_ROUTINE_PREFIX, validateDraft } from '../core/routineEdit'
import { routineSubstitutes } from '../core/substitute'
import type { Exercise, MuscleTarget, RoutineDay, RoutineExercise, RoutineTemplate } from '../core/types'
import { validateRoutine } from '../core/validateRoutine'
import { addDayToWeek, dropLastWeek, firstDayOfWeek, isWeeklyRoutine, weekNumbers } from '../core/weekly'
import { newId } from '../platform/id'
import { currentRecords, saveRoutine } from '../state/store'
import { Button, Divider, IconButton, LabeledField, Panel, Screen, Section, Segmented, Text, useTheme } from '../ui'
import { RoutineOrderSheet } from './RoutineOrderSheet'
import { RoutineExerciseSheet } from './RoutineExerciseSheet'
import { ChipRow, ChoiceChip, ExerciseCard } from './RoutineParts'

type Props = { saved?: RoutineTemplate; tables: BackupTables; close: () => void; disabled: boolean }

export function RoutineEditor({ saved, tables, close, disabled }: Props) {
  const [draft, setDraft] = useState(() => {
    const now = new Date().toISOString()
    const id = uniqueId(USER_ROUTINE_PREFIX, new Set(tables.routines.map((r) => r.id)), newId)
    // 기본 루틴이 없다 — 모든 루틴이 사용자 데이터라 고친 루틴은 같은 id로 저장한다(PLAN v2.7 PD4)
    return saved ? toDraft(saved) : blankRoutine(id, now, DEFAULT_ROUTINE_RULES)
  })
  const t = useTheme()
  const [selectedDay, setSelectedDay] = useState(draft.days[0]?.id ?? '')
  const [ordering, setOrdering] = useState(false)
  const [daySettings, setDaySettings] = useState(false)
  const [sheet, setSheet] = useState<RoutineExercise | 'add' | null>(null)
  // 새 루틴이 Day를 만들기 전의 형태 선택. Day가 생기면 isWeeklyRoutine이 정한다 (저장된 주차형은 Day를 다 지워도 주차형이다)
  const [weeklyChoice, setWeeklyChoice] = useState(() => isWeeklyRoutine(draft))
  const weekly = isWeeklyRoutine(draft) || (draft.days.length === 0 && weeklyChoice)
  const days = [...draft.days, ...draft.fallbackDays]
  const current = days.find((day) => day.id === selectedDay)
  const weeks = weekNumbers(draft)
  const week = current?.week ?? weeks[weeks.length - 1]
  const shownDays = weekly ? days.filter((day) => day.week === week) : days
  const catalog = new Map(tables.exercises.map((exercise) => [exercise.id, exercise]))
  const exerciseName = (line: RoutineExercise) => {
    const exercise = catalog.get(line.exerciseId)
    return exercise ? exerciseCatalogName(exercise) : line.exerciseId
  }

  function patchDay(change: (day: RoutineDay) => RoutineDay) {
    const patch = (day: RoutineDay) => day.id === selectedDay ? change(day) : day
    setDraft((previous) => ({ ...previous, days: previous.days.map(patch), fallbackDays: previous.fallbackDays.map(patch) }))
  }

  function selectDay(id: string) {
    setSelectedDay(id)
    setDaySettings(false)
  }

  function addDay() {
    const id = nextDayId(takenDayIds(tables.routines, tables.sessions, draft))
    setDraft((previous) => addDayToWeek(previous, id, weekly ? week ?? 1 : undefined))
    selectDay(id)
    setDaySettings(true)
  }

  function addWeek() {
    const next = appendWeekCopy(draft, takenDayIds(tables.routines, tables.sessions, draft))
    setDraft(next)
    selectDay(firstDayOfWeek(next, (weeks[weeks.length - 1] ?? 0) + 1)?.id ?? selectedDay)
  }

  function removeLastWeek() {
    Alert.alert(`${week}주차를 삭제할까요?`, '이 주차의 운동일이 모두 지워져요. 기록은 남아요.', [
      { text: '취소', style: 'cancel' },
      { text: '삭제', style: 'destructive', onPress: () => {
        const next = dropLastWeek(draft)
        setDraft(next)
        selectDay(firstDayOfWeek(next, weekNumbers(next).at(-1) ?? 1)?.id ?? '')
      } },
    ])
  }

  function removeDay(day: RoutineDay) {
    Alert.alert('운동일을 삭제할까요?', day.name, [
      { text: '취소', style: 'cancel' },
      { text: '삭제', style: 'destructive', onPress: () => {
        const remains = (item: RoutineDay) => item.id !== day.id
        setDraft((previous) => ({ ...previous, days: previous.days.filter(remains), fallbackDays: previous.fallbackDays.filter(remains) }))
        selectDay((days.find((item) => remains(item) && item.week === day.week) ?? days.find(remains))?.id ?? '')
      } },
    ])
  }

  function makeLine(exercise: Exercise): RoutineExercise {
    return routineLineFor(exercise, draft, undefined, currentRecords()?.exercises ?? tables.exercises, (current?.exercises.length ?? 0) + 1)
  }

  function saveLine(line: RoutineExercise, position: number) {
    patchDay((day) => {
      const exercises = day.exercises.filter((item) => item.exerciseId !== line.exerciseId)
      exercises.splice(position, 0, line)
      return { ...day, exercises }
    })
    setSheet(null)
  }

  function commit() {
    if (disabled) return
    const latest = currentRecords() ?? tables
    const problems = validateDraft(draft, latest.exercises)
    if (problems.length) { Alert.alert('루틴을 확인해 주세요', problems.join('\n')); return }
    const muscleTargets = Object.fromEntries<MuscleTarget>(Object.entries(draft.muscleTargets).map(([muscle, goal]) => [muscle, { ...goal, auto: true }]))
    const finalized = finalizeRoutine({ ...draft, muscleTargets }, saved, usedKeys(latest.sessions))
    const invalid = validateRoutine(finalized, latest.exercises)
    if (invalid.length) { Alert.alert('루틴을 확인해 주세요', invalid.join('\n')); return }
    try { saveRoutine(finalized); close() } catch (cause) {
      Alert.alert('루틴을 저장하지 못했습니다', cause instanceof Error ? cause.message : undefined)
    }
  }

  // 저장은 아래 고정 파란 버튼(애슬로직 1차 버튼 자리, 사람 결정 2026-12-16)
  return <Screen footer={<SafeAreaView edges={['bottom', 'left', 'right']} style={{ paddingHorizontal: t.space.screen, paddingVertical: t.space[2], backgroundColor: t.colors.bgBody }}>
    <Button size="large" title="저장" accessibilityLabel="루틴 저장 및 적용" onPress={commit} disabled={disabled} />
  </SafeAreaView>}>
    <Stack.Screen options={{
      headerShown: true, title: saved ? '루틴 편집' : '새 루틴',
      headerStyle: { backgroundColor: t.colors.bgBody },
      headerTintColor: t.colors.textPrimary,
    }} />
    <LabeledField label="루틴 이름" maxLength={30} value={draft.name} onChange={(name) => setDraft((previous) => ({ ...previous, name }))} />
    {!saved && draft.days.length === 0 && <Segmented label="루틴 형태" values={['일반', '주차형']} selectedIndex={weeklyChoice ? 1 : 0}
      onChange={(index) => setWeeklyChoice(index === 1)} />}
    {weekly && weeks.length > 0 && <View style={{ gap: t.space[2] }}>
      <Text strong accessibilityRole="header">주차</Text>
      <ChipRow>
        {weeks.map((n) => <ChoiceChip key={n} label={`${n}주차`} selected={n === week} onPress={() => selectDay(firstDayOfWeek(draft, n)?.id ?? selectedDay)} />)}
        <ChoiceChip icon="add" label="주차" accessibilityLabel="주차 추가 — 마지막 주차 복사" onPress={addWeek} />
      </ChipRow>
    </View>}
    <View style={{ gap: t.space[2] }}>
      <Text strong accessibilityRole="header">운동일</Text>
      <ChipRow>
        {shownDays.map((day) => {
          const [namePrefix, nameDetail] = day.name.split(' — ', 2)
          // 칩은 한 줄: 이름의 뒷부분("Day 1 — 상체"의 상체). 주차형은 주차가 위 칩 줄에 있으니 이름 그대로.
          // 뒷부분이 다른 날과 겹치면(Day 1·3 — 상체) 어느 날인지 몰라 이름 전체(리뷰)
          const repeated = shownDays.some((other) => other !== day && other.name.split(' — ', 2)[1] === nameDetail)
          const label = day.week === undefined && !repeated ? nameDetail || namePrefix : day.name
          return <ChoiceChip key={day.id} label={label || '이름 없음'} accessibilityLabel={day.name || '이름 없는 운동일'}
            selected={day.id === selectedDay} onPress={() => selectDay(day.id)} />
        })}
        <ChoiceChip icon="add" label="운동일" accessibilityLabel="운동일 추가" onPress={addDay} />
      </ChipRow>
      {!current && <Text tone="secondary">운동일을 추가해 루틴을 구성하세요.</Text>}
    </View>
    {current && <>
      <Section>
        <Panel>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
            <View style={{ flex: 1, minWidth: 0, gap: t.space[1] }}>
              <Text variant="title2" strong accessibilityRole="header">{current.name || '이름 없는 운동일'}</Text>
              {!!current.subtitle && <Text variant="footnote" tone="secondary">{current.subtitle}</Text>}
            </View>
            <IconButton title={daySettings ? '운동일 설정 닫기' : '운동일 설정'} icon={daySettings ? 'close' : 'edit'}
              onPress={() => setDaySettings(!daySettings)} />
          </View>
          {daySettings && <>
            <Divider />
            <LabeledField label="운동일 이름" maxLength={20} value={current.name} onChange={(name) => patchDay((day) => ({ ...day, name }))} />
            <LabeledField label="운동일 설명" maxLength={200} value={current.subtitle} onChange={(subtitle) => patchDay((day) => ({ ...day, subtitle }))} multiline />
            <View style={{ alignItems: 'flex-start', gap: t.space[2] }}>
              {/* 주차형은 한 주차의 마지막 Day를 따로 지우지 않는다 — 중간 주차가 비면 번호가 건너뛴다. 마지막 주차는 아래 버튼으로 통째로 */}
              {!(weekly && draft.days.filter((day) => day.week === current.week).length < 2) &&
                <Button title="운동일 삭제" variant="destructive" icon="trash" onPress={() => removeDay(current)} />}
              {weekly && weeks.length > 1 && current.week === weeks[weeks.length - 1] &&
                <Button title="이 주차 삭제" variant="destructive" icon="trash" onPress={removeLastWeek} />}
            </View>
          </>}
        </Panel>
      </Section>
      <View style={{ gap: t.space[3] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space[2] }}>
          <View style={{ flex: 1, gap: t.space[1] }}>
            <Text strong accessibilityRole="header">운동 종목</Text>
            {current.exercises.length > 0 && <Text variant="footnote" tone="secondary" numeric>
              {current.exercises.length}가지 운동 · {current.exercises.reduce((sum, line) => sum + line.sets, 0)}세트
            </Text>}
          </View>
          {current.exercises.length > 1 && <IconButton title="종목 순서 변경" icon="grip" onPress={() => setOrdering(true)} />}
        </View>
        {current.exercises.map((line) => {
          const exercise = catalog.get(line.exerciseId)
          const alternatives = routineSubstitutes(line, exercise).filter((option) => catalog.has(option.exerciseId)).length
          const extra = !line.cardio && !line.muscle.trim() ? ['주 부위 선택 필요'] : alternatives ? [`대체 ${alternatives}개`] : []
          return <ExerciseCard key={line.exerciseId} line={line} name={exerciseName(line)} extra={extra} onPress={() => setSheet(line)} />
        })}
        {current.exercises.length === 0 && <Text tone="secondary">이날 할 운동을 추가하세요.</Text>}
        <Button title="종목 추가" variant="secondary" icon="add" onPress={() => setSheet('add')} />
      </View>
    </>}
    {current && ordering && <RoutineOrderSheet exercises={current.exercises} label={exerciseName}
      close={() => setOrdering(false)} save={(exercises) => {
        patchDay((day) => ({ ...day, exercises }))
        setOrdering(false)
      }} />}
    {current && sheet && <RoutineExerciseSheet catalog={tables.exercises} day={current}
      routines={[draft, ...tables.routines]} sessions={tables.sessions}
      original={sheet === 'add' ? undefined : sheet} makeLine={makeLine} save={saveLine} close={() => setSheet(null)}
      addMany={(chosen) => {
        patchDay((day) => ({
          ...day, exercises: [...day.exercises, ...chosen.filter((exercise) => !day.exercises.some((line) => line.exerciseId === exercise.id))
            .map((exercise, index) => ({ ...makeLine(exercise), plannedOrder: day.exercises.length + index + 1 }))],
        }))
        setSheet(null)
      }}
      remove={(id) => {
        patchDay((day) => ({ ...day, exercises: day.exercises.filter((item) => item.exerciseId !== id) }))
        setSheet(null)
      }} />}
  </Screen>
}
