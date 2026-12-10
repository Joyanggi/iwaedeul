// v2.7 PD2 — 소유가 바뀐 행의 첫 동기화(PLAN v2.7 3.4·3.6). better-sqlite3 메모리 DB에 앱과 같은 마이그레이션을 올린다.
import { createHash } from 'node:crypto'
import { eq } from 'drizzle-orm'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeBackup, type BackupTables } from '../core/backup'
import { OWNED_DATA_VERSION } from '../core/legacyData'
import { receiveAccountRecords, runSyncCycle } from '../core/syncEngine'
import {
  ADOPT_TABLES, isSyncedKey, localSyncRows, planPull, rowKey, stableStringify,
  type LocalSyncRow, type PulledRow, type RemoteChange, type RemoteSyncRow, type SyncedEntry,
} from '../core/syncPlan'
import { BUNDLED_EXERCISES } from '../core/seed'
import { DIET_PLANS, ROUTINE } from '../core/testFixtures'
import { makeRecordKey, type Exercise, type RoutineTemplate } from '../core/types'
import { LEGACY, LEGACY_EXERCISES, LEGACY_SESSIONS, legacyTables } from '../core/v27Fixtures'
import type { AppDb } from './importBackup'
import { readAllTables } from './readAll'
import { importBackup } from './importBackup'
import { applyLegacyUpgrade, writeCustomExercise } from './records'
import { dietDayRow, dietPlanRow, exerciseRow, routineRow, sessionRow, settingsRow } from './rows'
import * as schema from './schema'
import { createSyncStore, linkSyncAccount, readSyncMeta } from './syncStore'

const account = 'account-a'
const NOW = new Date('2026-12-22T09:00:00.000Z')
const digest = async (text: string) => createHash('sha256').update(text).digest('hex')
const connections: Database.Database[] = []

afterEach(() => {
  for (const db of connections.splice(0)) db.close()
})

/** 옛 모양 표를 그대로 넣은 기기. 시드는 넣지 않는다 */
function device(tables: BackupTables = legacyTables(), linked = true) {
  const sqlite = new Database(':memory:')
  connections.push(sqlite)
  const db = drizzle(sqlite, { schema }) as unknown as AppDb
  migrate(drizzle(sqlite), { migrationsFolder: 'drizzle' })
  for (const row of tables.routines) db.insert(schema.routines).values(routineRow(row)).run()
  for (const row of tables.exercises) db.insert(schema.exercises).values(exerciseRow(row)).run()
  for (const row of tables.sessions) db.insert(schema.sessions).values(sessionRow(row)).run()
  for (const row of tables.settings) db.insert(schema.settings).values(settingsRow(row)).run()
  for (const row of tables.dietPlans) db.insert(schema.dietPlans).values(dietPlanRow(row)).run()
  for (const row of tables.dietDays) db.insert(schema.dietDays).values(dietDayRow(row)).run()
  if (linked) linkSyncAccount(db, account, 'a@example.test')
  return { sqlite, db, store: createSyncStore(db, account) }
}

function server() {
  let time = Date.UTC(2026, 11, 22, 12)
  const rows = new Map<string, RemoteSyncRow>()
  const push = vi.fn(async (changes: readonly RemoteChange[]) => {
    for (const row of changes) {
      time += 1000
      rows.set(rowKey(row), { ...row, updatedAt: new Date(time).toISOString() })
    }
  })
  const pull = vi.fn(async (since: string | null) => [...rows.values()].filter((row) => since === null || row.updatedAt >= since))
  return { digest, now: () => new Date(time), rows, push, pull, advance(ms: number) { time += ms } }
}

const routine = (db: AppDb, id = LEGACY.id) => readAllTables(db).routines.find((r) => r.id === id) as RoutineTemplate & { program?: string }
const byId = <T extends { id: string }>(rows: T[]) => [...rows].sort((x, y) => (x.id < y.id ? -1 : 1))
const setting = (db: AppDb, key: string) => readAllTables(db).settings.find((r) => r.key === key)?.value

