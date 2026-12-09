import { describe, expect, it } from 'vitest'
import { achievementLabel, achievements } from './achievements'
import { addDays } from './dates'
import exercisesJson from '../data/exercises.json'
import { completedSession } from './testFixtures'
import type { Exercise } from './types'

const never = () => false
const CATALOG = new Map((exercisesJson as unknown as Exercise[]).map((e) => [e.id, e]))
const incline = (date: string, weight = 40) => completedSession({ dayId: 'd1', date, weight, onlyExercises: ['incline-chest-press'] })

describe('업적', () => {
  it('운동 횟수: 받은 단계는 처음 넘은 날, 다음 단계까지 남은 수를 센다', () => {
    // 2026-11-02(월)부터 매주 월·목 — 12번, 6주 연속
    const days = Array.from({ length: 6 }, (_, w) => [addDays('2026-11-02', w * 7), addDays('2026-11-05', w * 7)]).flat()
    const list = achievements(days.map((d) => incline(d)), CATALOG, '2026-12-09', never)
    expect(list.find((a) => a.kind === 'workouts')).toEqual({ kind: 'workouts', value: 12, reached: { tier: 10, date: days[9] }, next: 30 })
    // 12/7 주가 마지막 → 오늘(12/9)까지 6주 이어짐, 4주 연속은 넷째 주 첫 운동(11/23)에 받았다
    expect(list.find((a) => a.kind === 'streak')).toEqual({ kind: 'streak', value: 6, reached: { tier: 4, date: '2026-11-23' }, next: 8 })
    // 인클라인(카탈로그 주 부위 가슴) 4세트 × 12 = 48세트 → 아직 100세트 전
    expect(list.find((a) => a.muscle === '가슴')).toMatchObject({ value: 48, reached: null, next: 100 })
  })

  it('주 연속: 끊겨도 한 번 받은 단계는 남고, 지금 값은 지금 이어지는 주다', () => {
    const weeks = ['2026-10-05', '2026-10-12', '2026-10-19', '2026-10-26', '2026-12-07'].map((d) => incline(d))
    expect(achievements(weeks, CATALOG, '2026-12-09', never).find((a) => a.kind === 'streak'))
      .toEqual({ kind: 'streak', value: 1, reached: { tier: 4, date: '2026-10-26' }, next: 8 })
  })

  it('새 기록은 완료 보고처럼 종목당 하나만 세고, 첫 기록은 세지 않는다', () => {
    const list = achievements([incline('2026-12-01', 40), incline('2026-12-03', 42.5), incline('2026-12-05', 42.5)], CATALOG, '2026-12-09', never)
    expect(list.find((a) => a.kind === 'prs')).toEqual({ kind: 'prs', value: 1, reached: { tier: 1, date: '2026-12-03' }, next: 10 })
  })

  it('부위 누적 세트는 카탈로그 주 부위로 세서 루틴을 지워도 남고, 많은 순으로', () => {
    const day = (date: string) => completedSession({ dayId: 'd1', date, onlyExercises: ['incline-chest-press', 'rear-delt-fly'] })
    // 지운 루틴의 기록도 센다 — 받은 업적이 사라지면 안 된다
    const sessions = Array.from({ length: 25 }, (_, i) => ({ ...day(addDays('2026-10-01', i * 2)), routineId: 'deleted' }))
    const muscles = achievements(sessions, CATALOG, '2026-12-09', never).filter((a) => a.kind === 'muscle')
    // 인클라인 4세트 × 25 = 100(가슴) → 25번째 날에 100세트, 리어 델트 2세트 × 25 = 50
    expect(muscles.map((a) => [a.muscle, a.value])).toEqual([['가슴', 100], ['후면어깨', 50]])
    expect(muscles[0].reached).toEqual({ tier: 100, date: addDays('2026-10-01', 48) })
    expect(achievementLabel(muscles[0], 500)).toBe('가슴 500세트')
  })

  it('기록이 없으면 다 0이고 첫 단계가 다음이다', () => {
    expect(achievements([], CATALOG, '2026-12-09', never)).toEqual([
      { kind: 'workouts', value: 0, reached: null, next: 1 },
      { kind: 'streak', value: 0, reached: null, next: 2 },
      { kind: 'prs', value: 0, reached: null, next: 1 },
    ])
  })
})
