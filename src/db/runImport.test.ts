// VV7 — 가져오기 흐름. 실제 토큰·네트워크 없이 fetch를 모킹하고, 엔진은 메모리 SQLite 또는 가짜로 둔다.
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { APP_ID, SCHEMA_VERSION, type BackupFile } from '../core/backup'
import { findBackupGist, GIST_FILENAME, GistError, readGist } from '../core/gist'
import { completedSession } from '../core/testFixtures'
import { importBackup, type AppDb, type ImportOutcome } from './importBackup'
import { countSessions } from './readAll'
import { MESSAGE_ENGINE_ERROR, runImport, type ImportDeps } from './runImport'
import * as schema from './schema'

const TOKEN = 'test-token-not-real'
const GOOD: BackupFile = { app: APP_ID, schemaVersion: SCHEMA_VERSION, exportedAt: '2026-11-20T03:04:00.000Z', routines: [], exercises: [], sessions: [completedSession({ dayId: 'd1', date: '2026-11-10' })], settings: [], exerciseNotes: [], dietPlans: [], dietDays: [] }
const OK: ImportOutcome = { ok: true, before: { sessions: 1, sets: 1, volumeKg: 1, dietDays: 0, routines: 0, exercises: 0, settings: 0, exerciseNotes: 0, dietPlans: 0 }, after: { sessions: 1, sets: 1, volumeKg: 1, dietDays: 0, routines: 0, exercises: 0, settings: 0, exerciseNotes: 0, dietPlans: 0 } }

function deps(over: Partial<ImportDeps> = {}) {
  const log = { saved: [] as string[], running: [] as boolean[], steps: [] as (string | null)[], engineCalls: 0, confirmed: 0 }
  const d: ImportDeps = {
    input: TOKEN,
    getStoredToken: async () => null,
    saveToken: async (v) => void log.saved.push(v),
    findBackupGist: async () => ({ id: 'g1', updatedAt: '2026-11-20T00:00:00Z' }),
    readGist: async () => ({ content: JSON.stringify(GOOD) }),
    sessionCount: () => 0,
    confirmReplace: async () => (log.confirmed++, true),
    importBackup: () => (log.engineCalls++, OK),
    yieldFrame: () => Promise.resolve(),
    setStep: (t) => void log.steps.push(t),
    setRunning: (on) => void log.running.push(on),
    ...over,
  }
  return { d, log }
}

