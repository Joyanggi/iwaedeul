import { Stack, useRouter } from 'expo-router'
import { useMemo, useState } from 'react'
import { Alert, View } from 'react-native'
import { exerciseSearchRank, exerciseSearchTerms } from '../core/exerciseSearch'
import { pickOpenSession } from '../core/readModel'
import {
  blankRoutine, CUSTOM_EXERCISE_PREFIX, finalizeRoutine, MUSCLE_SUGGESTIONS, takenDayIds, uniqueId, uniqueRoutineName, usedKeys,
  USER_ROUTINE_PREFIX, validateExercise,
} from '../core/routineEdit'
import { buildImportedRoutine, IMPORT_TEXT_MAX, matchExerciseName, parseRoutineText, type ParsedText } from '../core/routineText'
import { BUNDLED_ROUTINE } from '../core/seed'
import type { Exercise, MuscleKey } from '../core/types'
import { validateRoutine } from '../core/validateRoutine'
import { newId } from '../platform/id'
import { currentRecords, removeCustomExercise, saveCustomExercise, saveRoutine, useRecords } from '../state/store'
import { Banner, Button, Collapsible, ListRow, PageSheet, Panel, Screen, Section, Text, TextField, useTheme } from '../ui'

const FORMAT_EXAMPLE = `# 테스트 프로그램 3주
## W1 D1 상체
> 첫 주는 가볍게
벤치 프레스 | 3 | 8 | RIR 3
덤벨 로우 | 3 | 10-12 | 1-2RIR | 90초
## W1 D2 하체
레그 프레스 | 3x10 | RPE 8
레그 컬 | 2 | MAX | 0RIR
## W2 D1 상체
벤치 프레스 | 4 | 6 | RIR 2 | 마지막 세트 끝까지`

/** 글 속 이름 하나를 앱 종목에 잇는 결정 — 새 내 종목은 부위를 정해야 만들 수 있다 */
type Link = { kind: 'exercise'; id: string } | { kind: 'new'; muscle?: MuscleKey }

function uniqueNames(parsed: ParsedText) {
  return [...new Set(parsed.program.days.flatMap((d) => d.lines.map((l) => l.name)))]
}