describe('PD2 planPull(adopt): 장부 없는 소유 전환 키는 계정 값을 따른다', () => {
  const local = (tbl: LocalSyncRow['tbl'], pk: string, hash: string): LocalSyncRow => ({ tbl, pk, hash, data: { id: pk }, text: `{"id":"${pk}"}` })
  const pulled = (tbl: PulledRow['tbl'], pk: string, hash: string | null): PulledRow => hash === null
    ? { tbl, pk, deleted: true, data: null, hash, updatedAt: NOW.toISOString() }
    : { tbl, pk, deleted: false, data: tbl === 'sessions' ? { id: pk, endedAt: 'x' } : tbl === 'exercises' ? { id: pk, custom: true } : { id: pk }, hash, updatedAt: NOW.toISOString() }
  const map = <T extends SyncedEntry>(rows: T[]) => new Map(rows.map((row) => [rowKey(row), row]))

  it('장부 없는 루틴 키 + 로컬과 다른 받은 행 → adopt면 적용, 아니면 지금처럼 local-change', () => {
    const rows = [pulled('routines', 'r', 'remote')]
    const locals = map([local('routines', 'r', 'mine')])
    expect(planPull(rows, locals, new Map(), new Set(), ADOPT_TABLES).actions.map((a) => a.pk)).toEqual(['r'])
    expect(planPull(rows, locals, new Map(), new Set()).skipped).toEqual([{ key: rowKey({ tbl: 'routines', pk: 'r' }), reason: 'local-change' }])
  })

  it('장부가 있고 로컬이 바뀐 키는 adopt여도 local-change', () => {
    const plan = planPull([pulled('exercises', 'e', 'remote')], map([local('exercises', 'e', 'mine')]), map([{ tbl: 'exercises', pk: 'e', hash: 'base' }]), new Set(), ADOPT_TABLES)
    expect(plan.actions).toEqual([])
    expect(plan.skipped[0].reason).toBe('local-change')
  })

  it('장부 없는 키의 삭제도 adopt면 적용한다 (식단 플랜)', () => {
    const plan = planPull([pulled('dietPlans', 'p', null)], map([local('dietPlans', 'p', 'mine')]), new Map(), new Set(), ADOPT_TABLES)
    expect(plan.actions.map((a) => [a.pk, a.row.deleted])).toEqual([['p', true]])
  })

  it('세션 표는 장부가 없어도 adopt 규칙을 타지 않는다', () => {
    const plan = planPull([pulled('sessions', 's', 'remote')], map([local('sessions', 's', 'mine')]), new Map(), new Set(), ADOPT_TABLES)
    expect(plan.skipped[0].reason).toBe('local-change')
  })

  it('adopt 표는 루틴·종목·식단 플랜 셋뿐이다', () => {
    expect([...ADOPT_TABLES].sort()).toEqual(['dietPlans', 'exercises', 'routines'])
  })
})

describe('PD2 runSyncCycle: adoptRemote 첫 동기화', () => {
  it('adoptRemote면 커서가 있어도 전체(null)를 받고, 끝나면 adoptRemote가 거짓이다', async () => {
    const { db, store } = device()
    const cloud = server()
    applyLegacyUpgrade(db, NOW)
    store.finishCycle(account, { cursor: '2026-12-22T00:00:00.000Z', lastSyncAt: null, allowMassDelete: false, adoptRemote: true })
    await runSyncCycle({ ...store, ...cloud })
    expect(cloud.pull).toHaveBeenCalledWith(null)
    expect(readSyncMeta(db)?.adoptRemote).toBe(false)
    cloud.pull.mockClear()
    await runSyncCycle({ ...store, ...cloud })
    expect(cloud.pull).not.toHaveBeenCalledWith(null)
  })

  it('replaceRemote가 같이 있으면 올리기 경로(복원)가 이기고 adoptRemote를 지운다', async () => {
    const { db, store } = device()
    const cloud = server()
    applyLegacyUpgrade(db, NOW)
    await cloud.push([{ tbl: 'routines', pk: LEGACY.id, deleted: false, data: { ...routine(db), name: '계정 이름' } }])
    store.finishCycle(account, { cursor: null, lastSyncAt: null, allowMassDelete: false, replaceRemote: true, adoptRemote: true })
    await expect(runSyncCycle({ ...store, ...cloud })).resolves.toMatchObject({ status: 'done', pulled: 0 })
    expect(routine(db).name).toBe(LEGACY.name)
    expect(cloud.rows.get(rowKey({ tbl: 'routines', pk: LEGACY.id }))?.data).toEqual(routine(db))
    expect(readSyncMeta(db)).toMatchObject({ replaceRemote: false, adoptRemote: false })
  })
})

