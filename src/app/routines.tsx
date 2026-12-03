import { Stack } from 'expo-router'
import { useState } from 'react'
import { Alert } from 'react-native'
import { GYMBOX_ID, GYMBOX_ROUTINE } from '../core/gymbox'
import { pickActiveRoutine, pickOpenSession, settingValue } from '../core/readModel'
import { uniqueId, USER_ROUTINE_PREFIX, validateExercise } from '../core/routineEdit'
import { BUNDLED_ROUTINE } from '../core/seed'
import type { Exercise, RoutineTemplate } from '../core/types'
import { validateRoutine } from '../core/validateRoutine'
import { newId } from '../platform/id'
import { shareTextFile } from '../platform/workoutDevice'
import { GymboxProgram } from '../routine/GymboxProgram'
import { RoutineEditor } from '../routine/RoutineEditor'
import { removeCustomExercise, removeRoutine, saveCustomExercise, saveRoutine, useRecords } from '../state/store'
import { Button, Collapsible, Divider, ListRow, Screen, Section, Text } from '../ui'
import { ButtonRow, LabeledField } from '../ui/Fields'
import { JsonInput } from '../ui/JsonInput'
import { Panel } from '../ui/Panel'

export default function RoutinesScreen() {
  const { tables } = useRecords()
  const [editor, setEditor] = useState<RoutineTemplate | 'new' | null>(null)
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null)
  const [staged, setStaged] = useState<RoutineTemplate | null>(null)
  const header = <Stack.Screen options={{ headerShown: true, title: '루틴' }} />
  if (!tables) return <Screen>{header}<Text>루틴을 여는 중입니다.</Text></Screen>
  const catalog = new Map(tables.exercises.map((exercise) => [exercise.id, exercise]))
  const active = pickActiveRoutine(tables.routines, settingValue<string | null>(tables.settings, 'activeRoutineId', null))
  const blocked = Boolean(pickOpenSession(tables.sessions))
  const gymbox = active?.program === 'gymbox-v3' ? active : tables.routines.find((r) => r.id === GYMBOX_ID)

  function stage(json: string) {
    try {
      const value = JSON.parse(json) as RoutineTemplate
      if (!value?.id || !value.name?.trim() || !Array.isArray(value.days) || !value.rules || !value.muscleTargets) throw new Error('루틴 파일 형식을 확인해 주세요.')
      const parsed = { ...value, fallbackDays: value.fallbackDays ?? [] }
      const errors = validateRoutine(parsed, tables?.exercises ?? [])
      if (errors.length) throw new Error(errors.join('\n'))
      const id = uniqueId(USER_ROUTINE_PREFIX, new Set(tables?.routines.map((r) => r.id)), newId)
      setStaged({ ...parsed, id, isActive: true })
    } catch (cause) { Alert.alert('루틴을 가져오지 못했습니다.', cause instanceof Error ? cause.message : undefined) }
  }

  return <Screen>{header}
    {blocked && <Text tone="secondary">진행 중인 운동을 마치면 루틴을 변경할 수 있습니다.</Text>}
    {editor ? <RoutineEditor key={editor === 'new' ? 'new' : editor.id} saved={editor === 'new' ? undefined : editor} tables={tables} close={() => setEditor(null)} disabled={blocked} /> : <>
      <Section title="내 루틴"><Panel>
        {tables.routines.map((r, i) => <Panel key={r.id}>
          {i > 0 && <Divider />}
          <Text strong>{r.name}</Text>
          <Text tone="secondary" variant="footnote">{r.days.length}개 정규 Day{r.fallbackDays.length > 0 ? ` · 축소안 ${r.fallbackDays.length}개` : ''}</Text>
          <ButtonRow items={[
            { title: r.id === active?.id ? '사용 중 ✓' : '이 루틴 사용', disabled: blocked || r.id === active?.id, onPress: () => {
              try { saveRoutine(r) } catch { Alert.alert('루틴을 변경하지 못했습니다.') }
            } },
            { title: `${r.name} 편집`, icon: 'edit', iconOnly: true, disabled: blocked, onPress: () => setEditor(r) },
            ...(r.id !== active?.id && r.id !== BUNDLED_ROUTINE.id && r.id !== GYMBOX_ROUTINE.id ? [{ title: `${r.name} 삭제`, icon: 'trash' as const, iconOnly: true, onPress: () => Alert.alert('루틴을 삭제할까요?', r.name, [
              { text: '취소', style: 'cancel' },
              { text: '삭제', style: 'destructive', onPress: () => {
                try { removeRoutine(r.id) } catch (e) { Alert.alert('루틴을 삭제하지 못했습니다.', e instanceof Error ? e.message : undefined) }
              } },
            ]) }] : []),
          ]} />
        </Panel>)}
        <Button title="새 루틴" icon="add" disabled={blocked} onPress={() => setEditor('new')} />
      </Panel></Section>
      {gymbox && <GymboxProgram routine={gymbox} settings={tables.settings} catalog={catalog} disabled={blocked} />}
      <Section title="루틴 JSON"><Panel>
        {active && <Button title="내보내기" accessibilityLabel="활성 루틴 내보내기" icon="share" variant="secondary" onPress={() => {
          void shareTextFile('routine.json', JSON.stringify(active, null, 2)).catch(() => Alert.alert('루틴 파일을 공유하지 못했습니다.'))
        }} />}
        {!blocked && <JsonInput title="루틴 가져오기" onLoad={stage} />}
        {staged && <>
          <Text>{staged.name} · {staged.days.length}개 Day</Text>
          <Button title="가져온 루틴 추가 및 적용" disabled={blocked} onPress={() => {
            try { saveRoutine(staged); setStaged(null) } catch { Alert.alert('루틴을 저장하지 못했습니다.') }
          }} />
          <Button title="취소" variant="plain" onPress={() => setStaged(null)} />
        </>}
      </Panel></Section>
      <Section><Collapsible title="직접 만든 종목"><Panel>
        {tables.exercises.filter((exercise) => exercise.custom).map((item) => <ListRow key={item.id} title={item.name} onPress={() => setEditingExercise({ ...item })} />)}
        {editingExercise && <>
          <LabeledField label="이름" value={editingExercise.name} onChange={(name) => setEditingExercise({ ...editingExercise, name })} />
          <LabeledField label="짧은 이름" value={editingExercise.shortName} onChange={(shortName) => setEditingExercise({ ...editingExercise, shortName })} />
          <LabeledField label="자세 요령" value={editingExercise.cueTip} onChange={(cueTip) => setEditingExercise({ ...editingExercise, cueTip })} />
          <Button title="종목 저장" onPress={() => {
            const errors = validateExercise(editingExercise, tables.exercises, editingExercise.id)
            if (errors.length) { Alert.alert('종목을 확인해 주세요.', errors.join('\n')); return }
            try { saveCustomExercise(editingExercise); setEditingExercise(null) } catch { Alert.alert('종목을 저장하지 못했습니다.') }
          }} />
          <Button title="종목 삭제" variant="plain" onPress={() => Alert.alert('종목을 삭제할까요?', editingExercise.name, [
            { text: '취소', style: 'cancel' }, { text: '삭제', style: 'destructive', onPress: () => {
              try { removeCustomExercise(editingExercise.id); setEditingExercise(null) } catch (e) { Alert.alert('종목을 삭제하지 못했습니다.', e instanceof Error ? e.message : undefined) }
            } },
          ])} />
        </>}
      </Panel></Collapsible></Section>
    </>}
  </Screen>
}
