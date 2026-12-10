import { Stack, useRouter } from 'expo-router'
import { Alert, View } from 'react-native'
import { deletableRoutineIds, pickActiveRoutine, pickOpenSession, settingValue } from '../core/readModel'
import { dayTitle, isWeeklyRoutine, weekNumbers } from '../core/weekly'
import { removeRoutine, saveRoutine, useRecords } from '../state/store'
import { Badge, Button, Collapsible, Divider, ListRow, Screen, Section, SwipeToDelete, Text, useTheme } from '../ui'
import { Panel } from '../ui/Panel'

export default function RoutinesScreen() {
  const { tables } = useRecords()
  const router = useRouter()
  const t = useTheme()
  const header = <Stack.Screen options={{ headerShown: true, title: '루틴',
    // iOS 26의 화면 어디서나 밀어 뒤로 가기가 카드 밀기(삭제)를 가로채므로 가장자리 밀기만 남긴다(운동 화면과 같다)
    fullScreenGestureEnabled: false, headerStyle: { backgroundColor: t.colors.bgBody }, headerTintColor: t.colors.textPrimary }} />
  if (!tables) return <Screen>{header}<Text>루틴을 여는 중입니다.</Text></Screen>
  const active = pickActiveRoutine(tables.routines, settingValue<string | null>(tables.settings, 'activeRoutineId', null))
  const blocked = Boolean(pickOpenSession(tables.sessions))
  const routines = active ? [active, ...tables.routines.filter((routine) => routine.id !== active.id)] : tables.routines
  const deletable = deletableRoutineIds(tables.routines, tables.sessions, active?.id)
  const used = new Set(tables.sessions.map((session) => session.routineId))
  return <Screen>{header}
    <Text tone="secondary">{blocked ? '진행 중인 운동을 마치거나 버리면 루틴을 바꿀 수 있어요.' : '바꿀 루틴 오른쪽의 화살표 버튼을 누르면 그 루틴으로 바꿔요. 사용 중이 아니고 운동 기록이 없는 루틴은 오른쪽으로 밀어 삭제할 수 있어요.'}</Text>
    <Button title="기본 플랜에서 고르기" icon="routine" disabled={blocked} onPress={() => router.push({ pathname: '/plans', params: { start: 'browse' } })} />
    <Button title="새 루틴 만들기" icon="add" variant="secondary" disabled={blocked} onPress={() => router.push('/routine-editor')} />
    <Button title="텍스트로 가져오기" icon="paste" variant="secondary" disabled={blocked} onPress={() => router.push('/routine-import')} />
    <Section title="내 루틴">
      {routines.map((r, index) => <SwipeToDelete key={r.id} flat iconAlign="top" enabled={deletable.has(r.id)} label={`${r.name} 삭제`}
        onDelete={() => Alert.alert('루틴을 삭제할까요?', r.name, [
          { text: '취소', style: 'cancel' },
          { text: '삭제', style: 'destructive', onPress: () => {
            try { removeRoutine(r.id) } catch (e) { Alert.alert('루틴을 삭제하지 못했습니다.', e instanceof Error ? e.message : undefined) }
          } },
        ])}>
        {/* 밀리는 앞면이 비치지 않게 Section 면과 같은 색을 직접 깐다 */}
        <Panel style={{ padding: 0, gap: 0, backgroundColor: t.colors.bgCard }}>
          <Collapsible title={r.name}
            description={<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2] }}>
              {r.id === active?.id && <Badge label="사용 중" tone="accent" />}
              <Text tone="secondary" variant="footnote">{isWeeklyRoutine(r) ? `${weekNumbers(r).length}주 · 주 ${r.weeklySessions ?? r.days.length}일` : `운동일 ${r.days.length}개${r.fallbackDays.length > 0 ? ` / 축소 ${r.fallbackDays.length}개` : ''}`}{used.has(r.id) ? ' · 기록 있음' : ''}</Text>
            </View>}
            action={<>
              {r.id !== active?.id && <Button title={`${r.name}(으)로 바꾸기`} icon="swap" iconOnly variant="secondary" disabled={blocked} onPress={() => {
                try { saveRoutine(r) } catch { Alert.alert('루틴을 변경하지 못했습니다.') }
              }} />}
              <Button title={`${r.name} 편집`} icon="edit" iconOnly variant="secondary" disabled={blocked}
                onPress={() => router.push({ pathname: '/routine-editor', params: { id: r.id } })} />
            </>}>
            {r.days.length === 0 ? <Text tone="secondary" style={{ padding: t.space[4] }}>운동일이 없어요.</Text>
              : r.days.map((day, dayIndex) => <ListRow key={day.id} title={dayTitle(day)} description={day.subtitle || undefined}
                value={`${day.exercises.length}종목 · ${day.exercises.reduce((total, line) => total + (line.cardio ? 0 : line.sets), 0)}세트`} divider={dayIndex < r.days.length - 1} />)}
          </Collapsible>
          {index < routines.length - 1 && <Divider />}
        </Panel>
      </SwipeToDelete>)}
    </Section>
  </Screen>
}
