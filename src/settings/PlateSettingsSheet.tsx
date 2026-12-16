import { useEffect, useState } from 'react'
import { Animated, LayoutAnimation, Pressable, View } from 'react-native'
import { BAR_OPTIONS_KG, PLATES_KG, type PlateSetup } from '../core/plates'
import { PageSheet, Text, useTheme } from '../ui'
import { EASE_OUT } from '../ui/motion'
import { motion } from '../ui/tokens'
import { useReduceMotion } from '../ui/useReduceMotion'

// 원판 색은 레벨 바벨과 같은 국제(엘리코) 색 — levelBarbell.plates가 PLATES_KG 순(25·20·15·10·5·2.5·1.25, 1.25는 크롬 회색)
// 앞모습 지름(pt): 10~25는 같은 지름(범퍼), 작은 판일수록 작다
const FACE = [52, 52, 52, 52, 40, 32, 26]
// 옆모습(바벨 미리보기): 높이·두께
const SIDE_TALL = [84, 84, 84, 84, 54, 40, 30]
const SIDE_THICK = [11, 10, 9, 8, 6, 5, 4]
// 봉 굵기·길이 비율 — 무거운 봉일수록 굵고 길다(올림픽 20 · 여성용 15 · 짧은 봉 10)
const BAR_THICK: Record<number, number> = { 20: 8, 15: 6, 10: 4 }
const BAR_SPAN: Record<number, number> = { 20: 1, 15: 0.88, 10: 0.72 }
const PREVIEW_HEIGHT = 96
const PREVIEW_COLLAR = 6
const PREVIEW_SLEEVE = 70

/** 원판 설정(사람 결정 2026-12-16): 아래 시트 · 봉 그림 셋 · 원판 앞모습 일곱(색 = 있음, 회색 = 없음) · 맨 아래 고른 봉에 고른 원판이 꽂힌 바벨 */
export function PlateSettingsSheet({ setup, setBar, setPlates, close }: {
  setup: PlateSetup; setBar: (kg: number) => void; setPlates: (plates: number[]) => void; close: () => void
}) {
  const t = useTheme()
  const reduced = useReduceMotion()
  // 원판을 넣고 빼면 바깥 판들이 자리를 옮긴다 — 그 이동을 부드럽게
  const animate = () => { if (!reduced) LayoutAnimation.configureNext(LayoutAnimation.create(motion.slide.duration, 'easeInEaseOut', 'opacity')) }
  return <PageSheet compact title="원판 설정" close={close}>
    <View style={{ gap: t.space[2] }}>
      <Text variant="footnote" tone="secondary" strong>봉 무게</Text>
      <View style={{ flexDirection: 'row', gap: t.space[2] }}>
        {BAR_OPTIONS_KG.map((kg) => {
          const selected = setup.bar === kg
          return <Pressable key={kg} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={`봉 ${kg} kg`}
            onPress={() => { animate(); setBar(kg) }}
            style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: t.space[2], paddingVertical: t.space[3], borderRadius: t.radius.tile, borderWidth: 2,
              borderColor: selected ? t.colors.accent.fill : 'transparent', backgroundColor: pressed ? t.colors.fillNeutral : selected ? t.colors.accentMuted : t.colors.bgSurface })}>
            <View style={{ height: BAR_THICK[20] + t.space[2], width: '80%', justifyContent: 'center', alignItems: 'center' }}>
              <View style={{ width: `${BAR_SPAN[kg] * 100}%`, height: BAR_THICK[kg], borderRadius: BAR_THICK[kg] / 2, backgroundColor: t.colors.levelBarbell.bar }} />
            </View>
            <Text variant="subhead" strong numeric tone={selected ? 'accent' : 'primary'}>{kg} kg</Text>
          </Pressable>
        })}
      </View>
    </View>
    <View style={{ gap: t.space[2] }}>
      <Text variant="footnote" tone="secondary" strong>헬스장에 있는 원판</Text>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        {PLATES_KG.map((kg, kind) => {
          const has = setup.plates.includes(kg)
          // 마지막 하나는 못 끈다 — 다 끄면 계산할 원판이 없다
          const only = has && setup.plates.length === 1
          const face = has ? t.colors.levelBarbell.plates[kind] : t.colors.fillNeutral
          return <Pressable key={kg} accessibilityRole="button" accessibilityState={{ selected: has, disabled: only }} accessibilityLabel={`${kg} kg 원판 ${has ? '있음' : '없음'}`}
            onPress={() => { if (only) return; animate(); setPlates(has ? setup.plates.filter((p) => p !== kg) : PLATES_KG.filter((p) => p === kg || setup.plates.includes(p))) }}
            hitSlop={t.space[1]} style={({ pressed }) => ({ alignItems: 'center', gap: t.space[1], opacity: pressed ? 0.7 : 1 })}>
            <View style={{ width: FACE[kind], height: FACE[kind], borderRadius: FACE[kind] / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: face,
              borderWidth: has && kg === 5 ? 1 : 0, borderColor: t.colors.levelBarbell.plateEdge }}>
              {/* 가운데 구멍 */}
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: t.colors.bgCard }} />
            </View>
            <Text variant="caption" strong numeric tone={has ? 'primary' : 'secondary'}>{kg}</Text>
          </Pressable>
        })}
      </View>
    </View>
    <BarbellPreview bar={setup.bar} plates={setup.plates} />
  </PageSheet>
}

