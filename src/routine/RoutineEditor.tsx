import { useState } from 'react'
import { Alert, Pressable, ScrollView, View } from 'react-native'
import { Stack } from 'expo-router'
import type { BackupTables } from '../core/backup'
import { GYMBOX_ROUTINE } from '../core/gymbox'
import { blankRoutine, defaultLineFor, deriveMuscleSets, finalizeRoutine, forkRoutine, nextDayId, resolveMuscleTargets, takenDayIds, toDraft, uniqueId, usedKeys, USER_ROUTINE_PREFIX, validateDraft } from '../core/routineEdit'
import { BUNDLED_ROUTINE } from '../core/seed'
import { routineSubstitutes } from '../core/substitute'
import type { Exercise, RoutineDay, RoutineExercise, RoutineTemplate } from '../core/types'
import { validateRoutine } from '../core/validateRoutine'
import { newId } from '../platform/id'
import { currentRecords, saveRoutine } from '../state/store'
import { Button, Divider, LabeledField, ListRow, NumberField, Panel, Screen, Section, Segmented, Text, useTheme } from '../ui'
import { MIN_TOUCH } from '../ui/theme'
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
  const [tab, setTab] = useState(0)
  const [daySettings, setDaySettings] = useState(false)
  const [sheet, setSheet] = useState<RoutineExercise | 'add' | null>(null)
  const days = [...draft.days, ...draft.fallbackDays]
  const current = days.find((day) => day.id === selectedDay)
  const catalog = new Map(tables.exercises.map((exercise) => [exercise.id, exercise]))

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
    const defaults = defaultLineFor(exercise.id, draft, draft.program ? GYMBOX_ROUTINE : BUNDLED_ROUTINE, tables.exercises)
    return { ...defaults, exerciseId: exercise.id, plannedOrder: (current?.exercises.length ?? 0) + 1, optional: false, note: '' }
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
    const finalized = finalizeRoutine(draft, saved, usedKeys(latest.sessions))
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
    <View style={{ gap: t.space[4] }}>
      <LabeledField label="루틴 이름" value={draft.name} onChange={(name) => setDraft((previous) => ({ ...previous, name }))} />
      <Segmented label="루틴 편집 항목" values={['운동 구성', '주간 목표']} selectedIndex={tab} onChange={setTab} />
    </View>
    {tab === 0 ? <>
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
              <Text strong variant="footnote" tone={selected ? 'accent' : 'primary'} numberOfLines={1}>{detail || prefix || '이름 없음'}</Text>
            </Pressable>
          })}
        </ScrollView>}
        {!current && <Text tone="secondary">운동일을 추가해 루틴을 구성하세요.</Text>}
      </View>
      {current && <>
        <Section>
          <Panel>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
              <View style={{ flex: 1, gap: t.space[1] }}>
                <Text variant="title2" strong accessibilityRole="header">{current.name || '이름 없는 운동일'}</Text>
                {!!current.subtitle && <Text variant="footnote" tone="secondary">{current.subtitle}</Text>}
              </View>
              <Button title={daySettings ? '운동일 설정 닫기' : '운동일 설정'} icon={daySettings ? 'close' : 'edit'} iconOnly variant="plain"
                onPress={() => setDaySettings(!daySettings)} />
            </View>
            {daySettings && <>
              <Divider />
              <LabeledField label="운동일 이름" value={current.name} onChange={(name) => patchDay((day) => ({ ...day, name }))} />
              <LabeledField label="운동일 설명" value={current.subtitle} onChange={(subtitle) => patchDay((day) => ({ ...day, subtitle }))} />
              <View style={{ alignItems: 'flex-start' }}>
                <Button title="운동일 삭제" variant="destructive" icon="trash" onPress={() => removeDay(current)} />
              </View>
            </>}
          </Panel>
        </Section>
        <View style={{ gap: t.space[2] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space[2] }}>
            <Text strong accessibilityRole="header" style={{ flex: 1 }}>운동 종목</Text>
            <Button title="종목 추가" variant="plain" icon="add" onPress={() => setSheet('add')} />
          </View>
          <Section>
            {current.exercises.map((line, index) => {
              const exercise = catalog.get(line.exerciseId)
              const alternatives = routineSubstitutes(line, exercise).filter((option) => catalog.has(option.exerciseId)).length
              const prescription = `${line.sets}세트 · ${line.repMin}–${line.repMax}회`
              return <ListRow key={line.exerciseId} title={exercise?.shortName ?? line.exerciseId}
                description={alternatives ? `${prescription} · 대체 ${alternatives}개` : prescription}
                divider={index < current.exercises.length - 1} onPress={() => setSheet(line)} />
            })}
            {current.exercises.length === 0 && <Panel><Text tone="secondary">이날 할 운동을 추가하세요.</Text></Panel>}
          </Section>
        </View>
      </>}
    </> : <WeeklyTargets draft={draft} onChange={(muscle, target, weight) => setDraft((previous) => ({
      ...previous, muscleTargets: { ...previous.muscleTargets, [muscle]: { target, weight } },
    }))} />}
    {current && sheet && <RoutineExerciseSheet catalog={tables.exercises} day={current}
      original={sheet === 'add' ? undefined : sheet} makeLine={makeLine} save={saveLine} close={() => setSheet(null)}
      remove={(id) => {
        patchDay((day) => ({ ...day, exercises: day.exercises.filter((item) => item.exerciseId !== id) }))
        setSheet(null)
      }} />}
  </Screen>
}

function WeeklyTargets({ draft, onChange }: {
  draft: RoutineTemplate
  onChange: (muscle: string, target: number, weight: number) => void
}) {
  const t = useTheme()
  const goals = Object.entries(resolveMuscleTargets(draft))
  const planned = deriveMuscleSets(draft.days.flatMap((day) => day.exercises))
  return <View style={{ gap: t.space[2] }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: t.space[3] }}>
      <Text strong accessibilityRole="header">부위별 목표</Text>
      <Text tone="secondary" variant="footnote">세트 / 주</Text>
    </View>
    <Section>
      {goals.map(([muscle, goal], index) => <View key={muscle}>
        {index > 0 && <Divider />}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[4], paddingHorizontal: t.space[4], paddingVertical: t.space[2] }}>
          <View style={{ flex: 1, gap: t.space[1] }}>
            <Text strong>{muscle}</Text>
            {goal.target !== (planned[muscle] ?? 0) && <Text variant="footnote" tone="secondary">계획 {planned[muscle] ?? 0}세트</Text>}
          </View>
          <NumberField label={`${muscle} 주간 목표 세트`} whole value={goal.target}
            style={{ minWidth: t.space[9] * 2, textAlign: 'right' }}
            onChange={(target) => onChange(muscle, target, goal.weight)} />
        </View>
      </View>)}
      {goals.length === 0 && <Panel><Text tone="secondary">운동 구성에 종목을 추가하면 부위별 목표가 표시됩니다.</Text></Panel>}
    </Section>
  </View>
}
