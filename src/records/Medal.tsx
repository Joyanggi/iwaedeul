import { Image, View } from 'react-native'
import face from '../../assets/medal/face.png'
import light from '../../assets/medal/light.png'
import ribbon from '../../assets/medal/ribbon.png'
import shade from '../../assets/medal/shade.png'
import { medalMetal, type AchievementKind } from '../core/achievements'
import type { MuscleKey } from '../core/types'
import { partOf } from '../home/bodyRegions'
import { Icon, useTheme } from '../ui'
import type { IconName } from '../ui/Icon'
import type { Theme } from '../ui/theme'

const SYMBOL: Record<AchievementKind, IconName> = {
  workouts: 'strength', streak: 'flame', steadyWeeks: 'weekCheck', comeback: 'comeback',
  prs: 'trophy', volume: 'weight', muscle: 'figure', cardio: 'heart', diet: 'leaf',
}
/** 리본 = 역할 색(PLAN v2.9 3.1 "메달 리본"). 부위 메달은 그 부위 색, 부위를 모르면(영역 없는 이름) 중립 회색 */
const RIBBON: Record<Exclude<AchievementKind, 'muscle'>, (c: Theme['colors']) => string> = {
  workouts: (c) => c.accent.fill, streak: (c) => c.streak.fill, steadyWeeks: (c) => c.success.fill, comeback: (c) => c.part.cardio.fill,
  prs: (c) => c.ribbon.prs, volume: (c) => c.warning.fill, cardio: (c) => c.danger.fill, diet: (c) => c.macro.fat.fill,
}
const ribbonColor = (c: Theme['colors'], kind: AchievementKind, muscle?: MuscleKey) => {
  if (kind !== 'muscle') return RIBBON[kind](c)
  const part = muscle === undefined ? undefined : partOf(muscle)
  return part ? c.part[part].fill : c.borderEmphasized
}
// assets/medal은 512×512이고 원판 가운데가 위에서 324px다(scripts/blender/medal.py CY)
const FACE_CENTER = 324 / 512
const SYMBOL_SCALE = 0.2

/**
 * 메달 그림(PLAN v2.8 GR4): 리본(종류 색) → 면(금속 색) → 그늘 → 빛 → 가운데 SF Symbol.
 * 잠금은 색만으로 구분하지 않는다 — 리본·빛이 없고 면은 잠금 색, 가운데는 자물쇠. 이름은 감싸는 쪽이 붙인다
 */
export function Medal({ kind, muscle, tier, earned, size }: { kind: AchievementKind; muscle?: MuscleKey; tier: number; earned: boolean; size: number }) {
  const t = useTheme()
  const layer = { position: 'absolute' as const, width: size, height: size }
  const symbol = size * SYMBOL_SCALE
  return <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
    {earned && <Image source={ribbon} style={[layer, { tintColor: ribbonColor(t.colors, kind, muscle) }]} />}
    <Image source={face} style={[layer, { tintColor: earned ? t.colors.medal[medalMetal(kind, tier)] : t.colors.medal.locked }]} />
    <Image source={shade} style={layer} />
    {earned && <Image source={light} style={layer} />}
    <View style={{ position: 'absolute', left: 0, right: 0, top: size * FACE_CENTER - symbol / 2, alignItems: 'center' }}>
      <Icon name={earned ? SYMBOL[kind] : 'lock'} color={t.colors.medal.ink} size={symbol} />
    </View>
  </View>
}
