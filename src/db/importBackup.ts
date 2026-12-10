import { eq, TransactionRollbackError } from 'drizzle-orm'
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core'
import { SYNC_BOOKKEEPING_KEYS, contentDigest, sortTables, stripSecrets, toTables, type BackupFile } from '../core/backup'
import { recordTotals, type RecordTotals } from '../core/recordTotals'
import { readAllTables } from './readAll'
import { dietDayRow, dietPlanRow, exerciseNoteRow, exerciseRow, routineRow, sessionRow, settingsRow } from './rows'
import * as schema from './schema'
import { markSyncRestore } from './syncStore'

// expo-sqlite·better-sqlite3 둘 다 'sync'
export type AppDb = BaseSQLiteDatabase<'sync', unknown, typeof schema>

export type ImportOutcome =
  | { ok: true; before: RecordTotals; after: RecordTotals }
  | { ok: false; reason: 'mismatch'; before: RecordTotals; after: RecordTotals; digestMatch: boolean }
  | { ok: false; reason: 'error'; message: string }

const CHUNK = 100

function insertChunked<R extends object>(rows: R[], insert: (chunk: R[]) => void) {
  for (let i = 0; i < rows.length; i += CHUNK) insert(rows.slice(i, i + CHUNK))
}

/**
 * 백업을 기기에 넣고, 다시 읽어 잰 뒤 백업과 다르면 되돌린다. 던지지 않는다.
 * 입력은 parseBackup을 통과한 파일이다.
 */
export function importBackup(db: AppDb, file: BackupFile, now: Date, cloudAccountId?: string): ImportOutcome {
  let before: RecordTotals | undefined
  let after: RecordTotals | undefined
  let digestMatch = false
  try {
    db.transaction((tx) => {
      const sorted = sortTables(toTables(file))
      const want = { ...sorted, settings: stripSecrets(sorted.settings).filter((row) => !SYNC_BOOKKEEPING_KEYS.includes(row.key)) }
      before = recordTotals(want)
      const wantDigest = contentDigest(want)

      // 옛 데이터 변환 전 원본(PLAN v2.7 3.4)은 기기 전용 보관본이다 — 백업에 없으니 복원이 지우지 않게 옮겨 담는다
      const originals = tx.select().from(schema.settings).where(eq(schema.settings.key, 'legacyOriginals')).get()

      tx.delete(schema.routines).run()
      tx.delete(schema.exercises).run()
      tx.delete(schema.sessions).run()
      tx.delete(schema.settings).run()
      tx.delete(schema.exerciseNotes).run()
      tx.delete(schema.dietPlans).run()
      tx.delete(schema.dietDays).run()

      insertChunked(want.routines.map(routineRow), (c) => tx.insert(schema.routines).values(c).run())
      insertChunked(want.exercises.map(exerciseRow), (c) => tx.insert(schema.exercises).values(c).run())
      insertChunked(want.sessions.map(sessionRow), (c) => tx.insert(schema.sessions).values(c).run())
      insertChunked(want.settings.map(settingsRow), (c) => tx.insert(schema.settings).values(c).run())
      insertChunked(want.exerciseNotes.map(exerciseNoteRow), (c) => tx.insert(schema.exerciseNotes).values(c).run())
      insertChunked(want.dietPlans.map(dietPlanRow), (c) => tx.insert(schema.dietPlans).values(c).run())
      insertChunked(want.dietDays.map(dietDayRow), (c) => tx.insert(schema.dietDays).values(c).run())

      const back = readAllTables(tx)
      after = recordTotals(back)
      digestMatch = contentDigest(back) === wantDigest

      const same = (Object.keys(before) as (keyof RecordTotals)[]).every((k) => Object.is(before![k], after![k]))
      if (!(same && digestMatch)) tx.rollback()

      // 백업에 옛 nativeImport 행이 이미 있을 수 있다 — 이번 값으로 덮는다
      const importRow = settingsRow({ key: 'nativeImport', value: { exportedAt: file.exportedAt, importedAt: now.toISOString() } })
      tx.insert(schema.settings)
        .values(importRow)
        .onConflictDoUpdate({ target: schema.settings.key, set: { body: importRow.body } })
        .run()
      if (originals) tx.insert(schema.settings).values(originals).onConflictDoNothing().run()
      if (cloudAccountId) markSyncRestore(tx, cloudAccountId)
    })
    return { ok: true, before: before!, after: after! }
  } catch (e) {
    if (e instanceof TransactionRollbackError && before && after) {
      return { ok: false, reason: 'mismatch', before, after, digestMatch }
    }
    return { ok: false, reason: 'error', message: String((e as Error)?.message ?? e) }
  }
}
