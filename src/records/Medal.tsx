import { Image, View } from 'react-native'
import face from '../../assets/medal/face.png'
import faceRounded from '../../assets/medal/face-rounded.png'
import faceShield from '../../assets/medal/face-shield.png'
import faceWave from '../../assets/medal/face-wave.png'
import light from '../../assets/medal/light.png'
import lightRounded from '../../assets/medal/light-rounded.png'
import lightShield from '../../assets/medal/light-shield.png'
import lightWave from '../../assets/medal/light-wave.png'
import ribbon from '../../assets/medal/ribbon.png'
import shade from '../../assets/medal/shade.png'
import shadeRounded from '../../assets/medal/shade-rounded.png'
import shadeShield from '../../assets/medal/shade-shield.png'
import shadeWave from '../../assets/medal/shade-wave.png'
import { MEDAL_GROUP, medalMetal, tierNumber, type AchievementKind, type MedalGroup } from '../core/achievements'
import type { MuscleKey } from '../core/types'
import { partOf } from '../home/bodyRegions'
import { Icon, Text, useTheme } from '../ui'
import type { IconName } from '../ui/Icon'
import type { Theme } from '../ui/theme'

const SYMBOL: Record<AchievementKind, IconName> = {
  workouts: 'strength', streak: 'flame', steadyWeeks: 'weekCheck', comeback: 'comeback',
  prs: 'trophy', volume: 'weight', muscle: 'figure', cardio: 'heart', diet: 'leaf',
}
/** 묶음마다 모양(PLAN v2.9 DS11): 꾸준함 원 · 힘 방패 · 몸 둥근 사각 · 식단 물결 — scripts/blender/medal.py가 굽는다. 리본은 공용 */
const SHAPE: Record<MedalGroup, { face: number; shade: number; light: number }> = {
  steady: { face, shade, light },
  strength: { face: faceShield, shade: shadeShield, light: lightShield },
  body: { face: faceRounded, shade: shadeRounded, light: lightRounded },
  diet: { face: faceWave, shade: shadeWave, light: lightWave },
}
/** 리본 = 역할 색(PLAN v2.9 3.1 "메달 리본"). 부위 메달은 그 부위 색, 부위를 모르면(영역 없는 이름) 중립 회색 */
const RIBBON: Record<Exclude<AchievementKind, 'muscle'>, (c: Theme['colors']) => string> = {
  workouts: (c) => c.accent.fill, streak: (c) => c.streak.fill, steadyWeeks: (c) => c.success.fill, comeback: (c) => c.chartPart.cardio.fill,
  prs: (c) => c.ribbon.prs, volume: (c) => c.warning.fill, cardio: (c) => c.danger.fill, diet: (c) => c.macro.fat.fill,
}
export const ribbonColor = (c: Theme['colors'], kind: AchievementKind, muscle?: MuscleKey) => {
  if (kind !== 'muscle') return RIBBON[kind](c)
  const part = muscle === undefined ? undefined : partOf(muscle)
  return part ? c.chartPart[part].fill : c.borderEmphasized
}
// assets/medal은 512×512이고 면 가운데가 위에서 324px, 면 안쪽 판 반지름이 120px다(scripts/blender/medal.py CY·PLATE)
const FACE_CENTER = 324 / 512
const SYMBOL_SCALE = 0.2
/** 단계 숫자: 판 아래쪽(가운데에서 판 반지름의 2/3 아래), 크기 56 미만이면 생략 */
const NUMBER_CENTER = (324 + 80) / 512
const NUMBER_SCALE = 0.14
const NUMBER_MIN_SIZE = 56
/** 면 숫자에 붙이는 단위 — 숫자만으로 뜻이 갈리는 셋만(시안 compare-medals: "4주"·"10t", 유산소는 지휘자 결정 "10h") */
const FACE_UNIT: Partial<Record<AchievementKind, string>> = { streak: '주', volume: 't', cardio: 'h' }
/** 잠금: 가운데 그림을 흐리게(사람 결정 15), 자물쇠 배지는 오른쪽 아래 */
const LOCKED_SYMBOL_OPACITY = 0.55
const BADGE_SCALE = 0.24

/**
 * 메달 그림(PLAN v2.8 GR4 → v2.9 DS11): 리본(종류 색) → 면(묶음 모양, 금속 색) → 그늘 → 빛 → 가운데 SF Symbol → 단계 숫자(글자).
 * 숫자는 그림에 굽지 않고 글자로 얹는다. 잠금은 색만으로 구분하지 않는다 — 리본·빛이 없고 면은 잠금 색, 가운데 그림은 흐리게,
 * 오른쪽 아래 자물쇠 배지. 이름은 감싸는 쪽이 붙인다(이 그림은 보이스오버에서 빠진다)
 */
export function Medal({ kind, muscle, tier, earned, size }: { kind: AchievementKind; muscle?: MuscleKey; tier: number; earned: boolean; size: number }) {
  const t = useTheme()
  const layer = { position: 'absolute' as const, width: size, height: size }
  const shape = SHAPE[MEDAL_GROUP[kind]]
  const symbol = size * SYMBOL_SCALE
  const number = size * NUMBER_SCALE
  const badge = size * BADGE_SCALE
  return <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
    {earned && <Image source={ribbon} style={[layer, { tintColor: ribbonColor(t.colors, kind, muscle) }]} />}
    <Image source={shape.face} style={[layer, { tintColor: earned ? t.colors.medal[medalMetal(kind, tier)] : t.colors.medal.locked }]} />
    <Image source={shape.shade} style={layer} />
    {earned && <Image source={shape.light} style={layer} />}
    <View style={{ position: 'absolute', left: 0, right: 0, top: size * FACE_CENTER - symbol / 2, alignItems: 'center', opacity: earned ? 1 : LOCKED_SYMBOL_OPACITY }}>
      <Icon name={SYMBOL[kind]} color={t.colors.medal.ink} size={symbol} />
    </View>
    {size >= NUMBER_MIN_SIZE && <Text rounded strong numeric allowFontScaling={false} numberOfLines={1}
      style={{ position: 'absolute', left: 0, right: 0, top: size * NUMBER_CENTER - number * 0.65, textAlign: 'center', fontSize: number, lineHeight: number * 1.3, color: t.colors.medal.ink, opacity: earned ? 1 : LOCKED_SYMBOL_OPACITY }}>
      {tierNumber(kind, tier)}{FACE_UNIT[kind] ?? ''}
    </Text>}
    {!earned && <View style={{ position: 'absolute', left: size * 0.68, top: size * 0.74, width: badge, height: badge, borderRadius: t.radius.pill,
      alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.bgCard, borderWidth: 1, borderColor: t.colors.border }}>
      <Icon name="lock" color={t.colors.textSecondary} size={badge * 0.5} />
    </View>}
  </View>
}
