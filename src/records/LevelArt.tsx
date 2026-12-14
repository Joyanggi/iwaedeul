import type { ReactNode } from 'react'
import { Animated, View } from 'react-native'
import { BARBELL_KG, barbellScene, kettlebellScene, LEVEL_STEP, STACK_ROWS, stackPlates, type LevelArtKind } from '../core/level'
import { Text, useTheme } from '../ui'

// 웨이트 스택 모양 값(PLAN v2.9 3절 "그림 모양 값은 그 부품 안에" · DS10 132×168 안). 단위 pt
// 판 한 칸(판 + 아래 틈)
const PITCH = 16
const PLATE = 12
const PLATE_WIDTH = 84
const ROD = 2
// 머리(맨 위 가로대)는 기둥보다 굵다 — 시안 10px = 기둥의 2.5배. 머리 아래 1번 판까지 3
const HEAD_BAR = 9
const HEAD = HEAD_BAR + 3
const PIN = 15
const HANDLE = 10
const PLATE_NUMBER = 8
const NEXT_OPACITY = 0.42
const SHINE_OPACITY = 0.35
const GUIDE_OPACITY = 0.55
const STACK_HEIGHT = HEAD + PITCH * STACK_ROWS
// 판 + 양옆 기둥·틈 + 핀 손잡이 + 핀 (t.space[0.5] = 2)
const STACK_WIDTH = ROD * 2 + PLATE_WIDTH + 2 * 2 + HANDLE + PIN
const DOT_WIDTH = 14
const DOT_HEIGHT = 7

type Progress = Animated.AnimatedInterpolation<number>

type Art = { level: number; inLevel: number; rise?: Progress; bare?: boolean }

/**
 * 내 레벨 그림(DS10) — 고른 그림(설정 › 화면 › 레벨 그림, 기본 웨이트 스택). 셋 다 그림 파일 없이 View로 그린다.
 * rise(0→1)를 주면 레벨이 막 오른 장면(0은 앞 레벨, 1은 지금), bare는 고르는 화면 미리보기(숫자 없이). 보이스오버는 감싸는 쪽 이름으로 읽는다
 */
export function LevelArt({ art, ...props }: Art & { art: LevelArtKind }) {
  return <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
    {art === 'kettlebell' ? <KettlebellArt {...props} /> : art === 'barbell' ? <BarbellArt {...props} /> : <StackArt {...props} />}
  </View>
}

/** 고르는 화면 줄 앞 44pt 미리보기(시안 compare-level-options) — 레벨 7 장면을 칸에 맞춰 줄인다 */
export function LevelArtPreview({ art }: { art: LevelArtKind }) {
  const t = useTheme()
  const [width, height] = ART_SIZE[art]
  const inner = t.space[11] - t.space[2]
  return <View style={{ width: t.space[11], height: t.space[11], borderRadius: t.radius.inner, backgroundColor: t.colors.bgSurface, alignItems: 'center', justifyContent: 'center' }}>
    <Fit width={width} height={height} scale={inner / Math.max(width, height)}><LevelArt art={art} level={7} inLevel={3} bare /></Fit>
  </View>
}

/** 그림을 transform scale로 줄여 그 크기만큼만 자리를 차지하게 한다 */
function Fit({ width, height, scale, children }: { width: number; height: number; scale: number; children: ReactNode }) {
  return <View style={{ width: width * scale, height: height * scale }}>
    <View style={{ position: 'absolute', left: width * (scale - 1) / 2, top: height * (scale - 1) / 2, width, height, transform: [{ scale }] }}>{children}</View>
  </View>
}

/**
 * 머신 웨이트 스택(기본). 위가 1번 판, 1~레벨 판은 accent(맨 위 흰 줄), 다음 판은 accent 42%로 inLevel/7만큼, 나머지 levelStack.plate.
 * 주황 핀(streak)이 지금 판에 꽂혀 있다. 오름 장면은 핀이 한 칸 아래 판으로 내려간다(레벨 8부터는 핀이 위에서 7번째에 머물고 판들이 한 칸 올라간다)
 */
