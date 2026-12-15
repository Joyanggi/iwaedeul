import { SYNC_BOOKKEEPING_KEYS, type BackupTables } from './backup'
import { HABIT_REMINDERS_KEY } from './habitReminders'
import { isLegacyRoutine } from './legacyData'
import { LEVEL_ART_KEY } from './level'
import { REP_COUNTER_KEY, REST_ALERTS_KEY, REST_TIMER_KEY } from './restSettings'
import { routineExerciseIds, usedKeys } from './routineEdit'
import { isSecretSettingKey } from './secrets'
import { BUNDLED_EXERCISES } from './seed'
import { parseRecordKey, type Exercise, type RoutineTemplate, type Session } from './types'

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

const bundledExerciseIds = new Set(BUNDLED_EXERCISES.map((row) => row.id))
const deviceSettingKeys = new Set([
  ...SYNC_BOOKKEEPING_KEYS,
  'seededRoutineRevision',
  'seededDietRevision',
  'soundVolume',
  'duckOthers',
  'themePreference',
  // v2.9 DS5 설정 › 화면 › 축하 연출 — 보기 취향이라 기기마다 다르다
  'celebrations',
  // v2.9 DS10 설정 › 화면 › 레벨 그림 — 그림만 고르는 보기 취향(레벨 숫자는 기록에서 센다)
  LEVEL_ART_KEY,
  'ignoreSilent',
  HABIT_REMINDERS_KEY,
  // #162 4차 휴식 타이머 켜기·종료 알림·반복수 카운트 — 알림 권한·소리처럼 기기마다(종목별 휴식 시간 restOverrides는 옮겨 간다)
  REST_TIMER_KEY,
  REST_ALERTS_KEY,
  REP_COUNTER_KEY,
  // 옛 기기 키(v2.7 전 짐박스 설치 표시) — 올라가지 않게 둔다. seededRoutineRevision과 같은 처리
  'gymboxInstalled',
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
  skipped: { key: string; reason: 'local-change' | 'open-session' | 'not-synced' | 'referenced' }[]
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
    // 루틴·식단 플랜은 번들이 없다 — 전부 사용자 행이다(PLAN v2.7 PD4). 번들은 종목 카탈로그뿐
    case 'exercises': return !bundledExerciseIds.has(pk)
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

/** 아직 바꾸지 못한 옛 짐박스 모양 루틴(변환이 미뤄졌거나 검증에 걸림)은 올리지 않는다 — 다른 기기가 기구 없는 옛 모양을 받지 않게. 지우지도 않는다 */
const notYetConverted = (row: LocalSyncRow) => row.tbl === 'routines' && isLegacyRoutine(row.data as RoutineTemplate)

export function planPush(local: ReadonlyMap<string, LocalSyncRow>, synced: ReadonlyMap<string, SyncedEntry>) {
  return {
    upserts: [...local].filter(([key, row]) => synced.get(key)?.hash !== row.hash && !notYetConverted(row)).map(([, row]) => row),
    deletes: [...synced].filter(([key, row]) => isSyncedKey(row.tbl, row.pk) && !local.has(key))
      .map(([, { tbl, pk }]) => ({ tbl, pk })),
  }
}

/** 번들에서 사용자 데이터로 소유가 바뀔 수 있는 표 (PLAN v2.7 3.6) */
export const ADOPT_TABLES: ReadonlySet<SyncTable> = new Set(['routines', 'exercises', 'dietPlans'])

/**
 * `adoptTables`의 행 중 **장부가 없는 키**는 로컬과 달라도 받은 값(삭제 포함)을 따른다 — 소유가 바뀐 뒤 기기마다 첫 동기화 한 번.
 * 장부 없는 키가 서버에 있는 경우는 소유가 바뀐 행뿐이다(사용자 행 id는 무작위이고, 한 번 올린 행은 장부가 있다).
 * 단 `keep`(이 기기의 기록이 가리키는 키)의 삭제는 따르지 않는다 — 남은 행은 장부가 없어 이번 올리기로 계정에서 다시 산다.
 */
export function planPull(
  pulled: readonly PulledRow[],
  local: ReadonlyMap<string, LocalSyncRow>,
  synced: ReadonlyMap<string, SyncedEntry>,
  openSessionIds: ReadonlySet<string>,
  adoptTables: ReadonlySet<SyncTable> = new Set(),
  keep: ReadonlySet<string> = new Set(),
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
    } else if (row.deleted && keep.has(key) && adoptTables.has(row.tbl) && !synced.has(key)) {
      skipped.push({ key, reason: 'referenced' })
    } else if (
      (current?.hash ?? null) !== row.hash && current?.hash !== synced.get(key)?.hash
      && !(adoptTables.has(row.tbl) && !synced.has(key))
    ) {
      skipped.push({ key, reason: 'local-change' })
    } else {
      actions.push({ tbl: row.tbl, pk: row.pk, row, baseText: current?.text ?? null })
    }
  }
  return { actions, skipped }
}

