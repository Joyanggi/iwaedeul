import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react'
import { ScrollView, View } from 'react-native'
import { Text } from './Text'
import { useTheme } from './theme'

export function Screen({ children, title, headerAction, footer, scrollReset }: { children: ReactNode; title?: string; headerAction?: ReactNode; footer?: ReactNode; scrollReset?: number }) {
  const t = useTheme()
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  useEffect(() => { if (scrollReset) scrollRef.current?.scrollTo({ y: 0, animated: false }) }, [scrollReset])
  const scroll = <ScrollView ref={scrollRef}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      style={{ flex: 1, backgroundColor: t.colors.bgBody }}
      contentContainerStyle={{ paddingHorizontal: t.space[5], paddingTop: t.space[4], paddingBottom: t.space[8], gap: t.space[6] }}
    >
      {title && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
          <Text variant="largeTitle" accessibilityRole="header" style={{ fontWeight: t.weight.bold, flex: 1, minWidth: 0 }}>
            {title}
          </Text>
          {headerAction}
        </View>
      )}
      {children}
    </ScrollView>
  return footer === undefined ? scroll : <View style={{ flex: 1, backgroundColor: t.colors.bgBody }}>{scroll}{footer}</View>
}
