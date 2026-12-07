import { useState } from 'react'
import { Alert, Pressable, ScrollView, View } from 'react-native'
import { Stack } from 'expo-router'
import type { BackupTables } from '../core/backup'
import { exerciseCatalogName } from '../core/exerciseSearch'
import { GYMBOX_ROUTINE } from '../core/gymbox'
import { blankRoutine, defaultLineFor, finalizeRoutine, forkRoutine, nextDayId, takenDayIds, toDraft, uniqueId, usedKeys, USER_ROUTINE_PREFIX, validateDraft } from '../core/routineEdit'
import { BUNDLED_ROUTINE } from '../core/seed'
import { routineSubstitutes } from '../core/substitute'
import type { Exercise, MuscleTarget, RoutineDay, RoutineExercise, RoutineTemplate } from '../core/types'
import { validateRoutine } from '../core/validateRoutine'
import { newId } from '../platform/id'
import { currentRecords, saveRoutine } from '../state/store'
import { Button, Divider, LabeledField, ListRow, Panel, Screen, Section, Text, useTheme } from '../ui'
import { MIN_TOUCH } from '../ui/theme'
import { RoutineOrderSheet } from './RoutineOrderSheet'
import { RoutineExerciseSheet } from './RoutineExerciseSheet'

type Props = { saved?: RoutineTemplate; tables: BackupTables; close: () => void; disabled: boolean }

