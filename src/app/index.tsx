import { todayLocal } from '../core/dates'
import { ListRow, Screen, Section, Text } from '../ui'

// VV4 자리표시 — Metro가 src/core를 실제로 묶는다는 증거. VV8이 홈으로 바꾼다.
export default function Index() {
  return (
    <Screen>
      <Text variant="largeTitle" strong>
        이왜들
      </Text>
      <Section>
        <ListRow title="오늘" value={todayLocal()} divider={false} />
      </Section>
    </Screen>
  )
}
