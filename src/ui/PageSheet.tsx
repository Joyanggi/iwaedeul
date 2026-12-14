import type { ReactNode } from 'react'
import { Modal, Pressable, ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { IconButton } from './IconButton'
import { Divider } from './Divider'
import { Text } from './Text'
import { SurfaceContext, useTheme } from './theme'
import { useReduceMotion } from './useReduceMotion'

/** compact: 화면 아래에서 내용 높이만큼만 올라온다(입력란 없는 짧은 선택용) */
export function PageSheet({ title, close, children, footer, compact }: {
  title: string; close: () => void; children: ReactNode; footer?: ReactNode; compact?: boolean
}) {
  const t = useTheme()
  const reduced = useReduceMotion()
  const header = <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], paddingHorizontal: t.space[4], paddingVertical: t.space[2] }}>
    <IconButton title={`${title} 닫기`} icon="close" onPress={close} />
    <Text variant="title3" accessibilityRole="header" style={{ flex: 1, minWidth: 0 }}>{title}</Text>
  </View>
  // 시트는 새 면이다 — 부른 자리(hero 카드 등)의 면 문맥을 끊는다
  if (compact) return <Modal visible transparent animationType={reduced ? 'none' : 'fade'} onRequestClose={close}><SurfaceContext.Provider value="neutral">
    <Pressable accessibilityLabel={`${title} 닫기`} onPress={close} style={{ flex: 1, backgroundColor: t.colors.scrim }} />
    <SafeAreaView edges={['bottom', 'left', 'right']} accessibilityViewIsModal
      style={{ backgroundColor: t.colors.bgCard, borderTopLeftRadius: t.radius.card, borderTopRightRadius: t.radius.card }}>
      {header}
      <View style={{ paddingHorizontal: t.space[5], paddingBottom: t.space[4], gap: t.space[4] }}>{children}</View>
      {footer && <View style={{ gap: t.space[2], paddingHorizontal: t.space[5], paddingBottom: t.space[2] }}>{footer}</View>}
    </SafeAreaView>
  </SurfaceContext.Provider></Modal>
  return <Modal visible animationType={reduced ? 'none' : 'slide'} presentationStyle="pageSheet" onRequestClose={close}><SurfaceContext.Provider value="body">
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={{ flex: 1, backgroundColor: t.colors.bgBody }} accessibilityViewIsModal>
      {header}
      <Divider />
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        contentContainerStyle={{ padding: t.space[5], gap: t.space[4] }}>
        {children}
      </ScrollView>
      {footer && <View style={{ gap: t.space[2], paddingHorizontal: t.space[5], paddingTop: t.space[3], paddingBottom: t.space[2], backgroundColor: t.colors.bgBody }}>{footer}</View>}
    </SafeAreaView>
  </SurfaceContext.Provider></Modal>
}
