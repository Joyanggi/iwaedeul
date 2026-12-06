import { useState } from 'react'
import { Image, Pressable, View, useWindowDimensions } from 'react-native'
import type { MuscleBar } from '../core/dashboard'
import { Collapsible, ListRow, Panel, Section, Text, useTheme } from '../ui'
import { bodyMask, muscleMasks } from './muscleMapAssets'

type Region = 'chest' | 'upperChest' | 'shoulders' | 'frontShoulders' | 'rearShoulders' | 'biceps' | 'triceps' | 'arms' |
  'forearms' | 'core' | 'upperBack' | 'lats' | 'lowerBack' | 'hips' | 'quads' | 'hamstrings' | 'adductors' | 'calves' | 'legs'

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

const levels = [0, 0.37, 0.61, 0.81, 1]

function Figure({ back, skinWidth, intensity, color, showLabel = true }: {
  back: boolean
  skinWidth: number
  color?: string
  showLabel?: boolean
  intensity: (region: Region) => number
}) {
  const t = useTheme()
  const { lines, ...masks } = muscleMasks[back ? 'back' : 'front']
  const layer = { position: 'absolute' as const, width: '100%' as const, height: '100%' as const }
  return <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={{ alignItems: 'center', gap: t.space[1] }}>
    <View style={{ width: skinWidth, aspectRatio: 160 / 288 }}>
      <Image source={bodyMask} style={[layer, { tintColor: t.colors.border }]} />
      {Object.entries(masks).map(([region, asset]) => <Image key={region} source={asset} style={[layer, {
        tintColor: t.colors.textSecondary, opacity: t.scheme === 'dark' ? 0.22 : 0.17,
      }]} />)}
      {Object.entries(masks).map(([region, asset]) => {
        const alpha = intensity(region as Region)
        return alpha > 0 ? <Image key={region} source={asset} style={[layer, { tintColor: color ?? t.colors.accent, opacity: alpha }]} /> : null
      })}
      <Image source={lines} style={[layer, { tintColor: t.colors.textPrimary, opacity: 0.21 }]} />
    </View>
    {showLabel && <Text variant="footnote" tone="secondary">{back ? '뒤' : '앞'}</Text>}
  </View>
}

export function MuscleVolumeMap({ bars, sessionCount, minSessionsToJudge }: {
  bars: MuscleBar[]; sessionCount: number; minSessionsToJudge: number
}) {
  const t = useTheme()
  const { width } = useWindowDimensions()
  const skinWidth = Math.max(72, Math.min(138, (width - t.space[5] * 2 - t.space[4] * 2 - t.space[3] * 3) / 2))
  const regions = new Map<Region, number>()
  for (const { muscle, performed } of bars) {
    const region = bodyRegion(muscle)
    if (region) regions.set(region, Math.max(regions.get(region) ?? 0, performed))
  }
  const max = Math.max(1, ...bars.map(({ performed }) => performed))
  const intensity = (region: Region) => {
    const fallback = region === 'biceps' || region === 'triceps' ? 'arms'
      : region === 'quads' || region === 'hamstrings' ? 'legs' : undefined
    const broad = region === 'rearShoulders' || region === 'frontShoulders' ? regions.get('shoulders') : undefined
    const value = regions.get(region) ?? broad ?? (fallback ? regions.get(fallback) : undefined) ?? 0
    return levels[Math.min(4, Math.ceil(4 * value / max))]
  }

  const [selected, setSelected] = useState<string | null>(null)
  const leading = bars.filter(({ performed }) => performed > 0).sort((a, b) => b.performed - a.performed).slice(0, 3)

  const active = leading.find((bar) => bar.muscle === selected)

  return <Section title="주간 부위별 볼륨"><Panel>
    <View accessible accessibilityLabel={leading.length ? leading.map(({ muscle, performed }) => `${muscle} ${performed}세트`).join(', ') : '이번 주 완료한 근력 세트가 없습니다'}
      style={{ flexDirection: 'row', justifyContent: 'space-evenly', backgroundColor: t.colors.bgSurface,
        borderRadius: t.radius.container, paddingVertical: t.space[3] }}>
      <Figure back={false} skinWidth={skinWidth} intensity={intensity} />
      <Figure back skinWidth={skinWidth} intensity={intensity} />
    </View>
    {leading.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
      {leading.map(({ muscle, performed }) => <Pressable key={muscle} accessibilityRole="button"
        accessibilityLabel={`${muscle} ${performed}세트, 목표 보기`} accessibilityState={{ selected: muscle === active?.muscle }}
        onPress={() => setSelected(muscle === selected ? null : muscle)}
        style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space[3],
          backgroundColor: muscle === active?.muscle ? t.colors.accent : t.colors.accentMuted, borderRadius: t.radius.element }}>
        <Text variant="footnote" strong numeric style={{ color: muscle === active?.muscle ? t.colors.onAccent : t.colors.textAccent }}>{muscle} {performed}세트</Text>
      </Pressable>)}
      {active && <Text accessibilityLiveRegion="polite" variant="footnote" tone="secondary" style={{ width: '100%' }}>
        {active.muscle} · 주간 목표 {active.target}세트 중 {active.performed}세트 · {active.exposures}회 운동
      </Text>}
    </View> : <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>이번 주 완료한 근력 세트가 없어요.</Text>}
    <View accessibilityLabel="밝은 색은 세트가 적고 진한 색은 세트가 많음"
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: t.space[2] }}>
      <Text variant="footnote" tone="secondary">0세트</Text>
      {levels.map((opacity) => <View key={opacity} style={{ width: 14, height: 10, borderRadius: 3, backgroundColor: t.colors.fillNeutral }}>
        <View style={{ flex: 1, borderRadius: 3, opacity, backgroundColor: t.colors.accent }} />
      </View>)}
      <Text variant="footnote" tone="secondary">{max > 1 ? `${max}세트` : '많음'}</Text>
    </View>
    <Collapsible title="부위별 세트와 목표">
      {bars.length ? bars.map(({ muscle, performed, target, exposures, underFrequency }) => <ListRow key={muscle}
        title={muscle} value={`${performed}/${target}세트`} description={`${exposures}회 자극${underFrequency ? ' · 빈도 미달' : ''}`} />)
        : <Text variant="footnote" tone="secondary">루틴에 등록된 목표 부위가 없습니다.</Text>}
      {sessionCount < minSessionsToJudge && <Text variant="footnote" tone="secondary">주 {minSessionsToJudge}회부터 자극 빈도를 비교합니다.</Text>}
    </Collapsible>
  </Panel></Section>
}
