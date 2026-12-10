import { eq, inArray } from 'drizzle-orm'
import type { SyncMeta, SyncSnapshot } from '../core/syncEngine'
import { hasUserData, isSyncedRemote, isSyncedRow, pkOf, referencedLocalRows, rowKey, stableStringify, syncTables, type PullAction, type SyncedEntry, type SyncKey } from '../core/syncPlan'
import type { BackupTables } from '../core/backup'
import type { AppDb } from './importBackup'
import { readAllTables } from './readAll'
import { dietDayRow, dietPlanRow, exerciseNoteRow, exerciseRow, routineRow, sessionRow, settingsRow } from './rows'
import * as t from './schema'

const metaId = 'active'

export function readSyncMeta(db: AppDb): SyncMeta | undefined {
  return db.select().from(t.syncMeta).where(eq(t.syncMeta.id, metaId)).get()?.body
}

function requireAccount(db: AppDb, accountId: string): SyncMeta {
  const meta = readSyncMeta(db)
  if (meta?.accountId !== accountId) throw new Error('동기화 계정이 바뀌었습니다.')
  return meta
}

function writeSyncMeta(db: AppDb, body: SyncMeta) {
  db.insert(t.syncMeta).values({ id: metaId, body }).onConflictDoUpdate({ target: t.syncMeta.id, set: { body } }).run()
}

export function linkSyncAccount(db: AppDb, accountId: string, email: string) {
  db.transaction((tx) => {
    const previous = readSyncMeta(tx)
    if (previous?.accountId === accountId) {
      writeSyncMeta(tx, { ...previous, email })
      return
    }
    if (previous) {
      const tables = readAllTables(tx)
      if (hasUserData(tables) || tables.sessions.some((row) => !row.endedAt)) {
        throw new Error('이 기기에는 다른 계정의 기록이 남아 있습니다.')
      }
    }
    tx.delete(t.syncLedger).run()
    writeSyncMeta(tx, { accountId, email, cursor: null, lastSyncAt: null, allowMassDelete: false })
  })
}

export function forgetSyncAccount(db: AppDb, accountId: string) {
  db.transaction((tx) => {
    requireAccount(tx, accountId)
    tx.delete(t.syncLedger).run()
    tx.delete(t.syncMeta).run()
  })
}

export function approveSyncDeletions(db: AppDb, accountId: string) {
  db.transaction((tx) => writeSyncMeta(tx, { ...requireAccount(tx, accountId), allowMassDelete: true }))
}

/** 연결된 기기면 다음 동기화를 "전체 받기 + 장부 없는 행은 계정 값"으로 돈다(PLAN v2.7 3.6). 연결 여부를 돌려준다 */
export function markSyncAdopt(db: AppDb): boolean {
  const meta = readSyncMeta(db)
  if (meta) writeSyncMeta(db, { ...meta, adoptRemote: true, cursor: null })
  return meta !== undefined
}

export function markSyncRestore(db: AppDb, accountId: string) {
  const meta = requireAccount(db, accountId)
  writeSyncMeta(db, { ...meta, replaceRemote: true })
}

function writeRecord(db: AppDb, row: PullAction['row']) {
  const { tbl, pk, data } = row
  switch (tbl) {
    case 'routines':
      if (row.deleted) db.delete(t.routines).where(eq(t.routines.id, pk)).run()
      else db.insert(t.routines).values(routineRow(data as BackupTables['routines'][number]))
        .onConflictDoUpdate({ target: t.routines.id, set: { body: data as BackupTables['routines'][number] } }).run()
      break
    case 'exercises':
      if (row.deleted) db.delete(t.exercises).where(eq(t.exercises.id, pk)).run()
      else db.insert(t.exercises).values(exerciseRow(data as BackupTables['exercises'][number]))
        .onConflictDoUpdate({ target: t.exercises.id, set: { body: data as BackupTables['exercises'][number] } }).run()
      break
    case 'sessions':
      if (row.deleted) db.delete(t.sessions).where(eq(t.sessions.id, pk)).run()
      else {
        const next = sessionRow(data as BackupTables['sessions'][number])
        db.insert(t.sessions).values(next).onConflictDoUpdate({ target: t.sessions.id, set: next }).run()
      }
      break
    case 'settings':
      if (row.deleted) db.delete(t.settings).where(eq(t.settings.key, pk)).run()
      else db.insert(t.settings).values(settingsRow(data as BackupTables['settings'][number]))
        .onConflictDoUpdate({ target: t.settings.key, set: { body: data as BackupTables['settings'][number] } }).run()
      break
    case 'exerciseNotes':
      if (row.deleted) db.delete(t.exerciseNotes).where(eq(t.exerciseNotes.recordKey, pk)).run()
      else db.insert(t.exerciseNotes).values(exerciseNoteRow(data as BackupTables['exerciseNotes'][number]))
        .onConflictDoUpdate({ target: t.exerciseNotes.recordKey, set: { body: data as BackupTables['exerciseNotes'][number] } }).run()
      break
    case 'dietPlans':
      if (row.deleted) db.delete(t.dietPlans).where(eq(t.dietPlans.id, pk)).run()
      else db.insert(t.dietPlans).values(dietPlanRow(data as BackupTables['dietPlans'][number]))
        .onConflictDoUpdate({ target: t.dietPlans.id, set: { body: data as BackupTables['dietPlans'][number] } }).run()
      break
    case 'dietDays':
      if (row.deleted) db.delete(t.dietDays).where(eq(t.dietDays.date, pk)).run()
      else db.insert(t.dietDays).values(dietDayRow(data as BackupTables['dietDays'][number]))
        .onConflictDoUpdate({ target: t.dietDays.date, set: { body: data as BackupTables['dietDays'][number] } }).run()
      break
  }
}

