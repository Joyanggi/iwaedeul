// PLAN v2.9 DS9 — ⓘ 시트 6개의 글. 결정 3 제안 문장 그대로, 주력·감각·코어만 20절 H4 (가).
import { describe, expect, it } from 'vitest'
import { EXERCISE_STYLE } from '../session/exerciseStyle'
import { HELP_TOPICS } from './helpTopics'

const text = (topic: keyof typeof HELP_TOPICS) => HELP_TOPICS[topic].lines.join(' ')

describe('DS9 ⓘ 시트 6개 문장 (결정 3)', () => {
  it('여유 횟수', () => expect(text('rir')).toBe("세트를 끝냈을 때 더 할 수 있었던 횟수예요. '힘 2회 남기기'는 두 번 더 할 힘이 남았을 때 멈추라는 뜻이에요. (전문 용어: RIR)"))
  it('가볍게 하는 날', () => expect(text('lighter')).toBe('세트를 줄이고 무게는 그대로 해서 몸을 쉬게 하는 날이에요. 피곤하면 언제든 골라도 돼요. (디로드)'))
  it('오랜만이라 가볍게', () => expect(text('return')).toBe('오래 쉬었다 오면 첫 운동은 세트와 무게를 조금 줄여요. 무시하고 평소대로 해도 돼요.'))
  it('한 번에 들 수 있는 무게', () => expect(text('e1rm')).toBe('지금 기록으로 짐작한 한 번 최대 무게예요. 실제로 들어 볼 필요는 없어요. (추정 1RM)'))
  it('들어 올린 무게', () => expect(text('volume')).toBe('세트 × 횟수 × 무게를 모두 더한 값이에요. 쉬어 가는 주에는 줄어도 괜찮아요. (볼륨)'))
  it('주력·감각·코어는 H4 (가) 문장 그대로다', () => expect(text('style')).toBe('주력은 무게를 올려 가는 주 종목, 감각은 목표 근육 느낌에 집중하는 고립 종목, 코어는 몸통 운동이에요.'))
  it('소모 칼로리(#162) — 어림값이고 남은 열량에 더하지 않는다', () => expect(text('burn')).toBe('운동 시간 × 강도 × 몸무게로 어림한 값이에요. 실제 소모는 사람마다 달라요. 하루 목표에 활동량이 이미 들어 있어서 남은 열량에는 더하지 않아요.'))
  it('H4: 주력·감각 말은 운동 방식 힌트(EXERCISE_STYLE)와 같다 — ⓘ와 칩 힌트가 다른 말을 하지 않는다', () => {
    expect(text('style')).toContain(EXERCISE_STYLE.A.hint)
    expect(text('style')).toContain(EXERCISE_STYLE.B.hint)
    expect(text('style')).toContain(EXERCISE_STYLE.core.hint)
  })
  it('지운 기능의 말(자극 점수·템포·보상작용 등)을 쓰지 않는다 — 결정 13', () => {
    expect(JSON.stringify(HELP_TOPICS)).not.toMatch(/자극 느낌|자극 점수|템포|보상작용|운동 단계|디로드 권장/)
  })
})
