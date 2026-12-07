import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Mascot } from './Mascot'
import { Text } from './Text'
import { useTheme } from './theme'

/** 빈 상태: 마스코트 + 무엇이 비었는지 한 줄 + 무엇을 하면 채워지는지 한 줄 + (있으면) 다음 행동 하나 */
export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  const t = useTheme()
  return <View style={{ alignItems: 'center', gap: t.space[2], paddingVertical: t.space[3] }}>
    <Mascot size={t.space[12] + t.space[4]} />
    <Text strong style={{ textAlign: 'center' }}>{title}</Text>
    {description && <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>{description}</Text>}
    {action && <View style={{ alignSelf: 'stretch', marginTop: t.space[1] }}>{action}</View>}
  </View>
}
