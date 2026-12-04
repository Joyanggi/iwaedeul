import { useState } from 'react'
import { Alert, FlatList, Keyboard, Modal, Pressable, ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { doneSets } from '../core/derive'
import { CUSTOM_EXERCISE_PREFIX, uniqueId, validateExercise } from '../core/routineEdit'
import { routineSubstitutes } from '../core/substitute'
import { exerciseMuscles, parseRecordKey, type Exercise, type RoutineDay, type RoutineExercise, type RoutineTemplate, type Session } from '../core/types'
import { newId } from '../platform/id'
import { currentRecords, saveCustomExercise } from '../state/store'
import { Button, Collapsible, Divider, Icon, LabeledField, ListRow, NumberField, Panel, Section, Segmented, Text, TextField, useTheme } from '../ui'
import { MIN_TOUCH } from '../ui/theme'

const groups = ['A', 'B', 'core'] as const
const measures = [
  [{ key: 'sets', label: '세트', max: 99 }, { key: 'restSec', label: '휴식(초)', max: 3600 }],
  [{ key: 'repMin', label: '최소 반복', max: 999 }, { key: 'repMax', label: '최대 반복', max: 999 }],
] as const

type Props = {
  catalog: Exercise[]
  day: RoutineDay
  routines: RoutineTemplate[]
  sessions: Session[]
  original?: RoutineExercise
  makeLine: (exercise: Exercise) => RoutineExercise
  save: (line: RoutineExercise, position: number) => void
  addMany: (exercises: Exercise[]) => void
  remove: (id: string) => void
  close: () => void
}

export function RoutineExerciseSheet({ catalog, day, routines, sessions, original, makeLine, save, addMany, remove, close }: Props) {
  const t = useTheme()
  const [line, setLine] = useState(original)
  const [pickingAlternative, setPickingAlternative] = useState(false)
  const [position, setPosition] = useState(() => original
    ? day.exercises.findIndex((exercise) => exercise.exerciseId === original.exerciseId)
    : day.exercises.length)
  const isPicking = !line || pickingAlternative
  const base = catalog.find((exercise) => exercise.id === line?.exerciseId)
  const candidateIds = routineSubstitutes(line, base)
    .filter((option) => catalog.some((exercise) => exercise.id === option.exerciseId))
    .map((option) => option.exerciseId)
  const excluded = line ? [line.exerciseId, ...candidateIds] : day.exercises.map((exercise) => exercise.exerciseId)
  const title = isPicking ? (pickingAlternative ? '대체 운동 선택' : '운동 선택') : base?.shortName ?? '종목 설정'
  const patch = (value: Partial<RoutineExercise>) => setLine((previous) => previous && { ...previous, ...value })

  function select(exercise: Exercise) {
    Keyboard.dismiss()
    if (pickingAlternative) {
      patch({ substituteExerciseIds: [...candidateIds, exercise.id] })
      setPickingAlternative(false)
    } else setLine(makeLine(exercise))
  }

  function exit() {
    if (pickingAlternative) setPickingAlternative(false)
    else close()
  }

  function commit() {
    if (!line) return
    if (!line.muscle.trim() || line.repMin > line.repMax) {
      Alert.alert('종목 설정을 확인해 주세요', !line.muscle.trim() ? '주로 쓰는 부위를 입력해 주세요.' : '최소 반복은 최대 반복보다 클 수 없습니다.')
      return
    }
    Keyboard.dismiss()
    save({ ...line, muscle: line.muscle.trim() }, position)
  }

  return <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={{ flex: 1, backgroundColor: t.colors.bgBody }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], paddingHorizontal: t.space[4], paddingVertical: t.space[2] }}>
        <Button title={pickingAlternative ? '종목 설정으로 돌아가기' : '닫기'} icon="close" iconOnly variant="plain" onPress={exit} />
        <Text variant="title3" strong accessibilityRole="header" style={{ flex: 1 }}>{title}</Text>
        {!isPicking && <Button title={original ? '완료' : '추가'} variant="plain" onPress={commit} />}
      </View>
      <Divider />
      {isPicking ? <ExerciseCatalog catalog={catalog} excluded={excluded} routines={routines} sessions={sessions} select={select}
        addMany={pickingAlternative ? undefined : addMany} /> : (
        <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
          contentContainerStyle={{ gap: t.space[5], padding: t.space[5] }}>
          <Section title="세트와 반복">
            <Panel>
              {measures.map((row) => <View key={row[0].key} style={{ flexDirection: 'row', gap: t.space[3] }}>
                {row.map(({ key, label, max }) => <View key={key} style={{ flex: 1, gap: t.space[1] }}>
                  <Text variant="footnote" tone="secondary" style={{ minHeight: t.space[5] }}>{label}</Text>
                  <NumberField label={label} value={line[key]} whole onChange={(value) => {
                    if (value > 0 && value <= max) patch({ [key]: value })
                  }} />
                </View>)}
              </View>)}
              <LabeledField label="주 부위" value={line.muscle} onChange={(muscle) => patch({ muscle })} />
            </Panel>
          </Section>
          <Section title="대체 운동">
            {candidateIds.map((id) => <ListRow key={id} title={catalog.find((exercise) => exercise.id === id)?.shortName ?? id}
              control={<Button title={`${catalog.find((exercise) => exercise.id === id)?.shortName ?? id} 대체 목록에서 제거`}
                icon="remove" iconOnly variant="plain" onPress={() => patch({ substituteExerciseIds: candidateIds.filter((candidate) => candidate !== id) })} /> } />)}
            <Panel>
              <Button title="대체 운동 추가" icon="add" variant="secondary" onPress={() => setPickingAlternative(true)} />
            </Panel>
          </Section>
          <Section>
            <Collapsible title="운동 그룹과 메모"><Panel>
              <Segmented label="운동 그룹" values={['A', 'B', '코어']} selectedIndex={groups.indexOf(line.group)}
                onChange={(index) => { if (groups[index]) patch({ group: groups[index] }) }} />
              <LabeledField label="운동 메모" value={line.note} onChange={(note) => patch({ note })} multiline />
            </Panel></Collapsible>
          </Section>
          {original && <Section title="운동 순서">
            <Panel>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
                <Text numeric style={{ flex: 1 }}>{position + 1} / {day.exercises.length}</Text>
                <Button title="앞 순서로 이동" icon="up" iconOnly variant="secondary" disabled={position <= 0} onPress={() => setPosition(position - 1)} />
                <Button title="뒤 순서로 이동" icon="down" iconOnly variant="secondary" disabled={position >= day.exercises.length - 1} onPress={() => setPosition(position + 1)} />
              </View>
              <Divider />
              <View style={{ alignItems: 'flex-start' }}>
                <Button title="이 루틴에서 제거" icon="trash" variant="destructive" onPress={() => Alert.alert('이 운동을 루틴에서 제거할까요?', base?.shortName, [
                  { text: '취소', style: 'cancel' }, { text: '제거', style: 'destructive', onPress: () => remove(line.exerciseId) },
                ])} />
              </View>
            </Panel>
          </Section>}
        </ScrollView>
      )}
    </SafeAreaView>
  </Modal>
}

