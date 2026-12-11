import { describe, expect, it } from 'vitest'
import { achievementLabel, achievements, medalMetal, newlyEarned } from './achievements'
import { addDays } from './dates'
import exercisesJson from '../data/exercises.json'
import { completedSession } from './testFixtures'
import { makeRecordKey, type Exercise, type Session } from './types'

const never = () => false
const CATALOG = new Map((exercisesJson as unknown as Exercise[]).map((e) => [e.id, e]))
const incline = (date: string, weight = 40) => completedSession({ dayId: 'd1', date, weight, onlyExercises: ['incline-chest-press'] })

describe('업적', () => {
  it('운동 횟수: 받은 단계는 처음 넘은 날, 다음 단계까지 남은 수를 센다', () => {
    // 2026-11-02(월)부터 매주 월·목 — 12번, 6주 연속
    const days = Array.from({ length: 6 }, (_, w) => [addDays('2026-11-02', w * 7), addDays('2026-11-05', w * 7)]).flat()
    const list = achievements(days.map((d) => incline(d)), CATALOG, '2026-12-09', never)
    expect(list.find((a) => a.kind === 'workouts')).toEqual({ kind: 'workouts', value: 12, reached: { tier: 10, date: days[9] }, earned: [{ tier: 1, date: days[0] }, { tier: 10, date: days[9] }], next: 30 })
    // 12/7 주가 마지막 → 오늘(12/9)까지 6주 이어짐, 4주 연속은 넷째 주 첫 운동(11/23)에 받았다
    expect(list.find((a) => a.kind === 'streak')).toEqual({ kind: 'streak', value: 6, reached: { tier: 4, date: '2026-11-23' }, earned: [{ tier: 2, date: '2026-11-09' }, { tier: 4, date: '2026-11-23' }], next: 8 })
    // 인클라인(카탈로그 주 부위 가슴) 4세트 × 12 = 48세트 → 아직 100세트 전
    expect(list.find((a) => a.muscle === '가슴')).toMatchObject({ value: 48, reached: null, next: 100 })
  })

  it('주 연속: 끊겨도 한 번 받은 단계는 남고, 지금 값은 지금 이어지는 주다', () => {
    const weeks = ['2026-10-05', '2026-10-12', '2026-10-19', '2026-10-26', '2026-12-07'].map((d) => incline(d))
    expect(achievements(weeks, CATALOG, '2026-12-09', never).find((a) => a.kind === 'streak'))
      .toEqual({ kind: 'streak', value: 1, reached: { tier: 4, date: '2026-10-26' }, earned: [{ tier: 2, date: '2026-10-12' }, { tier: 4, date: '2026-10-26' }], next: 8 })
  })

  it('새 기록은 완료 보고처럼 종목당 하나만 세고, 첫 기록은 세지 않는다', () => {
    const list = achievements([incline('2026-12-01', 40), incline('2026-12-03', 42.5), incline('2026-12-05', 42.5)], CATALOG, '2026-12-09', never)
    expect(list.find((a) => a.kind === 'prs')).toEqual({ kind: 'prs', value: 1, reached: { tier: 1, date: '2026-12-03' }, earned: [{ tier: 1, date: '2026-12-03' }], next: 10 })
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
      { kind: 'workouts', value: 0, reached: null, earned: [], next: 1 },
      { kind: 'streak', value: 0, reached: null, earned: [], next: 2 },
      { kind: 'prs', value: 0, reached: null, earned: [], next: 1 },
    ])
  })
})

/** 인클라인 한 줄을 서로 다른 기록 키 여럿으로 — 한 운동에 새 기록 여러 개 */
const wide = (date: string, weight: number, keys: number[]): Session => {
  const s = incline(date, weight)
  return { ...s, entries: keys.map((k) => ({ ...s.entries[0], recordKey: makeRecordKey('incline-chest-press', `x${k}`) })) }
}
/** 같은 날(주 연속이 늘지 않게) 시작 시각만 다른 인클라인 n세트 */
const chest = (i: number, sets: number): Session => {
  const s = completedSession({ dayId: 'd1', date: '2026-12-01', startedAt: `2026-12-01T10:${String(i).padStart(2, '0')}:00.000Z`, onlyExercises: ['incline-chest-press'] })
  return { ...s, entries: [{ ...s.entries[0], sets: Array.from({ length: sets }, () => s.entries[0].sets[0]) }] }
}
const find = (list: ReturnType<typeof achievements>, kind: string) => list.find((a) => a.kind === kind)!

