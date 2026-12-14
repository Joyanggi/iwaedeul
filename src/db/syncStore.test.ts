import { createHash } from 'node:crypto'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import fc from 'fast-check'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeBackup } from '../core/backup'
import { BUNDLED_EXERCISES } from '../core/seed'
import { receiveAccountRecords, runSyncCycle } from '../core/syncEngine'
import { hasUserData, isSyncedRow, joinCase, rowKey, stableStringify, type RemoteChange, type RemoteSyncRow } from '../core/syncPlan'
import { ROUTINE, completedSession, maturedHistory } from '../core/testFixtures'
import { noteHistory } from '../core/noteHistory'
import { buildPrefill } from '../core/prefill'
import { makeRecordKey, recordDayIdOf, type DietDay, type Session } from '../core/types'
import type { AppDb } from './appDb'
import { readAllTables } from './readAll'
import { applyLegacyUpgrade, deleteDietDay, insertSession, seedNewInstall, updateSession, writeDietDay, writeExerciseNote, writeSetting } from './records'
import * as schema from './schema'
import { createSyncStore, linkSyncAccount, markSyncRestore, readSyncMeta } from './syncStore'

const connections: Database.Database[] = []
const account = 'account-a'
const date = '2026-12-01'
const digest = async (text: string) => createHash('sha256').update(text).digest('hex')

function device() {
  const sqlite = new Database(':memory:')
  connections.push(sqlite)
  const db = drizzle(sqlite, { schema }) as unknown as AppDb
  migrate(drizzle(sqlite), { migrationsFolder: 'drizzle' })
  seedNewInstall(db)
  linkSyncAccount(db, account, 'a@example.test')
  return { db, store: createSyncStore(db, account) }
}

afterEach(() => {
  for (const db of connections.splice(0)) db.close()
})

function server() {
  let time = Date.UTC(2026, 11, 3, 12)
  const rows = new Map<string, RemoteSyncRow>()
  const push = vi.fn(async (changes: readonly RemoteChange[]) => {
    for (const row of changes) {
      time += 1000
      rows.set(rowKey(row), { ...row, updatedAt: new Date(time).toISOString() })
    }
  })
  const pull = vi.fn(async (since: string | null) => [...rows.values()].filter((row) => since === null || row.updatedAt >= since))
  return {
    digest, now: () => new Date(time), rows, push, pull,
    advance(ms: number) { time += ms },
  }
}

function dietDay(day: string, planId = 'a'): DietDay {
  return { date: day, planId, isTrainingDay: false, slots: {} }
}

describe('TT1 행과 계정 판정', () => {
  it('번들 종목, 앱 부기, 설정 비밀값과 진행 중 운동을 제외한다', () => {
    // v2.7 PD4: 옛 번들 루틴·식단 플랜도 사용자 행이다
    expect(isSyncedRow('routines', ROUTINE)).toBe(true)
    expect(isSyncedRow('exercises', { ...BUNDLED_EXERCISES[0], custom: true })).toBe(false)
    expect(isSyncedRow('exercises', { id: 'mine', custom: true })).toBe(true)
    expect(isSyncedRow('settings', { key: 'cloudSession' })).toBe(false)
    expect(isSyncedRow('settings', { key: 'gistToken' })).toBe(false)
    expect(isSyncedRow('settings', { key: 'nativeRestTimer' })).toBe(false)
    expect(isSyncedRow('settings', { key: 'themePreference' })).toBe(false)
    expect(isSyncedRow('settings', { key: 'celebrations' })).toBe(false)
    // v2.9 DS10 레벨 그림은 기기마다 — 동기화 뒤 다른 기기 그림이 바뀌지 않는다
    expect(isSyncedRow('settings', { key: 'levelArt' })).toBe(false)
    expect(isSyncedRow('settings', { key: 'currentPhase' })).toBe(true)
    expect(isSyncedRow('sessions', { id: 'open' })).toBe(false)
    expect(isSyncedRow('sessions', { id: 'done', endedAt: '2026-12-01T08:00:00Z' })).toBe(true)
  })

  it.each([
    [account, true, true, 'resume'],
    ['another', true, true, 'foreign'],
    ['another', true, false, 'download'],
    [null, false, true, 'upload'],
    [null, true, false, 'download'],
    [null, true, true, 'ask'],
  ] as const)('장부 %s, 계정 기록 %s, 기기 기록 %s → %s', (linkedAccountId, serverHasData, localHasUserData, expected) => {
    expect(joinCase({ linkedAccountId, accountId: account, serverHasData, localHasUserData })).toBe(expected)
  })

  it('JSON 객체의 키 순서만 달라져도 지문 원문은 같고 배열 순서는 보존한다', () => {
    fc.assert(fc.property(fc.dictionary(fc.string(), fc.jsonValue()), (record) => {
      const reversed = Object.fromEntries(Object.entries(record).reverse())
      expect(stableStringify(record)).toBe(stableStringify(reversed))
      expect(JSON.parse(stableStringify(record))).toEqual(JSON.parse(JSON.stringify(record)))
    }))
    expect(stableStringify({ b: undefined, a: [2, undefined, 1] })).toBe('{"a":[2,null,1]}')
  })
})

