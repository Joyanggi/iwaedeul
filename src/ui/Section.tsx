import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { Text } from './Text'
import { useTheme } from './theme'

/** inset grouped 카드. 그림자는 라이트만 */
export function Section({ title, children }: { title?: string; children: ReactNode }) {
  const t = useTheme()
  return (
    <View style={{ gap: t.space[2] }}>
      {title ? (
        <Text variant="footnote" tone="secondary" style={{ paddingHorizontal: t.space[4] }}>
          {title}
        </Text>
      ) : null}
      <View
        style={[
          {
            backgroundColor: t.colors.bgCard,
            borderRadius: t.radius.container,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: t.colors.border,
            overflow: 'hidden',
          },
          t.scheme === 'light' && { shadowColor: t.colors.textPrimary, shadowOpacity: 0.06, shadowRadius: t.space[2], shadowOffset: { width: 0, height: t.space[0.5] } },
        ]}
      >
        {children}
      </View>
    </View>
  )
}
