import { EXERCISE_STYLE } from '../session/exerciseStyle'

export type HelpTopic = 'rir' | 'lighter' | 'return' | 'e1rm' | 'volume' | 'style' | 'recovery'

/**
 * ⓘ 시트 6개의 글(PLAN v2.9 16절 결정 3 — 제안 문장 그대로, 주력·감각·코어만 20절 H4 (가)).
 * 괄호 안 "전문 용어"는 마지막 문장 끝에 그대로 둔다(14절 "쉬운 말이 정확도를 잃는다"). 지운 기능 이름은 쓰지 않는다.
 * 쓰는 곳이 여러 화면이라 여기 한 곳에 둔다(5절은 화면 글자를 한 파일에 모으지 않는다지만, ⓘ는 같은 시트를 여러 자리에서 연다).
 */
export const HELP_TOPICS: Record<HelpTopic, { title: string; chips?: string[]; lines: string[] }> = {
  rir: {
    title: '여유 횟수가 뭔가요?',
    lines: ['세트를 끝냈을 때 더 할 수 있었던 횟수예요.', "'힘 2회 남기기'는 두 번 더 할 힘이 남았을 때 멈추라는 뜻이에요. (전문 용어: RIR)"],
  },
  lighter: {
    title: '가볍게 하는 날이 뭔가요?',
    lines: ['세트를 줄이고 무게는 그대로 해서 몸을 쉬게 하는 날이에요.', '피곤하면 언제든 골라도 돼요. (디로드)'],
  },
  return: {
    title: '오랜만이라 가볍게가 뭔가요?',
    lines: ['오래 쉬었다 오면 첫 운동은 세트와 무게를 조금 줄여요.', '무시하고 평소대로 해도 돼요.'],
  },
  // 제목은 PR 칩·분석 제목의 짧은 꼴과 맞춘다(`PR_LABEL.e1rm`, 지휘자 결정 2026-12-14)
  e1rm: {
    title: '최대 무게(추정)가 뭔가요?',
    chips: ['무게 × (1 + 횟수 ÷ 30)'],
    lines: ['지금 기록으로 짐작한 한 번 최대 무게예요.', '실제로 들어 볼 필요는 없어요. (추정 1RM)'],
  },
  volume: {
    title: '들어 올린 무게가 뭔가요?',
    chips: ['세트 × 횟수 × 무게'],
    lines: ['세트 × 횟수 × 무게를 모두 더한 값이에요.', '쉬어 가는 주에는 줄어도 괜찮아요. (볼륨)'],
  },
  // 근육 지도 아래 각주를 옮겼다(#162 3차 문구 덜어내기) — 회복은 추정이라는 것(UI-STANDARD 5-3)
  recovery: {
    title: '회복 단계가 뭔가요?',
    lines: ['세트 수와 지난 시간으로 어림한 추정이에요.', '실제 회복은 사람마다 달라요.'],
  },
  // H4 (가): 칩 힌트(`EXERCISE_STYLE`)에서 문장을 만든다 — 둘이 다른 말을 할 수 없다(코어 힌트도 "몸통 운동", 지휘자 결정)
  style: {
    title: '주력·감각·코어가 뭔가요?',
    lines: [`주력은 ${EXERCISE_STYLE.A.hint}, 감각은 ${EXERCISE_STYLE.B.hint}, 코어는 ${EXERCISE_STYLE.core.hint}이에요.`],
  },
}
