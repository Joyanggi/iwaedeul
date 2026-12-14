import { Image, View } from 'react-native'
import { MAP_ASPECT, muscleMap } from '../home/muscleMapAssets'
import { Icon } from './Icon'
import type { PartKey } from './tones'
import { useTheme } from './theme'

type Front = keyof typeof muscleMap.front.regions
type Back = keyof typeof muscleMap.back.regions
type Crop = { side: 'front'; regions: Front[]; center: number } | { side: 'back'; regions: Back[]; center: number }
/** 부위별 몸 그림 자르기: 쓰는 면, 빨강으로 칠할 층, 창의 세로 가운데(그림 높이 비율 — 층의 알파 범위 가운데, 2026-12 잰 값) */
const CROP: Record<Exclude<PartKey, 'cardio'>, Crop> = {
  chest: { side: 'front', regions: ['chest', 'upperChest'], center: 0.23 },
  back: { side: 'back', regions: ['lats', 'upperBack', 'lowerBack'], center: 0.3 },
  shoulders: { side: 'front', regions: ['frontShoulders', 'shoulders'], center: 0.21 },
  arms: { side: 'front', regions: ['biceps', 'triceps', 'forearms'], center: 0.36 },
  core: { side: 'front', regions: ['core'], center: 0.38 },
  legs: { side: 'front', regions: ['quads', 'adductors', 'calves'], center: 0.67 },
}
/** 그림을 칸보다 1.3배 넓게 그려 몸통을 크게 보인다(양팔 끝이 조금 잘린다) */
const ZOOM = 1.3

/**
 * 부위 미니 그림(PLAN v2.9 4절): 근육 지도 층을 그 부위 높이로 잘라 부위만 빨강(recovery[2] — 지도 '방금'과 같은 상수, #141 MM4)으로,
 * 나머지는 몸 색. 유산소는 달리기 기호(recoveryTone.just.text — bgSurface 칸 위 다크에서 recovery[2]는 2.49라 같은 빨강 역할의 글 색).
 * 부위는 번짐 없는 단단한 층(regions)이다 — 40·52 칸에서 번짐은 부위를 흐린다(#141 MM2).
 * 칸은 모두 bgSurface: 몸 색이 카드(bgCard)에서 라이트 1.68로 3:1에 못 미쳐 투명 칸을 쓰지 않는다(PLAN v2.9 22.7 바탕 규칙).
 * 꾸밈 그림이라 보이스오버에서 빠진다 — 부위 이름은 옆 칩·글자가 말한다. tint를 주면 부위 층을 그 색으로(오늘 회복 타일 = 회복 단계 색, DS3)
 */
export function PartIcon({ part, size = 40, tint }: { part: PartKey; size?: 40 | 52; tint?: string }) {
  const t = useTheme()
  const tile = { width: size, height: size, borderRadius: t.radius.control, overflow: 'hidden' as const, backgroundColor: t.colors.bgSurface }
  if (part === 'cardio') return <View accessible={false} style={[tile, { alignItems: 'center', justifyContent: 'center' }]}><Icon name="cardio" size={size / 2} color={t.colors.recoveryTone.just.text} /></View>
  const crop = CROP[part]
  const { body } = muscleMap[crop.side]
  const tinted = crop.side === 'front' ? crop.regions.map((r) => muscleMap.front.regions[r]) : crop.regions.map((r) => muscleMap.back.regions[r])
  const width = size * ZOOM
  const height = width / MAP_ASPECT
  const layer = { position: 'absolute' as const, width: '100%' as const, height: '100%' as const }
  return <View accessible={false} importantForAccessibility="no-hide-descendants" style={tile}>
    <View style={{ position: 'absolute', width, height, left: (size - width) / 2, top: size / 2 - crop.center * height }}>
      <Image source={body} style={[layer, { tintColor: t.colors.muscleBase }]} />
      {tinted.map((source, index) => <Image key={index} source={source} style={[layer, { tintColor: tint ?? t.colors.recovery[2] }]} />)}
    </View>
  </View>
}
