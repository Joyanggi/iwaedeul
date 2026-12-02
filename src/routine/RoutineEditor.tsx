import { useState } from 'react'
import { Alert, View } from 'react-native'
import type { BackupTables } from '../core/backup'
import { GYMBOX_ROUTINE } from '../core/gymbox'
import { CUSTOM_EXERCISE_PREFIX, blankRoutine, defaultLineFor, finalizeRoutine, forkRoutine, nextDayId, takenDayIds, toDraft, uniqueId, usedKeys, USER_ROUTINE_PREFIX, validateDraft, validateExercise } from '../core/routineEdit'
import { BUNDLED_ROUTINE } from '../core/seed'
import type { Exercise, RoutineDay, RoutineExercise, RoutineTemplate } from '../core/types'
import { validateRoutine } from '../core/validateRoutine'
import { newId } from '../platform/id'
import { currentRecords, saveCustomExercise, saveRoutine } from '../state/store'
import { Button, Collapsible, ListRow, Section, Segmented, Text, useTheme } from '../ui'
import { ButtonRow, LabeledField, NumberField } from '../ui/Fields'
import { Panel } from '../ui/Panel'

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
  const [error, setError] = useState('')
  const [selectedDay, setSelectedDay] = useState(draft.days[0]?.id ?? '')
  const [query, setQuery] = useState('')
  const [exerciseName, setExerciseName] = useState('')
  const current = [...draft.days, ...draft.fallbackDays].find((d) => d.id === selectedDay)

  function patchDay(change: (d: RoutineDay) => RoutineDay) {
    const patch = (d: RoutineDay) => d.id === selectedDay ? change(d) : d
    setDraft((d) => ({ ...d, days: d.days.map(patch), fallbackDays: d.fallbackDays.map(patch) }))
  }

  function addDay() {
    const id = nextDayId(takenDayIds(tables.routines, tables.sessions, draft))
    setDraft((d) => ({ ...d, days: [...d.days, { id, name: `Day ${d.days.length + 1}`, subtitle: '', isBuffer: false, muscleSets: {}, exercises: [] }] }))
    setSelectedDay(id)
  }

  function addExercise(exercise: Exercise) {
    const defaults = defaultLineFor(exercise.id, draft, draft.program ? GYMBOX_ROUTINE : BUNDLED_ROUTINE, tables.exercises)
    patchDay((day) => day.exercises.some((e) => e.exerciseId === exercise.id) ? day : {
      ...day, exercises: [...day.exercises, { ...defaults, exerciseId: exercise.id, plannedOrder: day.exercises.length + 1, optional: false, note: '' }],
    })
    setQuery('')
  }

  function commit() {
    const latest = currentRecords() ?? tables
    const problems = validateDraft(draft, latest.exercises)
    if (problems.length) { setError(problems.join('\n')); return }
    const finalized = finalizeRoutine(draft, saved, usedKeys(latest.sessions))
    const invalid = validateRoutine(finalized, latest.exercises)
    if (invalid.length) { setError(invalid.join('\n')); return }
    try { saveRoutine(finalized); close() } catch (cause) { setError(cause instanceof Error ? cause.message : '루틴을 저장하지 못했습니다.') }
  }

  return <>
    <Section title={saved ? '루틴 편집' : '새 루틴'}><Panel>
      <LabeledField label="루틴 이름" value={draft.name} onChange={(name) => setDraft({ ...draft, name })} />
      <ButtonRow items={[
        ...[...draft.days, ...draft.fallbackDays].map((day) => ({ title: `${day.id === selectedDay ? '✓ ' : ''}${day.name}`, onPress: () => setSelectedDay(day.id) })),
        { title: 'Day 추가', onPress: addDay },
      ]} />
      {current && <>
        <LabeledField label="Day 이름" value={current.name} onChange={(name) => patchDay((d) => ({ ...d, name }))} />
        <LabeledField label="Day 설명" value={current.subtitle} onChange={(subtitle) => patchDay((d) => ({ ...d, subtitle }))} />
        <Button title="Day 제거" variant="plain" onPress={() => {
          setDraft((d) => ({ ...d, days: d.days.filter((day) => day.id !== current.id), fallbackDays: d.fallbackDays.filter((day) => day.id !== current.id) }))
          setSelectedDay(draft.days.find((day) => day.id !== current.id)?.id ?? '')
        }} />
        {current.exercises.map((line, index) => {
          const patch = (value: Partial<RoutineExercise>) => patchDay((d) => ({
            ...d, exercises: d.exercises.map((item) => item.exerciseId === line.exerciseId ? { ...item, ...value } : item),
          }))
          const name = tables.exercises.find((e) => e.id === line.exerciseId)?.shortName ?? line.exerciseId
          const move = (delta: number) => patchDay((d) => {
            const next = [...d.exercises]
            const position = index + delta
            if (position < 0 || position >= next.length) return d
            ;[next[index], next[position]] = [next[position], next[index]]
            return { ...d, exercises: next }
          })
          return <Section key={line.exerciseId}><Collapsible title={`${index + 1}. ${name} · ${line.sets} × ${line.repMin}~${line.repMax}`}><Panel>
            <LabeledField label="주 부위" value={line.muscle} onChange={(muscle) => patch({ muscle })} />
            <Segmented values={['A', 'B', '코어']} selectedIndex={['A', 'B', 'core'].indexOf(line.group)}
              onChange={(i) => patch({ group: (['A', 'B', 'core'] as const)[i] })} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[3] }}>
              {([{ key: 'sets', label: '세트' }, { key: 'repMin', label: '최소 반복' }, { key: 'repMax', label: '최대 반복' }, { key: 'restSec', label: '휴식(초)' }] as const).map(({ key, label }) => <View key={key}>
                <Text variant="footnote">{label}</Text>
                <NumberField label={label} value={line[key]} whole onChange={(n) => { if (n > 0 && n <= (key === 'sets' ? 99 : key === 'restSec' ? 3600 : 999)) patch({ [key]: n }) }} />
              </View>)}
            </View>
            <LabeledField label="운동 메모" value={line.note} onChange={(note) => patch({ note })} />
            <ButtonRow items={[
              { title: '앞으로', onPress: () => move(-1), disabled: index === 0 },
              { title: '뒤로', onPress: () => move(1), disabled: index === current.exercises.length - 1 },
              { title: '종목 제거', onPress: () => patchDay((d) => ({ ...d, exercises: d.exercises.filter((e) => e.exerciseId !== line.exerciseId) })) },
            ]} />
          </Panel></Collapsible></Section>
        })}
        <Collapsible title="카탈로그에서 종목 추가"><Panel>
          <LabeledField label="종목 검색" value={query} onChange={setQuery} />
          {tables.exercises.filter((e) => !current.exercises.some((line) => line.exerciseId === e.id) && e.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 30)
            .map((e) => <ListRow key={e.id} title={e.shortName} description={e.name} onPress={() => addExercise(e)} />)}
          <LabeledField label="새 종목 이름" value={exerciseName} onChange={setExerciseName} />
          <Button title="내 종목 등록 후 추가" variant="secondary" disabled={!exerciseName.trim()} onPress={() => {
            const name = exerciseName.trim()
            const input = { name, shortName: name, cueTip: '' }
            const errors = validateExercise(input, tables.exercises)
            if (errors.length) { Alert.alert('종목을 확인해 주세요.', errors.join('\n')); return }
            const id = uniqueId(CUSTOM_EXERCISE_PREFIX, new Set(tables.exercises.map((e) => e.id)), newId)
            const exercise: Exercise = { id, ...input, custom: true, compensationSigns: [] }
            try { saveCustomExercise(exercise); addExercise(exercise); setExerciseName('') } catch { Alert.alert('종목을 저장하지 못했습니다.') }
          }} />
        </Panel></Collapsible>
      </>}
    </Panel></Section>
    <Section title="주간 목표"><Panel>
      {Array.from(new Set(draft.days.flatMap((d) => d.exercises.flatMap((e) => [e.muscle, ...(e.secondaryMuscles ?? [])])))).filter(Boolean).map((muscle) => {
        const goal = draft.muscleTargets[muscle]
        return <View key={muscle} style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: t.space[2] }}>
          <Text>{muscle}</Text>
          <NumberField label={`${muscle} 목표 세트`} whole value={goal?.target ?? draft.days.flatMap((d) => d.exercises).filter((e) => e.muscle === muscle || e.secondaryMuscles?.includes(muscle)).reduce((s, e) => s + e.sets, 0)}
            onChange={(target) => setDraft({ ...draft, muscleTargets: { ...draft.muscleTargets, [muscle]: { target, weight: goal?.weight ?? 0.5 } } })} />
          <Text variant="footnote">세트</Text>
        </View>
      })}
    </Panel></Section>
    {error && <Text tone="error">{error}</Text>}
    <Button title="루틴 저장 및 적용" onPress={commit} disabled={disabled} />
    <Button title="편집 닫기" variant="secondary" onPress={close} />
  </>
}
