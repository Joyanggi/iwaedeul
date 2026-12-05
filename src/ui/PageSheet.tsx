import type { ReactNode } from 'react'
import { Modal, ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button } from './Button'
import { Divider } from './Divider'
import { Text } from './Text'
import { useTheme } from './theme'
import { useReduceMotion } from './useReduceMotion'

export function PageSheet({ title, close, children, footer }: {
  title: string; close: () => void; children: ReactNode; footer?: ReactNode
}) {
  const t = useTheme()
  const reduced = useReduceMotion()
  return <Modal visible animationType={reduced ? 'none' : 'slide'} presentationStyle="pageSheet" onRequestClose={close}>
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={{ flex: 1, backgroundColor: t.colors.bgBody }} accessibilityViewIsModal>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], paddingHorizontal: t.space[4], paddingVertical: t.space[2] }}>
        <Button title={`${title} 닫기`} icon="close" iconOnly variant="plain" onPress={close} />
        <Text variant="title3" strong accessibilityRole="header" style={{ flex: 1, minWidth: 0 }}>{title}</Text>
      </View>
      <Divider />
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        contentContainerStyle={{ padding: t.space[5], gap: t.space[4] }}>
        {children}
      </ScrollView>
      {footer && <View style={{ gap: t.space[2], paddingHorizontal: t.space[5], paddingVertical: t.space[2], backgroundColor: t.colors.bgCard }}>{footer}</View>}
    </SafeAreaView>
  </Modal>
}