function ExerciseCatalog({ catalog, excluded, routines, sessions, select, addMany }: {
  catalog: Exercise[]
  excluded: string[]
  routines: RoutineTemplate[]
  sessions: Session[]
  select: (exercise: Exercise) => void
  addMany?: (exercises: Exercise[]) => void
}) {
  const t = useTheme()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [selection, setSelection] = useState<Exercise[] | null>(null)
  const musclesByExercise = new Map<string, Set<string>>()
  for (const routine of routines) {
    for (const day of [...routine.days, ...routine.fallbackDays]) {
      for (const line of day.exercises) {
        const muscles = musclesByExercise.get(line.exerciseId) ?? new Set<string>()
        for (const muscle of exerciseMuscles(line)) if (muscle.trim()) muscles.add(muscle)
        musclesByExercise.set(line.exerciseId, muscles)
      }
    }
  }
  const recentIds = [...new Set(sessions.filter((session) => session.endedAt)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .flatMap((session) => session.entries.filter((entry) => doneSets(entry).length)
      .map((entry) => parseRecordKey(entry.recordKey).exerciseId)))].slice(0, 20)
  const filters = [
    { id: 'all', label: '전체' }, { id: 'recent', label: '최근 운동' },
    ...[...new Set([...musclesByExercise.values()].flatMap((muscles) => [...muscles]))].sort((a, b) => a.localeCompare(b, 'ko'))
      .map((muscle) => ({ id: `muscle:${muscle}`, label: muscle })),
  ]
  const term = query.trim().toLowerCase()
  const matches = catalog.filter((exercise) => !excluded.includes(exercise.id) &&
    (filter === 'all' || (filter === 'recent' ? recentIds.includes(exercise.id) : musclesByExercise.get(exercise.id)?.has(filter.slice('muscle:'.length)))) &&
    (exercise.name.toLowerCase().includes(term) || exercise.shortName.toLowerCase().includes(term)))
  if (filter === 'recent') matches.sort((a, b) => recentIds.indexOf(a.id) - recentIds.indexOf(b.id))
  const canCreate = selection === null && term && !catalog.some((exercise) => [exercise.name, exercise.shortName].some((name) => name.toLowerCase() === term))

  function create() {
    const name = query.trim()
    const latest = currentRecords()?.exercises ?? catalog
    const input = { name, shortName: name, cueTip: '' }
    const problems = validateExercise(input, latest)
    if (problems.length) { Alert.alert('종목 이름을 확인해 주세요', problems.join('\n')); return }
    const id = uniqueId(CUSTOM_EXERCISE_PREFIX, new Set(latest.map((exercise) => exercise.id)), newId)
    const exercise: Exercise = { id, ...input, custom: true, compensationSigns: [] }
    try { saveCustomExercise(exercise); select(exercise) } catch { Alert.alert('종목을 저장하지 못했습니다.') }
  }

  return <>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], padding: t.space[5] }}>
      <Icon name="search" />
      <TextField style={{ flex: 1 }} accessibilityLabel="운동 이름 검색" placeholder="운동 이름 검색"
        value={query} onChangeText={setQuery} autoCorrect={false} clearButtonMode="while-editing" returnKeyType="search" />
      {addMany && <Button title={selection ? '다중 선택 취소' : '여러 종목 선택'} variant="plain" icon={selection ? 'close' : 'multiSelect'}
        iconOnly onPress={() => setSelection(selection ? null : [])} />}
    </View>
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: t.space[2], paddingHorizontal: t.space[5], paddingBottom: t.space[3] }}>
        {filters.map((item) => <Pressable key={item.id} onPress={() => setFilter(item.id)} accessibilityRole="button"
          accessibilityState={{ selected: filter === item.id }}
          style={({ pressed }) => ({
            minHeight: MIN_TOUCH, paddingHorizontal: t.space[3], justifyContent: 'center', borderRadius: t.radius.element,
            backgroundColor: pressed ? t.colors.overlayPressed : filter === item.id ? t.colors.accentMuted : t.colors.fillNeutral,
          })}>
          <Text variant="footnote" strong tone={filter === item.id ? 'accent' : 'primary'}>{item.label}</Text>
        </Pressable>)}
      </ScrollView>
    </View>
    <FlatList data={matches} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" keyExtractor={(exercise) => exercise.id}
      automaticallyAdjustKeyboardInsets contentContainerStyle={{ paddingHorizontal: t.space[5], paddingBottom: t.space[6] }}
      renderItem={({ item }) => <View style={{ backgroundColor: t.colors.bgCard }}>
        <ListRow title={item.shortName} description={item.name === item.shortName ? undefined : item.name}
          checked={selection?.some((exercise) => exercise.id === item.id)}
          onPress={() => {
            if (!selection) { select(item); return }
            setSelection(selection.some((exercise) => exercise.id === item.id)
              ? selection.filter((exercise) => exercise.id !== item.id) : [...selection, item])
          }} />
      </View>}
      ListEmptyComponent={<Text tone="secondary" style={{ paddingVertical: t.space[2] }}>{term ? '검색 결과가 없습니다.' : filter === 'recent' ? '최근 완료한 운동이 없습니다.' : '표시할 운동이 없습니다.'}</Text>}
      ListFooterComponent={canCreate ? <View style={{ paddingTop: t.space[3] }}>
        <Button title={`‘${query.trim()}’ 직접 만들기`} icon="add" variant="secondary" onPress={create} />
      </View> : undefined} />
    {selection && addMany && <View style={{ padding: t.space[5], gap: t.space[2], backgroundColor: t.colors.bgCard }}>
      {selection.length > 0 && <Text variant="footnote" tone="secondary" numberOfLines={2}>{selection.map((exercise) => exercise.shortName).join(' · ')}</Text>}
      <Button title={selection.length ? `${selection.length}개 종목 추가` : '추가할 종목 선택'} disabled={selection.length === 0}
        onPress={() => { Keyboard.dismiss(); addMany(selection) }} />
    </View>}
  </>
}