describe('PD2 applyLegacyUpgrade: 한 트랜잭션 변환·원본 보관·버전·메타', () => {
  it('연결된 기기에서 버전이 낮으면 변환하고 메타에 adoptRemote·cursor null, 버전을 올린다', () => {
    const { db, store } = device()
    store.finishCycle(account, { cursor: '2026-12-21T00:00:00.000Z', lastSyncAt: null, allowMassDelete: false })
    expect(applyLegacyUpgrade(db, NOW)).toBe(true)
    expect(routine(db).program).toBeUndefined()
    expect(routine(db).fallbackDays).toEqual([])
    expect(readAllTables(db).exercises.every((e) => e.custom === true)).toBe(true)
    expect(setting(db, 'ownedDataVersion')).toBe(OWNED_DATA_VERSION)
    expect(readSyncMeta(db)).toMatchObject({ adoptRemote: true, cursor: null })
  })

  it('연결이 없으면 버전만 올리고 메타를 만들지 않는다', () => {
    const { db } = device(legacyTables(), false)
    applyLegacyUpgrade(db, NOW)
    expect(setting(db, 'ownedDataVersion')).toBe(OWNED_DATA_VERSION)
    expect(readSyncMeta(db)).toBeUndefined()
  })

  it('다시 부르면 아무것도 쓰지 않는다 (멱등)', () => {
    const { db } = device()
    applyLegacyUpgrade(db, NOW)
    const before = { tables: readAllTables(db), meta: readSyncMeta(db) }
    expect(applyLegacyUpgrade(db, new Date('2027-01-01T00:00:00Z'))).toBe(false)
    expect({ tables: readAllTables(db), meta: readSyncMeta(db) }).toEqual(before)
  })

  it('옮길 행이 없는 기기도 버전이 낮으면 한 번 올린다(첫 동기화를 세운다)', () => {
    const { db } = device({ ...legacyTables(), routines: [{ ...LEGACY, program: undefined } as RoutineTemplate], exercises: LEGACY_EXERCISES.map((e) => ({ ...e, custom: true as const })) })
    expect(applyLegacyUpgrade(db, NOW)).toBe(true)
    expect(setting(db, 'legacyOriginals')).toBeUndefined()
    expect(readSyncMeta(db)?.adoptRemote).toBe(true)
  })

  it('진행 중 세션이 있으면 아무것도 쓰지 않고, 마친 뒤 다음 호출에 한다', () => {
    const open = { ...legacyTables().sessions[0], id: 'open' }
    delete open.endedAt
    const { db } = device({ ...legacyTables(), sessions: [...legacyTables().sessions, open] })
    const before = readAllTables(db)
    expect(applyLegacyUpgrade(db, NOW)).toBe(false)
    expect(readAllTables(db)).toEqual(before)
    expect(readSyncMeta(db)?.adoptRemote).toBeUndefined()
    db.delete(schema.sessions).run()
    expect(applyLegacyUpgrade(db, NOW)).toBe(true)
  })

  it('트랜잭션 중 쓰기가 실패하면(원본 보관 쓰기에 예외 주입) 표·메타가 그대로이고 다음 호출에 다시 한다', () => {
    const { sqlite, db } = device()
    const before = { tables: readAllTables(db), meta: readSyncMeta(db) }
    sqlite.exec(`CREATE TRIGGER boom BEFORE INSERT ON settings WHEN NEW.key = 'legacyOriginals' BEGIN SELECT RAISE(ABORT, 'disk full'); END`)
    expect(() => applyLegacyUpgrade(db, NOW)).toThrow('disk full')
    expect({ tables: readAllTables(db), meta: readSyncMeta(db) }).toEqual(before)
    sqlite.exec('DROP TRIGGER boom')
    expect(applyLegacyUpgrade(db, NOW)).toBe(true)
    expect(routine(db).program).toBeUndefined()
  })

  it('변환 결과가 검증에 걸리면 그 루틴은 옛 모양으로 두고 버전도 올리지 않는다', () => {
    const { db } = device({ ...legacyTables(), exercises: LEGACY_EXERCISES.filter((e) => e.id !== 'gymbox-test-press') })
    applyLegacyUpgrade(db, NOW)
    expect(routine(db).program).toBe('gymbox-v3')
    expect(setting(db, 'ownedDataVersion')).toBeUndefined()
    expect(readSyncMeta(db)?.adoptRemote).toBeUndefined()
  })

  it('legacyOriginals는 바꾸기 전 행과 같고, 백업 파일·동기화 행에 없다', async () => {
    const { db } = device()
    applyLegacyUpgrade(db, NOW)
    expect(setting(db, 'legacyOriginals')).toEqual({ at: NOW.toISOString(), routines: [LEGACY], exercises: byId(LEGACY_EXERCISES) })
    const tables = readAllTables(db)
    const keys = ['legacyOriginals', 'ownedDataVersion']
    expect(makeBackup(tables).settings.filter((r) => keys.includes(r.key))).toEqual([])
    const synced = [...(await localSyncRows(tables, digest)).values()]
    expect(synced.filter((r) => r.tbl === 'settings' && keys.includes(r.pk))).toEqual([])
  })

  it('백업 복원은 기기 전용 원본 보관(legacyOriginals)을 지우지 않는다', () => {
    const { db } = device(legacyTables(), false)
    applyLegacyUpgrade(db, NOW)
    const kept = setting(db, 'legacyOriginals')
    expect(importBackup(db, makeBackup(readAllTables(db)), NOW).ok).toBe(true)
    expect(setting(db, 'legacyOriginals')).toEqual(kept)
  })

  it('나중에 받은 옛 모양 포크는 원본에 더해지고, 앞선 원본을 덮지 않는다', () => {
    const { db } = device()
    applyLegacyUpgrade(db, NOW)
    const fork = { ...LEGACY, id: 'user-fork', name: '포크' }
    db.insert(schema.routines).values(routineRow(fork)).run()
    db.update(schema.exercises).set({ body: { ...LEGACY_EXERCISES[0], name: '나중 값' } }).where(eq(schema.exercises.id, LEGACY_EXERCISES[0].id)).run()
    expect(applyLegacyUpgrade(db, new Date('2027-01-01T00:00:00Z'))).toBe(true)
    expect(routine(db, 'user-fork').program).toBeUndefined()
    const originals = setting(db, 'legacyOriginals') as { at: string; routines: RoutineTemplate[]; exercises: Exercise[] }
    expect(originals.at).toBe(NOW.toISOString())
    expect(originals.routines).toEqual([LEGACY, fork])
    expect(originals.exercises.find((e) => e.id === LEGACY_EXERCISES[0].id)).toEqual(LEGACY_EXERCISES[0])
  })
})

