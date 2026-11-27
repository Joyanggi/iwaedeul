import { Stack, useRouter } from 'expo-router'
import { todayLocal } from '../core/dates'
import { Button, ListRow, Screen, Section, Text } from '../ui'

// VV4 자리표시 — Metro가 src/core를 실제로 묶는다는 증거. VV8이 홈으로 바꾼다.
export default function Index() {
  const router = useRouter()
  return (
    <Screen>
      <Stack.Screen options={{ headerShown: true, title: '이왜들', headerRight: () => <Button title="가져오기" variant="plain" onPress={() => router.push('/import')} /> }} />
      <Text variant="largeTitle" strong>
        이왜들
      </Text>
      <Section>
        <ListRow title="오늘" value={todayLocal()} divider={false} />
      </Section>
    </Screen>
  )
}
