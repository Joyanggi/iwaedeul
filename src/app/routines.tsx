import { Stack, useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, View } from 'react-native'
import { GYMBOX_ROUTINE } from '../core/gymbox'
import { pickActiveRoutine, pickOpenSession, settingValue } from '../core/readModel'
import { validateExercise } from '../core/routineEdit'
import { BUNDLED_ROUTINE } from '../core/seed'
import type { Exercise } from '../core/types'
import { GymboxProgram } from '../routine/GymboxProgram'
import { removeCustomExercise, removeRoutine, saveCustomExercise, saveRoutine, useRecords } from '../state/store'
import { Badge, Button, Collapsible, ListRow, Screen, Section, Text, useTheme } from '../ui'
import { LabeledField } from '../ui/Fields'
import { Panel } from '../ui/Panel'

export default function RoutinesScreen() {
  const { tables } = useRecords()
  const router = useRouter()
  const t = useTheme()
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null)
  const header = <Stack.Screen options={{ headerShown: true, title: '루틴', headerStyle: { backgroundColor: t.colors.bgBody }, headerTintColor: t.colors.textPrimary }} />
  if (!tables) return <Screen>{header}<Text>루틴을 여는 중입니다.</Text></Screen>
  const catalog = new Map(tables.exercises.map((exercise) => [exercise.id, exercise]))
  const active = pickActiveRoutine(tables.routines, settingValue<string | null>(tables.settings, 'activeRoutineId', null))
  const blocked = Boolean(pickOpenSession(tables.sessions))
  const routines = active ? [active, ...tables.routines.filter((routine) => routine.id !== active.id)] : tables.routines
  return <Screen>{header}
    {blocked && <Text tone="secondary">진행 중인 운동을 마치면 루틴을 변경할 수 있습니다.</Text>}
    <Button title="새 루틴 만들기" icon="add" variant="secondary" disabled={blocked} onPress={() => router.push('/routine-editor')} />
    <Section title="내 루틴">
      {routines.map((r) => <Panel key={r.id}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space[2] }}>
          <View style={{ flex: 1, minWidth: 0, gap: t.space[2] }}>
            <Text variant="title3" strong>{r.name}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2] }}>
              {r.id === active?.id && <Badge label="사용 중" tone="accent" />}
              <Text tone="secondary" variant="footnote">운동일 {r.days.length}개{r.fallbackDays.length > 0 ? ` / 축소 ${r.fallbackDays.length}개` : ''}</Text>
            </View>
          </View>
          <Button title="편집" accessibilityLabel={`${r.name} 편집`} icon="edit" variant="secondary" disabled={blocked}
            onPress={() => router.push({ pathname: '/routine-editor', params: { id: r.id } })} />
        </View>
        {r.id !== active?.id && <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2] }}>
          <Button title="이 루틴 사용" disabled={blocked} variant="plain" onPress={() => {
            try { saveRoutine(r) } catch { Alert.alert('루틴을 변경하지 못했습니다.') }
          }} />
          {r.id !== BUNDLED_ROUTINE.id && r.id !== GYMBOX_ROUTINE.id && <Button title={`${r.name} 삭제`} icon="trash" iconOnly variant="plain"
            onPress={() => Alert.alert('루틴을 삭제할까요?', r.name, [
            { text: '취소', style: 'cancel' },
            { text: '삭제', style: 'destructive', onPress: () => {
              try { removeRoutine(r.id) } catch (e) { Alert.alert('루틴을 삭제하지 못했습니다.', e instanceof Error ? e.message : undefined) }
            } },
          ])} />}
        </View>}
        {!!r.days.length && <Collapsible title="운동일 미리보기">
          {r.days.map((day, index) => <ListRow key={day.id} title={day.name} description={day.subtitle || undefined}
            value={`${day.exercises.length}종목`} divider={index < r.days.length - 1} />)}
        </Collapsible>}
        {r.id === active?.id && r.program === 'gymbox-v3' && <Collapsible title="이 루틴의 주간 계획">
          <GymboxProgram routine={r} settings={tables.settings} catalog={catalog} disabled={blocked} />
        </Collapsible>}
      </Panel>)}
    </Section>
    <Section><Collapsible title="직접 만든 종목"><Panel>
      {tables.exercises.filter((exercise) => exercise.custom).map((item) => <ListRow key={item.id} title={item.name} onPress={() => setEditingExercise({ ...item })} />)}
      {editingExercise && <>
        <LabeledField label="이름" value={editingExercise.name} onChange={(name) => setEditingExercise({ ...editingExercise, name })} />
        <LabeledField label="짧은 이름" value={editingExercise.shortName} onChange={(shortName) => setEditingExercise({ ...editingExercise, shortName })} />
        <LabeledField label="주로 쓰는 부위" value={editingExercise.catalog?.primary[0] ?? ''}
          onChange={(muscle) => setEditingExercise({ ...editingExercise, catalog: { ...editingExercise.catalog, primary: [muscle] } })} />
        <LabeledField label="자세 요령" value={editingExercise.cueTip} onChange={(cueTip) => setEditingExercise({ ...editingExercise, cueTip })} />
        <Button title="종목 저장" onPress={() => {
          const errors = validateExercise(editingExercise, tables.exercises, editingExercise.id)
          if (errors.length) { Alert.alert('종목을 확인해 주세요.', errors.join('\n')); return }
          try {
            const catalog = editingExercise.catalog
            saveCustomExercise({ ...editingExercise, catalog: catalog && { ...catalog, primary: catalog.primary.map((muscle) => muscle.trim()).filter(Boolean) } })
            setEditingExercise(null)
          } catch { Alert.alert('종목을 저장하지 못했습니다.') }
        }} />
        <Button title="종목 삭제" variant="plain" onPress={() => Alert.alert('종목을 삭제할까요?', editingExercise.name, [
          { text: '취소', style: 'cancel' }, { text: '삭제', style: 'destructive', onPress: () => {
            try { removeCustomExercise(editingExercise.id); setEditingExercise(null) } catch (e) { Alert.alert('종목을 삭제하지 못했습니다.', e instanceof Error ? e.message : undefined) }
          } },
        ])} />
      </>}
    </Panel></Collapsible></Section>
  </Screen>
}