describe('PD2 계정 기록 받기의 참조 보존', () => {
  const plan = { id: 'cut-1800', name: '감량' } as never
  const mine: Exercise = { id: 'custom-mine', name: '내 종목', custom: true } as Exercise
  const orphanRoutine = { ...LEGACY, id: 'user-unused', name: '안 쓰는 루틴' }

  it('받은 세션·식단 날이 가리키는데 계정에 없는 루틴·식단 플랜·내 종목은 로컬 행을 남기고 장부가 없다. 참조 없는 행은 지운다', async () => {
    const tables = legacyTables()
    const { db, store } = device({
      ...tables,
      routines: [...tables.routines, orphanRoutine],
      exercises: [...LEGACY_EXERCISES.map((e) => ({ ...e, custom: true as const })), { ...mine, substitutes: [{ exerciseId: 'custom-sub' }] }, { ...mine, id: 'custom-orphan' }, { ...mine, id: 'custom-sub' }, { ...mine, id: 'custom-noted' }],
      sessions: [],
      dietPlans: [plan, { id: 'unused-plan', name: 'x' } as never],
    })
    applyLegacyUpgrade(db, NOW)
    const converted = routine(db)
    const cloud = server()
    const session = { ...tables.sessions[0], id: 'remote-session' }
    const usesMine = { ...session, id: 'remote-mine', routineId: 'gone', entries: [{ ...session.entries[0], recordKey: 'custom-mine@d1' }] }
    await cloud.push([
      { tbl: 'sessions', pk: session.id, deleted: false, data: session },
      { tbl: 'sessions', pk: usesMine.id, deleted: false, data: usesMine },
      { tbl: 'dietDays', pk: '2026-12-20', deleted: false, data: { date: '2026-12-20', planId: 'cut-1800', isTrainingDay: false, slots: {} } },
      { tbl: 'settings', pk: 'activeRoutineId', deleted: false, data: { key: 'activeRoutineId', value: LEGACY.id } },
      { tbl: 'exerciseNotes', pk: 'custom-noted@d1', deleted: false, data: { recordKey: 'custom-noted@d1', weightStepKg: 5 } },
    ])
    await receiveAccountRecords(account, { ...store, ...cloud })

    const after = readAllTables(db)
    expect(after.routines).toEqual([converted])
    expect(after.dietPlans).toEqual([plan])
    const ids = after.exercises.map((e) => e.id)
    // 남은 루틴이 쓰는 종목(LEGACY 기구)과 받은 세션이 쓰는 내 종목은 남고, 아무도 안 쓰는 내 종목은 지운다
    expect(ids).toContain('custom-mine')
    expect(ids).toContain('gymbox-test-press')
    expect(ids).toContain('gymbox-test-row-alt')
    expect(ids).not.toContain('custom-orphan')
    // 남는 종목의 카탈로그 대체 종목과 받은 기구 메모의 종목도 남는다
    expect(ids).toContain('custom-sub')
    expect(ids).toContain('custom-noted')
    const ledger = createSyncStore(db, account).readSnapshot().entries.map((e) => e.pk)
    expect(ledger).not.toContain(LEGACY.id)
    expect(ledger).not.toContain('cut-1800')
    expect(ledger).not.toContain('custom-mine')
    // 장부가 없어 다음 동기화에 올라간다
    await runSyncCycle({ ...store, ...cloud })
    expect(cloud.rows.get(rowKey({ tbl: 'routines', pk: LEGACY.id }))?.data).toEqual(converted)
  })

  it('계정에 같은 id가 있으면 계정 값을 쓴다', async () => {
    const { db, store } = device()
    applyLegacyUpgrade(db, NOW)
    const cloud = server()
    const remote = { ...routine(db), name: '계정 이름' }
    await cloud.push([
      { tbl: 'routines', pk: LEGACY.id, deleted: false, data: remote },
      { tbl: 'sessions', pk: 's', deleted: false, data: { ...legacyTables().sessions[0], id: 's' } },
    ])
    await receiveAccountRecords(account, { ...store, ...cloud })
    expect(readAllTables(db).routines).toEqual([remote])
  })
})