/**
 * 계정 기록 받기(전체 교체)가 지울 로컬 사용자 행 중 다시 넣을 것 (PLAN v2.7 3.6).
 * 받은 세션의 루틴·받은 활성 루틴, 받은 식단 날·기본 식단의 플랜, 받은 세션과 남는 루틴이 쓰는 내 종목이
 * 받은 행에 없고 로컬에 있으면 로컬 행을 남긴다 — 아직 어떤 기기도 올리지 않은 옮긴 행이 기록에서 끊기지 않게.
 * 참조되지 않는 로컬 행은 지금처럼 지운다. 이미 읽은 표에서 계산한다(R17).
 */
export function referencedLocalRows(local: BackupTables, received: readonly RemoteChange[]): RemoteChange[] {
  const rows = (tbl: SyncTable) => received.flatMap((row) => (row.tbl === tbl && !row.deleted ? [row.data] : []))
  const ids = (tbl: SyncTable) => new Set(rows(tbl).map((data) => pkOf(tbl, data)))
  const pick = (tbl: SyncTable, wanted: ReadonlySet<unknown>) => {
    const have = ids(tbl)
    return local[tbl].flatMap((data): RemoteChange[] => {
      const pk = pkOf(tbl, data)
      return pk !== undefined && wanted.has(pk) && !have.has(pk) && isSyncedRow(tbl, data)
        ? [{ tbl, pk, data, deleted: false }]
        : []
    })
  }

  const owners = referencedOwners(rows)
  const routines = pick('routines', owners.routines)
  const plans = pick('dietPlans', owners.dietPlans)
  const exerciseIds = usedExerciseIds(rows, [...rows('routines'), ...routines.map((row) => row.data)], [...rows('exercises'), ...local.exercises])
  return [...routines, ...plans, ...pick('exercises', exerciseIds)]
}

/**
 * 이 기기의 세션(아직 올리지 않은 것 포함)·루틴·식단 날·기구 메모·설정이 가리키는 루틴·식단 플랜·종목 키.
 * adopt 첫 동기화가 이 키의 계정 삭제 표시는 따르지 않는다 — 기록 라벨이 id로 보이는 것은 데이터 손실이다.
 */
export function locallyReferencedKeys(local: BackupTables): Set<string> {
  const rows = (tbl: SyncTable): unknown[] => local[tbl]
  const owners = referencedOwners(rows)
  const exercises = usedExerciseIds(rows, local.routines, local.exercises)
  return new Set(([['routines', owners.routines], ['dietPlans', owners.dietPlans], ['exercises', exercises]] as const)
    .flatMap(([tbl, wanted]) => [...wanted].flatMap((pk) => (typeof pk === 'string' ? [rowKey({ tbl, pk })] : []))))
}

/** 세션·활성 루틴 설정이 가리키는 루틴, 식단 날·기본 식단 설정이 가리키는 식단 플랜 */
function referencedOwners(rows: (tbl: SyncTable) => unknown[]) {
  const setting = (key: string) => field(rows('settings').find((data) => field(data, 'key') === key), 'value')
  return {
    routines: new Set([...(rows('sessions') as Session[]).map((s) => s.routineId), setting('activeRoutineId')]),
    dietPlans: new Set([...rows('dietDays').map((d) => field(d, 'planId')), setting('defaultDietPlanId')]),
  }
}

/** 세션·루틴·기구 메모가 쓰는 종목과, 그 종목의 카탈로그 대체 종목(한 단계, `lookup`에서 찾는다) */
function usedExerciseIds(rows: (tbl: SyncTable) => unknown[], routines: readonly unknown[], lookup: readonly unknown[]): Set<unknown> {
  const exerciseIds = new Set<unknown>()
  for (const key of usedKeys(rows('sessions') as Session[]).recordKeys) exerciseIds.add(parseRecordKey(key).exerciseId)
  for (const routine of routines as RoutineTemplate[]) {
    for (const id of routineExerciseIds(routine)) exerciseIds.add(id)
  }
  for (const note of rows('exerciseNotes')) {
    const key = field(note, 'recordKey')
    if (typeof key === 'string') exerciseIds.add(parseRecordKey(key).exerciseId)
  }
  const direct = new Set(exerciseIds)
  for (const exercise of lookup.filter((e) => direct.has(pkOf('exercises', e))) as Exercise[]) {
    for (const sub of exercise.substitutes ?? []) exerciseIds.add(sub.exerciseId)
  }
  return exerciseIds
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