describe('VV7: runImport', () => {
  it('auth 실패 → 토큰을 저장하지 않는다', async () => {
    const { d, log } = deps({ findBackupGist: async () => { throw new GistError('토큰이 유효하지 않습니다.', 'auth', 401) } })
    const r = await runImport(d)
    expect(r).toEqual({ kind: 'failed', title: '토큰이 유효하지 않습니다.', message: undefined })
    expect(log.saved).toEqual([])
    expect(log.engineCalls).toBe(0)
  })
  it('parseBackup 문제 → 엔진을 부르지 않고(DB 그대로) 토큰도 저장하지 않으며 3줄 + 외 n건을 보인다', async () => {
    const { d, log } = deps({ readGist: async () => ({ content: JSON.stringify({ app: 'x', routines: 1, exercises: 1, sessions: 1, settings: 1 }) }) })
    const r = await runImport(d)
    expect(r.kind).toBe('failed')
    expect(r.kind === 'failed' && r.message?.split('\n')).toHaveLength(4)
    expect(r.kind === 'failed' && r.message?.split('\n')[3]).toMatch(/^외 \d+건$/)
    expect(log.saved).toEqual([])
    expect(log.engineCalls).toBe(0)
  })
  it('받기 성공 → 입력한 토큰을 저장한다 (저장된 토큰을 쓸 때는 다시 저장하지 않는다)', async () => {
    const a = deps()
    expect((await runImport(a.d)).kind).toBe('result')
    expect(a.log.saved).toEqual([TOKEN])
    const b = deps({ input: '  ', getStoredToken: async () => 'stored' })
    await runImport(b.d)
    expect(b.log.saved).toEqual([])
  })
  it('토큰이 입력에도 저장소에도 없으면 찾지 않고 멈춘다', async () => {
    const { d } = deps({ input: '', findBackupGist: async () => { throw new Error('불리면 안 된다') } })
    expect((await runImport(d)).kind).toBe('failed')
  })
  it('세션이 있고 취소 → 엔진을 부르지 않는다(DB 그대로) · 확인 문구에 exportedAt이 로컬 시각으로 들어간다', async () => {
    const labels: string[] = []
    const { d, log } = deps({ sessionCount: () => 3, confirmReplace: async (l) => (labels.push(l), false) })
    expect(await runImport(d)).toEqual({ kind: 'cancelled' })
    expect(log.engineCalls).toBe(0)
    expect(labels[0]).toMatch(/^\d{4}-\d\d-\d\d \d\d:\d\d$/)
    expect(log.running.at(-1)).toBe(false)
  })
  it('세션이 없으면 확인을 묻지 않는다', async () => {
    const { d, log } = deps()
    await runImport(d)
    expect(log.confirmed).toBe(0)
    expect(log.engineCalls).toBe(1)
  })
  it('엔진 error → 문구 G + message, 도는 중이 꺼진다', async () => {
    const { d, log } = deps({ importBackup: () => ({ ok: false, reason: 'error', message: 'boom' }) })
    expect(await runImport(d)).toEqual({ kind: 'failed', title: MESSAGE_ENGINE_ERROR, message: 'boom' })
    expect(log.running).toEqual([true, false])
  })
  it('엔진 자리 가짜가 던짐 → 같은 표시, 도는 중이 꺼진다 (finally)', async () => {
    const { d, log } = deps({ importBackup: () => { throw new Error('kaboom') } })
    expect(await runImport(d)).toEqual({ kind: 'failed', title: MESSAGE_ENGINE_ERROR, message: 'kaboom' })
    expect(log.running).toEqual([true, false])
    expect(log.steps.at(-1)).toBeNull()
  })
  it('키체인 저장이 던지면 엔진을 부르지 않고 실패로 보이며 도는 중이 꺼진다', async () => {
    const { d, log } = deps({ saveToken: async () => { throw new Error('keychain') } })
    expect(await runImport(d)).toMatchObject({ kind: 'failed', message: 'keychain' })
    expect(log.engineCalls).toBe(0)
    expect(log.running.at(-1)).toBe(false)
  })
  it('mismatch → 되돌림 결과(문구 D 자리)와 digestMatch를 그대로 넘긴다', async () => {
    const { d } = deps({ importBackup: () => ({ ok: false, reason: 'mismatch', before: OK.ok ? OK.before : (undefined as never), after: OK.ok ? OK.after : (undefined as never), digestMatch: false }) })
    const r = await runImport(d)
    expect(r).toMatchObject({ kind: 'result', mismatch: true, digestMatch: false })
  })
  it('단계 글이 찾기 → 받기 → 넣고 확인 순서로 나오고 엔진 전에 한 프레임 양보한다', async () => {
    const order: string[] = []
    const { d } = deps({ setStep: (t) => void order.push(String(t)), yieldFrame: async () => void order.push('frame'), importBackup: () => (order.push('engine'), OK) })
    await runImport(d)
    expect(order).toEqual(['백업 찾는 중…', '받는 중…', '넣고 확인하는 중…', 'frame', 'engine', 'null'])
  })
  it('runImport.ts에 requestAnimationFrame 글자가 없다(양보는 화면이 넘긴다)', () => {
    expect(readFileSync('src/db/runImport.ts', 'utf8')).not.toContain('requestAnimationFrame')
  })
})

describe('VV7: 실제 findBackupGist·readGist·엔진을 이은 흐름 (fetch 모킹)', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('truncated: true면 raw_url로 전체를 받아 가져온다 (R4)', async () => {
    const full = JSON.stringify(GOOD)
    const calls: string[] = []
    vi.stubGlobal('fetch', async (url: string) => {
      calls.push(url)
      if (url.includes('per_page=100')) return new Response(JSON.stringify([{ id: 'g1', updated_at: '2026-11-20T00:00:00Z', files: { [GIST_FILENAME]: {} } }]))
      if (url.endsWith('/gists/g1')) return new Response(JSON.stringify({ id: 'g1', updated_at: '2026-11-20T00:00:00Z', html_url: '', files: { [GIST_FILENAME]: { truncated: true, content: full.slice(0, 20), raw_url: 'https://raw.example/full' } } }))
      return new Response(full)
    })
    const sqlite = new Database(':memory:')
    const db = drizzle(sqlite, { schema })
    migrate(db, { migrationsFolder: 'drizzle' })
    const { d } = deps({ findBackupGist, readGist, importBackup: (f, n) => importBackup(db as unknown as AppDb, f, n) })
    const r = await runImport(d)
    expect(calls).toContain('https://raw.example/full')
    expect(r).toMatchObject({ kind: 'result', mismatch: false })
    expect(countSessions(db as unknown as AppDb)).toBe(1)
  })
})