describe('PD2 리뷰 반영: 변환 전 옛 모양과 동기화 도중의 변환', () => {
  it('변환이 미뤄진(진행 중 세션) 옛 모양 루틴은 올리지 않고 계정에서 지우지도 않는다', async () => {
    const open = { ...legacyTables().sessions[0], id: 'open' }
    delete open.endedAt
    const { db, store } = device({ ...legacyTables(), sessions: [open] })
    const cloud = server()
    expect(applyLegacyUpgrade(db, NOW)).toBe(false)
    await runSyncCycle({ ...store, ...cloud })
    expect(cloud.rows.has(rowKey({ tbl: 'routines', pk: LEGACY.id }))).toBe(false)
    expect([...cloud.rows.values()].some((r) => r.deleted)).toBe(false)
    // 마친 뒤 변환하면 그때 올린다
    db.delete(schema.sessions).run()
    applyLegacyUpgrade(db, NOW)
    await runSyncCycle({ ...store, ...cloud })
    expect(cloud.rows.get(rowKey({ tbl: 'routines', pk: LEGACY.id }))?.data).toEqual(routine(db))
  })

  it('동기화 바퀴 도중 기기 변환이 세운 adoptRemote를 바퀴 끝이 지우지 않는다', async () => {
    const { db, store } = device()
    const cloud = server()
    const pull = vi.fn(async (since: string | null) => {
      applyLegacyUpgrade(db, NOW) // 바퀴가 서버를 기다리는 사이 refreshRecords가 변환한다
      return cloud.pull(since)
    })
    await runSyncCycle({ ...store, ...cloud, pull })
    expect(readSyncMeta(db)?.adoptRemote).toBe(true)
    await runSyncCycle({ ...store, ...cloud })
    expect(cloud.pull).toHaveBeenLastCalledWith(null)
    expect(readSyncMeta(db)?.adoptRemote).toBe(false)
  })
})

