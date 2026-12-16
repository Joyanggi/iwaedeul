import { useEffect, useState, type ReactNode } from 'react'
import { Animated, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { IconButton } from './IconButton'
import { Divider } from './Divider'
import { Text } from './Text'
import { SurfaceContext, useTheme } from './theme'
import { useReduceMotion } from './useReduceMotion'
import { EASE_OUT } from './motion'
import { motion } from './tokens'

/**
 * compact: 화면 아래에서 내용 높이만큼만 올라온다(입력란 없는 짧은 선택용).
 * footer를 함수로 주면 닫기 동작(dismiss — 판이 내려간 뒤 close)을 받는다. 그냥 close를 부르면 애니메이션 없이 닫힌다
 */
export function PageSheet({ title, close, children, footer, compact }: {
  title: string; close: () => void; children: ReactNode; footer?: ReactNode | ((dismiss: () => void) => ReactNode); compact?: boolean
}) {
  const t = useTheme()
  const reduced = useReduceMotion()
  const { height } = useWindowDimensions()
  // compact: 가림막은 서서히, 판은 아래에서 올라오고 닫을 때 다시 아래로 내려간다(애슬로직 시트, 사람 결정 2026-12-16)
  const [offset] = useState(() => new Animated.Value(reduced ? 0 : height))
  const [shade] = useState(() => new Animated.Value(reduced ? 1 : 0))
  useEffect(() => {
    if (!compact || reduced) return
    Animated.parallel([
      Animated.timing(offset, { toValue: 0, duration: motion.slide.duration, easing: EASE_OUT, useNativeDriver: true }),
      Animated.timing(shade, { toValue: 1, duration: motion.slide.duration, useNativeDriver: true }),
    ]).start()
  }, [compact, reduced, offset, shade])
  const dismiss = () => {
    if (!compact || reduced) { close(); return }
    Animated.parallel([
      Animated.timing(offset, { toValue: height, duration: motion.slide.duration, easing: EASE_OUT, useNativeDriver: true }),
      Animated.timing(shade, { toValue: 0, duration: motion.slide.duration, useNativeDriver: true }),
    ]).start(() => close())
  }
  const foot = typeof footer === 'function' ? footer(dismiss) : footer
  const header = <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], paddingHorizontal: t.space[4], paddingVertical: t.space[2] }}>
    <IconButton title={`${title} 닫기`} icon="close" onPress={dismiss} />
    <Text variant="title3" accessibilityRole="header" style={{ flex: 1, minWidth: 0 }}>{title}</Text>
  </View>
  // 시트는 새 면이다 — 부른 자리(hero 카드 등)의 면 문맥을 끊는다
  // 가림막은 화면 전체(판 뒤까지) — 판 위에서 끝나면 둥근 모서리 뒤로 어둡지 않은 화면이 비쳐 보였다(사람 지적 2026-12-16)
  if (compact) return <Modal visible transparent animationType="none" onRequestClose={dismiss}><SurfaceContext.Provider value="neutral">
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: t.colors.scrim, opacity: shade }]}>
      <Pressable accessibilityLabel={`${title} 닫기`} onPress={dismiss} style={{ flex: 1 }} />
    </Animated.View>
    <View pointerEvents="box-none" style={{ flex: 1, justifyContent: 'flex-end' }}>
    <Animated.View style={{ transform: [{ translateY: offset }] }}><SafeAreaView edges={['bottom', 'left', 'right']} accessibilityViewIsModal
      style={{ backgroundColor: t.colors.bgCard, borderTopLeftRadius: t.radius.card, borderTopRightRadius: t.radius.card }}>
      {header}
      {/* 글자 최대·긴 본문에서도 footer 버튼이 화면 밖으로 밀리지 않게 본문만 최대 높이 안에서 스크롤한다(PLAN v2.9 23.6) */}
      <ScrollView style={{ maxHeight: height * 0.6, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: t.space[5], paddingBottom: t.space[4], gap: t.space[4] }}>{children}</ScrollView>
      {foot && <View style={{ gap: t.space[2], paddingHorizontal: t.space[5], paddingBottom: t.space[2] }}>{foot}</View>}
    </SafeAreaView></Animated.View>
    </View>
  </SurfaceContext.Provider></Modal>
  return <Modal visible animationType={reduced ? 'none' : 'slide'} presentationStyle="pageSheet" onRequestClose={close}><SurfaceContext.Provider value="body">
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={{ flex: 1, backgroundColor: t.colors.bgBody }} accessibilityViewIsModal>
      {header}
      <Divider />
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        contentContainerStyle={{ padding: t.space[5], gap: t.space[4] }}>
        {children}
      </ScrollView>
      {foot && <View style={{ gap: t.space[2], paddingHorizontal: t.space[5], paddingTop: t.space[3], paddingBottom: t.space[2], backgroundColor: t.colors.bgBody }}>{foot}</View>}
    </SafeAreaView>
  </SurfaceContext.Provider></Modal>
}
