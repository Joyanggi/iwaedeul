import { useState } from 'react'
import { View } from 'react-native'
import { levelOf } from '../core/level'
import { Button, HelpSheet, Panel, Section, Text, useTheme } from '../ui'
import { LevelArt, LevelDots } from './LevelArt'
import { levelHelp, myLevelText } from './levelText'

/**
 * 내 레벨 카드(PLAN v2.9 DS10, 시안 compare-medals) — 마이 탭 머리(옛 분석 › 메달 맨 위, 사람 결정 2026-12-16): 바벨 그림 + 큰 숫자 + 다음 레벨까지 7칸 점. 저장 없이 마친 운동 수에서 센다.
 * 글은 한 묶음으로 읽는다(보이스오버 "내 레벨 7, 운동 45번, 다음 레벨까지 운동 4번"), ⓘ는 따로 누른다
 */
export function MyLevel({ count }: { count: number }) {
  const t = useTheme()
  const [helpOpen, setHelp] = useState(false)
  const { level, inLevel } = levelOf(count)
  const text = myLevelText(count)
  const help = levelHelp()
  return <Section><Panel>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space[2] }}>
      <Text variant="footnote" tone="secondary">내 레벨</Text>
      <Button size="small" variant="plain" icon="info" title={help.title} onPress={() => setHelp(true)} />
    </View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[4] }}>
      <LevelArt level={level} />
      <View accessible accessibilityLabel={text.label} style={{ flex: 1, minWidth: 0, gap: t.space[1] }}>
        <Text variant="display" strong numeric numberOfLines={1} adjustsFontSizeToFit>{text.title}</Text>
        <Text variant="footnote" tone="secondary" numeric>{text.detail}</Text>
        <Text variant="footnote" tone="secondary" numeric style={{ paddingTop: t.space[2] }}>{text.next}</Text>
        <LevelDots filled={inLevel} />
        <Text variant="footnote" tone="secondary" numeric>{text.remain[0]}<Text variant="footnote" strong numeric>{text.remain[1]}</Text>{text.remain[2]}</Text>
      </View>
    </View>
    {helpOpen && <HelpSheet {...help} close={() => setHelp(false)} />}
  </Panel></Section>
}