describe('PD2 두 기기 흉내: 늦게 옮긴 기기는 먼저 옮긴 기기의 값을 받는다', () => {
  it('A 변환·올림·이름 수정 → B(커서는 A 업로드 뒤) 변환 → B 첫 동기화 뒤 이름이 A의 것이고 B는 그 루틴을 올리지 않는다', async () => {
    const cloud = server()
    const a = device()
    applyLegacyUpgrade(a.db, NOW)
    await runSyncCycle({ ...a.store, ...cloud })
    a.db.update(schema.routines).set({ body: { ...routine(a.db), name: 'A가 고친 이름' } }).run()
    await runSyncCycle({ ...a.store, ...cloud })

    // B는 옛 버전이었다: 그 행을 not-synced로 건너뛰며 커서를 A 업로드 뒤로 넘겼다
    const b = device()
    cloud.advance(60 * 60 * 1000)
    b.store.finishCycle(account, { cursor: cloud.now().toISOString(), lastSyncAt: null, allowMassDelete: false })
    applyLegacyUpgrade(b.db, NOW)
    cloud.push.mockClear()
    await runSyncCycle({ ...b.store, ...cloud })

    expect(routine(b.db).name).toBe('A가 고친 이름')
    const pushed = cloud.push.mock.calls.flatMap(([changes]) => changes.map((c) => c.pk))
    expect(pushed).not.toContain(LEGACY.id)
    expect(readSyncMeta(b.db)?.adoptRemote).toBe(false)
    // 두 기기가 손대지 않은 종목은 변환이 결정적이라 값이 같다
    expect(readAllTables(b.db).exercises).toEqual(readAllTables(a.db).exercises)
  })

  it('adopt 없이(옛 규칙) 같은 상황이면 B가 A의 수정을 덮는다 — 이 PR이 막는 결함', async () => {
    const cloud = server()
    const a = device()
    applyLegacyUpgrade(a.db, NOW)
    await runSyncCycle({ ...a.store, ...cloud })
    a.db.update(schema.routines).set({ body: { ...routine(a.db), name: 'A가 고친 이름' } }).run()
    await runSyncCycle({ ...a.store, ...cloud })
    const b = device()
    cloud.advance(60 * 60 * 1000)
    applyLegacyUpgrade(b.db, NOW)
    b.store.finishCycle(account, { cursor: cloud.now().toISOString(), lastSyncAt: null, allowMassDelete: false, adoptRemote: false })
    await runSyncCycle({ ...b.store, ...cloud })
    expect(stableStringify(cloud.rows.get(rowKey({ tbl: 'routines', pk: LEGACY.id }))?.data)).toContain(LEGACY.name)
  })

  it('계정이 지운 종목도 B의 올리지 않은 세션이 쓰면 남기고 다시 올린다. 참조 없는 종목의 삭제는 따른다 (지휘자 결정)', async () => {
    const mine = (id: string): Exercise => ({ id, name: id, shortName: id, cueTip: '', compensationSigns: [], custom: true })
    const base = { ...legacyTables(), exercises: [...LEGACY_EXERCISES, mine('custom-kept'), mine('custom-gone')] }
    const cloud = server()
    const a = device(base)
    applyLegacyUpgrade(a.db, NOW)
    await runSyncCycle({ ...a.store, ...cloud })
    for (const id of ['custom-kept', 'custom-gone']) a.db.delete(schema.exercises).where(eq(schema.exercises.id, id)).run()
    await runSyncCycle({ ...a.store, ...cloud })
    expect(cloud.rows.get(rowKey({ tbl: 'exercises', pk: 'custom-kept' }))?.deleted).toBe(true)

    // B는 옛 버전에서 custom-kept로 운동하고 아직 올리지 않았다
    const first = LEGACY_SESSIONS[0]!
    const unsent = { ...first, id: 'b-unsent', date: '2026-12-20', entries: [{ ...first.entries[0]!, recordKey: makeRecordKey('custom-kept', first.dayId) }] }
    const b = device({ ...base, sessions: [...base.sessions, unsent] })
    cloud.advance(60 * 60 * 1000)
    b.store.finishCycle(account, { cursor: cloud.now().toISOString(), lastSyncAt: null, allowMassDelete: false })
    applyLegacyUpgrade(b.db, NOW)
    await runSyncCycle({ ...b.store, ...cloud })

    const ids = readAllTables(b.db).exercises.map((e) => e.id)
    expect(ids).toContain('custom-kept')
    expect(ids).not.toContain('custom-gone')
    const revived = cloud.rows.get(rowKey({ tbl: 'exercises', pk: 'custom-kept' }))
    expect(revived?.deleted).toBe(false)
    expect(revived?.data).toEqual(mine('custom-kept'))
    expect(cloud.rows.get(rowKey({ tbl: 'sessions', pk: 'b-unsent' }))?.deleted).toBe(false)
  })

  it('서버에 없으면 B가 올린다', async () => {
    const cloud = server()
    const b = device()
    applyLegacyUpgrade(b.db, NOW)
    await runSyncCycle({ ...b.store, ...cloud })
    expect(cloud.rows.get(rowKey({ tbl: 'routines', pk: LEGACY.id }))?.data).toEqual(routine(b.db))
  })
})

