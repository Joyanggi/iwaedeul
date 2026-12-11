import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { Animated, Modal, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import type { RoutineExercise } from '../core/types'
import { Button, Icon, Text, useTheme } from '../ui'
import { MIN_TOUCH } from '../ui/theme'

type RowLayout = { y: number; height: number }
type Drag = { id: string; from: number; to: number; pageY: number; center: number; pointer: number }

export function RoutineOrderSheet({ exercises, label, save, close }: {
  exercises: RoutineExercise[]
  label: (exercise: RoutineExercise) => string
  save: (exercises: RoutineExercise[]) => void
  close: () => void
}) {
  const t = useTheme()
  const [items, setItems] = useState(exercises)
  const [marker, setMarker] = useState<{ from: number; to: number } | null>(null)
  const [overlayY] = useState(() => new Animated.Value(0))
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  const sizes = useRef({ viewport: 0, content: 0, offset: 0 })
  const rows = useRef(new Map<string, RowLayout>())
  const drag = useRef<Drag | null>(null)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => () => { if (timer.current) clearInterval(timer.current) }, [])

  function move(from: number, to: number) {
    if (from === to || to < 0 || to >= items.length) return
    setItems((list) => {
      const reordered = [...list]
      const [item] = reordered.splice(from, 1)
      reordered.splice(to, 0, item)
      return reordered
    })
  }

  function update(pointer: number) {
    const current = drag.current
    if (!current) return
    const row = rows.current.get(current.id)
    if (!row) return
    current.pointer = Math.min(sizes.current.viewport, Math.max(0, pointer))
    overlayY.setValue(current.pointer - row.height / 2)
    const scrollY = current.pointer + sizes.current.offset
    const after = items.findIndex((item) => {
      const slot = rows.current.get(item.exerciseId)
      return slot && scrollY < slot.y + slot.height
    })
    const to = after < 0 ? items.length - 1 : after
    if (current.to !== to) {
      current.to = to
      setMarker({ from: current.from, to })
    }
  }

  function start(id: string, from: number, pageY: number) {
    const row = rows.current.get(id)
    if (!row || drag.current) return
    const center = row.y + row.height / 2 - sizes.current.offset
    drag.current = { id, from, to: from, pageY, center, pointer: center }
    overlayY.setValue(center - row.height / 2)
    setMarker({ from, to: from })
    timer.current = setInterval(() => {
      const current = drag.current
      if (!current) return
      const { viewport, content, offset } = sizes.current
      const edge = t.space[11]
      const step = current.pointer < edge ? -t.space[3] : current.pointer > viewport - edge ? t.space[3] : 0
      const next = Math.max(0, Math.min(content - viewport, offset + step))
      if (next === offset) return
      sizes.current.offset = next
      scroll.current?.scrollTo({ y: next, animated: false })
      update(current.pointer)
    }, 50)
  }

  function finish(commit: boolean) {
    if (timer.current) clearInterval(timer.current)
    timer.current = null
    const current = drag.current
    drag.current = null
    setMarker(null)
    if (current && commit) move(current.from, current.to)
  }

  const lifted = marker ? items[marker.from] : undefined
  return <Modal visible presentationStyle="fullScreen" animationType="slide" onRequestClose={close}>
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.bgBody }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], padding: t.space[4] }}>
        <Button title="순서 변경 취소" icon="close" iconOnly variant="plain" onPress={close} />
        <Text variant="title3" strong accessibilityRole="header" style={{ flex: 1 }}>종목 순서</Text>
        <Button title="완료" variant="plain" onPress={() => save(items)} disabled={marker !== null} />
      </View>
      <Text variant="footnote" tone="secondary" style={{ paddingHorizontal: t.space[5], paddingBottom: t.space[3] }}>
        오른쪽 손잡이를 잡고 끌어 순서를 바꾸세요.
      </Text>
      <View style={{ flex: 1, overflow: 'hidden' }} onLayout={(event) => { sizes.current.viewport = event.nativeEvent.layout.height }}>
        <ScrollView ref={scroll} scrollEnabled={marker === null} scrollEventThrottle={16} canCancelContentTouches={false} disableScrollViewPanResponder
          onScroll={(event) => { sizes.current.offset = Math.max(0, event.nativeEvent.contentOffset.y) }}
          onContentSizeChange={(_width, height) => { sizes.current.content = height }}
          contentContainerStyle={{ paddingHorizontal: t.space[5], paddingBottom: t.space[5] }}>
          {items.map((item, index) => {
            const atTarget = marker?.to === index && marker.from !== index
            return <View key={item.exerciseId}
              onLayout={(event) => {
                const { y, height } = event.nativeEvent.layout
                rows.current.set(item.exerciseId, { y, height })
              }}
              style={{
                flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingHorizontal: t.space[3],
                borderBottomColor: t.colors.border, borderBottomWidth: StyleSheet.hairlineWidth,
                backgroundColor: t.colors.bgCard, opacity: marker?.from === index ? 0.28 : 1,
              }}>
              <Text variant="footnote" tone="secondary" numeric>{index + 1}</Text>
              <Text strong style={{ flex: 1, paddingVertical: t.space[3] }}>{label(item)}</Text>
              <View collapsable={false} accessible accessibilityRole="adjustable" accessibilityLabel={`${label(item)} 순서, ${index + 1}번째`}
                accessibilityActions={[{ name: 'increment', label: '뒤로 이동' }, { name: 'decrement', label: '앞으로 이동' }]}
                onAccessibilityAction={(event) => move(index, index + (event.nativeEvent.actionName === 'increment' ? 1 : -1))}
                onStartShouldSetResponder={() => true}
                onResponderGrant={(event) => start(item.exerciseId, index, event.nativeEvent.pageY)}
                onResponderMove={(event) => {
                  const current = drag.current
                  if (current) update(current.center + event.nativeEvent.pageY - current.pageY)
                }}
                onResponderRelease={(event) => {
                  const current = drag.current
                  if (current) update(current.center + event.nativeEvent.pageY - current.pageY)
                  finish(true)
                }}
                onResponderTerminate={() => finish(false)}
                onResponderTerminationRequest={() => false}
                style={{ width: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' }}>
                <View pointerEvents="none"><Icon name="grip" /></View>
              </View>
              {atTarget && <View pointerEvents="none" style={{
                position: 'absolute', start: 0, end: 0, height: t.space[0.5], backgroundColor: t.colors.accent.fill,
                ...(marker.from < index ? { bottom: 0 } : { top: 0 }),
              }} />}
            </View>
          })}
        </ScrollView>
        {lifted && marker && <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
          style={{
            position: 'absolute', start: t.space[5], end: t.space[5], top: 0,
            transform: [{ translateY: overlayY }], backgroundColor: t.colors.bgCard, borderRadius: t.radius.element,
          }}>
          {/* 다크 accentMuted는 반투명이라(v2.9 3.1) 떠 있는 줄 아래 bgCard를 깔아 밑의 줄이 비치지 않게 한다 */}
          <View style={{
            minHeight: MIN_TOUCH, backgroundColor: t.colors.accentMuted,
            borderRadius: t.radius.element, borderWidth: StyleSheet.hairlineWidth, borderColor: t.colors.accent.fill,
            paddingHorizontal: t.space[3], paddingVertical: t.space[2], flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space[3],
          }}>
            <Text strong tone="accent" style={{ flex: 1 }}>{label(lifted)}</Text>
            <Icon name="grip" color={t.colors.textAccent} />
          </View>
        </Animated.View>}
      </View>
    </SafeAreaView>
  </Modal>
}
