import type { BackupTables } from './backup'
import {
  ADOPT_TABLES, isSyncedRemote, localSyncRows, locallyReferencedKeys, massDeleteCount, MASS_DELETE_LIMIT, planPull, planPush, rowKey,
  stableStringify, type DigestRow, type PullAction, type RemoteChange, type RemoteSyncRow,
  type SyncedEntry, type SyncKey, type LocalSyncRow,
} from './syncPlan'

export interface SyncMeta {
  accountId: string
  email: string
  cursor: string | null
  lastSyncAt: string | null
  allowMassDelete: boolean
  replaceRemote?: boolean
  /** 소유가 바뀐 뒤 첫 동기화: 전체를 받고 장부 없는 키는 계정 값을 따른다(PLAN v2.7 3.6). 기기 변환이 세운다 */
  adoptRemote?: boolean
}

export interface SyncSnapshot {
  tables: BackupTables
  entries: SyncedEntry[]
  meta: SyncMeta
}

interface SyncDependencies {
  readSnapshot(): SyncSnapshot
  readMeta(): SyncMeta
  assertAccount(accountId: string): void
  /** 한 트랜잭션에서 현재 행을 baseText로 재확인한 뒤 데이터와 장부를 같이 반영한다. */
  applyPull(accountId: string, actions: readonly PullAction[]): { applied: number; conflicts: number }
  /** 아래 두 쓰기는 모두 여전히 같은 계정에 연결돼 있는지 확인한다. */
  recordPush(accountId: string, upserts: readonly SyncedEntry[], deletes: readonly SyncKey[]): void
  finishCycle(accountId: string, patch: Pick<SyncMeta, 'cursor' | 'lastSyncAt' | 'allowMassDelete' | 'replaceRemote' | 'adoptRemote'>): void
  digest: DigestRow
  pull(since: string | null): Promise<RemoteSyncRow[]>
  push(changes: readonly RemoteChange[]): Promise<void>
  now(): Date
}

const PULL_OVERLAP_MS = 5 * 60 * 1000

function pullSince(cursor: string | null): string | null {
  return cursor === null ? null : new Date(Date.parse(cursor) - PULL_OVERLAP_MS).toISOString()
}

function nextCursor(previous: string | null, received: readonly RemoteSyncRow[]): string | null {
  // The overlap also covers server timestamps that fall within the same millisecond.
  return received.reduce<string | null>((latest, row) => {
    const time = Date.parse(row.updatedAt)
    if (!Number.isFinite(time)) throw new Error('서버 기록의 갱신 시각을 읽을 수 없습니다.')
    if (latest === null || time > Date.parse(latest)) return row.updatedAt
    return latest
  }, previous)
}

function remoteChanges(upserts: readonly LocalSyncRow[], deletes: readonly SyncKey[]): RemoteChange[] {
  return [
    ...upserts.map(({ tbl, pk, data }) => ({ tbl, pk, data, deleted: false as const })),
    ...deletes.map(({ tbl, pk }) => ({ tbl, pk, data: null, deleted: true as const })),
  ]
}

export async function runSyncCycle(deps: SyncDependencies): Promise<
  { status: 'done'; pulled: number; pushed: number; conflicts: number }
  | { status: 'held'; deletes: number }
