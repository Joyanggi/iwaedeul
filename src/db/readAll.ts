import { asc, count } from 'drizzle-orm'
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

/** 기기에 있는 세션 수 — 다시 가져오기 전에 "교체할까요?"를 물을지 정한다 */
export function countSessions(db: Pick<AppDb, 'select'>): number {
  return db.select({ n: count() }).from(t.sessions).get()?.n ?? 0
}