export default function RoutineImportScreen() {
  const t = useTheme()
  const router = useRouter()
  const { tables } = useRecords()
  const [text, setText] = useState('')
  const [parsed, setParsed] = useState<ParsedText | undefined>()
  const [name, setName] = useState('')
  const [links, setLinks] = useState<Record<string, Link>>({})
  const [editing, setEditing] = useState<string | undefined>()
  const header = <Stack.Screen options={{ headerShown: true, title: '텍스트로 가져오기', headerStyle: { backgroundColor: t.colors.bgBody }, headerTintColor: t.colors.textPrimary }} />
  const catalog = useMemo(() => tables?.exercises ?? [], [tables])
  const byId = useMemo(() => new Map(catalog.map((e) => [e.id, e])), [catalog])
  if (!tables) return <Screen>{header}<Text>루틴을 여는 중입니다.</Text></Screen>
  const blocked = Boolean(pickOpenSession(tables.sessions))

  function read() {
    const result = parseRoutineText(text)
    setParsed(result)
    setName(result.program.name)
    const next: Record<string, Link> = {}
    for (const n of uniqueNames(result)) {
      const m = matchExerciseName(n, catalog)
      next[n] = m.kind === 'exact' ? { kind: 'exercise', id: m.id } : { kind: 'new', muscle: m.muscle }
    }
    setLinks(next)
  }

  function linkText(link: Link) {
    if (link.kind === 'exercise') return byId.get(link.id)?.name ?? link.id
    return link.muscle ? `새 내 종목 · ${link.muscle}` : '부위를 골라 주세요'
  }

  // 글을 고치는 화면
  if (!parsed || parsed.problems.length > 0) return <Screen>
    {header}
    {parsed && <Banner tone="error" title={`고칠 곳 ${parsed.problems.length}개`} message="아래를 고친 뒤 다시 읽어 주세요.">
      {parsed.problems.slice(0, 20).map((p, i) => <Text key={i} variant="footnote">{p.line > 0 ? `${p.line}줄 · ` : ''}{p.message}</Text>)}
      {parsed.problems.length > 20 && <Text variant="footnote">… 그 밖에 {parsed.problems.length - 20}개</Text>}
    </Banner>}
    <Text tone="secondary">다른 앱·메모·AI가 정리해 준 운동 계획을 붙여 넣어 루틴으로 만들어요. 한 줄에 종목 하나, 칸은 |로 나눠요. 같은 글을 다시 가져오면 기록이 새로 시작돼요.</Text>
    <Collapsible title="형식 보기">
      <View style={{ padding: t.space[4], gap: t.space[2] }}>
        <Text variant="footnote" tone="secondary">## 로 운동일을 나누고 W1 D1처럼 주차를 적으면 주차형 루틴이 돼요. 칸 순서는 자유예요. 종목 이름이 앱 종목과 정확히 같을 때만 자동으로 이어요.</Text>
        <Text variant="footnote">{FORMAT_EXAMPLE}</Text>
      </View>
    </Collapsible>
    <View style={{ gap: t.space[1] }}>
      <Text variant="footnote" tone="secondary">운동 계획 글 ({text.length.toLocaleString()} / {IMPORT_TEXT_MAX.toLocaleString()}자)</Text>
      <TextField accessibilityLabel="운동 계획 글" multiline value={text} onChangeText={(v) => { setText(v); if (parsed) setParsed(undefined) }}
        maxLength={IMPORT_TEXT_MAX} autoCorrect={false} autoCapitalize="none" placeholder="여기에 붙여 넣기"
        style={{ minHeight: t.space[10] * 4, maxHeight: t.space[10] * 6, paddingVertical: t.space[2], textAlignVertical: 'top' }} />
    </View>
    <Button title="읽기" icon="paste" disabled={text.trim() === ''} onPress={read} />
  </Screen>

  const program = parsed.program
  const names = uniqueNames(parsed)
  const needMuscle = names.filter((n) => links[n]?.kind === 'new' && !(links[n] as { muscle?: MuscleKey }).muscle)
  const newCount = names.filter((n) => links[n]?.kind === 'new').length
  const weeks = new Set(program.days.map((d) => d.week)).size
  const perWeek = Math.max(...[...program.days.reduce((m, d) => m.set(d.week, (m.get(d.week) ?? 0) + 1), new Map<number | undefined, number>()).values()])
  const summary = `${program.weekly ? `${weeks}주 · 주 ${perWeek}일 · ` : ''}운동일 ${program.days.length}개 · 종목 ${names.length}가지`
  const sorted = [...names].sort((a, b) => rankOf(links[a]) - rankOf(links[b]))
  const reason = blocked ? '진행 중인 운동을 마치거나 버리면 가져올 수 있어요.'
    : name.trim() === '' ? '루틴 이름을 적어 주세요.'
    : needMuscle.length > 0 ? `부위를 골라야 하는 종목이 ${needMuscle.length}개 있어요.` : undefined

  function create() {
    const latest = currentRecords()
    if (!latest || !parsed) return
    const now = new Date().toISOString()
    // 새 내 종목부터 검사한다 — 하나라도 막히면 아무것도 쓰지 않는다
    const exercises = [...latest.exercises]
    const created: Exercise[] = []
    const mapping = new Map<string, string>()
    for (const n of names) {
      const link = links[n]
      if (link.kind === 'exercise') { mapping.set(n, link.id); continue }
      const input = { name: n, shortName: n, cueTip: '' }
      const problems = validateExercise(input, exercises)
      if (problems.length || !link.muscle) { Alert.alert(`'${n}' 종목을 확인해 주세요`, problems.join('\n') || '부위를 골라 주세요'); return }
      const id = uniqueId(CUSTOM_EXERCISE_PREFIX, new Set(exercises.map((e) => e.id)), newId)
      const exercise: Exercise = { id, ...input, custom: true, compensationSigns: [], catalog: { primary: [link.muscle] } }
      exercises.push(exercise)
      created.push(exercise)
      mapping.set(n, id)
    }
    const id = uniqueId(USER_ROUTINE_PREFIX, new Set(latest.routines.map((r) => r.id)), newId)
    const taken = takenDayIds(latest.routines, latest.sessions, blankRoutine(id, now, BUNDLED_ROUTINE.rules))
    const draft = buildImportedRoutine({ ...program, name }, mapping, { id, now, taken, catalog: exercises })
    draft.name = uniqueRoutineName(draft.name, latest.routines)
    const routine = finalizeRoutine(draft, undefined, usedKeys(latest.sessions))
    const invalid = validateRoutine(routine, exercises)
    if (invalid.length) { Alert.alert('루틴을 만들지 못했어요', invalid.join('\n')); return }
    try {
      for (const exercise of created) saveCustomExercise(exercise)
      saveRoutine(routine)
      router.dismissTo('/')
    } catch (cause) {
      for (const exercise of created) { try { removeCustomExercise(exercise.id) } catch { /* 이미 없거나 못 지우면 다음에 다시 이름을 잇게 된다 */ } }
      Alert.alert('루틴을 저장하지 못했어요', cause instanceof Error ? cause.message : undefined)
    }
  }

  return <Screen>
    {header}
    <Banner tone="success" title="글을 읽었어요" message={summary}>
      {parsed.notices.map((n) => <Text key={n} variant="footnote">{n}</Text>)}
    </Banner>
    <View style={{ gap: t.space[1] }}>
      <Text variant="footnote" tone="secondary">루틴 이름</Text>
      <TextField accessibilityLabel="루틴 이름" value={name} onChangeText={setName} maxLength={30} />
    </View>
    <Section title={`종목 연결 · 앱 종목 ${names.length - newCount} · 새 내 종목 ${newCount}`}>
      <Panel style={{ padding: 0, gap: 0 }}>
        {sorted.map((n, i) => <ListRow key={n} title={n} value={linkText(links[n])} valueTone={needMuscle.includes(n) ? 'warning' : 'secondary'}
          divider={i < sorted.length - 1} onPress={() => setEditing(n)} />)}
      </Panel>
    </Section>
    <Section title="운동일 미리보기"><Panel style={{ padding: 0, gap: 0 }}>
      {program.days.map((day, i) => <Collapsible key={`${day.week}-${day.slot}-${i}`}
        title={`${day.week ? `${day.week}주차 · ` : ''}${day.name}${day.subtitle ? ` ${day.subtitle}` : ''}`}>
        {day.lines.map((l, j) => <ListRow key={l.name} title={l.name} divider={j < day.lines.length - 1}
          value={`${l.sets}세트 · ${l.openReps ? '횟수 자유' : l.repMin === l.repMax ? `${l.repMin}회` : `${l.repMin}~${l.repMax}회`}`}
          description={[l.targetRir ? `RIR ${l.targetRir.min === l.targetRir.max ? l.targetRir.min : `${l.targetRir.min}~${l.targetRir.max}`}` : '', l.note].filter(Boolean).join(' · ') || undefined} />)}
      </Collapsible>)}
    </Panel></Section>
    <Text variant="footnote" tone="secondary">같은 글을 다시 가져오면 기록이 새로 시작돼요. 고칠 곳은 루틴 편집에서 고쳐 주세요.</Text>
    {reason && <Text tone="warning" variant="footnote">{reason}</Text>}
    <Button title="루틴 만들기" icon="add" disabled={Boolean(reason)} onPress={create} />
    <Button title="글 고치기" variant="plain" onPress={() => setParsed(undefined)} />
    {editing !== undefined && <NameSheet name={editing} link={links[editing]} catalog={catalog}
      close={() => setEditing(undefined)} pick={(link) => { setLinks((l) => ({ ...l, [editing]: link })); setEditing(undefined) }} />}
  </Screen>
}

