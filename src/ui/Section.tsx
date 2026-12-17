import { useContext, type ReactNode } from 'react'
import { View } from 'react-native'
import { Text } from './Text'
import { sectionFace, type SectionTone } from './tones'
import { SubSectionContext, SurfaceContext, useTheme } from './theme'

/**
 * 카드(PLAN v2.9 3.2). 안쪽 여백(space.card)은 Panel이 맡는다 — ListRow 목록은 카드 끝까지 닿아야 해서.
 * hero = accent.fill 면 + 반경 hero, 안의 Text·Icon·Button이 흰 글자·흰 면으로 바뀐다(화면당 하나). 그림자는 쓰지 않는다.
 */
/**
 * trailing은 제목 줄 오른쪽 작은 글(분석 › 메달 묶음의 "받은 메달 n개").
 * card={false}면 제목만 같고 카드 면 없이 화면 바탕 위에 놓는다(메달 묶음 — 시안 compare-medals)
 * 제목은 크고 굵게(식단 '오늘 먹은 것' 크기 title1 — 설정 앱식 작은 묶음 제목을 걷어냄, #162 사람 결정 2026-12-17), 시트 안·묶음 이름 아래에서는 한 단계 작게
 * grow면 부모 높이를 채운다 — 나란한 2열 타일(오늘 몸무게·이번 주)의 카드 높이를 맞춘다
 */
export function Section({ title, children, tone = 'neutral', trailing, card = true, grow = false }: { title?: string; children: ReactNode; tone?: SectionTone; trailing?: ReactNode; card?: boolean; grow?: boolean }) {
  const t = useTheme()
  const hero = tone === 'hero'
  const nested = useContext(SubSectionContext)
  return (
    <View style={{ gap: t.space[2], flexGrow: grow ? 1 : 0 }}>
      {title && (
        // 가운데 정렬: baseline이면 글자 아닌 trailing(세그먼트·ⓘ)이 줄 높이에서 빠져 아래 카드와 겹친다(운동 기록 [캘린더|리스트], 실기기 2026-12-16)
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], paddingHorizontal: t.space[1] }}>
          <Text variant={nested ? 'title2' : 'title1'} accessibilityRole="header" style={{ flex: 1, letterSpacing: -0.2 }}>
            {title}
          </Text>
          {trailing}
        </View>
      )}
      {card ? <View style={{ backgroundColor: sectionFace(t.colors, tone), borderRadius: hero ? t.radius.hero : t.radius.card, overflow: 'hidden', flexGrow: grow ? 1 : 0 }}>
        <SurfaceContext.Provider value={tone}>{children}</SurfaceContext.Provider>
      </View> : <SurfaceContext.Provider value="body">{children}</SurfaceContext.Provider>}
    </View>
  )
}