describe('TT1 SQLite 두 기기 동기화', () => {
  it('신규 기기의 시드만으로는 사용자 기록이 있다고 보지 않고 장부를 백업에서 뺀다', () => {
    const { db } = device()
    expect(hasUserData(readAllTables(db))).toBe(false)
    expect(makeBackup(readAllTables(db))).not.toHaveProperty('syncLedger')
    expect(JSON.stringify(makeBackup(readAllTables(db)))).not.toContain('a@example.test')
    expect(() => writeSetting(db, 'cloudSession', 'secret')).toThrow()
  })

  it('오프라인 양쪽 편집 후 마지막에 올린 값으로 수렴하고 두 번째 바퀴에서 다시 올리지 않는다', async () => {
    const a = device()
    const b = device()
    const cloud = server()
    writeDietDay(a.db, date, () => dietDay(date, 'first'))
    writeDietDay(b.db, date, () => dietDay(date, 'last'))

    await runSyncCycle({ ...a.store, ...cloud })
    await runSyncCycle({ ...b.store, ...cloud })
    await runSyncCycle({ ...a.store, ...cloud })

    expect(readAllTables(a.db).dietDays).toEqual([dietDay(date, 'last')])
    expect(readAllTables(b.db).dietDays).toEqual([dietDay(date, 'last')])
    cloud.push.mockClear()
    await expect(runSyncCycle({ ...a.store, ...cloud })).resolves.toMatchObject({ pulled: 0, pushed: 0 })
    expect(cloud.push).not.toHaveBeenCalled()
  })

  it('개인 식단 시간대와 음식 기록은 다른 기기 동기화에 남는다', async () => {
    const a = device()
    const b = device()
    const cloud = server()
    const meals = [{ id: 'late', name: '야식', time: '22:00' }]
    const day: DietDay = {
      ...dietDay(date, 'personal-meals'), meals,
      log: [{ id: 'food', mealId: 'late', time: '22:10', name: '요거트', qty: '100g', count: 1 }],
    }
    writeSetting(a.db, 'dietMealSchedule', meals)
    writeDietDay(a.db, date, () => day)
    await runSyncCycle({ ...a.store, ...cloud })
    await runSyncCycle({ ...b.store, ...cloud })
    const downloaded = readAllTables(b.db)
    expect(downloaded.dietDays).toEqual([day])
    expect(downloaded.settings).toContainEqual({ key: 'dietMealSchedule', value: meals })
  })

  it('서버 삭제 표시를 반영하고 삭제된 행을 재업로드하지 않는다', async () => {
    const a = device()
    const b = device()
    const cloud = server()
    writeDietDay(a.db, date, () => dietDay(date))
    await runSyncCycle({ ...a.store, ...cloud })
    await runSyncCycle({ ...b.store, ...cloud })
    deleteDietDay(a.db, date)
    await runSyncCycle({ ...a.store, ...cloud })
    expect(cloud.rows.get(rowKey({ tbl: 'dietDays', pk: date }))).toMatchObject({ deleted: true, data: null })
    await expect(runSyncCycle({ ...b.store, ...cloud })).resolves.toMatchObject({ pulled: 1, pushed: 0 })
    expect(readAllTables(b.db).dietDays).toEqual([])
  })

  it('받을 계획 뒤의 로컬 편집을 덮지 않고 새 값을 올린다', async () => {
    const a = device()
    const b = device()
    const cloud = server()
    writeDietDay(a.db, date, () => dietDay(date, 'baseline'))
    await runSyncCycle({ ...a.store, ...cloud })
    await runSyncCycle({ ...b.store, ...cloud })
    writeDietDay(a.db, date, () => dietDay(date, 'remote'))
    await runSyncCycle({ ...a.store, ...cloud })

    const applyPull = (...args: Parameters<typeof b.store.applyPull>) => {
      writeDietDay(b.db, date, () => dietDay(date, 'during-pull'))
      return b.store.applyPull(...args)
    }
    await expect(runSyncCycle({ ...b.store, ...cloud, applyPull })).resolves.toMatchObject({ pulled: 0, conflicts: 1, pushed: 1 })
    expect(readAllTables(b.db).dietDays[0].planId).toBe('during-pull')
  })

  it('11개 삭제를 보류하고 계정이 바뀌지 않은 상태에서 1회 승인하면 업로드한다', async () => {
    const { db, store } = device()
    const cloud = server()
    const dates = Array.from({ length: 11 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`)
    for (const day of dates) writeDietDay(db, day, () => dietDay(day))
    await runSyncCycle({ ...store, ...cloud })
    for (const day of dates) deleteDietDay(db, day)
    cloud.push.mockClear()
    await expect(runSyncCycle({ ...store, ...cloud })).resolves.toEqual({ status: 'held', deletes: 11 })
    expect(cloud.push).not.toHaveBeenCalled()
    const { cursor, lastSyncAt } = store.readSnapshot().meta
    store.finishCycle(account, { cursor, lastSyncAt, allowMassDelete: true })
    await expect(runSyncCycle({ ...store, ...cloud })).resolves.toMatchObject({ status: 'done', pushed: 11 })
    expect(readSyncMeta(db)?.allowMassDelete).toBe(false)
  })

  it('진행 중 운동을 올리지 않고 다른 기기의 같은 키도 적용하지 않는다', async () => {
    const { db, store } = device()
    const cloud = server()
    const finished = completedSession({ dayId: 'd1', date })
    const active = { ...finished, endedAt: undefined }
    insertSession(db, active)
    await cloud.push([{ tbl: 'sessions', pk: active.id, deleted: false, data: finished }])
    cloud.push.mockClear()
    // 올릴 것이 없다 — v2.7 PD4 전에는 시드가 쓴 activeRoutineId 하나가 올라갔다
    await expect(runSyncCycle({ ...store, ...cloud })).resolves.toMatchObject({ pulled: 0, pushed: 0 })
    expect(cloud.push.mock.calls.flat(2).some((row) => row.tbl === 'sessions')).toBe(false)
    expect(readAllTables(db).sessions[0].endedAt).toBeUndefined()
    cloud.advance(6 * 60_000)
    updateSession(db, active.id, () => finished)
    await expect(runSyncCycle({ ...store, ...cloud })).resolves.toMatchObject({ status: 'done' })
    expect(readAllTables(db).sessions[0].endedAt).toBe(finished.endedAt)
  })

  it('커서보다 2분 일찍 갱신된 행을 겹침 구간에서 받는다', async () => {
    const { db, store } = device()
    const cloud = server()
    await cloud.push([{ tbl: 'dietDays', pk: date, deleted: false, data: dietDay(date) }])
    await runSyncCycle({ ...store, ...cloud })
    // 첫 바퀴에서 기기 설정을 올렸으므로 한 번 더 받아 커서를 먼저 맞춘다.
    await runSyncCycle({ ...store, ...cloud })
    const previous = store.readSnapshot().meta.cursor!
    cloud.rows.set(rowKey({ tbl: 'dietDays', pk: '2026-12-02' }), {
      tbl: 'dietDays', pk: '2026-12-02', deleted: false, data: dietDay('2026-12-02'),
      updatedAt: new Date(Date.parse(previous) - 120_000).toISOString(),
    })
    await expect(runSyncCycle({ ...store, ...cloud })).resolves.toMatchObject({ pulled: 1 })
    expect(readAllTables(db).dietDays).toHaveLength(2)
    expect(store.readSnapshot().meta.cursor).toBe(previous)
  })

  it('계정 기록 받기는 사용자 행만 교체하고 기기 전용 설정과 번들 종목 카탈로그는 보존한다', async () => {
    const { db, store } = device()
    const cloud = server()
    writeExerciseNote(db, { recordKey: 'mine', note: 'old' })
    writeSetting(db, 'soundVolume', 'max')
    await cloud.push([
      { tbl: 'settings', pk: 'soundVolume', deleted: false, data: { key: 'soundVolume', value: 'normal' } },
      { tbl: 'dietDays', pk: date, deleted: false, data: dietDay(date) },
    ])
    await expect(receiveAccountRecords(account, { ...store, ...cloud })).resolves.toBe(1)
    const tables = readAllTables(db)
    expect(tables.exerciseNotes).toEqual([])
    expect(tables.dietDays).toEqual([dietDay(date)])
    expect(tables.exercises).toHaveLength(BUNDLED_EXERCISES.length)
    expect(tables.settings).toContainEqual({ key: 'soundVolume', value: 'max' })
  })

  // v2.9 ⓪b: 파일 복원(importBackup)은 지웠다. 동기화 엔진의 replaceRemote 경로는 markSyncRestore로 직접 연다
  it('명시한 전체 복원(replaceRemote)은 장부에 없던 계정 행도 교체하고 실패한 업로드를 다시 시도한다', async () => {
    const { db, store } = device()
    const cloud = server()
    const local = dietDay(date, 'restored')
    const remoteOnly = '2026-12-02'
    writeDietDay(db, date, () => local)
    markSyncRestore(db, account)
    await cloud.push([{ tbl: 'dietDays', pk: remoteOnly, deleted: false, data: dietDay(remoteOnly) }])

    const reject = vi.fn(async () => { throw new Error('offline') })
    await expect(runSyncCycle({ ...store, ...cloud, push: reject })).rejects.toThrow('offline')
    expect(store.readSnapshot().meta.replaceRemote).toBe(true)
    expect(readAllTables(db).dietDays).toEqual([local])
    await expect(runSyncCycle({ ...store, ...cloud })).resolves.toMatchObject({ status: 'done', pulled: 0 })
    expect(cloud.rows.get(rowKey({ tbl: 'dietDays', pk: remoteOnly }))).toMatchObject({ deleted: true, data: null })
    expect(cloud.rows.get(rowKey({ tbl: 'dietDays', pk: date }))?.data).toEqual(local)
    expect(store.readSnapshot().meta.replaceRemote).toBe(false)
  })

  it('같은 계정 연결은 장부를 유지하고 다른 계정에는 기기 기록을 연결하지 않는다', async () => {
    const { db, store } = device()
    const cloud = server()
    writeDietDay(db, date, () => dietDay(date))
    await runSyncCycle({ ...store, ...cloud })
    const snapshot = store.readSnapshot()
    linkSyncAccount(db, account, 'updated@example.test')
    expect(store.readSnapshot().entries).toEqual(snapshot.entries)
    expect(() => linkSyncAccount(db, 'another', 'b@example.test')).toThrow()
    expect(readAllTables(db).dietDays).toEqual([dietDay(date)])
  })
})

describe('v2.9 ⓪b 삭제 기능의 옛 값 호환', () => {
  // 보상작용·자극 점수(entry.compensation·sensoryScore)와 종목 보상작용 신호(compensationSigns)는 지웠다(사람 결정 2026-12-11).
  // 옛 기기가 올린 행을 받아도 깨지지 않고, 읽는 쪽 판정은 그 값을 보지 않는다
  it('옛 값이 든 세션·종목 행을 받아 기기 DB에서 읽고, 판정은 그 값을 무시한다', async () => {
    const { db, store } = device()
    const cloud = server()
    const clean = completedSession({ dayId: 'd1', date, fullReps: true })
    const legacy = {
      ...clean,
      entries: clean.entries.map((e) => ({ ...e, compensation: '허리 젖힘', sensoryScore: 1 })),
    } as Session
    const custom = { ...BUNDLED_EXERCISES[0], id: 'custom-old', custom: true, compensationSigns: ['엉덩이가 뜸'] }
    await cloud.push([
      { tbl: 'sessions', pk: legacy.id, deleted: false, data: legacy },
      { tbl: 'exercises', pk: custom.id, deleted: false, data: custom },
    ])
    await expect(runSyncCycle({ ...store, ...cloud })).resolves.toMatchObject({ status: 'done', pulled: 2 })
    expect(() => applyLegacyUpgrade(db)).not.toThrow()

    const tables = readAllTables(db)
    expect(tables.sessions).toHaveLength(1)
    expect(tables.exercises.some((e) => e.id === 'custom-old')).toBe(true)
    const day = ROUTINE.days.find((d) => d.id === 'd1')!
    const routineExercise = day.exercises[0]
    const recordKey = makeRecordKey(routineExercise.exerciseId, recordDayIdOf(day))
    const prefill = (sessions: Session[]) => buildPrefill({ sessions, routine: ROUTINE, recordKey, routineExercise })
    expect(prefill(tables.sessions).lastSets.length).toBeGreaterThan(0)
    expect(prefill(tables.sessions)).toEqual(prefill([clean]))
    expect(noteHistory(tables.sessions, recordKey)).toEqual([])
  })
})

describe('v2.9 ⓪c 지운 운동 단계·적응 기간 값의 호환', () => {
  // 운동 단계(currentPhase·phaseChangedAt)·루틴 규칙의 단계 값(allowProgressionInPhase0)·적응 기간(adaptationUntil)은 지웠다(사람 결정 2026-12-11).
  // 마이그레이션 없이 옛 기기가 올린 행을 받아 기기 DB에서 읽고, 판정은 그 값을 보지 않는다
  it('옛 단계 설정·루틴 행을 받아 기기 DB에서 읽고, 프리필·판정은 그 값을 무시한다', async () => {
    const { db, store } = device()
    const cloud = server()
    const legacyRoutine = { ...ROUTINE, adaptationUntil: '2099-12-31', rules: { ...ROUTINE.rules, allowProgressionInPhase0: false } }
    // 기록 13회 — 옛 규칙이면 Phase 0 증량 금지·적응 기간이 막았을 증량 제안이 나와야 한다
    const sessions = maturedHistory(completedSession({ dayId: 'd1', date, fullReps: true, weight: 40 }))
    await cloud.push([
      { tbl: 'settings', pk: 'currentPhase', deleted: false, data: { key: 'currentPhase', value: 0 } },
      { tbl: 'settings', pk: 'phaseChangedAt', deleted: false, data: { key: 'phaseChangedAt', value: { 1: '2026-10-01T00:00:00.000Z' } } },
      { tbl: 'routines', pk: legacyRoutine.id, deleted: false, data: legacyRoutine },
      ...sessions.map((s) => ({ tbl: 'sessions' as const, pk: s.id, deleted: false as const, data: s })),
    ])
    await expect(runSyncCycle({ ...store, ...cloud })).resolves.toMatchObject({ status: 'done', pulled: 3 + sessions.length })
    expect(() => applyLegacyUpgrade(db)).not.toThrow()

    const tables = readAllTables(db)
    expect(tables.settings.find((row) => row.key === 'currentPhase')?.value).toBe(0)
    const stored = tables.routines.find((r) => r.id === ROUTINE.id)!
    expect(stored).toMatchObject({ adaptationUntil: '2099-12-31' })
    const day = ROUTINE.days.find((d) => d.id === 'd1')!
    const routineExercise = day.exercises[0]
    const recordKey = makeRecordKey(routineExercise.exerciseId, recordDayIdOf(day))
    const prefill = (routine: typeof ROUTINE) => buildPrefill({ sessions: tables.sessions, routine, recordKey, routineExercise })
    expect(prefill(stored)).toEqual(prefill(ROUTINE))
    expect(prefill(stored).progression).toEqual({ from: 40, to: 42.5 })
  })
})

describe('장부 키', () => {
  it('기기 SQLite가 NUL에서 문자열을 잘라도 행마다 따로 남고, 예전에 잘린 줄은 지운다', () => {
    const { db, store } = device()
    store.recordPush(account, [
      { tbl: 'sessions', pk: 'a', hash: 'h1' },
      { tbl: 'sessions', pk: 'b', hash: 'h2' },
    ], [])
    const keys = db.select().from(schema.syncLedger).all().map((row) => row.key)
    expect(keys.sort()).toEqual(['sessions:a', 'sessions:b'])
    expect(keys.some((key) => key.includes('\u0000'))).toBe(false)
    // 고치기 전 기기에 남은 잘린 줄
    db.insert(schema.syncLedger).values({ key: 'sessions', body: { tbl: 'sessions', pk: 'old', hash: 'h0' } }).run()
    // 잘리지 않고 남은 예전 줄(NUL 구분 키)은 지우지 않는다 — 장부가 비면 지운 기록이 되살아난다
    db.insert(schema.syncLedger).values({ key: 'sessions\u0000c', body: { tbl: 'sessions', pk: 'c', hash: 'h3' } }).run()
    const entries = createSyncStore(db, account).readSnapshot().entries
    expect(entries.map((entry) => entry.pk).sort()).toEqual(['a', 'b', 'c'])
  })
})
