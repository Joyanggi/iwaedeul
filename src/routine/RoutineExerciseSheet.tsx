import { useMemo, useState } from 'react'
import { Alert, FlatList, Keyboard, Modal, Pressable, ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { CommunityCatalog } from '../community/CommunityCatalog'
import { completedEntryCardio } from '../core/cardio'
import { doneSets } from '../core/derive'
import { filterMuscleName } from '../core/exerciseFilters'
import { exerciseCatalogEquipment, exerciseCatalogName, exerciseSearchRank, exerciseSearchTerms } from '../core/exerciseSearch'
import { CUSTOM_EXERCISE_PREFIX, exerciseInUse, MUSCLE_SUGGESTIONS, uniqueId, usedKeys, validateExercise } from '../core/routineEdit'
import { routineSubstitutes } from '../core/substitute'
import { rirInputProblem } from '../core/weekly'
import { exerciseMuscles, parseRecordKey, type Exercise, type RoutineDay, type RoutineExercise, type RoutineTemplate, type Session } from '../core/types'
import { newId } from '../platform/id'
import { EXERCISE_STYLE } from '../session/exerciseStyle'
import { currentRecords, removeCustomExercise, saveCustomExercise } from '../state/store'
import { Button, Collapsible, Divider, Icon, LabeledField, ListRow, NumberField, Panel, Section, Segmented, Text, TextField, useTheme } from '../ui'
import { MIN_TOUCH } from '../ui/theme'
import { useReduceMotion } from '../ui/useReduceMotion'

const groups = ['A', 'B', 'core'] as const
const sources = ['전체', '최근', '초급', '직접 등록', '사용자 등록']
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
  const reduced = useReduceMotion()
  const [line, setLine] = useState(original)
  const [sharing, setSharing] = useState(false)
  const [pickingAlternative, setPickingAlternative] = useState(false)
  const [position, setPosition] = useState(() => original
    ? day.exercises.findIndex((exercise) => exercise.exerciseId === original.exerciseId)
    : day.exercises.length)
  const weekly = day.week !== undefined
  // 목표 RIR은 최소·최대를 따로 입력받는다(한쪽만 적은 중간 상태가 있어 줄에는 저장할 때 한 번에 넣는다)
  const [rir, setRir] = useState<{ min?: number; max?: number }>(() => original?.targetRir ?? {})
  const isPicking = !line || pickingAlternative
  const base = catalog.find((exercise) => exercise.id === line?.exerciseId)
  const candidateIds = routineSubstitutes(line, base)
    .filter((option) => catalog.some((exercise) => exercise.id === option.exerciseId && Boolean(exercise.cardioType) === Boolean(line?.cardio)))
    .map((option) => option.exerciseId)
  const excluded = line ? [line.exerciseId, ...candidateIds] : day.exercises.map((exercise) => exercise.exerciseId)
  const title = sharing ? '운동 공유'
    : isPicking ? (pickingAlternative ? '대체 운동 선택' : '운동 선택') : base ? exerciseCatalogName(base) : '종목 설정'
  const patch = (value: Partial<RoutineExercise>) => setLine((previous) => previous && { ...previous, ...value })

  function select(exercise: Exercise) {
    Keyboard.dismiss()
    if (pickingAlternative) {
      patch({ substituteExerciseIds: [...candidateIds, exercise.id] })
      setPickingAlternative(false)
    } else setLine(makeLine(exercise))
  }

  function exit() {
    if (sharing) setSharing(false)
    else if (pickingAlternative) setPickingAlternative(false)
    else close()
  }

  function commit() {
    if (!line) return
    if (!line.cardio && (!line.muscle.trim() || line.repMin > line.repMax)) {
      Alert.alert('종목 설정을 확인해 주세요', !line.muscle.trim() ? '주로 쓰는 부위를 입력해 주세요.' : '최소 반복은 최대 반복보다 클 수 없습니다.')
      return
    }
    const rirProblem = !line.cardio ? rirInputProblem(rir.min, rir.max) : undefined
    if (rirProblem) { Alert.alert('종목 설정을 확인해 주세요', rirProblem); return }
    Keyboard.dismiss()
    const next: RoutineExercise = { ...line, muscle: line.muscle.trim() }
    // 근력 줄은 목표 RIR을 다룬다 — v2.7부터 일반 루틴에도(옮긴 루틴의 목표 RIR을 고치고 새 줄에도 정한다)
    if (!line.cardio) {
      if (rir.min !== undefined && rir.max !== undefined) next.targetRir = { min: rir.min, max: rir.max }
      else delete next.targetRir
    }
    save(next, position)
  }

  return <Modal visible animationType={reduced ? 'none' : 'slide'} presentationStyle="pageSheet" onRequestClose={exit}>
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={{ flex: 1, backgroundColor: t.colors.bgBody }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], paddingHorizontal: t.space[4], paddingVertical: t.space[2] }}>
        <Button title={pickingAlternative ? '종목 설정으로 돌아가기' : '닫기'} icon="close" iconOnly variant="plain" onPress={exit} />
        <Text variant="title3" strong accessibilityRole="header" style={{ flex: 1, minWidth: 0 }}>{title}</Text>
        {!isPicking && !sharing && <Button title={original ? '완료' : '추가'} variant="plain" onPress={commit} />}
      </View>
      <Divider />
      {sharing && base && line ? <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ padding: t.space[5] }}>
        <CommunityCatalog kind="exercise" initial={{ name: base.name, muscle: line.cardio ? '유산소' : line.muscle }} close={() => setSharing(false)} />
      </ScrollView> : isPicking ? <ExerciseCatalog catalog={pickingAlternative ? catalog.filter((exercise) => Boolean(exercise.cardioType) === Boolean(line?.cardio)) : catalog} excluded={excluded} routines={routines} sessions={sessions} select={select}
        addMany={pickingAlternative ? undefined : addMany} onlyCardio={pickingAlternative && Boolean(line?.cardio)} allowCardio={!pickingAlternative || Boolean(line?.cardio)} /> : (
        <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
          contentContainerStyle={{ gap: t.space[5], padding: t.space[5] }}>
          {base?.catalog && <View style={{ flexDirection: 'row', gap: t.space[3], alignItems: 'center', paddingHorizontal: t.space[3] }}>
            <Icon name="routine" color={t.colors.textAccent} />
            <View style={{ flex: 1, minWidth: 0, gap: t.space[1] }}>
              <Text strong>{base.catalog.primary.join(', ')}</Text>
              <Text variant="footnote" tone="secondary">{[exerciseCatalogEquipment(base).join(' · '), base.catalog.difficulty].filter(Boolean).join(' · ')}</Text>
              {!!base.catalog.secondary?.length && <Text variant="footnote" tone="secondary">보조 {base.catalog.secondary.join(' · ')}</Text>}
            </View>
          </View>}
          {base?.cueTip && <Text tone="secondary" variant="footnote">{base.cueTip}</Text>}
          {base?.custom && !base.id.startsWith(`${CUSTOM_EXERCISE_PREFIX}community-`) &&
            <Button title="사용자 목록에 공유" icon="share" variant="secondary" onPress={() => setSharing(true)} />}
          {line.cardio ? <Section title="운동 시간"><Panel>
            <Text variant="footnote" tone="secondary">목표 시간(분)</Text>
            <NumberField label="목표 시간(분)" value={line.cardio.minutes} whole onChange={(minutes) => {
              if (line.cardio && minutes >= 1 && minutes <= 1440) patch({ cardio: { ...line.cardio, minutes } })
            }} />
          </Panel></Section> : <>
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
              <LabeledField label="주 부위" maxLength={20} value={line.muscle} onChange={(muscle) => patch({ muscle })} />
            </Panel>
          </Section>
          <Section title={weekly ? '주차 처방' : '목표 RIR'}>
            <Panel>
              {weekly && <Segmented label="반복 방식" values={['횟수 범위', '횟수 자유']} selectedIndex={line.openReps ? 1 : 0}
                onChange={(index) => setLine((previous) => {
                  if (!previous) return previous
                  const next = { ...previous }
                  if (index === 1) next.openReps = true
                  else delete next.openReps
                  return next
                })} />}
              {weekly && line.openReps && <Text variant="footnote" tone="secondary">최소·최대 반복은 증량 판단 기준으로만 써요.</Text>}
              <View style={{ flexDirection: 'row', gap: t.space[3] }}>
                {(['min', 'max'] as const).map((key) => <View key={key} style={{ flex: 1, gap: t.space[1] }}>
                  <Text variant="footnote" tone="secondary" style={{ minHeight: t.space[5] }}>{key === 'min' ? '목표 RIR 최소' : '목표 RIR 최대'}</Text>
                  <NumberField label={key === 'min' ? '목표 RIR 최소' : '목표 RIR 최대'} value={rir[key] ?? 0} whole blank={rir[key] === undefined}
                    onChange={(value) => setRir((previous) => ({ ...previous, [key]: value }))}
                    onClear={() => setRir((previous) => ({ ...previous, [key]: undefined }))} />
                </View>)}
              </View>
              <Text variant="footnote" tone="secondary">비워 두면 목표 RIR 없이 운동해요.</Text>
            </Panel>
          </Section>
          </>}
          <Section title="대체 운동">
            {candidateIds.map((id) => <ListRow key={id} title={catalog.find((exercise) => exercise.id === id)?.shortName ?? id}
              control={<Button title={`${catalog.find((exercise) => exercise.id === id)?.shortName ?? id} 대체 목록에서 제거`}
                icon="remove" iconOnly variant="plain" onPress={() => patch({ substituteExerciseIds: candidateIds.filter((candidate) => candidate !== id) })} /> } />)}
            <Panel>
              <Button title="대체 운동 추가" icon="add" variant="secondary" onPress={() => setPickingAlternative(true)} />
            </Panel>
          </Section>
          <Section>
            <Collapsible title={line.cardio ? '운동 메모' : '운동 방식과 메모'}><Panel>
              {!line.cardio && <>
                <Segmented label="운동 방식" values={groups.map((group) => EXERCISE_STYLE[group].label)} selectedIndex={groups.indexOf(line.group)}
                  onChange={(index) => { if (groups[index]) patch({ group: groups[index] }) }} />
                <Text variant="footnote" tone="secondary">{EXERCISE_STYLE[line.group].hint}</Text>
              </>}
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

function ExerciseCatalog({ catalog, excluded, routines, sessions, select, addMany, onlyCardio = false, allowCardio = true }: {
  catalog: Exercise[]
  onlyCardio?: boolean
  allowCardio?: boolean
  excluded: string[]
  routines: RoutineTemplate[]
  sessions: Session[]
  select: (exercise: Exercise) => void
  addMany?: (exercises: Exercise[]) => void
}) {
  const t = useTheme()
  const [query, setQuery] = useState('')
  const [source, setSource] = useState(0)
  const [muscle, setMuscle] = useState('')
  const [equipment, setEquipment] = useState('')
  const [editingFilters, setEditingFilters] = useState(false)
  const [filterTab, setFilterTab] = useState(0)
  const [selection, setSelection] = useState<Exercise[] | null>(null)
  // id가 있으면 직접 만든 종목을 고치는 중이다
  const [custom, setCustom] = useState<{ id?: string; name: string; muscle: string; cardio: boolean } | null>(null)
  const musclesByExercise = useMemo(() => {
    const result = new Map(catalog.map((exercise) => [exercise.id, new Set(exercise.catalog?.primary.map(filterMuscleName).filter(Boolean))]))
    for (const routine of routines) {
      for (const day of [...routine.days, ...routine.fallbackDays]) {
        for (const line of day.exercises) {
          const muscles = result.get(line.exerciseId)
          for (const muscle of exerciseMuscles(line)) if (muscle.trim()) muscles?.add(filterMuscleName(muscle))
        }
      }
    }
    return result
  }, [catalog, routines])
  const recentIds = useMemo(() => [...new Set(sessions.filter((session) => session.endedAt)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .flatMap((session) => session.entries.filter((entry) => doneSets(entry).length || completedEntryCardio(entry))
      .map((entry) => parseRecordKey(entry.recordKey).exerciseId)))].slice(0, 20), [sessions])
  const muscleOptions = useMemo(() => [...new Set([...musclesByExercise.values()].flatMap((muscles) => [...muscles]))]
    .sort((a, b) => a.localeCompare(b, 'ko')), [musclesByExercise])
  const equipmentOptions = useMemo(() => [...new Set(catalog.flatMap(exerciseCatalogEquipment))]
    .sort((a, b) => a.localeCompare(b, 'ko')), [catalog])
  const term = exerciseSearchTerms(query)
  const scores = useMemo(() => {
    const terms = exerciseSearchTerms(query)
    return new Map(catalog.map((exercise) => [exercise.id, exerciseSearchRank(exercise, terms)]))
  }, [catalog, query])
  const activeFilters = [muscle, equipment].filter(Boolean)
  const matches = catalog.filter((exercise) => !exercise.catalogHidden && !excluded.includes(exercise.id) &&
    (source !== 1 || recentIds.includes(exercise.id)) &&
    (source !== 2 || exercise.catalog?.difficulty === '초급') &&
    (source !== 3 || exercise.custom) &&
    (!muscle || musclesByExercise.get(exercise.id)?.has(muscle)) &&
    (!equipment || exerciseCatalogEquipment(exercise).includes(equipment)) &&
    scores.get(exercise.id) !== Infinity)
  if (source === 1) matches.sort((a, b) => recentIds.indexOf(a.id) - recentIds.indexOf(b.id))
  else matches.sort((a, b) => (scores.get(a.id) ?? 0) - (scores.get(b.id) ?? 0) || rank(a) - rank(b)
    || exerciseCatalogName(a).localeCompare(exerciseCatalogName(b), 'ko'))

  function clearFilters() {
    setMuscle('')
    setEquipment('')
  }

  function showCustom() {
    Keyboard.dismiss()
    setCustom({ name: query.trim(), muscle: '', cardio: onlyCardio })
  }

  function rank(exercise: Exercise) {
    const korean = /[가-힣]/.test(exerciseCatalogName(exercise))
    if (!korean) return 4
    return exercise.catalog?.difficulty === '초급' ? 1 : 2
  }

  function create() {
    if (!custom) return
    const name = custom.name.trim()
    const latest = currentRecords()?.exercises ?? catalog
    const input = { name, shortName: name, cueTip: '' }
    const problems = validateExercise(input, latest)
    if (problems.length) { Alert.alert('종목 이름을 확인해 주세요', problems.join('\n')); return }
    const id = uniqueId(CUSTOM_EXERCISE_PREFIX, new Set(latest.map((exercise) => exercise.id)), newId)
    const exercise: Exercise = {
      id, ...input, custom: true, compensationSigns: [], catalog: { primary: [custom.cardio ? '유산소' : custom.muscle.trim()] },
      ...(custom.cardio ? { cardioType: name } : {}),
    }
    try { saveCustomExercise(exercise); select(exercise) } catch { Alert.alert('종목을 저장하지 못했습니다.') }
  }

  function editCustom(exercise: Exercise) {
    Keyboard.dismiss()
    setCustom({ id: exercise.id, name: exercise.name, muscle: exercise.catalog?.primary[0] ?? '', cardio: Boolean(exercise.cardioType) })
  }

  function update() {
    const latest = currentRecords()?.exercises ?? catalog
    const existing = latest.find((exercise) => exercise.id === custom?.id)
    if (!custom || !existing) return
    const name = custom.name.trim()
    const problems = validateExercise({ name, shortName: name }, latest, existing.id)
    if (problems.length) { Alert.alert('종목 이름을 확인해 주세요', problems.join('\n')); return }
    // 첫 부위만 고칠 수 있다 — 나머지 부위는 그대로 둬야 지난 부위별 볼륨이 바뀌지 않는다
    const primary = custom.cardio ? existing.catalog?.primary ?? ['유산소'] : [custom.muscle.trim(), ...(existing.catalog?.primary.slice(1) ?? [])]
    try {
      saveCustomExercise({ ...existing, name, shortName: name, catalog: { ...existing.catalog, primary } })
      setCustom(null)
    } catch { Alert.alert('종목을 저장하지 못했습니다.') }
  }

  function removeCustom() {
    const id = custom?.id
    if (!id) return
    // 저장 전 루틴(편집 중인 초안)까지 본다 — DB 검사는 저장된 루틴만 안다
    if (exerciseInUse(id, routines, usedKeys(sessions))) {
      Alert.alert('종목을 삭제하지 못했습니다.', '루틴이나 기록에서 쓰는 종목은 삭제할 수 없습니다.')
      return
    }
    Alert.alert('종목을 삭제할까요?', custom.name, [
      { text: '취소', style: 'cancel' },
      { text: '삭제', style: 'destructive', onPress: () => {
        try { removeCustomExercise(id); setCustom(null) } catch (e) { Alert.alert('종목을 삭제하지 못했습니다.', e instanceof Error ? e.message : undefined) }
      } },
    ])
  }

  function useCommunityExercise(item: { id: string; name: string; muscle: string }) {
    const id = `${CUSTOM_EXERCISE_PREFIX}community-${item.id}`
    const cardio = item.muscle.trim() === '유산소'
    if (cardio && !allowCardio) { Alert.alert('근력 대체 운동을 골라 주세요.'); return }
    if (excluded.includes(id)) { Alert.alert('이 운동은 이미 추가됐어요.'); return }
    const current = currentRecords()?.exercises.find((exercise) => exercise.id === id)
    if (current) { select(current); return }
    const exercise: Exercise = { id, name: item.name, shortName: item.name, cueTip: '', compensationSigns: [],
      custom: true, catalog: { primary: [item.muscle] }, ...(cardio ? { cardioType: item.name } : {}) }
    try { saveCustomExercise(exercise); select(exercise) } catch { Alert.alert('종목을 저장하지 못했습니다.') }
  }

  if (custom) return <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
    contentContainerStyle={{ padding: t.space[5], gap: t.space[4] }}>
    <LabeledField label="운동 이름" maxLength={40} value={custom.name} onChange={(name) => setCustom({ ...custom, name })} />
    {!custom.id && allowCardio && !onlyCardio && <Segmented label="운동 종류" values={['근력', '유산소']} selectedIndex={custom.cardio ? 1 : 0}
      onChange={(index) => setCustom({ ...custom, cardio: index === 1 })} />}
    {!custom.cardio && <>
    <LabeledField label="주로 쓰는 부위" maxLength={20} value={custom.muscle} onChange={(muscle) => setCustom({ ...custom, muscle })} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
      {MUSCLE_SUGGESTIONS.map((muscle) => <Button key={muscle} title={muscle} variant={custom.muscle === muscle ? 'primary' : 'secondary'}
        onPress={() => setCustom({ ...custom, muscle })} />)}
    </View>
    </>}
    <Button title={custom.id ? '저장' : '새 운동 등록'} disabled={!custom.name.trim() || (!custom.cardio && !custom.muscle.trim())} onPress={custom.id ? update : create} />
    <Button title="카탈로그로 돌아가기" variant="plain" onPress={() => setCustom(null)} />
    {custom.id && <Button title="종목 삭제" icon="trash" variant="destructive" onPress={removeCustom} />}
  </ScrollView>

  if (editingFilters) {
    const { title, options, selected, change } = filterTab === 0
      ? { title: '부위', options: muscleOptions, selected: muscle, change: setMuscle }
      : { title: '기구', options: equipmentOptions, selected: equipment, change: setEquipment }
    return <View style={{ flex: 1 }}>
      <View style={{ padding: t.space[4] }}>
        <Segmented label="필터 종류" values={['부위', '기구']} selectedIndex={filterTab} onChange={setFilterTab} />
      </View>
      <ScrollView key={title} contentContainerStyle={{ paddingHorizontal: t.space[4], paddingBottom: t.space[4] }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
          {['', ...options].map((value) => <Pressable key={value} accessibilityRole="button"
            accessibilityLabel={value ? `${title} ${value}` : `${title} 전체`}
            accessibilityState={{ selected: selected === value }} onPress={() => change(value)}
            style={({ pressed }) => ({
              minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, paddingHorizontal: t.space[3], alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.element,
              backgroundColor: pressed ? t.colors.overlayPressed : selected === value ? t.colors.accentMuted : t.colors.fillNeutral,
            })}>
            <Text variant="footnote" strong tone={selected === value ? 'accent' : 'primary'}>{value || '전체'}</Text>
          </Pressable>)}
        </View>
      </ScrollView>
      <View style={{ padding: t.space[4], gap: t.space[2], backgroundColor: t.colors.bgCard }}>
        {activeFilters.length > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
          <Text tone="secondary" variant="footnote" style={{ flex: 1 }}>{activeFilters.join(' / ')}</Text>
          <Button title="필터 초기화" variant="plain" onPress={clearFilters} />
        </View>}
        <Button title={`종목 ${matches.length.toLocaleString()}개 보기`} onPress={() => setEditingFilters(false)} />
      </View>
    </View>
  }

  if (source === 4) return <View style={{ flex: 1 }}>
    <View style={{ padding: t.space[4] }}>
      <Segmented label="카탈로그 범위" values={sources} selectedIndex={source} onChange={setSource} />
    </View>
    <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
      contentContainerStyle={{ paddingHorizontal: t.space[4], paddingBottom: t.space[6], gap: t.space[3] }}>
      <CommunityCatalog kind="exercise" onExercise={useCommunityExercise} />
    </ScrollView>
  </View>

  return <>
    <View style={{ gap: t.space[2], padding: t.space[4] }}>
      <TextField accessibilityLabel="운동 이름 검색" placeholder="운동 이름, 부위, 기구 검색"
        value={query} onChangeText={setQuery} autoCorrect={false} clearButtonMode="while-editing" returnKeyType="search" />
      {!onlyCardio && <Segmented label="카탈로그 범위" values={sources} selectedIndex={source} onChange={(index) => { if (index === 4) setSelection(null); setSource(index) }} />}
      {!onlyCardio && <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[1] }}>
        <View style={{ flex: 1, minWidth: 125 }}>
          <Button title={activeFilters.length ? activeFilters.join(' / ') : '부위·기구 필터'}
            accessibilityLabel={activeFilters.length ? `필터 변경, ${activeFilters.join(', ')}` : '부위·기구 필터'}
            icon="filter" variant="secondary" onPress={() => { Keyboard.dismiss(); setEditingFilters(true) }} />
        </View>
        {addMany && <View style={{ flex: 1, minWidth: 125 }}>
          <Button title={selection ? '선택 취소' : '여러 종목 선택'} variant="plain" icon={selection ? 'close' : 'multiSelect'}
            onPress={() => setSelection(selection ? null : [])} />
        </View>}
      </View>}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space[1] }}>
        <Text variant="footnote" tone="secondary" numeric accessibilityLiveRegion="polite">종목 {matches.length.toLocaleString()}개</Text>
        {selection === null && <Button title="새 운동 등록" variant="plain" icon="add" onPress={showCustom} />}
      </View>
    </View>
    <FlatList data={matches} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" keyExtractor={(exercise) => exercise.id}
      automaticallyAdjustKeyboardInsets contentContainerStyle={{ paddingHorizontal: t.space[5], paddingBottom: t.space[6] }}
      renderItem={({ item }) => <View style={{ backgroundColor: t.colors.bgCard, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1, minWidth: 0 }}><ListRow title={exerciseCatalogName(item)} description={[...((item.catalog?.primary ?? [...(musclesByExercise.get(item.id) ?? [])]).slice(0, 2)), exerciseCatalogEquipment(item).at(-1)].filter(Boolean).join(' · ') || undefined}
          value={item.catalog?.difficulty}
          checked={selection?.some((exercise) => exercise.id === item.id)}
          onPress={() => {
            if (!selection) { select(item); return }
            setSelection(selection.some((exercise) => exercise.id === item.id)
              ? selection.filter((exercise) => exercise.id !== item.id) : [...selection, item])
          }} /></View>
        {item.custom && !selection && <Button title={`${exerciseCatalogName(item)} 이름 변경·삭제`} icon="edit" iconOnly variant="plain" onPress={() => editCustom(item)} />}
      </View>}
      ListEmptyComponent={<Panel>
        <Text strong>{term.full || activeFilters.length > 0 ? '조건에 맞는 종목이 없어요.' : source === 1 ? '최근 완료한 운동이 없어요.' : source === 3 ? '직접 등록한 운동이 없어요.' : '표시할 운동이 없어요.'}</Text>
        {(term.full || source !== 0 || activeFilters.length > 0) && <Button title="전체 종목 보기" variant="secondary"
          onPress={() => { setQuery(''); setSource(0); clearFilters() }} />}
      </Panel>}
      />
    {selection && addMany && <View style={{ padding: t.space[5], gap: t.space[2], backgroundColor: t.colors.bgCard }}>
      {selection.length > 0 && <Text variant="footnote" tone="secondary" numberOfLines={2}>{selection.map(exerciseCatalogName).join(' · ')}</Text>}
      <Button title={selection.length ? `${selection.length}개 종목 추가` : '추가할 종목 선택'} disabled={selection.length === 0}
        onPress={() => { Keyboard.dismiss(); addMany(selection) }} />
    </View>}
  </>
}
