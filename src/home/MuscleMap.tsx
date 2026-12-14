import { useState } from 'react'
import { Image, Pressable, View, useWindowDimensions } from 'react-native'
import type { MuscleBar } from '../core/dashboard'
import { Collapsible, ListRow, Panel, Section, Segmented, Text, useTheme } from '../ui'
import { RECOVERY_STAGE_LABEL, recoveryLevel, type MuscleRecovery, type RecoveryStage } from '../core/recovery'
import { regionLevels, type Region } from './bodyRegions'
import { setCountText } from './homeModel'
import { MAP_ASPECT, muscleMap } from './muscleMapAssets'

function Figure({ back, skinWidth, level, colors }: {
  back: boolean
  skinWidth: number
  level: (region: Region) => number
  /** 단계 n은 colors[n-1] */
  colors: string[]
}) {
  const t = useTheme()
  const { body, shade, light, regions } = muscleMap[back ? 'back' : 'front']
  const layer = { position: 'absolute' as const, width: '100%' as const, height: '100%' as const }
  return <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={{ alignItems: 'center', gap: t.space[1] }}>
    <View style={{ width: skinWidth, aspectRatio: MAP_ASPECT }}>
      <Image source={body} style={[layer, { tintColor: t.colors.muscleBase }]} />
      {Object.entries(regions).map(([region, asset]) => {
        const value = level(region as Region)
        return value > 0 ? <Image key={region} source={asset} style={[layer, { tintColor: colors[value - 1] }]} /> : null
      })}
      <Image source={shade} style={layer} />
      <Image source={light} style={layer} />
    </View>
    <Text variant="footnote" tone="secondary">{back ? '뒤' : '앞'}</Text>
  </View>
}

/** 앞·뒤 몸 그림 한 쌍 — 보이스오버에는 묶음 하나로 label을 읽어 준다 */
function FigurePair({ label, level, colors }: { label: string; level: (region: Region) => number; colors: string[] }) {
  const t = useTheme()
  const { width } = useWindowDimensions()
  const skinWidth = Math.max(80, Math.min(170, (width - t.space[5] * 2 - t.space[4] * 2 - t.space[3]) / 2))
  return <View accessible accessibilityLabel={label}
    style={{ flexDirection: 'row', justifyContent: 'space-evenly', backgroundColor: t.colors.bgSurface,
      borderRadius: t.radius.container, paddingVertical: t.space[3] }}>
    <Figure back={false} skinWidth={skinWidth} level={level} colors={colors} />
    <Figure back skinWidth={skinWidth} level={level} colors={colors} />
  </View>
}

function Chip({ text, label, selected, onPress }: { text: string; label: string; selected: boolean; onPress: () => void }) {
  const t = useTheme()
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress}
    style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space[3],
      backgroundColor: selected ? t.colors.accent.fill : t.colors.accentMuted, borderRadius: t.radius.element }}>
    <Text variant="footnote" strong numeric style={{ color: selected ? t.colors.onAccent : t.colors.textAccent }}>{text}</Text>
  </Pressable>
}

function Legend({ label, left, right, colors }: { label: string; left: string; right: string; colors: string[] }) {
  const t = useTheme()
  return <View accessibilityLabel={label}
    style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: t.space[2] }}>
    <Text variant="footnote" tone="secondary">{left}</Text>
    {[t.colors.muscleBase, ...colors].map((color) => <View key={color} style={{ width: 18, height: 8, borderRadius: 4, backgroundColor: color }} />)}
    <Text variant="footnote" tone="secondary">{right}</Text>
  </View>
}

/** 회복 범례(DS3 ⑦): 지도가 칠하는 세 단계의 색 칸 + 이름. 색만으로 말하지 않는다(원칙 3) */
function StageLegend() {
  const t = useTheme()
  const stages: RecoveryStage[] = ['recovered', 'recovering', 'just']
  return <View accessible accessibilityLabel={`회복(추정) 범례: ${stages.map((stage) => RECOVERY_STAGE_LABEL[stage]).join(', ')}`}
    style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: t.space[3], rowGap: t.space[1] }}>
    <Text variant="footnote" tone="secondary" strong>회복(추정)</Text>
    {stages.map((stage) => {
      const level = recoveryLevel(stage)
      return <View key={stage} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
        <View style={{ width: 18, height: 8, borderRadius: 4, backgroundColor: level ? t.colors.recovery[level - 1] : t.colors.muscleBase }} />
        <Text variant="footnote" tone="secondary">{RECOVERY_STAGE_LABEL[stage]}</Text>
      </View>
    })}
  </View>
}

