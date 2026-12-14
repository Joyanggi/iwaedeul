import { Animated, View } from 'react-native'
import { LEVEL_STEP, STACK_ROWS, stackWindow } from '../core/level'
import { Text, useTheme } from '../ui'

// 웨이트 스택 모양 값(PLAN v2.9 3절 "그림 모양 값은 그 부품 안에" · DS10 132×168 안). 단위 pt
// 판 한 칸(판 + 아래 틈)
const PITCH = 16
const PLATE = 12
const PLATE_WIDTH = 84
const ROD = 2
const HEAD = 6
const PIN = 15
const HANDLE = 10
const PLATE_NUMBER = 8
const NEXT_OPACITY = 0.42
const SHINE_OPACITY = 0.35
const GUIDE_OPACITY = 0.55
const STACK_HEIGHT = HEAD + PITCH * STACK_ROWS
const DOT_WIDTH = 14
const DOT_HEIGHT = 7

type Progress = Animated.AnimatedInterpolation<number>

/**
 * 내 레벨 그림 — 머신 웨이트 스택(DS10, 그림 파일 없이 View 사각형). 위가 1번 판, 1~레벨 판은 accent(맨 위 흰 줄),
 * 다음 판은 accent 42%로 inLevel/7만큼, 나머지 bgSurface. 주황 핀(streak)이 지금 판에 꽂혀 있다.
 * rise(0→1)를 주면 레벨이 막 오른 장면: 0은 앞 레벨(다음 판이 다 참), 1은 지금 — 핀이 한 칸 아래 판으로 내려간다
 * (레벨 8부터는 핀이 위에서 7번째에 머물고 판들이 한 칸 올라간다). 보이스오버는 감싸는 쪽 이름으로 읽는다.
 * 케틀벨·바벨 그림(⑪b)은 이 자리에 art로 갈라 붙는다
 */
export function LevelArt({ level, inLevel, rise }: { level: number; inLevel: number; rise?: Progress }) {
  const t = useTheme()
  const c = t.colors
  const window = stackWindow(level)
  const shifted = rise !== undefined && stackWindow(level - 1)[0] < window[0]
  const plates = shifted ? [window[0] - 1, ...window] : window
  const pinRow = window.indexOf(level)
  const move = (from: number) => rise ? rise.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) : 0
  const guide = { backgroundColor: c.textSecondary, opacity: GUIDE_OPACITY }
  return <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
    style={{ width: ROD * 2 + PLATE_WIDTH + t.space[0.5] * 2 + HANDLE + PIN, height: STACK_HEIGHT }}>
    <View style={[guide, { position: 'absolute', left: 0, top: 0, width: ROD * 2 + PLATE_WIDTH + t.space[0.5] * 2, height: HEAD - ROD, borderRadius: ROD }]} />
    <View style={[guide, { position: 'absolute', left: 0, top: 0, bottom: 0, width: ROD }]} />
    <View style={[guide, { position: 'absolute', left: ROD + PLATE_WIDTH + t.space[0.5] * 2, top: 0, bottom: 0, width: ROD }]} />
    <View style={{ position: 'absolute', top: HEAD, left: ROD + t.space[0.5], width: PLATE_WIDTH, height: PITCH * STACK_ROWS, overflow: 'hidden' }}>
      <Animated.View style={{ transform: [{ translateY: shifted ? move(PITCH) : 0 }], marginTop: shifted ? -PITCH : 0 }}>
        {plates.map((n) => {
          // rise 중 지금 판은 앞 장면(다음 판이 다 참) 위에 켠 판이 겹쳐 나타난다
          const lit = n < level || (n === level && rise === undefined)
          const next = n === level + 1 && rise === undefined ? inLevel / LEVEL_STEP : n === level && rise !== undefined ? 1 : 0
          return <View key={n} style={{ height: PLATE, marginBottom: PITCH - PLATE, borderRadius: ROD, overflow: 'hidden', backgroundColor: lit ? c.accent.fill : c.bgSurface }}>
            {next > 0 && <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${next * 100}%`, backgroundColor: c.accent.fill, opacity: NEXT_OPACITY }} />}
            {n === level && rise !== undefined && <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: c.accent.fill, opacity: rise }} />}
            {lit && <View style={{ height: ROD, backgroundColor: c.onAccent, opacity: SHINE_OPACITY }} />}
            <Text allowFontScaling={false} numeric rounded strong
              style={{ position: 'absolute', right: t.space[1], top: 0, bottom: 0, fontSize: PLATE_NUMBER, lineHeight: PLATE, color: lit || n === level ? c.onAccent : c.textSecondary }}>{n}</Text>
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
