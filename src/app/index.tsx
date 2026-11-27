import { Text, View } from 'react-native'
import { todayLocal } from '../core/dates'

// VV4 자리표시 — Metro가 src/core를 실제로 묶는다는 증거. VV8이 홈으로 바꾼다.
export default function Index() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: 28, fontWeight: '600' }}>이왜들</Text>
      <Text>{todayLocal()}</Text>
    </View>
  )
}
