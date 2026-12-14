import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react'
import { ScrollView, View } from 'react-native'
import { Text } from './Text'
import { useTheme } from './theme'

/** subtitle은 제목 바로 아래 작은 글(오늘 탭의 날짜 — PLAN v2.9 DS3 ①) */
export function Screen({ children, title, subtitle, headerAction, footer, scrollReset }: { children: ReactNode; title?: string; subtitle?: string; headerAction?: ReactNode; footer?: ReactNode; scrollReset?: number }) {
  const t = useTheme()
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  useEffect(() => { if (scrollReset) scrollRef.current?.scrollTo({ y: 0, animated: false }) }, [scrollReset])
  const scroll = <ScrollView ref={scrollRef}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      style={{ flex: 1, backgroundColor: t.colors.bgBody }}
      contentContainerStyle={{ paddingHorizontal: t.space.screen, paddingTop: t.space[4], paddingBottom: t.space[8], gap: t.space.section }}
    >
      {title && (
        <View style={{ gap: t.space[0.5] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
            <Text variant="largeTitle" accessibilityRole="header" style={{ flex: 1, minWidth: 0 }}>
              {title}
            </Text>
            {headerAction}
          </View>
          {subtitle && <Text variant="subhead" tone="secondary">{subtitle}</Text>}
        </View>
      )}
      {children}
    </ScrollView>
  return footer === undefined ? scroll : <View style={{ flex: 1, backgroundColor: t.colors.bgBody }}>{scroll}{footer}</View>
}