function RecoveryView({ recovery, everWorked }: { recovery: MuscleRecovery[]; everWorked: boolean }) {
  const t = useTheme()
  const level = regionLevels(recovery.map(({ muscle, stage }) => ({ muscle, level: recoveryLevel(stage) })))
  const [selected, setSelected] = useState<string | null>(null)
  const active = recovery.find((r) => r.muscle === selected)
  return <>
    <FigurePair level={level} colors={t.colors.recovery}
      label={recovery.length ? recovery.map(({ muscle, stage }) => `${muscle} ${RECOVERY_STAGE_LABEL[stage]}(추정)`).join(', ') : '모든 부위가 회복됐습니다'} />
    {recovery.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
      {recovery.map(({ muscle, stage }) => <Chip key={muscle} text={`${muscle} ${RECOVERY_STAGE_LABEL[stage]}`} label={`${muscle} ${RECOVERY_STAGE_LABEL[stage]}(추정), 설명 보기`}
        selected={muscle === active?.muscle} onPress={() => setSelected(muscle === selected ? null : muscle)} />)}
      {active && <Text accessibilityLiveRegion="polite" variant="footnote" tone="secondary" style={{ width: '100%' }}>
        {active.muscle} · {RECOVERY_STAGE_LABEL[active.stage]}(추정) · 세트 수와 지난 시간으로 어림했어요
      </Text>}
    </View> : <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>
      {everWorked ? '모든 부위가 회복됐어요.' : '운동을 마치면 부위별 회복이 여기에 보여요.'}
    </Text>}
    <StageLegend />
    <Text variant="footnote" tone="secondary">세트 수와 지난 시간으로 어림한 추정이에요. 실제 회복은 사람마다 달라요.</Text>
  </>
}

function VolumeView({ bars }: { bars: MuscleBar[] }) {
  const t = useTheme()
  const max = Math.max(1, ...bars.map(({ performed }) => performed))
  const level = regionLevels(bars.map(({ muscle, performed }) => ({ muscle, level: Math.min(4, Math.ceil(4 * performed / max)) })))
  const [selected, setSelected] = useState<string | null>(null)
  const leading = bars.filter(({ performed }) => performed > 0).sort((a, b) => b.performed - a.performed).slice(0, 3)
  const active = leading.find((bar) => bar.muscle === selected)
  return <>
    <FigurePair level={level} colors={t.colors.heat}
      label={leading.length ? leading.map(({ muscle, performed }) => `${muscle} ${setCountText(performed)}세트`).join(', ') : '이번 주 완료한 근력 세트가 없습니다'} />
    {leading.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
      {leading.map(({ muscle, performed }) => <Chip key={muscle} text={`${muscle} ${setCountText(performed)}세트`} label={`${muscle} ${setCountText(performed)}세트, 목표 보기`}
        selected={muscle === active?.muscle} onPress={() => setSelected(muscle === selected ? null : muscle)} />)}
      {active && <Text accessibilityLiveRegion="polite" variant="footnote" tone="secondary" style={{ width: '100%' }}>
        {active.muscle} · 주간 목표 {active.target}세트 중 {setCountText(active.performed)}세트 · {active.exposures}회 운동
      </Text>}
    </View> : <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>이번 주 완료한 근력 세트가 없어요.</Text>}
    <Legend label="밝은 색은 세트가 적고 진한 색은 세트가 많음" left="0세트" right={max > 1 ? `${setCountText(max)}세트` : '많음'} colors={t.colors.heat} />
    <Collapsible title="부위별 세트와 목표">
      {bars.length ? bars.map(({ muscle, performed, target, exposures }) => <ListRow key={muscle}
        title={muscle} value={`${setCountText(performed)}/${target}세트`} description={`이번 주 ${exposures}회`} />)
        : <Text variant="footnote" tone="secondary">루틴에 등록된 목표 부위가 없습니다.</Text>}
    </Collapsible>
  </>
}

/** 오늘 탭 근육 지도 — 회복(기본)·이번 주 볼륨 두 보기. 고른 보기는 화면 상태일 뿐 저장하지 않는다(PLAN v2.8 GR2) */
export function MuscleMap({ bars, recovery, everWorked }: {
  bars: MuscleBar[]; recovery: MuscleRecovery[]; everWorked: boolean
}) {
  const [view, setView] = useState(0)
  return <Section title="근육 지도"><Panel>
    <Segmented label="근육 지도 보기" values={['회복', '이번 주 쓴 근육']} selectedIndex={view} onChange={setView} />
    {view === 0 ? <RecoveryView recovery={recovery} everWorked={everWorked} />
      : <VolumeView bars={bars} />}
  </Panel></Section>
}