/**
 * 장부 저장 키. 메모리에서 쓰는 rowKey는 NUL로 나누는데, 기기의 SQLite(expo-sqlite)는 NUL에서 문자열을 잘라
 * 모든 행이 'sessions' 같은 키 하나로 겹쳐 버린다 — 그러면 장부가 비어 보여 삭제가 서버에 안 가고 지운 기록이
 * 되살아났다. 표 이름에는 ':'가 없으니 첫 ':'로 갈라 읽을 수 있다.
 */
export function ledgerKey({ tbl, pk }: SyncKey) {
  return `${tbl}:${pk}`
}

function writeLedger(db: AppDb, { tbl, pk }: SyncKey, hash: string | null) {
  const key = ledgerKey({ tbl, pk })
  if (hash === null) {
    db.delete(t.syncLedger).where(eq(t.syncLedger.key, key)).run()
  } else {
    const body = { tbl, pk, hash }
    db.insert(t.syncLedger).values({ key, body }).onConflictDoUpdate({ target: t.syncLedger.key, set: { body } }).run()
  }
}

export function createSyncStore(db: AppDb, accountId: string) {
  // NUL에서 잘려 표 이름만 남은 예전 장부 줄(키가 'sessions'처럼 표 이름 그대로)만 지운다.
  // 잘리지 않은 줄은 건드리지 않는다 — 장부가 비면 지운 기록이 되살아날 수 있다
  db.delete(t.syncLedger).where(inArray(t.syncLedger.key, [...syncTables])).run()
  return {
    readSnapshot(): SyncSnapshot {
      return db.transaction((tx) => ({
        meta: requireAccount(tx, accountId),
        tables: readAllTables(tx),
        entries: tx.select().from(t.syncLedger).all().map((row) => row.body),
      }))
    },
    readMeta(): SyncMeta {
      return requireAccount(db, accountId)
    },
    assertAccount(expectedAccount: string) {
      requireAccount(db, expectedAccount)
    },
    applyPull(expectedAccount: string, actions: readonly PullAction[]) {
      return db.transaction((tx) => {
        requireAccount(tx, expectedAccount)
        if (actions.length === 0) return { applied: 0, conflicts: 0 }
        const tables = readAllTables(tx)
        const current = new Map<string, string>()
        for (const tbl of syncTables) {
          for (const record of tables[tbl]) {
            const pk = pkOf(tbl, record)
            if (pk !== undefined) current.set(rowKey({ tbl, pk }), stableStringify(record))
          }
        }
        let applied = 0
        let conflicts = 0
        for (const action of actions) {
          const { row } = action
          const key = rowKey(row)
          const before = current.get(key) ?? null
          if (before !== action.baseText || !isSyncedRemote(row)) {
            conflicts += 1
            continue
          }
          const next = row.deleted ? null : stableStringify(row.data)
          if (next !== before) {
            writeRecord(tx, row)
            applied += 1
          }
          if (next === null) current.delete(key)
          else current.set(key, next)
          writeLedger(tx, row, row.hash)
        }
        return { applied, conflicts }
      })
    },
    replaceRecords(expectedAccount: string, rows: readonly PullAction['row'][], cursor: string | null, at: string) {
      db.transaction((tx) => {
        const meta = requireAccount(tx, expectedAccount)
        const tables = readAllTables(tx)
        if (tables.sessions.some((row) => !row.endedAt)) throw new Error('운동을 마친 뒤 계정 기록을 받을 수 있습니다.')
        for (const tbl of syncTables) {
          for (const record of tables[tbl]) {
            const pk = pkOf(tbl, record)
            if (pk !== undefined && isSyncedRow(tbl, record)) {
              writeRecord(tx, { tbl, pk, deleted: true, data: null, hash: null, updatedAt: at })
            }
          }
        }
        tx.delete(t.syncLedger).run()
        const accepted = rows.filter((row) => !row.deleted && isSyncedRemote(row) && row.hash !== null)
        for (const row of accepted) {
          writeRecord(tx, row)
          writeLedger(tx, row, row.hash)
        }
        // 받은 기록이 가리키는데 계정에 없는 로컬 행은 남긴다. 장부가 없어 다음 동기화에 올라간다(PLAN v2.7 3.6)
        for (const row of referencedLocalRows(tables, accepted)) writeRecord(tx, { ...row, hash: null, updatedAt: at })
        writeSyncMeta(tx, { ...meta, cursor, lastSyncAt: at, allowMassDelete: false, replaceRemote: false, adoptRemote: false })
      })
    },
    recordPush(expectedAccount: string, upserts: readonly SyncedEntry[], deletes: readonly SyncKey[]) {
      db.transaction((tx) => {
        requireAccount(tx, expectedAccount)
        for (const row of upserts) writeLedger(tx, row, row.hash)
        for (const row of deletes) writeLedger(tx, row, null)
      })
    },
    finishCycle(expectedAccount: string, patch: Pick<SyncMeta, 'cursor' | 'lastSyncAt' | 'allowMassDelete' | 'replaceRemote' | 'adoptRemote'>) {
      db.transaction((tx) => writeSyncMeta(tx, { ...requireAccount(tx, expectedAccount), ...patch }))
    },
  }
}
