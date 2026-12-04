import { useState, type ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { Chevron } from './Chevron'
import { Text } from './Text'
import { MIN_TOUCH, useTheme } from './theme'

export function Collapsible({ title, children, defaultOpen = false, action }: { title: string; children: ReactNode; defaultOpen?: boolean; action?: ReactNode }) {
  const t = useTheme()
  const [open, setOpen] = useState(defaultOpen)
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: action ? t.space[2] : 0 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((value) => !value)}
          style={({ pressed }) => ({
            flex: 1, minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: t.space[3],
            paddingHorizontal: t.space[4], paddingVertical: t.space[2],
            backgroundColor: pressed ? t.colors.overlayPressed : 'transparent',
          })}
        >
          <Text strong style={{ flex: 1, minWidth: 0 }}>{title}</Text>
          <Chevron direction={open ? 'up' : 'down'} />
        </Pressable>
        {action}
      </View>
      {open ? children : null}
    </View>
  )
}
