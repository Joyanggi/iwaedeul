import { StyleSheet, View } from 'react-native'
import { Text, type TextTone } from './Text'
import { MIN_TOUCH, useTheme } from './theme'

/** 왼쪽 이름·설명, 오른쪽 값. 마지막 줄은 divider={false} */
export function ListRow({ title, description, value, valueTone = 'secondary', divider = true }: { title: string; description?: string; value?: string; valueTone?: TextTone; divider?: boolean }) {
  const t = useTheme()
  return (
    <View
      style={{
        minHeight: MIN_TOUCH,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: t.space[3],
        paddingHorizontal: t.space[4],
        paddingVertical: t.space[2],
        borderBottomWidth: divider ? StyleSheet.hairlineWidth : 0,
        borderBottomColor: t.colors.border,
      }}
    >
      <View style={{ flexShrink: 1 }}>
        <Text>{title}</Text>
        {description ? (
          <Text variant="footnote" tone="secondary">
            {description}
          </Text>
        ) : null}
      </View>
      {value !== undefined ? (
        <Text numeric tone={valueTone}>
          {value}
        </Text>
      ) : null}
    </View>
  )
}
