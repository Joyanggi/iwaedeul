import { View } from 'react-native'
import type { MuscleBar } from '../core/dashboard'
import { Collapsible, ListRow, Panel, Section, Text, useTheme } from '../ui'

type Region = 'chest' | 'upperChest' | 'shoulders' | 'frontShoulders' | 'rearShoulders' | 'biceps' | 'triceps' | 'arms' |
  'forearms' | 'core' | 'upperBack' | 'lats' | 'lowerBack' | 'hips' | 'quads' | 'hamstrings' | 'adductors' | 'calves' | 'legs'

type Shape = readonly [region: Region | null, x: number, y: number, width: number, height: number, angle?: number]

const WIDTH = 124
const HEIGHT = 223

const frontCenter: Shape[] = [
  [null, 49, 5, 26, 31], [null, 53, 30, 18, 19], [null, 46, 46, 32, 68],
  ['core', 51, 72, 22, 37], [null, 47, 101, 30, 23],
]
const frontPairs: Shape[] = [
  ['shoulders', 27, 44, 21, 23, 31], ['frontShoulders', 37, 51, 11, 17, 16], ['upperChest', 42, 47, 20, 11, 9], ['chest', 41, 56, 21, 18, 5],
  ['biceps', 22, 63, 17, 29, 15], ['forearms', 16, 89, 15, 32, 14], [null, 13, 116, 13, 18, 10],
  ['core', 43, 74, 13, 31, -8], ['hips', 39, 101, 19, 23], ['quads', 34, 119, 21, 51, 10],
  ['adductors', 48, 119, 11, 42, 8], ['calves', 32, 168, 17, 40, 4], [null, 24, 205, 24, 13, -8],
]
const backCenter: Shape[] = [
  [null, 49, 5, 26, 31], [null, 53, 30, 18, 19], [null, 45, 46, 34, 68],
  ['lowerBack', 51, 86, 22, 24],
]
const backPairs: Shape[] = [
  ['rearShoulders', 27, 44, 21, 23, 31], ['upperBack', 43, 45, 19, 31, -9], ['lats', 39, 65, 18, 37, -12],
  ['triceps', 22, 63, 17, 29, 15], ['forearms', 16, 89, 15, 32, 14], [null, 13, 116, 13, 18, 10],
  ['hips', 39, 102, 23, 27], ['hamstrings', 34, 127, 23, 44, 10],
  ['calves', 32, 169, 17, 39, 4], [null, 24, 205, 24, 13, -8],
]

function bodyRegion(name: string): Region | undefined {
  const key = name.toLowerCase().replace(/[\s_-]/g, '')
  if (/상부가슴|윗가슴|upperchest/.test(key)) return 'upperChest'
  if (/가슴|흉근|chest|pec/.test(key)) return 'chest'
  if (/후면어깨|후면삼각근|reardelt/.test(key)) return 'rearShoulders'
  if (/전면어깨|전면삼각근|frontdelt/.test(key)) return 'frontShoulders'
  if (/어깨|삼각근|delt|shoulder/.test(key)) return 'shoulders'
  if (/전완|forearm/.test(key)) return 'forearms'
  if (/이두|biceps/.test(key)) return 'biceps'
  if (/삼두|triceps/.test(key)) return 'triceps'
  if (/팔|^arms?$/.test(key)) return 'arms'
  if (/코어|복근|복부|core|abs/.test(key)) return 'core'
  if (/허리|척추기립근|lowerback|erector/.test(key)) return 'lowerBack'
  if (/등상부|상부등|등두께|승모|upperback|traps/.test(key)) return 'upperBack'
  if (/광배|^등$|^back$|lats/.test(key)) return 'lats'
  if (/엉덩이|둔근|glute|^hips?$/.test(key)) return 'hips'
  if (/내전근|adductor/.test(key)) return 'adductors'
  if (/햄스트링|대퇴이두|hamstring/.test(key)) return 'hamstrings'
  if (/대퇴사두|허벅지앞|quad/.test(key)) return 'quads'
  if (/종아리|비복근|가자미근|calf|calves/.test(key)) return 'calves'
  if (/하체|^다리$|^legs?$/.test(key)) return 'legs'
}

