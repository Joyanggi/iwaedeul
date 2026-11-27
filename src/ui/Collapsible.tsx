import { useState, type ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { Text } from './Text'
import { MIN_TOUCH, useTheme } from './theme'

/** 머리 줄 Pressable + 꺾쇠. 움직임은 없다 */
export function Collapsible({ title, children, defaultOpen = false }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const t = useTheme()
  const [open, setOpen] = useState(defaultOpen)
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((o) => !o)}
        style={{ minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: t.space[4] }}
      >
        <Text strong>{title}</Text>
        <Text tone="secondary">{open ? '⌃' : '⌄'}</Text>
      </Pressable>
      {open ? children : null}
    </View>
  )
}
