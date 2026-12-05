import { index, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import type { SyncMeta } from '../core/syncEngine'
import type { SyncedEntry } from '../core/syncPlan'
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

// 동기화 장부는 SQLite에만 보관한다. readAllTables와 JSON 백업 대상에 포함하지 않는다.
export const syncLedger = sqliteTable('sync_ledger', {
  key: text('key').primaryKey().notNull(),
  body: jsonBody<SyncedEntry>(),
})

export const syncMeta = sqliteTable('sync_meta', {
  id: text('id').primaryKey().notNull(),
  body: jsonBody<SyncMeta>(),
})

export const managedExercises = sqliteTable('managed_exercises', {
  id: text('id').primaryKey(),
  body: jsonBody<Exercise>(),
})

export const managedCatalogMeta = sqliteTable('managed_catalog_meta', {
  id: text('id').primaryKey(),
  body: jsonBody<{ revision: number }>(),
})
