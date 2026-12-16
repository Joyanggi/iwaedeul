import { View } from 'react-native'
import { Icon, useTheme } from '../ui'
import type { IconName } from '../ui/Icon'

/** 마이 항목 앞 둥근 네모 아이콘(애슬로직 마이 "문의하기·알림 설정" 칸, #162 4차) — 마이 줄과 연동(건강) 줄이 같이 쓴다 */
export function IconTile({ name }: { name: IconName }) {
  const t = useTheme()
  return <View style={{ width: t.space[9], height: t.space[9], borderRadius: t.radius.tile, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.bgRow }}>
    <Icon name={name} size={t.type.body} color={t.colors.textSecondary} />
  </View>
}
