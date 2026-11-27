import { asc } from 'drizzle-orm'
import type { BackupTables } from '../core/backup'
import type { AppDb } from './importBackup'
import * as t from './schema'

/** 일곱 테이블을 기본키 오름차순으로, body만 읽는다 */
export function readAllTables(db: Pick<AppDb, 'select'>): BackupTables {
  const bodies = <T>(rows: { body: T }[]) => rows.map((r) => r.body)
  return {
    routines: bodies(db.select().from(t.routines).orderBy(asc(t.routines.id)).all()),
    exercises: bodies(db.select().from(t.exercises).orderBy(asc(t.exercises.id)).all()),
    sessions: bodies(db.select().from(t.sessions).orderBy(asc(t.sessions.id)).all()),
    settings: bodies(db.select().from(t.settings).orderBy(asc(t.settings.key)).all()),
    exerciseNotes: bodies(db.select().from(t.exerciseNotes).orderBy(asc(t.exerciseNotes.recordKey)).all()),
    dietPlans: bodies(db.select().from(t.dietPlans).orderBy(asc(t.dietPlans.id)).all()),
    dietDays: bodies(db.select().from(t.dietDays).orderBy(asc(t.dietDays.date)).all()),
  }
}
