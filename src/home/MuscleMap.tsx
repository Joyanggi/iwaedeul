import { useState } from 'react'
import { Image, Pressable, View, useWindowDimensions } from 'react-native'
import { Panel, Section, Text, useTheme } from '../ui'
import { RECOVERY_STAGE_LABEL, recoveryLevel, type MuscleRecovery, type RecoveryStage } from '../core/recovery'
import { drawOrder, regionLevels, type Region } from './bodyRegions'
import { MAP_ASPECT, muscleMap } from './muscleMapAssets'
import { HelpButton } from '../help/HelpButton'

function Figure({ back, skinWidth, level, colors, side = true }: {
  back: boolean
  /** 아래 "앞"·"뒤" 글. 작은 Day 그림(DayBodyPair)은 끈다 */
  side?: boolean
  skinWidth: number
  level: (region: Region) => number
  /** 단계 n은 colors[n-1] */
  colors: string[]
}) {
  const t = useTheme()
  const { body, glow } = muscleMap[back ? 'back' : 'front']
  const drawn = drawOrder(Object.keys(glow) as (keyof typeof glow)[], level)
  const layer = { position: 'absolute' as const, width: '100%' as const, height: '100%' as const }
  return <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={{ alignItems: 'center', gap: t.space[1] }}>
    <View style={{ width: skinWidth, aspectRatio: MAP_ASPECT }}>
      <Image source={body} style={[layer, { tintColor: t.colors.muscleBase }]} />
      {drawn.map((region) => <Image key={region} source={glow[region]} style={[layer, { tintColor: colors[level(region) - 1] }]} />)}
    </View>
    {side && <Text variant="footnote" tone="secondary">{back ? '뒤' : '앞'}</Text>}
  </View>
}

/**
 * 플랜 Day 그림(#150 PF1·PF2): 몸 앞·뒤를 높이 `height`로, 그 Day 줄의 부위만 강조 한 색 recovery[2]
 * (운동 카드 PartIcon과 같은 규칙, #141 MM4 — 부위 색 chartPart 아님), 몸은 muscleBase, 칸 바탕 없음.
 * label이 있으면 아래 작은 글로 Day 이름. 보이스오버는 그림을 읽지 않는다 — 감싼 카드·머리줄이 이름을 말한다
 */
export function DayBodyPair({ muscles, height, label }: { muscles: string[]; height: number; label?: string }) {
  const t = useTheme()
  const level = regionLevels(muscles.map((muscle) => ({ muscle, level: 2 })))
  const colors = [t.colors.recovery[2], t.colors.recovery[2], t.colors.recovery[2]]
  return <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ alignItems: 'center', gap: t.space[1] }}>
    <View style={{ flexDirection: 'row' }}>
      <Figure back={false} side={false} skinWidth={height * MAP_ASPECT} level={level} colors={colors} />
      <Figure back side={false} skinWidth={height * MAP_ASPECT} level={level} colors={colors} />
    </View>
    {label && <Text variant="caption" tone="secondary" numberOfLines={1}>{label}</Text>}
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
      {everWorked ? '모든 부위가 회복됐어요.' : '아직 기록이 없어요.'}
    </Text>}
    <StageLegend />
  </>
}

/** 오늘 탭 근육 지도 — 회복 세 단계 하나(PLAN v2.9 22절 MM1: 보기 고르기와 볼륨 보기를 지우고, 주간 부위별 세트 목록은 분석으로 옮겼다) */
export function MuscleMap({ recovery, everWorked }: { recovery: MuscleRecovery[]; everWorked: boolean }) {
  // 추정이라는 각주는 제목 옆 ⓘ 시트로(문구 덜어내기, #162 3차 — UI-STANDARD 5-3)
  return <Section title="근육 지도" trailing={<HelpButton topic="recovery" inline />}><Panel>
    <RecoveryView recovery={recovery} everWorked={everWorked} />
  </Panel></Section>
}
