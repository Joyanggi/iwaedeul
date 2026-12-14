import { View } from 'react-native'
import { Panel, Section, Text, useTheme } from '../ui'

/**
 * 플랜 고르기 아래 자주 묻는 질문 셋(PLAN v2.9 7절·DS9). 질문은 PLAN 그대로, 답은 앱이 실제로 하는 일만 적는다 —
 * Day는 요일이 아니라 한 운동 이력으로 고르고(`suggestNextDay`), 플랜은 시작하면 내 루틴으로 저장되며(`plans.tsx` start), 첫 무게는 비워 둔다(`planToRoutine`).
 */
export const PLAN_FAQ = [
  { q: '못 지킨 날이 있어도 돼요', a: '그럼요. 오늘 탭은 요일이 아니라 마지막으로 한 운동 다음 순서를 골라 줘요. 오래 쉬었다 오면 첫 운동을 가볍게 하자고 권해요.' },
  { q: '플랜과 루틴은 뭐가 달라요', a: '플랜은 질문에 맞춰 짜 둔 시작 구성이에요. 시작하면 내 루틴이 되고, 그 뒤에는 루틴 화면에서 종목과 세트를 마음대로 고칠 수 있어요.' },
  { q: '무게는 어떻게 정해요', a: '첫 무게는 비워 두고 시작해요. 가볍게 해 보며 맞추면 다음부터 지난 기록 무게를 채워 주고, 목표 횟수를 다 채우면 오늘 탭이 올릴 무게를 제안해요.' },
] as const

export function PlanFaq() {
  const t = useTheme()
  return <Section title="자주 묻는 질문"><Panel>
    {PLAN_FAQ.map((item) => <View key={item.q} accessible accessibilityLabel={`${item.q}. ${item.a}`} style={{ gap: t.space[1] }}>
      <Text strong accessibilityRole="header">{item.q}</Text>
      <Text tone="secondary">{item.a}</Text>
    </View>)}
  </Panel></Section>
}
