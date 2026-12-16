import { describe, expect, it } from 'vitest'
import { coachLines, pickCoachLine, type CoachInput } from './coachLine'

const base: CoachInput = { trainedToday: false, strengthCount: 0, target: 3, streak: 0, kcal: 500, goalKcal: null, weighedToday: true }

describe('마스코트 말풍선 후보', () => {
  it('알릴 일이 없으면 비어 숨긴다', () => {
    expect(coachLines(base)).toEqual([])
    expect(pickCoachLine([], 0.5)).toBeUndefined()
  })
  it('오늘 Day·주간 횟수·남은 열량·안 한 기록을 말한다', () => {
    const texts = coachLines({ ...base, dayName: 'Push', strengthCount: 1, streak: 2, goalKcal: 2000, weighedToday: false }).map((l) => l.text)
    expect(texts).toEqual(['오늘은 Push 날이에요', 'Push, 시작해 볼까요?', '이번 주 1번 했어요. 2번 남았어요', '2주째 꾸준히 하고 있어요', '오늘 1500 kcal 더 먹을 수 있어요', '오늘 몸무게를 기록해 볼까요?'])
  })
  it('오늘 했으면 Day 대신 칭찬, 목표를 채웠으면 그 말', () => {
    const texts = coachLines({ ...base, dayName: 'Push', trainedToday: true, strengthCount: 3 }).map((l) => l.text)
    expect(texts).toEqual(['오늘 운동 끝! 잘했어요', '오늘도 해냈어요. 멋져요', '이번 주 목표 3번을 다 채웠어요!'])
  })
  it('r로 고른다 — 끝값도 범위 안', () => {
    const lines = coachLines({ ...base, kcal: null })
    expect(pickCoachLine(lines, 0)?.text).toBe('오늘 먹은 걸 기록해 볼까요?')
    expect(pickCoachLine(lines, 0.999)?.text).toBe('오늘 뭐 드셨어요? 적어 두면 좋아요')
  })
})