export function RoutineEditor({ saved, tables, close, disabled }: Props) {
  const [draft, setDraft] = useState(() => {
    const now = new Date().toISOString()
    const id = uniqueId(USER_ROUTINE_PREFIX, new Set(tables.routines.map((r) => r.id)), newId)
    if (!saved) return blankRoutine(id, now, BUNDLED_ROUTINE.rules)
    const start = toDraft(saved)
    return saved.id === BUNDLED_ROUTINE.id || saved.id === GYMBOX_ROUTINE.id ? forkRoutine(start, id, now) : start
  })
  const t = useTheme()
  const [selectedDay, setSelectedDay] = useState(draft.days[0]?.id ?? '')
  const [ordering, setOrdering] = useState(false)
  const [daySettings, setDaySettings] = useState(false)
  const [sheet, setSheet] = useState<RoutineExercise | 'add' | null>(null)
  const days = [...draft.days, ...draft.fallbackDays]
  const current = days.find((day) => day.id === selectedDay)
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
    setDraft((previous) => ({
      ...previous,
      days: [...previous.days, { id, name: `Day ${previous.days.length + 1}`, subtitle: '', isBuffer: false, muscleSets: {}, exercises: [] }],
    }))
    selectDay(id)
    setDaySettings(true)
  }

  function removeDay(day: RoutineDay) {
    Alert.alert('운동일을 삭제할까요?', day.name, [
      { text: '취소', style: 'cancel' },
      { text: '삭제', style: 'destructive', onPress: () => {
        const remains = (item: RoutineDay) => item.id !== day.id
        setDraft((previous) => ({ ...previous, days: previous.days.filter(remains), fallbackDays: previous.fallbackDays.filter(remains) }))
        selectDay(days.find(remains)?.id ?? '')
      } },
    ])
  }

  function makeLine(exercise: Exercise): RoutineExercise {
    if (exercise.cardioType) return {
      exerciseId: exercise.id, muscle: '', group: 'A', sets: 1, repMin: 1, repMax: 1, restSec: 0,
      plannedOrder: (current?.exercises.length ?? 0) + 1, optional: false, note: '',
      cardio: { type: exercise.cardioType, minutes: 20 },
    }
    const defaults = defaultLineFor(exercise.id, draft, draft.program ? GYMBOX_ROUTINE : BUNDLED_ROUTINE, currentRecords()?.exercises ?? tables.exercises)
    const secondary = [...(exercise.catalog?.primary ?? []), ...(exercise.catalog?.secondary ?? [])]
      .filter((muscle) => muscle !== defaults.muscle)
    return {
      ...defaults, exerciseId: exercise.id, plannedOrder: (current?.exercises.length ?? 0) + 1, optional: false, note: '',
      ...(secondary.length ? { secondaryMuscles: [...new Set(secondary)] } : {}),
    }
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

  return <Screen>
    <Stack.Screen options={{
      headerShown: true, title: saved ? '루틴 편집' : '새 루틴',
      headerStyle: { backgroundColor: t.colors.bgBody },
      headerTintColor: t.colors.textPrimary,
      headerRight: () => <Button title="저장" accessibilityLabel="루틴 저장 및 적용" variant="plain" onPress={commit} disabled={disabled} />,
    }} />
    <LabeledField label="루틴 이름" maxLength={30} value={draft.name} onChange={(name) => setDraft((previous) => ({ ...previous, name }))} />
    <View style={{ gap: t.space[2] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text strong accessibilityRole="header">운동일</Text>
        <Button title="운동일 추가" icon="add" iconOnly variant="plain" onPress={addDay} />
      </View>
      {days.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: t.space[2] }}>
        {days.map((day) => {
          const selected = day.id === selectedDay
          const [prefix, detail] = day.name.split(' — ', 2)
          return <Pressable key={day.id} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={day.name || '이름 없는 운동일'}
            onPress={() => selectDay(day.id)} style={({ pressed }) => ({
              width: t.space[12] * 2, minHeight: MIN_TOUCH, paddingHorizontal: t.space[2], paddingVertical: t.space[2],
              alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.element, gap: t.space[0.5],
              backgroundColor: pressed ? t.colors.overlayPressed : selected ? t.colors.accentMuted : t.colors.fillNeutral,
            })}>
            {detail && <Text variant="caption1" tone={selected ? 'accent' : 'secondary'} numberOfLines={1}>{prefix}</Text>}
            <Text strong variant="footnote" tone={selected ? 'accent' : 'primary'} numberOfLines={2}>{detail || prefix || '이름 없음'}</Text>
          </Pressable>
        })}
      </ScrollView>}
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
            <Button title={daySettings ? '운동일 설정 닫기' : '운동일 설정'} icon={daySettings ? 'close' : 'edit'} iconOnly variant="plain"
              onPress={() => setDaySettings(!daySettings)} />
          </View>
          {daySettings && <>
            <Divider />
            <LabeledField label="운동일 이름" maxLength={20} value={current.name} onChange={(name) => patchDay((day) => ({ ...day, name }))} />
            <LabeledField label="운동일 설명" maxLength={200} value={current.subtitle} onChange={(subtitle) => patchDay((day) => ({ ...day, subtitle }))} multiline />
            <View style={{ alignItems: 'flex-start' }}>
              <Button title="운동일 삭제" variant="destructive" icon="trash" onPress={() => removeDay(current)} />
            </View>
          </>}
        </Panel>
      </Section>
      <View style={{ gap: t.space[2] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space[2] }}>
          <View style={{ flex: 1, gap: t.space[1] }}>
            <Text strong accessibilityRole="header">운동 종목</Text>
            {current.exercises.length > 0 && <Text variant="footnote" tone="secondary" numeric>
              {current.exercises.length}종목 · {current.exercises.reduce((sum, line) => sum + line.sets, 0)}세트
            </Text>}
          </View>
          {current.exercises.length > 1 && <Button title="종목 순서 변경" icon="grip" iconOnly variant="plain" onPress={() => setOrdering(true)} />}
          <Button title="종목 추가" variant="plain" icon="add" onPress={() => setSheet('add')} />
        </View>
        <Section>
          {current.exercises.map((line, index) => {
            const exercise = catalog.get(line.exerciseId)
            const alternatives = routineSubstitutes(line, exercise).filter((option) => catalog.has(option.exerciseId)).length
            const prescription = line.cardio ? `목표 ${line.cardio.minutes}분` : line.muscle.trim() ? `${line.sets}세트 · ${line.repMin}–${line.repMax}회` : '주 부위 선택 필요'
            return <ListRow key={line.exerciseId} title={exerciseName(line)}
              description={alternatives ? `${prescription} · 대체 ${alternatives}개` : prescription}
              divider={index < current.exercises.length - 1} onPress={() => setSheet(line)} />
          })}
          {current.exercises.length === 0 && <Panel><Text tone="secondary">이날 할 운동을 추가하세요.</Text></Panel>}
        </Section>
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
