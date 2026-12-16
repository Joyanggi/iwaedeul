/**
 * 오늘 탭 마스코트 말풍선(사람 결정 2026-12-16): 알릴 판정(복귀·공백·증량)이 없을 때 오늘 상황을 한 줄로 말한다.
 * 할 말 후보를 모으고, 앱을 켤 때마다 그중 하나를 고른다(같은 말만 반복하지 않게). 후보가 없으면 말풍선을 숨긴다
 */
export type CoachAction = 'diet' | 'weight' | 'history'

export interface CoachLine { text: string; action?: CoachAction }

export interface CoachInput {
  /** 오늘 할 Day 이름 — 진행 중·주차형 끝이면 없다 */
  dayName?: string
  trainedToday: boolean
  strengthCount: number
  target: number
  streak: number
  kcal: number | null
  goalKcal: number | null
  weighedToday: boolean
}

export function coachLines(c: CoachInput): CoachLine[] {
  const lines: CoachLine[] = []
  if (c.trainedToday) lines.push({ text: '오늘 운동 끝! 잘했어요', action: 'history' }, { text: '오늘도 해냈어요. 멋져요', action: 'history' })
  else if (c.dayName) lines.push({ text: `오늘은 ${c.dayName} 날이에요` }, { text: `${c.dayName}, 시작해 볼까요?` })
  const left = c.target - c.strengthCount
  if (c.strengthCount > 0 && left > 0) lines.push({ text: `이번 주 ${c.strengthCount}번 했어요. ${left}번 남았어요`, action: 'history' })
  if (c.target > 0 && left <= 0) lines.push({ text: `이번 주 목표 ${c.target}번을 다 채웠어요!`, action: 'history' })
  if (c.streak >= 2) lines.push({ text: `${c.streak}주째 꾸준히 하고 있어요` })
  if (c.kcal === null) lines.push({ text: '오늘 먹은 걸 기록해 볼까요?', action: 'diet' }, { text: '오늘 뭐 드셨어요? 적어 두면 좋아요', action: 'diet' })
  else if (c.goalKcal !== null && c.goalKcal - c.kcal > 0) lines.push({ text: `오늘 ${Math.round(c.goalKcal - c.kcal)} kcal 더 먹을 수 있어요`, action: 'diet' })
  if (!c.weighedToday) lines.push({ text: '오늘 몸무게를 기록해 볼까요?', action: 'weight' })
  return lines
}

/** r은 0 이상 1 미만(켤 때 한 번 뽑은 Math.random) — 후보가 바뀌어도 같은 r로 고른다 */
export function pickCoachLine(lines: CoachLine[], r: number): CoachLine | undefined {
  return lines[Math.floor(r * lines.length)]
}
