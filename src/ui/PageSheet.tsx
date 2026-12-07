import type { ReactNode } from 'react'
import { Modal, Pressable, ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button } from './Button'
import { Divider } from './Divider'
import { Text } from './Text'
import { useTheme } from './theme'
import { useReduceMotion } from './useReduceMotion'

/** compact: 화면 아래에서 내용 높이만큼만 올라온다(입력란 없는 짧은 선택용) */
export function PageSheet({ title, close, children, footer, compact }: {
  title: string; close: () => void; children: ReactNode; footer?: ReactNode; compact?: boolean
}) {
  const t = useTheme()
  const reduced = useReduceMotion()
  const header = <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], paddingHorizontal: t.space[4], paddingVertical: t.space[2] }}>
    <Button title={`${title} 닫기`} icon="close" iconOnly variant="plain" onPress={close} />
    <Text variant="title3" strong accessibilityRole="header" style={{ flex: 1, minWidth: 0 }}>{title}</Text>
  </View>
  if (compact) return <Modal visible transparent animationType={reduced ? 'none' : 'fade'} onRequestClose={close}>
    <Pressable accessibilityLabel={`${title} 닫기`} onPress={close} style={{ flex: 1, backgroundColor: t.colors.scrim }} />
    <SafeAreaView edges={['bottom', 'left', 'right']} accessibilityViewIsModal
      style={{ backgroundColor: t.colors.bgCard, borderTopLeftRadius: t.radius.container, borderTopRightRadius: t.radius.container }}>
      {header}
      <View style={{ paddingHorizontal: t.space[5], paddingBottom: t.space[4], gap: t.space[4] }}>{children}</View>
      {footer && <View style={{ gap: t.space[2], paddingHorizontal: t.space[5], paddingBottom: t.space[2] }}>{footer}</View>}
    </SafeAreaView>
  </Modal>
  return <Modal visible animationType={reduced ? 'none' : 'slide'} presentationStyle="pageSheet" onRequestClose={close}>
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={{ flex: 1, backgroundColor: t.colors.bgBody }} accessibilityViewIsModal>
      {header}
      <Divider />
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        contentContainerStyle={{ padding: t.space[5], gap: t.space[4] }}>
        {children}
      </ScrollView>
      {footer && <View style={{ gap: t.space[2], paddingHorizontal: t.space[5], paddingTop: t.space[3], paddingBottom: t.space[2], backgroundColor: t.colors.bgBody }}>{footer}</View>}
    </SafeAreaView>
  </Modal>
}
