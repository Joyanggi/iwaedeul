import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { Text } from './Text'
import { sectionFace, type SectionTone } from './tones'
import { SurfaceContext, useTheme } from './theme'

/**
 * 카드(PLAN v2.9 3.2). 안쪽 여백(space.card)은 Panel이 맡는다 — ListRow 목록은 카드 끝까지 닿아야 해서.
 * hero = accent.fill 면 + 반경 hero, 안의 Text·Icon·Button이 흰 글자·흰 면으로 바뀐다(화면당 하나). 그림자는 쓰지 않는다.
 */
/**
 * trailing은 제목 줄 오른쪽 작은 글(분석 › 메달 묶음의 "받은 메달 n개").
 * card={false}면 제목만 같고 카드 면 없이 화면 바탕 위에 놓는다(메달 묶음 — 시안 compare-medals)
 */
export function Section({ title, children, tone = 'neutral', trailing, card = true }: { title?: string; children: ReactNode; tone?: SectionTone; trailing?: ReactNode; card?: boolean }) {
  const t = useTheme()
  const hero = tone === 'hero'
  return (
    <View style={{ gap: t.space[2] }}>
      {title && (
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: t.space[2], paddingHorizontal: t.space[1] }}>
          <Text variant="title3" accessibilityRole="header" style={{ flex: 1, letterSpacing: -0.2 }}>
            {title}
          </Text>
          {trailing}
        </View>
      )}
      {card ? <View style={{ backgroundColor: sectionFace(t.colors, tone), borderRadius: hero ? t.radius.hero : t.radius.card, overflow: 'hidden',
        borderWidth: t.scheme === 'dark' && !hero ? StyleSheet.hairlineWidth : 0, borderColor: t.colors.cardEdge }}>
        <SurfaceContext.Provider value={tone}>{children}</SurfaceContext.Provider>
      </View> : <SurfaceContext.Provider value="body">{children}</SurfaceContext.Provider>}
    </View>
  )
}
