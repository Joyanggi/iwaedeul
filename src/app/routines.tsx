import { Stack, useRouter } from 'expo-router'
import { Alert, View } from 'react-native'
import { GYMBOX_ROUTINE } from '../core/gymbox'
import { pickActiveRoutine, pickOpenSession, settingValue } from '../core/readModel'
import { BUNDLED_ROUTINE } from '../core/seed'
import { GymboxProgram } from '../routine/GymboxProgram'
import { removeRoutine, saveRoutine, useRecords } from '../state/store'
import { Badge, Button, Collapsible, ListRow, Screen, Section, Text, useTheme } from '../ui'
import { Panel } from '../ui/Panel'

export default function RoutinesScreen() {
  const { tables } = useRecords()
  const router = useRouter()
  const t = useTheme()
  const header = <Stack.Screen options={{ headerShown: true, title: '루틴', headerStyle: { backgroundColor: t.colors.bgBody }, headerTintColor: t.colors.textPrimary }} />
  if (!tables) return <Screen>{header}<Text>루틴을 여는 중입니다.</Text></Screen>
  const catalog = new Map(tables.exercises.map((exercise) => [exercise.id, exercise]))
  const active = pickActiveRoutine(tables.routines, settingValue<string | null>(tables.settings, 'activeRoutineId', null))
  const blocked = Boolean(pickOpenSession(tables.sessions))
  const routines = active ? [active, ...tables.routines.filter((routine) => routine.id !== active.id)] : tables.routines
  return <Screen>{header}
    <Text tone="secondary">{blocked ? '진행 중인 운동을 마치거나 버리면 루틴을 바꿀 수 있어요.' : '바꿀 루틴에서 "이 루틴으로 바꾸기"를 누르세요.'}</Text>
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
          <Button title="이 루틴으로 바꾸기" icon="swap" disabled={blocked} variant="secondary" onPress={() => {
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
  </Screen>
}