function Figure({ back, fill }: { back: boolean; fill: (region: Region) => { color: string; intensity: number } }) {
  const t = useTheme()
  const center = back ? backCenter : frontCenter
  const pairs = back ? backPairs : frontPairs
  const shapes: Shape[] = [...center, ...pairs.flatMap(([region, x, y, width, height, angle = 0]): Shape[] => [
    [region, x, y, width, height, angle], [region, WIDTH - x - width, y, width, height, -angle],
  ])]
  return <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ alignItems: 'center', gap: t.space[1] }}>
    <View style={{ width: WIDTH, height: HEIGHT }}>
      {shapes.map(([region, left, top, width, height, angle = 0], i) => {
        const ink = region ? fill(region) : undefined
        const radius = Math.min(width, height) * 0.44
        return <View key={i} style={{ position: 'absolute', left, top, width, height, borderRadius: radius, backgroundColor: t.colors.fillNeutral,
          borderColor: t.colors.bgCard, borderWidth: 1, overflow: 'hidden', transform: [{ rotate: `${angle}deg` }] }}>
          {ink && <View style={{ flex: 1, backgroundColor: ink.color, opacity: ink.intensity }} />}
        </View>
      })}
    </View>
    <Text variant="footnote" tone="secondary">{back ? '뒤' : '앞'}</Text>
  </View>
}

export function MuscleVolumeMap({ bars, sessionCount, minSessionsToJudge }: {
  bars: MuscleBar[]; sessionCount: number; minSessionsToJudge: number
}) {
  const t = useTheme()
  const regions = new Map<Region, number>()
  for (const { muscle, performed } of bars) {
    const region = bodyRegion(muscle)
    if (region) regions.set(region, Math.max(regions.get(region) ?? 0, performed))
  }
  const max = Math.max(1, ...bars.map(({ performed }) => performed))
  const intensity = (value: number) => value <= 0 ? 0 : [0.34, 0.58, 0.8, 1][Math.min(3, Math.ceil(4 * value / max) - 1)]
  const fill = (region: Region) => {
    const fallback = region === 'biceps' || region === 'triceps' ? 'arms'
      : region === 'quads' || region === 'hamstrings' ? 'legs' : undefined
    const value = regions.get(region) ?? (fallback ? regions.get(fallback) : undefined) ?? 0
    return { color: t.colors.accent, intensity: intensity(value) }
  }

  return <Section title="주간 부위별 볼륨"><Panel>
    <View style={{ flexDirection: 'row', justifyContent: 'space-evenly' }}>
      <Figure back={false} fill={fill} />
      <Figure back fill={fill} />
    </View>
    <View accessibilityLabel="밝은 색은 세트가 적고 진한 색은 세트가 많음"
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: t.space[2] }}>
      <Text variant="footnote" tone="secondary">0세트</Text>
      {[0, 0.34, 0.58, 0.8, 1].map((opacity) => <View key={opacity} style={{ width: 14, height: 10, borderRadius: 3, backgroundColor: t.colors.fillNeutral }}>
        <View style={{ flex: 1, borderRadius: 3, opacity, backgroundColor: t.colors.accent }} />
      </View>)}
      <Text variant="footnote" tone="secondary">많음</Text>
    </View>
    <Collapsible title="부위별 세트와 목표">
      {bars.length ? bars.map(({ muscle, performed, target, exposures, underFrequency }) => <ListRow key={muscle}
        title={muscle} value={`${performed}/${target}세트`} description={`${exposures}회 자극${underFrequency ? ' · 빈도 미달' : ''}`} />)
        : <Text variant="footnote" tone="secondary">루틴에 등록된 목표 부위가 없습니다.</Text>}
      {sessionCount < minSessionsToJudge && <Text variant="footnote" tone="secondary">주 {minSessionsToJudge}회부터 자극 빈도를 비교합니다.</Text>}
    </Collapsible>
  </Panel></Section>
}
