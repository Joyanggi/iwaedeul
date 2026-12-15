import type { ReactNode } from 'react'
import { Animated, View } from 'react-native'
import { BARBELL_KG, barbellScene, LEVEL_STEP } from '../core/level'
import { useTheme } from '../ui'

// 7칸 점 크기(pt)
const DOT_WIDTH = 14
const DOT_HEIGHT = 7

type Progress = Animated.AnimatedInterpolation<number>

type Art = { level: number; rise?: Progress }

/**
 * 내 레벨 그림(DS10) — 바벨 하나(#162 4차 사람 결정: 웨이트 스택·케틀벨·고르는 화면을 지우고 바벨로 통일). 그림 파일 없이 View로 그린다.
 * rise(0→1)를 주면 레벨이 막 오른 장면(0은 앞 레벨, 1은 지금). 보이스오버는 감싸는 쪽 이름으로 읽는다
 */
export function LevelArt(props: Art) {
  return <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
    <BarbellArt {...props} />
  </View>
}

/** 그림을 transform scale로 줄여 그 크기만큼만 자리를 차지하게 한다 */
function Fit({ width, height, scale, children }: { width: number; height: number; scale: number; children: ReactNode }) {
  return <View style={{ width: width * scale, height: height * scale }}>
    <View style={{ position: 'absolute', left: width * (scale - 1) / 2, top: height * (scale - 1) / 2, width, height, transform: [{ scale }] }}>{children}</View>
  </View>
}

// ── 바벨 모양 값 — 시안에서 잰 값. 봉 150 × 큰 판 70을 PLAN 틀 132pt 폭에 맞춰 0.88배로 줄여 그린다(⑪b 결정 6)
const BAR_LENGTH = 150
const BAR = 6
const BAR_BOX = 70
const COLLAR = 5
const COLLAR_HEIGHT = 16
// 봉 끝에서 안쪽 멈춤쇠까지 — 원판이 끼워지는 길이
const SLEEVE = 38
const SLEEVE_END = 2
const PLATE_GAP = 1
// BARBELL_KG 순(25·20·15·10·5·2.5·1.25): 두께·높이. 10~25는 같은 지름(범퍼 원판), 작은 판일수록 낮다
const PLATE_THICK = [5, 4, 4, 4, 3, 2, 2]
const PLATE_TALL = [70, 70, 70, 70, 42, 32, 24]
const BARBELL_SCALE = 132 / BAR_LENGTH
const WHITE_PLATE = BARBELL_KG.indexOf(5)

const kindOf = (kg: number) => BARBELL_KG.indexOf(kg as typeof BARBELL_KG[number])
const thickness = (plates: readonly number[]) => plates.reduce((sum, kg) => sum + PLATE_THICK[kindOf(kg)] + PLATE_GAP, 0)

/**
 * 한쪽 원판의 자리(멈춤쇠에서 바깥으로). 봉이 차는 레벨(25kg 8장)은 끼울 길이에 맞춰 판을 얇게 줄인다.
 * total은 줄이는 기준 두께 — 오름 장면은 앞뒤 중 두꺼운 쪽 하나로 맞춰 남는 판이 움직이지 않는다
 */
function plateSlots(plates: readonly number[], total = thickness(plates)) {
  const kinds = plates.map(kindOf)
  const squeeze = Math.min(1, (SLEEVE - SLEEVE_END) / total)
  let at = 0
  return kinds.map((k) => {
    const slot = { kind: k, from: at, width: PLATE_THICK[k] * squeeze }
    at += (PLATE_THICK[k] + PLATE_GAP) * squeeze
    return slot
  })
}

/**
 * 바벨(DS10): 빈 봉에서 레벨마다 한쪽 1.25kg어치를 실제로 끼우는 조합(큰 판 안쪽, 국제 원판 색). kg 글자는 없다.
 * 오름 장면: 새 원판이 제자리에서 커지며 나타나고(미끄러짐 없음), 판이 합쳐지는 레벨은 작은 판들이 사라지며 큰 판이 커진다. 봉이 찬 뒤에는 그대로
 */
function BarbellArt({ level, rise }: Art) {
  const c = useTheme().colors
  const scene = barbellScene(level, rise !== undefined)
  const prev = [...scene.now.slice(0, scene.kept), ...scene.leaving]
  const total = Math.max(thickness(scene.now), thickness(prev))
  const now = plateSlots(scene.now, total)
  // 사라지는 판은 앞 장면 자리 그대로 — 그대로 둔 안쪽 판들 바깥에 이어 붙인다
  const before = plateSlots(prev, total).slice(scene.kept)
  const fade = rise?.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })
  const collarLeft = SLEEVE
  const collarRight = BAR_LENGTH - SLEEVE - COLLAR
  const plate = (slot: { kind: number; from: number; width: number }, right: boolean, key: string, motion?: object) => <Animated.View key={key} style={[{
    position: 'absolute', top: (BAR_BOX - PLATE_TALL[slot.kind]) / 2, height: PLATE_TALL[slot.kind], width: slot.width, borderRadius: 1,
    left: right ? collarRight + COLLAR + slot.from : collarLeft - slot.from - slot.width,
    backgroundColor: c.levelBarbell.plates[slot.kind],
  }, slot.kind === WHITE_PLATE && { borderWidth: 1, borderColor: c.levelBarbell.plateEdge }, motion]} />
  const side = (right: boolean) => [
    ...now.map((slot, i) => plate(slot, right, `n${i}`, rise && i >= scene.kept ? { opacity: rise, transform: [{ scale: rise }] } : undefined)),
    ...before.map((slot, i) => plate(slot, right, `o${i}`, { opacity: fade })),
  ]
  return <Fit width={BAR_LENGTH} height={BAR_BOX} scale={BARBELL_SCALE}>
    <View style={{ position: 'absolute', left: 0, right: 0, top: (BAR_BOX - BAR) / 2, height: BAR, borderRadius: BAR / 2, backgroundColor: c.levelBarbell.bar }} />
    {[collarLeft, collarRight].map((left) => <View key={left} style={{ position: 'absolute', left, top: (BAR_BOX - COLLAR_HEIGHT) / 2, width: COLLAR, height: COLLAR_HEIGHT, borderRadius: 1, backgroundColor: c.levelBarbell.bar }} />)}
    {side(false)}
    {side(true)}
  </Fit>
}

/** 다음 레벨까지 7칸 점(찬 칸 accent, 빈 칸 bgSurface, 14×7). fill(0→1)을 주면 마지막 찬 칸(오늘)이 그 값으로 차오른다 */
export function LevelDots({ filled, fill }: { filled: number; fill?: Progress }) {
  const t = useTheme()
  return <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ flexDirection: 'row', gap: t.space[1] }}>
    {Array.from({ length: LEVEL_STEP }, (_, i) => {
      const today = fill !== undefined && i === filled - 1
      return <View key={i} style={{ width: DOT_WIDTH, height: DOT_HEIGHT, borderRadius: t.radius.pill, overflow: 'hidden',
        backgroundColor: i < filled && !today ? t.colors.accent.fill : t.colors.bgSurface }}>
        {today && <Animated.View style={{ flex: 1, backgroundColor: t.colors.accent.fill, opacity: fill }} />}
      </View>
    })}
  </View>
}
