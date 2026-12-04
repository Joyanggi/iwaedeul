import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { pickOpenSession } from '../core/readModel'
import { RoutineEditor } from '../routine/RoutineEditor'
import { useRecords } from '../state/store'
import { Screen, Text } from '../ui'

export default function RoutineEditorScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const router = useRouter()
  const { tables } = useRecords()
  const saved = id ? tables?.routines.find((routine) => routine.id === id) : undefined
  if (!tables || (id && !saved)) return <Screen>
    <Stack.Screen options={{ headerShown: true, title: '루틴 편집' }} />
    <Text>{tables ? '루틴을 찾을 수 없습니다.' : '루틴을 여는 중입니다.'}</Text>
  </Screen>
  return <RoutineEditor key={id ?? 'new'} saved={saved} tables={tables}
    disabled={Boolean(pickOpenSession(tables.sessions))} close={() => {
      if (router.canGoBack()) router.back()
      else router.replace('/routines')
    }} />
}
