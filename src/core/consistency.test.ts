import { describe, expect, it } from 'vitest'
import { footprintGrid, isMilestone, monthOrdinal, previousSameDay, reachedWeekGoal, volumeAnalogy, weekStreak, workoutFootprint, workoutOrdinal } from './consistency'
import { completedSession } from './testFixtures'
import type { Session } from './types'

const done = (date: string, hour = 18) => completedSession({ dayId: 'd1', date, startedAt: `${date}T${String(hour).padStart(2, '0')}:00:00.000Z` })
const empty = (date: string): Session => ({ ...done(date), entries: done(date).entries.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, done: false })) })) })
const open = (date: string): Session => ({ ...done(date), endedAt: undefined })

describe('weekStreak', () => {
  // 2026-12-07은 월요일
  it('이번 주까지 이어진 주를 센다', () => {
    expect(weekStreak([done('2026-12-07'), done('2026-12-02'), done('2026-11-24')], '2026-12-08')).toBe(3)
  })
  it('이번 주에 아직 안 했으면 지난주까지로 센다', () => {
    expect(weekStreak([done('2026-12-02'), done('2026-11-24')], '2026-12-07')).toBe(2)
  })
  it('한 주를 건너뛰면 끊긴다', () => {
    expect(weekStreak([done('2026-12-07'), done('2026-11-24')], '2026-12-08')).toBe(1)
  })
  it('진행 중 기록은 이어 주지 않고, 마친 기록은 홈·달력과 같이 센다', () => {
    expect(weekStreak([open('2026-12-07')], '2026-12-08')).toBe(0)
    expect(weekStreak([empty('2026-12-07')], '2026-12-08')).toBe(1)
  })
})

describe('monthOrdinal', () => {
  it('같은 달에서 시작 시각 순 몇 번째인지', () => {
    const a = done('2026-12-01'), b = done('2026-12-07', 9), c = done('2026-12-07', 20), prev = done('2026-11-30')
    const all = [c, a, prev, b, open('2026-12-05')]
    expect(monthOrdinal(all, a)).toBe(1)
    expect(monthOrdinal(all, b)).toBe(2)
    expect(monthOrdinal(all, c)).toBe(3)
    expect(monthOrdinal(all, open('2026-12-05'))).toBeNull()
  })
})

describe('누적 횟수·이번 주 목표·지난번', () => {
  // 2026-12-07은 월요일
  const prev = done('2026-11-30'), a = done('2026-12-07', 9), b = done('2026-12-08'), c = done('2026-12-09')
  const all = [c, open('2026-12-08'), a, prev, b]
  it('지금까지 마친 운동 중 몇 번째인지, 진행 중은 세지 않는다', () => {
    expect(workoutOrdinal(all, prev)).toBe(1)
    expect(workoutOrdinal(all, b)).toBe(3)
    expect(workoutOrdinal(all, open('2026-12-08'))).toBeNull()
  })
  it('이정표 횟수만 축하한다', () => {
    expect([1, 10, 100].map(isMilestone)).toEqual([true, true, true])
    expect([2, 11, null].map(isMilestone)).toEqual([false, false, false])
  })
  it('이번 주 목표를 막 채운 운동에서만 참', () => {
    expect(reachedWeekGoal(all, a, 2)).toBe(false)
    expect(reachedWeekGoal(all, b, 2)).toBe(true)
    expect(reachedWeekGoal(all, c, 2)).toBe(false)
    expect(reachedWeekGoal(all, b, 0)).toBe(false)
  })
  it('같은 루틴·Day의 바로 전 마친 운동', () => {
    const other = { ...done('2026-12-08', 7), dayId: 'd2' }
    expect(previousSameDay([...all, other], c)?.id).toBe(b.id)
    expect(previousSameDay(all, prev)).toBeUndefined()
  })
})

describe('volumeAnalogy', () => {
  it('가장 큰 맞는 사물로, 소수 한 자리까지 내려 적는다', () => {
    expect(volumeAnalogy(50)).toBeNull()
    expect(volumeAnalogy(100)).toBe('냉장고 1대를 들어 올린 셈이에요')
    expect(volumeAnalogy(1_650)).toBe('경차 1.6대를 들어 올린 셈이에요')
    expect(volumeAnalogy(6_052)).toBe('코끼리 1마리를 들어 올린 셈이에요')
    expect(volumeAnalogy(25_000)).toBe('시내버스 2.2대를 들어 올린 셈이에요')
  })
})

describe('workoutFootprint', () => {
  it('마지막 열이 이번 주이고 미래 날짜를 표시한다', () => {
    const grid = workoutFootprint([done('2026-12-07'), done('2026-12-07', 20), done('2026-11-30')], '2026-12-08', 2)
    expect(grid).toHaveLength(2)
    expect(grid[0][0]).toEqual({ date: '2026-11-30', count: 1, future: false })
    expect(grid[1][0]).toEqual({ date: '2026-12-07', count: 2, future: false })
    expect(grid[1][2]).toEqual({ date: '2026-12-09', count: 0, future: true })
  })
  it('footprintGrid: 날짜별 횟수를 그대로 칸에 — 칸 수는 주 × 7, 기간 밖 날짜는 버린다', () => {
    const grid = footprintGrid(new Map([['2026-12-08', 3], ['2026-11-01', 9]]), '2026-12-08', 2)
    expect(grid.flat()).toHaveLength(14)
    expect(grid.flat().reduce((n, d) => n + d.count, 0)).toBe(3)
    expect(grid[1][1]).toEqual({ date: '2026-12-08', count: 3, future: false })
  })
})