describe('PD3 writeCustomExercise: 옮긴 내 종목은 그 id 그대로 고친다', () => {
  it('custom 행이 있는 gymbox-x 고치기 → 됨, 없는 gymbox-y 새로 쓰기 → 막힘, custom- 새 행 → 됨, custom 아닌 행 → 막힘', () => {
    const { db } = device()
    applyLegacyUpgrade(db, NOW)
    const press = readAllTables(db).exercises.find((e) => e.id === 'gymbox-test-press') as Exercise
    writeCustomExercise(db, { ...press, name: '새 이름' })
    expect(readAllTables(db).exercises.find((e) => e.id === press.id)?.name).toBe('새 이름')
    expect(() => writeCustomExercise(db, { ...press, id: 'gymbox-y' })).toThrow('직접 만든 종목만')
    writeCustomExercise(db, { ...press, id: 'custom-new' })
    expect(readAllTables(db).exercises.some((e) => e.id === 'custom-new')).toBe(true)
    db.insert(schema.exercises).values(exerciseRow({ ...press, id: 'custom-bundled', custom: undefined })).run()
    expect(() => writeCustomExercise(db, { ...press, id: 'custom-bundled' })).toThrow('직접 만든 종목만')
    expect(() => writeCustomExercise(db, { ...press, custom: undefined })).toThrow('직접 만든 종목만')
  })
})

