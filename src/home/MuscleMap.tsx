import { useState } from 'react'
import { Image, Pressable, View, useWindowDimensions } from 'react-native'
import { Panel, Section, Text, useTheme } from '../ui'
import { RECOVERY_STAGE_LABEL, recoveryLevel, type MuscleRecovery, type RecoveryStage } from '../core/recovery'
import { regionLevels, type Region } from './bodyRegions'
import { MAP_ASPECT, muscleMap } from './muscleMapAssets'

function Figure({ back, skinWidth, level, colors }: {
  back: boolean
  skinWidth: number
  level: (region: Region) => number
  /** 단계 n은 colors[n-1] */
  colors: string[]
}) {
  const t = useTheme()
  const { body, glow } = muscleMap[back ? 'back' : 'front']
  // 단계가 낮은 것부터 그린다(같은 단계는 키 순서 — 안정 정렬): 번짐이 겹치면 덜 회복된 쪽이 위에 온다(regionLevels와 같은 규칙)
  const drawn = Object.entries(glow).map(([region, asset]) => ({ region, asset, value: level(region as Region) }))
    .filter(({ value }) => value > 0).sort((a, b) => a.value - b.value)
  const layer = { position: 'absolute' as const, width: '100%' as const, height: '100%' as const }
  return <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={{ alignItems: 'center', gap: t.space[1] }}>
    <View style={{ width: skinWidth, aspectRatio: MAP_ASPECT }}>
      <Image source={body} style={[layer, { tintColor: t.colors.muscleBase }]} />
      {drawn.map(({ region, asset, value }) => <Image key={region} source={asset} style={[layer, { tintColor: colors[value - 1] }]} />)}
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

/** 부위 칩은 그 단계의 색(#141 MM3): 안 고름 = soft 면 + text 글, 고름 = text 면 + bgCard 글. 단계 이름이 글자에 있어 색만으로 말하지 않는다 */
function Chip({ text, label, stage, selected, onPress }: { text: string; label: string; stage: RecoveryStage; selected: boolean; onPress: () => void }) {
  const t = useTheme()
  // 회복됨은 목록에 오지 않는다(homeModel이 거른다)
  const tone = t.colors.recoveryTone[stage === 'just' ? 'just' : 'recovering']
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress}
    style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space[3],
      backgroundColor: selected ? tone.text : tone.soft, borderRadius: t.radius.element }}>
    <Text variant="footnote" strong numeric style={{ color: selected ? t.colors.bgCard : tone.text }}>{text}</Text>
  </Pressable>
}

/** 회복 범례(DS3 ⑦): 지도가 칠하는 세 단계의 색 칸 + 이름. 색만으로 말하지 않는다(원칙 3) */
function StageLegend() {
  const t = useTheme()
  const stages: RecoveryStage[] = ['recovered', 'recovering', 'just']
  return <View accessible accessibilityLabel={`회복 범례: ${stages.map((stage) => RECOVERY_STAGE_LABEL[stage]).join(', ')}`}
    style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: t.space[3], rowGap: t.space[1] }}>
    <Text variant="footnote" tone="secondary" strong>회복</Text>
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
      label={recovery.length ? recovery.map(({ muscle, stage }) => `${muscle} ${RECOVERY_STAGE_LABEL[stage]}`).join(', ') : '모든 부위가 회복됐습니다'} />
    {recovery.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
      {recovery.map(({ muscle, stage }) => <Chip key={muscle} text={`${muscle} ${RECOVERY_STAGE_LABEL[stage]}`} label={`${muscle} ${RECOVERY_STAGE_LABEL[stage]}, 설명 보기`} stage={stage}
        selected={muscle === active?.muscle} onPress={() => setSelected(muscle === selected ? null : muscle)} />)}
      {active && <Text accessibilityLiveRegion="polite" variant="footnote" tone="secondary" style={{ width: '100%' }}>
        {active.muscle} · {RECOVERY_STAGE_LABEL[active.stage]} · 세트 수와 지난 시간으로 어림했어요
      </Text>}
    </View> : <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>
      {everWorked ? '모든 부위가 회복됐어요.' : '운동을 마치면 부위별 회복이 여기에 보여요.'}
    </Text>}
    <StageLegend />
    <Text variant="footnote" tone="secondary">세트 수와 지난 시간으로 어림한 추정이에요. 실제 회복은 사람마다 달라요.</Text>
  </>
}

/** 오늘 탭 근육 지도 — 회복 세 단계 하나(PLAN v2.9 22절 MM1: 보기 고르기와 볼륨 보기를 지우고, 주간 부위별 세트 목록은 분석으로 옮겼다) */
export function MuscleMap({ recovery, everWorked }: { recovery: MuscleRecovery[]; everWorked: boolean }) {
  return <Section title="근육 지도"><Panel>
    <RecoveryView recovery={recovery} everWorked={everWorked} />
  </Panel></Section>
}