> {
  const meta = deps.readMeta()
  // 복원(replaceRemote)이 이긴다: 이 기기가 정답이라 계정 값을 따르지 않는다
  const received = await deps.pull(meta.replaceRemote || meta.adoptRemote ? null : pullSince(meta.cursor))
  const cursor = nextCursor(meta.cursor, received)
  const pulled = await Promise.all(received.filter(isSyncedRemote).map(async (row) => ({
    ...row,
    hash: row.deleted ? null : await deps.digest(stableStringify(row.data)),
  })))

  const before = deps.readSnapshot()
  if (meta.replaceRemote) {
    const local = await localSyncRows(before.tables, deps.digest)
    const remote = new Map<string, SyncedEntry>()
    for (const row of pulled) {
      if (row.hash !== null) remote.set(rowKey(row), { tbl: row.tbl, pk: row.pk, hash: row.hash })
    }
    const { upserts, deletes } = planPush(local, remote)
    const activeIds = new Set(before.tables.sessions.filter((row) => !row.endedAt).map((row) => row.id))
    const safeDeletes = deletes.filter((row) => row.tbl !== 'sessions' || !activeIds.has(row.pk))
    const changes = remoteChanges(upserts, safeDeletes)
    if (changes.length) {
      deps.assertAccount(meta.accountId)
      await deps.push(changes)
    }
    const staleEntries = before.entries.filter((row) => !local.has(rowKey(row)) && (row.tbl !== 'sessions' || !activeIds.has(row.pk)))
    deps.recordPush(meta.accountId, [...local.values()], staleEntries)
    deps.finishCycle(meta.accountId, { cursor, lastSyncAt: deps.now().toISOString(), allowMassDelete: false, replaceRemote: false, adoptRemote: false })
    return { status: 'done', pulled: 0, pushed: changes.length, conflicts: 0 }
  }

  const inProgress = new Set(before.tables.sessions.filter((row) => !row.endedAt).map((row) => row.id))
  const local = await localSyncRows(before.tables, deps.digest)
  const synced = new Map(before.entries.map((entry) => [rowKey(entry), entry]))
  const plan = meta.adoptRemote
    ? planPull(pulled, local, synced, inProgress, ADOPT_TABLES, locallyReferencedKeys(before.tables))
    : planPull(pulled, local, synced, inProgress)
  const applied = deps.applyPull(meta.accountId, plan.actions)

  const after = deps.readSnapshot()
  const current = await localSyncRows(after.tables, deps.digest)
  const pending = planPush(current, new Map(after.entries.map((entry) => [rowKey(entry), entry])))
  // A session in progress must never be treated as a deleted finished session.
  const activeIds = new Set(after.tables.sessions.filter((row) => !row.endedAt).map((row) => row.id))
  const deletes = pending.deletes.filter((row) => row.tbl !== 'sessions' || !activeIds.has(row.pk))
  const deletionCount = massDeleteCount(deletes)
  if (deletionCount >= MASS_DELETE_LIMIT && !after.meta.allowMassDelete) {
    return { status: 'held', deletes: deletionCount }
  }

  const changes = remoteChanges(pending.upserts, deletes)
  if (changes.length > 0) {
    deps.assertAccount(meta.accountId)
    await deps.push(changes)
    deps.recordPush(meta.accountId, pending.upserts, deletes)
  }
  // adopt는 이 바퀴가 그것으로 시작했을 때만 지운다 — 바퀴 도중 기기 변환이 세운 adopt를 덮지 않게
  deps.finishCycle(meta.accountId, { cursor, lastSyncAt: deps.now().toISOString(), allowMassDelete: false, ...(meta.adoptRemote ? { adoptRemote: false } : {}) })
  return {
    status: 'done',
    pulled: applied.applied,
    pushed: changes.length,
    conflicts: applied.conflicts + plan.skipped.filter((row) => row.reason === 'local-change').length,
  }
}

interface ReceiveDependencies extends Pick<SyncDependencies, 'digest' | 'pull' | 'now'> {
  replaceRecords(accountId: string, rows: readonly PullAction['row'][], cursor: string | null, at: string): void
}

export async function receiveAccountRecords(accountId: string, deps: ReceiveDependencies): Promise<number> {
  const received = await deps.pull(null)
  const cursor = nextCursor(null, received)
  const rows = await Promise.all(received.filter((row) => !row.deleted && isSyncedRemote(row)).map(async (row) => ({
    ...row, hash: await deps.digest(stableStringify(row.data)),
  })))
  deps.replaceRecords(accountId, rows, cursor, deps.now().toISOString())
  return rows.length
}
