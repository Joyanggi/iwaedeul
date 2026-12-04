import { FlatList, Modal, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import type { HistoryPoint } from '../core/history'
import { formatWeight } from '../core/weightScale'
import { Button, Divider, Text, useTheme } from '../ui'

export function ExerciseHistorySheet({ name, records, close }: { name: string; records: HistoryPoint[]; close: () => void }) {
  const t = useTheme()
  return <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.bgBody }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], padding: t.space[4] }}>
        <Button title="종목 기록 닫기" icon="close" iconOnly variant="plain" onPress={close} />
        <View style={{ flex: 1 }}>
          <Text variant="title3" strong accessibilityRole="header">{name}</Text>
          <Text variant="footnote" tone="secondary">지난 기록</Text>
        </View>
      </View>
      <Divider />
      <FlatList data={records} keyExtractor={(point) => point.sessionId} contentContainerStyle={{ padding: t.space[5] }}
        ListEmptyComponent={<Text tone="secondary">완료한 기록이 없습니다.</Text>}
        ItemSeparatorComponent={Divider}
        renderItem={({ item, index }) => <View style={{ backgroundColor: t.colors.bgCard, padding: t.space[4], gap: t.space[1] }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: t.space[2] }}>
            <Text strong numeric>{item.date}</Text>
            {index === 0 && <Text variant="caption1" tone="accent" strong>가장 최근</Text>}
          </View>
          <Text tone="secondary" numeric>{item.sets.map((set) => `${formatWeight(set.weight)} × ${set.reps}회`).join(' · ')}</Text>
        </View>} />
    </SafeAreaView>
  </Modal>
}