describe('메달 (v2.8 GR4)', () => {
  it('earned: 서로 다른 날 10번 마치면 운동 횟수 earned는 [1 첫날, 10 열째 날]이고 reached는 마지막 원소다', () => {
    const days = Array.from({ length: 10 }, (_, i) => addDays('2026-11-02', i))
    const a = find(achievements(days.map((d) => incline(d)), CATALOG, '2026-12-09', never), 'workouts')
    expect(a.earned).toEqual([{ tier: 1, date: days[0] }, { tier: 10, date: days[9] }])
    expect(a.reached).toEqual({ tier: 10, date: days[9] })
  })

  it('earned: 한 운동으로 새 기록이 0→12개가 되면 1·10 단계 모두 그날이다', () => {
    const keys = Array.from({ length: 12 }, (_, k) => k)
    const a = find(achievements([wide('2026-12-01', 40, keys), wide('2026-12-03', 42.5, keys)], CATALOG, '2026-12-09', never), 'prs')
    expect(a.value).toBe(12)
    expect(a.earned).toEqual([{ tier: 1, date: '2026-12-03' }, { tier: 10, date: '2026-12-03' }])
  })

  it('earned: 주 연속이 4주까지 갔다 끊기고 다시 2주가 되어도 처음 넘은 날 그대로다', () => {
    const weeks = ['2026-10-05', '2026-10-12', '2026-10-19', '2026-10-26', '2026-11-30', '2026-12-07'].map((d) => incline(d))
    const a = find(achievements(weeks, CATALOG, '2026-12-09', never), 'streak')
    expect(a.value).toBe(2)
    expect(a.earned).toEqual([{ tier: 2, date: '2026-10-12' }, { tier: 4, date: '2026-10-26' }])
  })

  it('achievementLabel prs는 "누적 새 기록 n개" — 완료 보고의 "새 기록 n개를 세웠어요"(이번 운동)와 구분', () => {
    expect(achievementLabel({ kind: 'prs' }, 10)).toBe('누적 새 기록 10개')
  })

  it('medalMetal: 단계 위치로 동·은·금, 목록 밖 단계는 던진다', () => {
    expect([1, 50, 1000].map((t) => medalMetal('workouts', t))).toEqual(['bronze', 'silver', 'gold'])
    expect([4, 8, 26].map((t) => medalMetal('streak', t))).toEqual(['bronze', 'silver', 'gold'])
    expect([100, 500, 1000].map((t) => medalMetal('muscle', t))).toEqual(['bronze', 'silver', 'gold'])
    expect([30, 200, 300].map((t) => medalMetal('prs', t))).toEqual(['bronze', 'silver', 'gold'])
    expect(() => medalMetal('workouts', 7)).toThrow()
  })

  it('newlyEarned: 이번 운동으로 가슴이 98→103세트면 가슴 100세트 하나(보조 부위는 세지 않는다)', () => {
    const before = [...Array.from({ length: 24 }, (_, i) => chest(i, 4)), chest(24, 2)]
    const today = chest(25, 5)
    const all = [...before, today]
    expect(find(achievements(before, CATALOG, '2026-12-09', never).filter((a) => a.muscle === '가슴'), 'muscle').value).toBe(98)
    expect(newlyEarned(all, today, CATALOG, '2026-12-01', never)).toEqual([{ kind: 'muscle', muscle: '가슴', tier: 100 }])
  })

  it('newlyEarned: 이 운동에서 처음 한 부위가 한 번에 100세트를 넘으면(뺀 계산에 그 부위가 없음) 그 부위 100세트', () => {
    const past = incline('2026-11-30')
    const today = { ...chest(0, 100), date: '2026-12-01' }
    const back = { ...today, entries: today.entries.map((e) => ({ ...e, recordKey: makeRecordKey('lat-pulldown', 'd1') })) }
    expect(newlyEarned([past, back], back, CATALOG, '2026-12-01', never)).toEqual([{ kind: 'muscle', muscle: '광배', tier: 100 }])
  })

  it('newlyEarned: 3주 연속이던 사람이 이번 주 첫 운동을 마치면 4주 연속, 같은 주 두 번째 운동은 없음', () => {
    const past = ['2026-11-16', '2026-11-23', '2026-11-30'].map((d) => incline(d))
    const first = incline('2026-12-07')
    const second = incline('2026-12-09')
    expect(newlyEarned([...past, first], first, CATALOG, '2026-12-07', never)).toEqual([{ kind: 'streak', tier: 4 }])
    expect(newlyEarned([...past, first, second], second, CATALOG, '2026-12-09', never)).toEqual([])
  })

  it('newlyEarned: 이 운동의 새 기록으로 누적 9→10개면 새 기록 10개', () => {
    const keys = Array.from({ length: 10 }, (_, k) => k)
    const sessions = [wide('2026-12-07', 40, keys), wide('2026-12-08', 42.5, keys.slice(0, 9)), wide('2026-12-09', 42.5, [9])]
    expect(newlyEarned(sessions, sessions[2], CATALOG, '2026-12-09', never)).toEqual([{ kind: 'prs', tier: 10 }])
  })

  it('newlyEarned: 운동 횟수는 넣지 않는다(10번째 운동이어도) — 그 답은 isMilestone(workoutOrdinal) 하나', () => {
    const sessions = Array.from({ length: 10 }, (_, i) => incline(addDays('2026-11-02', i)))
    expect(newlyEarned(sessions, sessions[9], CATALOG, '2026-11-11', never).some((m) => m.kind === 'workouts')).toBe(false)
  })
})
