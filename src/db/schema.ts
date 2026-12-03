import { index, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import type { DietDay, DietPlan, Exercise, ExerciseSetting, RoutineTemplate, Session, SettingRow } from '../core/types'

// 행 = 기본키 + 승격 열(쿼리에 쓸 값) + body(원래 객체 JSON). 읽기는 body만 쓴다.
const jsonBody = <T>() => text('body', { mode: 'json' }).$type<T>().notNull()

export const routines = sqliteTable('routines', { id: text('id').primaryKey(), body: jsonBody<RoutineTemplate>() })
export const exercises = sqliteTable('exercises', { id: text('id').primaryKey(), body: jsonBody<Exercise>() })
export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    date: text('date').notNull(),
    dayId: text('day_id').notNull(),
    routineId: text('routine_id').notNull(),
    mode: text('mode').notNull(),
    startedAt: text('started_at').notNull(),
    endedAt: text('ended_at'),
    body: jsonBody<Session>(),
  },
  (t) => [index('sessions_date').on(t.date), index('sessions_day_date').on(t.dayId, t.date)],
)
// 값 없는 행({ key }만)도 행 전체를 body에 둔다
export const settings = sqliteTable('settings', { key: text('key').primaryKey(), body: jsonBody<SettingRow>() })
export const exerciseNotes = sqliteTable('exercise_notes', { recordKey: text('record_key').primaryKey(), body: jsonBody<ExerciseSetting>() })
export const dietPlans = sqliteTable('diet_plans', { id: text('id').primaryKey(), body: jsonBody<DietPlan>() })
export const dietDays = sqliteTable('diet_days', { date: text('date').primaryKey(), body: jsonBody<DietDay>() })
