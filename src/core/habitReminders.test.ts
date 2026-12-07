import { describe, expect, it } from 'vitest'
import { defaultHabits, planHabitNotices, readHabitPreference } from './habitReminders'

const now = new Date(2026, 11, 5, 15)
const preferences = { ...defaultHabits, workoutSince: '2026-12-02', gap: 3, diet: true }
const meal = { id: 'meal', name: '밥', qty: '100g', time: '12:00', count: 1 }

describe('기록 알림', () => {
  it('오늘 식단이 있으면 건너뛰고 운동 공백에는 한 건만 정해진 시각에 등록한다', () => {
    const notices = planHabitNotices(preferences, [], [{ date: '2026-12-05', log: [meal] }], now)
    expect(notices.filter(({ kind }) => kind === 'workout')).toEqual([{
      id: 'iwaedeul.habit.workout.2026-12-05', at: new Date(2026, 11, 5, 19).getTime(), kind: 'workout',
    }])
    expect(notices.filter(({ kind }) => kind === 'diet')).toHaveLength(6)
    expect(notices.map(({ id }) => id)).not.toContain('iwaedeul.habit.diet.2026-12-05')
  })

  it('완료한 운동만 공백을 다시 세고 이미 지나간 알림은 되살리지 않는다', () => {
    const pref = { ...preferences, diet: false }
    expect(planHabitNotices(pref, [{ date: '2026-12-05' }], [], now)[0].id).toBe('iwaedeul.habit.workout.2026-12-05')
    expect(planHabitNotices(pref, [{ date: '2026-12-05', endedAt: now.toISOString() }], [], now)[0].id)
      .toBe('iwaedeul.habit.workout.2026-12-08')
    expect(planHabitNotices(pref, [], [], new Date(2026, 11, 6, 15))).toEqual([])
    expect(planHabitNotices(defaultHabits, [], [], now)).toEqual([])
  })

  it('잘못된 이전 설정에서 시간을 복원하고 알림을 새로 켜지 않는다', () => {
    expect(readHabitPreference({ workoutSince: '2026-02-31', diet: 'yes', gap: 30, time: '29:99' })).toEqual(defaultHabits)
  })

  it('식단 알림은 따로 정한 시간에 울리고, 예전 설정은 운동 알림 시간을 이어받는다', () => {
    expect(readHabitPreference({ diet: true, time: '08:30' }).dietTime).toBe('08:30')
    const pref = readHabitPreference({ ...preferences, time: '19:00', dietTime: '21:15' })
    const notices = planHabitNotices(pref, [], [], now)
    expect(notices.find(({ kind }) => kind === 'diet')?.at).toBe(new Date(2026, 11, 5, 21, 15).getTime())
    expect(notices.find(({ kind }) => kind === 'workout')?.at).toBe(new Date(2026, 11, 5, 19).getTime())
  })
})
