import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Animated, Keyboard, KeyboardAvoidingView, Modal, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, useWindowDimensions, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { IconButton } from './IconButton'
import { Text } from './Text'
import { SubSectionContext, SurfaceContext, useTheme } from './theme'
import { useReduceMotion } from './useReduceMotion'
import { SHEET_IN, SHEET_OUT } from './motion'
import { motion } from './tokens'

/**
 * compact: 화면 아래에서 내용 높이만큼만 올라온다(짧은 선택·입력란 한두 개 — 키보드가 뜨면 판이 그 위로 밀려 올라간다).
 * footer를 함수로 주면 닫기 동작(dismiss — 판이 내려간 뒤 close)을 받는다. 그냥 close를 부르면 애니메이션 없이 닫힌다
 */
export function PageSheet({ title, close, children, footer, compact, keyboardScroll }: {
  title: string; close: () => void; children: ReactNode; footer?: ReactNode | ((dismiss: () => void) => ReactNode); compact?: boolean
  /** 위·아래에 입력 묶음이 있는 긴 시트. 키보드 위에 footer를 두고 초점이 있는 쪽으로 이동한다. */
  keyboardScroll?: 'start' | 'end'
}) {
  const t = useTheme()
  const reduced = useReduceMotion()
  const { height } = useWindowDimensions()
  // compact: 가림막은 서서히, 판은 제 높이만큼 아래에서 올라오고 닫을 때 다시 제 높이만큼 내려간다(애슬로직 시트, 사람 결정 2026-12-16).
  // 화면 높이만큼 움직이면 보이는 구간이 앞의 몇십 ms에 끝나 '사라지듯' 닫혔다 — 그래서 판 높이를 재고 나서 시작한다
  const [offset] = useState(() => new Animated.Value(reduced ? 0 : height))
  const [shade] = useState(() => new Animated.Value(reduced ? 1 : 0))
  const [sheetHeight, setSheetHeight] = useState(0)
  // 키보드가 뜨면 판이 그만큼 올라간다 — 본문 최대 높이도 남은 높이에서 잡아야 작은 화면에서 머리(✕)가 위로 밀려 나가지 않는다(리뷰)
  const [keyboard, setKeyboard] = useState(0)
  const scroll = useRef<ScrollViewInstance>(null)
  const fitKeyboard = compact || !!keyboardScroll
  useEffect(() => {
    if (!fitKeyboard) return
    const show = Keyboard.addListener('keyboardWillShow', (e) => setKeyboard(e.endCoordinates.height))
    const hide = Keyboard.addListener('keyboardWillHide', () => setKeyboard(0))
    return () => { show.remove(); hide.remove() }
  }, [fitKeyboard])
  const reveal = () => {
    if (!keyboard || !keyboardScroll) return
    if (keyboardScroll === 'end') scroll.current?.scrollToEnd({ animated: !reduced })
    else scroll.current?.scrollTo({ y: 0, animated: !reduced })
  }
  // 같은 키보드에서 다른 묶음으로 옮기면 높이가 바뀌지 않아 onLayout이 오지 않는다.
  useEffect(reveal, [keyboard, keyboardScroll, reduced])
  const open = (h: number) => {
    setSheetHeight(h)
    // 내용이 바뀌어 높이만 달라진 것(원판 켜기 등) — 닫힐 거리만 고친다
    if (sheetHeight > 0 || reduced) return
    offset.setValue(h)
    Animated.parallel([
      Animated.timing(offset, { toValue: 0, duration: motion.sheet.open, easing: SHEET_IN, useNativeDriver: true }),
      Animated.timing(shade, { toValue: 1, duration: motion.sheet.open, useNativeDriver: true }),
    ]).start()
  }
  // 내려가는 동안(300ms) 다시 누르면 [적용]이 두 번 돌고 close도 두 번 불렸다(리뷰) — 첫 번만 받고 입력을 막는다
  const [closing, setClosing] = useState(false)
  const dismiss = () => {
    if (closing) return
    if (!compact || reduced) { close(); return }
    setClosing(true)
    Animated.parallel([
      Animated.timing(offset, { toValue: sheetHeight || height, duration: motion.sheet.close, easing: SHEET_OUT, useNativeDriver: true }),
      Animated.timing(shade, { toValue: 0, duration: motion.sheet.close, useNativeDriver: true }),
    ]).start(({ finished }) => { if (finished) close() })
  }
  const foot = typeof footer === 'function' ? footer(dismiss) : footer
  // 머리: 큰 제목 왼쪽 + 닫기 ✕ 회색 원 오른쪽, 아래 구분선 없음(iOS 기본 시트 머리를 걷어냄, #162 사람 결정 2026-12-17)
  const header = <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], paddingStart: t.space[5], paddingEnd: t.space[4], paddingTop: t.space[4], paddingBottom: t.space[2] }}>
    <Text variant="title1" accessibilityRole="header" style={{ flex: 1, minWidth: 0 }}>{title}</Text>
    <IconButton muted title={`${title} 닫기`} icon="close" onPress={dismiss} />
  </View>
  // 시트는 새 면이다 — 부른 자리(hero 카드 등)의 면 문맥을 끊는다
  // 가림막은 화면 전체(판 뒤까지) — 판 위에서 끝나면 둥근 모서리 뒤로 어둡지 않은 화면이 비쳐 보였다(사람 지적 2026-12-16)
  if (compact) return <Modal visible transparent animationType="none" onRequestClose={dismiss}><SubSectionContext.Provider value><SurfaceContext.Provider value="body"><View pointerEvents={closing ? 'none' : 'auto'} style={{ flex: 1 }}>
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: t.colors.scrim, opacity: shade }]}>
      <Pressable accessibilityLabel={`${title} 닫기`} onPress={dismiss} style={{ flex: 1 }} />
    </Animated.View>
    <KeyboardAvoidingView behavior="padding" pointerEvents="box-none" style={{ flex: 1, justifyContent: 'flex-end' }}>
    <Animated.View onLayout={(e) => open(e.nativeEvent.layout.height)} style={{ transform: [{ translateY: offset }] }}><SafeAreaView edges={['bottom', 'left', 'right']} accessibilityViewIsModal
      style={{ backgroundColor: t.colors.bgBody, borderTopLeftRadius: t.radius.card, borderTopRightRadius: t.radius.card }}>
      {header}
      {/* 글자 최대·긴 본문에서도 footer 버튼이 화면 밖으로 밀리지 않게 본문만 최대 높이 안에서 스크롤한다(PLAN v2.9 23.6) */}
      <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: keyboard ? (height - keyboard) * 0.5 : height * 0.6, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: t.space[5], paddingBottom: t.space[4], gap: t.space[4] }}>{children}</ScrollView>
      {foot && <View style={{ gap: t.space[2], paddingHorizontal: t.space[5], paddingBottom: t.space[2] }}>{foot}</View>}
    </SafeAreaView></Animated.View>
    </KeyboardAvoidingView>
  </View></SurfaceContext.Provider></SubSectionContext.Provider></Modal>
  return <Modal visible animationType={reduced ? 'none' : 'slide'} presentationStyle="pageSheet" onRequestClose={close}><SubSectionContext.Provider value><SurfaceContext.Provider value="body">
    <SafeAreaView edges={keyboardScroll && keyboard ? ['top', 'left', 'right'] : ['top', 'bottom', 'left', 'right']} style={{ flex: 1, paddingBottom: keyboardScroll ? keyboard : 0, backgroundColor: t.colors.bgBody }} accessibilityViewIsModal>
      {header}
      <ScrollView ref={scroll} automaticallyAdjustKeyboardInsets={!keyboardScroll} keyboardShouldPersistTaps="handled" keyboardDismissMode={keyboardScroll ? 'none' : 'on-drag'}
        onLayout={keyboardScroll ? reveal : undefined} onContentSizeChange={keyboardScroll ? reveal : undefined}
        contentContainerStyle={{ padding: t.space[5], gap: t.space[4] }}>
        {children}
      </ScrollView>
      {foot && <View style={{ gap: t.space[2], paddingHorizontal: t.space[5], paddingTop: t.space[3], paddingBottom: t.space[2], backgroundColor: t.colors.bgBody }}>{foot}</View>}
    </SafeAreaView>
  </SurfaceContext.Provider></SubSectionContext.Provider></Modal>
}