/** 고른 봉에 고른 원판을 한쪽에 한 장씩(큰 판 안쪽) 꽂은 옆모습. 새로 고른 판은 봉 끝에서 미끄러져 들어온다 */
function BarbellPreview({ bar, plates }: { bar: number; plates: number[] }) {
  const t = useTheme()
  const [width, setWidth] = useState(0)
  const span = width * BAR_SPAN[bar]
  const left = (width - span) / 2
  const thick = BAR_THICK[bar]
  const sleeve = Math.min(PREVIEW_SLEEVE, span / 3)
  const kinds = plates.map((kg) => PLATES_KG.indexOf(kg))
  // 멈춤쇠에서 바깥으로 쌓는 자리 — 봉 끝을 넘으면 판을 얇게 줄인다
  const total = kinds.reduce((sum, k) => sum + SIDE_THICK[k] + 1, 0)
  const squeeze = Math.min(1, (sleeve - 4) / Math.max(1, total))
  const slots = kinds.map((k, i) => ({ kind: k, w: SIDE_THICK[k] * squeeze,
    from: kinds.slice(0, i).reduce((sum, before) => sum + (SIDE_THICK[before] + 1) * squeeze, 0) }))
  const innerLeft = left + sleeve
  const innerRight = left + span - sleeve - PREVIEW_COLLAR
  return <View accessible accessibilityLabel={`봉 ${bar} kg에 원판 ${plates.join(', ')} kg`} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    style={{ height: PREVIEW_HEIGHT, borderRadius: t.radius.tile, backgroundColor: t.colors.bgSurface, overflow: 'hidden' }}>
    {width > 0 && <>
      <View style={{ position: 'absolute', left, width: span, top: (PREVIEW_HEIGHT - thick) / 2, height: thick, borderRadius: thick / 2, backgroundColor: t.colors.levelBarbell.bar }} />
      {[innerLeft, innerRight].map((x) => <View key={x} style={{ position: 'absolute', left: x, top: (PREVIEW_HEIGHT - 22) / 2, width: PREVIEW_COLLAR, height: 22, borderRadius: 2, backgroundColor: t.colors.levelBarbell.bar }} />)}
      {slots.map((slot) => [false, true].map((right) => <SidePlate key={`${PLATES_KG[slot.kind]}${right}`} kind={slot.kind} width={slot.w}
        x={right ? innerRight + PREVIEW_COLLAR + slot.from : innerLeft - slot.from - slot.w} enterFrom={right ? width : -width} />))}
    </>}
  </View>
}

function SidePlate({ kind, width, x, enterFrom }: { kind: number; width: number; x: number; enterFrom: number }) {
  const t = useTheme()
  const reduced = useReduceMotion()
  // 처음 그릴 때 봉 끝 바깥에서 제자리로 미끄러져 꽂힌다
  const [slide] = useState(() => new Animated.Value(reduced ? 0 : 1))
  useEffect(() => {
    Animated.timing(slide, { toValue: 0, duration: motion.slide.duration, easing: EASE_OUT, useNativeDriver: true }).start()
  }, [slide])
  return <Animated.View style={{ position: 'absolute', left: x, width, top: (PREVIEW_HEIGHT - SIDE_TALL[kind]) / 2, height: SIDE_TALL[kind], borderRadius: 2,
    backgroundColor: t.colors.levelBarbell.plates[kind], borderWidth: PLATES_KG[kind] === 5 ? 1 : 0, borderColor: t.colors.levelBarbell.plateEdge,
    opacity: slide.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
    transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [0, enterFrom / 3] }) }] }} />
}