/** 정렬: 부위 필요 → 새 내 종목 → 연결됨 */
function rankOf(link: Link | undefined) {
  if (!link || link.kind === 'exercise') return 2
  return link.muscle ? 1 : 0
}

function NameSheet({ name, link, catalog, close, pick }: {
  name: string; link: Link; catalog: Exercise[]; close: () => void; pick: (link: Link) => void
}) {
  const [query, setQuery] = useState(name)
  const [muscle, setMuscle] = useState<MuscleKey | undefined>(link.kind === 'new' ? link.muscle : undefined)
  const t = useTheme()
  const terms = exerciseSearchTerms(query)
  const results = catalog.filter((e) => !e.catalogHidden && (e.catalog?.primary?.length ?? 0) > 0)
    .map((e) => ({ e, rank: exerciseSearchRank(e, terms) })).filter((r) => r.rank < 3)
    .sort((a, b) => a.rank - b.rank).slice(0, 12)
  return <PageSheet title={name} close={close}>
    <TextField accessibilityLabel="앱 종목 검색" value={query} onChangeText={setQuery} autoCorrect={false} placeholder="앱 종목 검색" />
    <Panel style={{ padding: 0, gap: 0 }}>
      {results.length === 0 && <View style={{ padding: t.space[4] }}><Text tone="secondary">찾은 종목이 없어요.</Text></View>}
      {results.map(({ e }, i) => <ListRow key={e.id} radio selected={link.kind === 'exercise' && link.id === e.id} title={e.name}
        description={e.catalog?.primary?.[0]} divider={i < results.length - 1} onPress={() => pick({ kind: 'exercise', id: e.id })} />)}
    </Panel>
    <Section title="내 종목으로 만들기"><Panel>
      <Text variant="footnote" tone="secondary">'{name}' 이름 그대로 새 종목을 만들어요. 부위를 골라 주세요.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
        {MUSCLE_SUGGESTIONS.map((m) => <Button key={m} title={m} variant={muscle === m ? 'primary' : 'secondary'} onPress={() => setMuscle(m)} />)}
      </View>
      <Button title="내 종목으로 만들기" disabled={!muscle} onPress={() => pick({ kind: 'new', muscle })} />
    </Panel></Section>
  </PageSheet>
}
