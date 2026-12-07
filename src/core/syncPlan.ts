import { SYNC_BOOKKEEPING_KEYS, type BackupTables } from './backup'
import { GYMBOX_CATALOG, GYMBOX_INSTALLED_KEY, GYMBOX_ROUTINE } from './gymbox'
import { HABIT_REMINDERS_KEY } from './habitReminders'
import { isSecretSettingKey } from './secrets'
import { BUNDLED_DIET_PLANS, BUNDLED_EXERCISES, BUNDLED_ROUTINE } from './seed'

const primaryKeys = {
  routines: 'id',
  exercises: 'id',
  sessions: 'id',
  settings: 'key',
  exerciseNotes: 'recordKey',
  dietPlans: 'id',
  dietDays: 'date',
} as const satisfies Record<keyof BackupTables, string>

export type SyncTable = keyof typeof primaryKeys
export const syncTables = Object.keys(primaryKeys) as SyncTable[]

const bundledRoutineIds = new Set([BUNDLED_ROUTINE.id, GYMBOX_ROUTINE.id])
const bundledExerciseIds = new Set([...BUNDLED_EXERCISES, ...GYMBOX_CATALOG].map((row) => row.id))
const bundledDietPlanIds = new Set(BUNDLED_DIET_PLANS.map((row) => row.id))
const deviceSettingKeys = new Set([
  ...SYNC_BOOKKEEPING_KEYS,
  'seededRoutineRevision',
  'seededDietRevision',
  'soundVolume',
  'duckOthers',
  'themePreference',
  'ignoreSilent',
  HABIT_REMINDERS_KEY,
  GYMBOX_INSTALLED_KEY,
])

export interface SyncKey {
  tbl: SyncTable
  pk: string
}

export interface SyncedEntry extends SyncKey {
  hash: string
}

export interface LocalSyncRow extends SyncedEntry {
  data: unknown
  text: string
}

export type RemoteChange = SyncKey & ({ deleted: false; data: unknown } | { deleted: true; data: null })
export type RemoteSyncRow = RemoteChange & { updatedAt: string }
export type PulledRow = RemoteSyncRow & { hash: string | null }

export interface PullAction extends SyncKey {
  row: PulledRow
  baseText: string | null
}

export interface PullPlan {
  actions: PullAction[]
  skipped: { key: string; reason: 'local-change' | 'open-session' | 'not-synced' }[]
}

export type DigestRow = (text: string) => Promise<string>

function field(row: unknown, key: string): unknown {
  return row !== null && typeof row === 'object' && Object.hasOwn(row, key)
    ? (row as Record<string, unknown>)[key]
    : undefined
}

export function pkOf(tbl: SyncTable, row: unknown): string | undefined {
  const pk = field(row, primaryKeys[tbl])
  return typeof pk === 'string' && validKey(pk) ? pk : undefined
}

export function rowKey({ tbl, pk }: SyncKey): string {
  return `${tbl}\u0000${pk}`
}

function validKey(pk: string): boolean {
  return pk.length > 0 && !pk.includes('\u0000') && Array.from(pk).length <= 200
}

export function isSyncedKey(tbl: SyncTable, pk: string): boolean {
  if (!validKey(pk)) return false
  switch (tbl) {
    case 'routines': return !bundledRoutineIds.has(pk)
    case 'exercises': return !bundledExerciseIds.has(pk)
    case 'dietPlans': return !bundledDietPlanIds.has(pk)
    case 'settings': return !deviceSettingKeys.has(pk) && !isSecretSettingKey(pk)
    default: return true
  }
}

export function isSyncedRow(tbl: SyncTable, row: unknown): boolean {
  const pk = pkOf(tbl, row)
  if (pk === undefined || !isSyncedKey(tbl, pk)) return false
  if (tbl === 'exercises') return field(row, 'custom') === true
  if (tbl === 'sessions') {
    const endedAt = field(row, 'endedAt')
    return typeof endedAt === 'string' && endedAt.length > 0
  }
  return true
}

export function stableStringify(value: unknown): string {
  const text = JSON.stringify(value, (_key, item: unknown) => {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) return item
    const record = item as Record<string, unknown>
    return Object.fromEntries(Object.keys(record).sort().map((key) => [key, record[key]]))
  })
  if (text === undefined) throw new TypeError('동기화할 값은 JSON으로 표현할 수 있어야 합니다.')
  return text
}

export async function localSyncRows(tables: BackupTables, digest: DigestRow): Promise<Map<string, LocalSyncRow>> {
  const entries: [string, LocalSyncRow][] = []
  for (const tbl of syncTables) {
    for (const data of tables[tbl]) {
      const pk = pkOf(tbl, data)
      if (pk === undefined || !isSyncedRow(tbl, data)) continue
      const text = stableStringify(data)
      const row = { tbl, pk, data, text, hash: await digest(text) }
      entries.push([rowKey(row), row])
    }
  }
  return new Map(entries)
}

export function isSyncedRemote(row: RemoteSyncRow): boolean {
  return row.deleted
    ? isSyncedKey(row.tbl, row.pk)
    : pkOf(row.tbl, row.data) === row.pk && isSyncedRow(row.tbl, row.data)
}

export function planPush(local: ReadonlyMap<string, LocalSyncRow>, synced: ReadonlyMap<string, SyncedEntry>) {
  return {
    upserts: [...local].filter(([key, row]) => synced.get(key)?.hash !== row.hash).map(([, row]) => row),
    deletes: [...synced].filter(([key, row]) => isSyncedKey(row.tbl, row.pk) && !local.has(key))
      .map(([, { tbl, pk }]) => ({ tbl, pk })),
  }
}

export function planPull(
  pulled: readonly PulledRow[],
  local: ReadonlyMap<string, LocalSyncRow>,
  synced: ReadonlyMap<string, SyncedEntry>,
  openSessionIds: ReadonlySet<string>,
): PullPlan {
  const actions: PullAction[] = []
  const skipped: PullPlan['skipped'] = []
  for (const row of pulled) {
    const key = rowKey(row)
    const current = local.get(key)
    if (!isSyncedRemote(row)) {
      skipped.push({ key, reason: 'not-synced' })
    } else if (row.tbl === 'sessions' && openSessionIds.has(row.pk)) {
      skipped.push({ key, reason: 'open-session' })
    } else if ((current?.hash ?? null) !== row.hash && current?.hash !== synced.get(key)?.hash) {
      skipped.push({ key, reason: 'local-change' })
    } else {
      actions.push({ tbl: row.tbl, pk: row.pk, row, baseText: current?.text ?? null })
    }
  }
  return { actions, skipped }
}

export const MASS_DELETE_LIMIT = 10

export function massDeleteCount(deletes: readonly SyncKey[]): number {
  return deletes.filter((row) => row.tbl !== 'settings').length
}

export function hasUserData(tables: BackupTables): boolean {
  return syncTables.some((tbl) => tbl !== 'settings' && tables[tbl].some((row) => isSyncedRow(tbl, row)))
}

export function joinCase({ linkedAccountId, accountId, serverHasData, localHasUserData }: {
  linkedAccountId: string | null
  accountId: string
  serverHasData: boolean
  localHasUserData: boolean
}): 'resume' | 'upload' | 'download' | 'ask' | 'foreign' {
  if (linkedAccountId === accountId) return 'resume'
  if (linkedAccountId !== null && localHasUserData) return 'foreign'
  if (!serverHasData) return 'upload'
  return localHasUserData ? 'ask' : 'download'
}
