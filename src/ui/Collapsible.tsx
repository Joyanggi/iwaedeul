import { useState, type ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { Chevron } from './Chevron'
import { Text } from './Text'
import { MIN_TOUCH, useTheme } from './theme'

export function Collapsible({ title, children, defaultOpen = false }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const t = useTheme()
  const [open, setOpen] = useState(defaultOpen)
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((o) => !o)}
        style={({ pressed }) => ({
          minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: t.space[3],
          paddingHorizontal: t.space[4], paddingVertical: t.space[2],
          backgroundColor: pressed ? t.colors.overlayPressed : 'transparent',
        })}
      >
        <Text strong style={{ flex: 1 }}>{title}</Text>
        <Chevron direction={open ? 'up' : 'down'} />
      </Pressable>
      {open ? children : null}
    </View>
  )
}