function StackArt({ level, inLevel, rise, bare }: Art) {
  const t = useTheme()
  const c = t.colors
  const { plates, pinRow, shifted } = stackPlates(level, inLevel, rise !== undefined)
  const move = (from: number) => rise ? rise.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) : 0
  const guide = { backgroundColor: c.textSecondary, opacity: GUIDE_OPACITY }
  return <View style={{ width: STACK_WIDTH, height: STACK_HEIGHT }}>
    <View style={[guide, { position: 'absolute', left: 0, top: 0, width: ROD * 2 + PLATE_WIDTH + t.space[0.5] * 2, height: HEAD_BAR, borderRadius: ROD }]} />
    <View style={[guide, { position: 'absolute', left: 0, top: 0, bottom: 0, width: ROD }]} />
    <View style={[guide, { position: 'absolute', left: ROD + PLATE_WIDTH + t.space[0.5] * 2, top: 0, bottom: 0, width: ROD }]} />
    <View style={{ position: 'absolute', top: HEAD, left: ROD + t.space[0.5], width: PLATE_WIDTH, height: PITCH * STACK_ROWS, overflow: 'hidden' }}>
      <Animated.View style={{ transform: [{ translateY: shifted ? move(PITCH) : 0 }], marginTop: shifted ? -PITCH : 0 }}>
        {plates.map(({ n, lit, lighting, next }) => {
          // 켜지는 판은 앞 장면(다음 판이 다 참) 위에 켠 판이 겹쳐 나타난다
          return <View key={n} style={{ height: PLATE, marginBottom: PITCH - PLATE, borderRadius: ROD, overflow: 'hidden', backgroundColor: lit ? c.accent.fill : c.levelStack.plate }}>
            {next > 0 && <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${next * 100}%`, backgroundColor: c.accent.fill, opacity: NEXT_OPACITY }} />}
            {/* 켜지는 판은 흰 줄까지 같이 나타나 마지막 장면이 켠 판과 같다 */}
            {lighting && <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: c.accent.fill, opacity: rise }}>
              <View style={{ height: ROD, backgroundColor: c.onAccent, opacity: SHINE_OPACITY }} />
            </Animated.View>}
            {lit && <View style={{ height: ROD, backgroundColor: c.onAccent, opacity: SHINE_OPACITY }} />}
            {!bare && <Text allowFontScaling={false} numeric rounded strong
              style={{ position: 'absolute', right: t.space[1], top: 0, bottom: 0, fontSize: PLATE_NUMBER, lineHeight: PLATE, color: lit || lighting ? c.onAccent : c.levelStack.number }}>{n}</Text>}
          </View>
        })}
      </Animated.View>
    </View>
    {/* 핀: 손잡이 막대 + 주황 원. 다크에서도 판과 갈리는 '지금' 색 */}
    <Animated.View style={{ position: 'absolute', top: HEAD + pinRow * PITCH + PLATE / 2 - PIN / 2, left: ROD * 2 + PLATE_WIDTH + t.space[0.5] * 2,
      flexDirection: 'row', alignItems: 'center', transform: [{ translateY: !shifted ? move(-PITCH) : 0 }] }}>
      <View style={[guide, { width: HANDLE, height: ROD }]} />
      <View style={{ width: PIN, height: PIN, borderRadius: t.radius.pill, backgroundColor: c.streak.fill, borderWidth: ROD, borderColor: c.bgCard }} />
    </Animated.View>
  </View>
}

// ── 케틀벨(옵션) 모양 값 — 시안 compare-level-options에서 잰 최대 크기(12단계). 몸은 마스코트 번쩍이와 같은 둥근 손잡이 고리 + 아래가 넓은 둥근 몸
const BELL_WIDTH = 80
const BELL_HEIGHT = 97
const BELL_HANDLE_WIDTH = 51
const BELL_HANDLE = 11
const BELL_BODY_TOP = 27
const BELL_BOTTOM_RADIUS = 26
const BELL_NUMBER = 24
// 빛 반사 호(왼쪽 위)
const BELL_SHINE = 58
const BELL_SHINE_LINE = 5
// 1단계 높이 53, 한 단계마다 4씩(시안 레벨 1·7·12 = 53·77·97)
const BELL_MIN = 53
const BELL_STEP = 4
// 옆 줄의 다 키운 케틀벨(시안 약 21pt), 3개까지 그리고 위에 ×n(kettlebellScene)
const BELL_SIDE_SCALE = 0.22
const BELL_SIDE_GAP = 1
const FLOOR = 3
const FLOOR_GAP = 2
const KETTLEBELL_WIDTH = 128
const KETTLEBELL_HEIGHT = BELL_HEIGHT + FLOOR_GAP + FLOOR

const bellScale = (size: number) => (BELL_MIN + BELL_STEP * (size - 1)) / BELL_HEIGHT

/** 케틀벨 한 개(최대 크기로 그린다 — 줄이는 것은 감싸는 쪽). number가 있으면 몸에 레벨 숫자, fade(0→1)면 그 숫자가 나타나고 old가 사라진다 */
function Bell({ number, old, fade }: { number?: number; old?: number; fade?: Progress }) {
  const t = useTheme()
  const c = t.colors
  const digit = (n: number, opacity?: Progress) => <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: BELL_BODY_TOP, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingTop: BELL_HANDLE, opacity }}>
    <Text allowFontScaling={false} numeric rounded strong numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: BELL_NUMBER, color: c.onAccent, maxWidth: BELL_WIDTH - BELL_HANDLE * 2 }}>{n}</Text>
  </Animated.View>
  return <View style={{ width: BELL_WIDTH, height: BELL_HEIGHT }}>
    <View style={{ position: 'absolute', top: 0, left: (BELL_WIDTH - BELL_HANDLE_WIDTH) / 2, width: BELL_HANDLE_WIDTH, height: BELL_HANDLE_WIDTH,
      borderRadius: t.radius.pill, borderWidth: BELL_HANDLE, borderColor: c.accent.fill }} />
    <View style={{ position: 'absolute', top: BELL_BODY_TOP, left: 0, right: 0, bottom: 0, overflow: 'hidden', backgroundColor: c.accent.fill,
      borderTopLeftRadius: BELL_WIDTH / 2, borderTopRightRadius: BELL_WIDTH / 2, borderBottomLeftRadius: BELL_BOTTOM_RADIUS, borderBottomRightRadius: BELL_BOTTOM_RADIUS }}>
      {/* 왼쪽 위 빛 반사: 원의 왼쪽 테두리만 흰색으로 그려 45° 돌린 호 */}
      <View style={{ position: 'absolute', left: (BELL_WIDTH - BELL_SHINE) / 2, top: BELL_HANDLE / 2, width: BELL_SHINE, height: BELL_SHINE, borderRadius: t.radius.pill,
        borderWidth: BELL_SHINE_LINE, borderColor: 'transparent', borderLeftColor: c.onAccent, opacity: SHINE_OPACITY, transform: [{ rotate: '45deg' }] }} />
    </View>
    {old !== undefined && fade && digit(old, fade.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }))}
    {number !== undefined && digit(number, old !== undefined ? fade : undefined)}
  </View>
}

/**
 * 케틀벨(옵션, DS10): 몸에 레벨 숫자를 새긴 케틀벨 하나. 1~12단계로 커지고, 13부터는 최대 크기에서 12레벨마다 다 키운 케틀벨이 옆 줄에 놓인다.
 * 한 색(accent) — 무게별 색 관례를 쓰지 않는다(레벨이 kg으로 읽히지 않게). 오름 장면: grow는 커지고, done은 옆 줄에 하나가 옮겨 오고, number는 숫자만 바뀐다(⑪b 결정 2)
 */
function KettlebellArt({ level, rise, bare }: Art) {
  const t = useTheme()
  const c = t.colors
  const { size, done, side, fromSize, oldNumber, arriving: comes } = kettlebellScene(level, rise !== undefined)
  const from = bellScale(fromSize)
  const to = bellScale(size)
  const grows = rise !== undefined && fromSize !== size
  const scale = grows ? rise.interpolate({ inputRange: [0, 1], outputRange: [from, to] }) : to
  // 아래를 바닥에 붙인 채 커진다(scale은 가운데 기준이라 그만큼 내린다)
  const drop = grows ? rise.interpolate({ inputRange: [0, 1], outputRange: [BELL_HEIGHT * (1 - from) / 2, BELL_HEIGHT * (1 - to) / 2] }) : BELL_HEIGHT * (1 - to) / 2
  // 새로 다 키운 케틀벨이 큰 케틀벨 쪽에서 옆 줄로 옮겨 온다(4개째부터는 ×n만 바뀐다)
  const arriving = comes ? rise : undefined
  return <View style={{ width: KETTLEBELL_WIDTH, height: KETTLEBELL_HEIGHT, alignItems: 'center' }}>
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: t.space[2] }}>
      <Animated.View style={{ transform: [{ translateY: drop }, { scale }] }}>
        <Bell number={bare ? undefined : level} old={oldNumber === null || bare ? undefined : oldNumber} fade={rise} />
      </Animated.View>
      {side > 0 && <View style={{ alignItems: 'center', gap: BELL_SIDE_GAP }}>
        {/* 첫 다 키운 케틀벨은 ×1과 같이 나타나고, 그 뒤로는 글자가 남은 채 숫자만 바뀐다 */}
        <Animated.View style={{ opacity: arriving && done === 1 ? arriving : 1 }}>
          <Text variant="caption" allowFontScaling={false} numeric strong>×{done}</Text>
        </Animated.View>
        {Array.from({ length: side }, (_, i) => <Animated.View key={i} style={i === 0 && arriving ? {
          opacity: arriving, transform: [{ translateX: arriving.interpolate({ inputRange: [0, 1], outputRange: [-(BELL_WIDTH / 2 + t.space[2]), 0] }) }],
        } : undefined}>
          <Fit width={BELL_WIDTH} height={BELL_HEIGHT} scale={BELL_SIDE_SCALE}><Bell /></Fit>
        </Animated.View>)}
      </View>}
    </View>
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: FLOOR, borderRadius: FLOOR, backgroundColor: c.levelStack.plate }} />
  </View>
}

// ── 바벨(옵션) 모양 값 — 시안에서 잰 값. 봉 150 × 큰 판 70을 PLAN 틀 132pt 폭에 맞춰 0.88배로 줄여 그린다(⑪b 결정 6)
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
 * 바벨(옵션, DS10): 빈 봉에서 레벨마다 한쪽 1.25kg어치를 실제로 끼우는 조합(큰 판 안쪽, 국제 원판 색). kg 글자는 없다.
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

/** 그림별 크기(미리보기를 칸에 맞추는 데 쓴다) */
const ART_SIZE: Record<LevelArtKind, [number, number]> = {
  stack: [STACK_WIDTH, STACK_HEIGHT],
  kettlebell: [KETTLEBELL_WIDTH, KETTLEBELL_HEIGHT],
  barbell: [BAR_LENGTH * BARBELL_SCALE, BAR_BOX * BARBELL_SCALE],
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