describe('PD4 피지크 루틴·식단 플랜도 사용자 행이 된다 (ownedDataVersion 2)', () => {
  /** PR②까지 업데이트한 기기: 옛 번들 피지크·식단 행이 DB에 있고 버전은 1 */
  const prTwoTables = (dietDays: BackupTables['dietDays'] = []): BackupTables => ({
    routines: [ROUTINE], exercises: BUNDLED_EXERCISES, sessions: [], exerciseNotes: [], dietPlans: DIET_PLANS, dietDays,
    settings: [{ key: 'ownedDataVersion', value: 1 }, { key: 'activeRoutineId', value: ROUTINE.id }],
  })

  it('isSyncedKey: 옛 번들 루틴·식단 플랜은 동기화하고, 번들 종목은 하지 않는다', () => {
    expect(isSyncedKey('routines', 'physique-v2.4')).toBe(true)
    expect(isSyncedKey('dietPlans', 'cut-1800-u')).toBe(true)
    expect(isSyncedKey('exercises', 'flat-chest-press')).toBe(false)
  })

  it('버전 1 기기는 한 번 더 adoptRemote·cursor null을 세우고 버전 2가 된다. 다시 부르면 쓰지 않는다', () => {
    const { db, store } = device(prTwoTables())
    store.finishCycle(account, { cursor: '2026-12-21T00:00:00.000Z', lastSyncAt: null, allowMassDelete: false })
    expect(applyLegacyUpgrade(db, NOW)).toBe(true)
    expect(OWNED_DATA_VERSION).toBe(2)
    expect(setting(db, 'ownedDataVersion')).toBe(2)
    expect(readSyncMeta(db)).toMatchObject({ adoptRemote: true, cursor: null })
    expect(readAllTables(db).routines).toEqual([ROUTINE])
    expect(applyLegacyUpgrade(db, NOW)).toBe(false)
  })

  it('두 기기: A가 올리고 피지크 이름을 고친 뒤 B가 업데이트하면 B는 A의 이름을 받고 그 루틴을 올리지 않는다. 계정이 지운 식단 플랜도 B의 식단 날이 쓰면 남긴다', async () => {
    const cloud = server()
    const a = device(prTwoTables())
    applyLegacyUpgrade(a.db, NOW)
    await runSyncCycle({ ...a.store, ...cloud })
    expect(cloud.rows.get(rowKey({ tbl: 'routines', pk: ROUTINE.id }))?.data).toEqual(ROUTINE)
    a.db.update(schema.routines).set({ body: { ...ROUTINE, name: 'A가 고친 피지크' } }).run()
    a.db.delete(schema.dietPlans).where(eq(schema.dietPlans.id, 'cut-1500')).run()
    await runSyncCycle({ ...a.store, ...cloud })
    expect(cloud.rows.get(rowKey({ tbl: 'dietPlans', pk: 'cut-1500' }))?.deleted).toBe(true)

    // B는 PR② 버전이었다: 이 행들을 not-synced로 건너뛰며 커서를 넘겼다. 옛 식단 플랜(cut-1500)으로 적은 날이 있다
    const day = { date: '2026-08-03', planId: 'cut-1500', isTrainingDay: false, slots: {} }
    const b = device(prTwoTables([day]))
    cloud.advance(60 * 60 * 1000)
    b.store.finishCycle(account, { cursor: cloud.now().toISOString(), lastSyncAt: null, allowMassDelete: false })
    applyLegacyUpgrade(b.db, NOW)
    cloud.push.mockClear()
    await runSyncCycle({ ...b.store, ...cloud })

    expect(routine(b.db, ROUTINE.id).name).toBe('A가 고친 피지크')
    const pushed = cloud.push.mock.calls.flatMap(([changes]) => changes.map((c) => c.pk))
    expect(pushed).not.toContain(ROUTINE.id)
    expect(readAllTables(b.db).dietPlans.map((p) => p.id)).toContain('cut-1500')
    expect(cloud.rows.get(rowKey({ tbl: 'dietPlans', pk: 'cut-1500' }))?.deleted).toBe(false)
    expect(readSyncMeta(b.db)?.adoptRemote).toBe(false)
  })
})
