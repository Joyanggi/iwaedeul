import { View } from 'react-native'
import { readBodyLog } from '../core/bodyLog'
import { sessionBurnKcal } from '../core/burn'
import type { Session } from '../core/types'
import { HelpButton } from '../help/HelpButton'
import { useRecords } from '../state/store'
import { Icon, Text, useTheme } from '../ui'

/** 운동 끝 요약의 소모 칼로리 한 줄(#162 사람 결정 2026-12-17). 매번 계산하고 저장하지 않는다. 체중이 없으면 기록을 권하는 줄 */
export function BurnLine({ session }: { session: Session }) {
  const t = useTheme()
  const { tables } = useRecords()
  const kcal = sessionBurnKcal(session, readBodyLog(tables?.settings ?? []))
  if (kcal === null) return <Text variant="footnote" tone="secondary">몸무게를 기록하면 소모 칼로리를 보여 드려요</Text>
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
    <Icon name="flame" size={t.type.subhead} color={t.colors.streak.fill} />
    <Text variant="subhead" strong numeric accessibilityLabel={`소모 칼로리 약 ${kcal} 킬로칼로리`}>약 {kcal.toLocaleString()} kcal</Text>
    <HelpButton topic="burn" inline />
  </View>
}
