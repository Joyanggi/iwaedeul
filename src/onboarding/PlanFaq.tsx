import { useState } from 'react'
import { HelpSheet, ListRow, Panel, Section } from '../ui'

/**
 * 플랜 고르기 아래 자주 묻는 질문 셋(PLAN v2.9 7절·DS9). 질문은 PLAN 그대로, 답은 앱이 실제로 하는 일만 적는다 —
 * Day는 요일이 아니라 한 운동 이력으로 고르고(`suggestNextDay`), 플랜은 시작하면 내 루틴으로 저장되며(`plans.tsx` start), 첫 무게는 비워 둔다(`planToRoutine`).
 * #150 PF3: 질문 줄(ⓘ·화살표)을 누르면 짧은 시트(HelpSheet)에 답 — 앱의 "~가 뭔가요?"와 같은 조작. 답은 줄인 말(PLAN v2.9 23.2)
 */
export const PLAN_FAQ = [
  { q: '못 지킨 날이 있어도 돼요', a: '그럼요. 요일이 아니라 지난번 다음 순서로 골라 줘요. 오래 쉬었으면 가볍게 하자고 해요.' },
  { q: '플랜과 루틴은 뭐가 달라요', a: '플랜은 시작용 구성이에요. 시작하면 내 루틴이 되고, 루틴 화면에서 마음대로 고쳐요.' },
  { q: '무게는 어떻게 정해요', a: '첫 무게는 비워 두고 가볍게 맞춰요. 다음부터 지난 무게를 채우고, 다 채우면 올릴 무게를 알려 줘요.' },
] as const

export function PlanFaq() {
  const [open, setOpen] = useState<(typeof PLAN_FAQ)[number] | null>(null)
  return <Section title="자주 묻는 질문"><Panel style={{ padding: 0, gap: 0 }}>
    {PLAN_FAQ.map((item, index) => <ListRow key={item.q} icon="info" title={item.q} divider={index < PLAN_FAQ.length - 1} onPress={() => setOpen(item)} />)}
    {open && <HelpSheet title={open.q} lines={[open.a]} close={() => setOpen(null)} />}
  </Panel></Section>
}
