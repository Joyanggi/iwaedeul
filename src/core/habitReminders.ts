import { addDays, parseDateStr, todayLocal, toDateStr } from './dates'
import type { DietDay, Session } from './types'

export const HABIT_REMINDERS_KEY = 'habitReminders'
export const habitGaps = [3, 5, 7] as const
export type HabitPreference = { workoutSince: string | null; diet: boolean; gap: number; time: string; dietTime: string }
export type HabitNotice = { id: string; at: number; kind: 'workout' | 'diet' }

export const defaultHabits: HabitPreference = { workoutSince: null, diet: false, gap: 7, time: '19:00', dietTime: '19:00' }
export const habitTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/

export function readHabitPreference(value: unknown): HabitPreference {
  if (!value || typeof value !== 'object') return defaultHabits
  const input = value as Partial<HabitPreference>
  const since = typeof input.workoutSince === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.workoutSince) &&
    toDateStr(parseDateStr(input.workoutSince)) === input.workoutSince ? input.workoutSince : null
  const time = typeof input.time === 'string' && habitTime.test(input.time) ? input.time : defaultHabits.time
  return {
    workoutSince: since,
    diet: input.diet === true,
    gap: habitGaps.find((gap) => gap === input.gap) ?? defaultHabits.gap,
    time,
    // 식단 시간이 따로 생기기 전 설정은 두 알림이 같은 시간을 썼다
    dietTime: typeof input.dietTime === 'string' && habitTime.test(input.dietTime) ? input.dietTime : time,
  }
}

export function planHabitNotices(pref: HabitPreference, sessions: Pick<Session, 'date' | 'endedAt'>[],
  dietDays: Pick<DietDay, 'date' | 'log'>[], now: Date): HabitNotice[] {
  const today = todayLocal(now)
  const notices: HabitNotice[] = []

  function add(kind: HabitNotice['kind'], date: string) {
    const [hour, minute] = (kind === 'diet' ? pref.dietTime : pref.time).split(':').map(Number)
    const at = parseDateStr(date).setHours(hour, minute, 0, 0)
    if (at > now.getTime()) notices.push({ id: `iwaedeul.habit.${kind}.${date}`, kind, at })
  }

  if (pref.workoutSince) {
    const last = sessions.reduce((date, session) =>
      session.endedAt && session.date <= today && session.date > date ? session.date : date, pref.workoutSince)
    add('workout', addDays(last, pref.gap))
  }
  if (pref.diet) {
    const recorded = new Set(dietDays.filter((day) => Boolean(day.log?.length)).map(({ date }) => date))
    for (let offset = 0; offset < 7; offset += 1) {
      const date = addDays(today, offset)
      if (!recorded.has(date)) add('diet', date)
    }
  }
  return notices
}
