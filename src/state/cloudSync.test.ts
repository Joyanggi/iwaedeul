import { afterEach, expect, it, vi } from 'vitest'
import type { CloudSession } from '../core/cloudApi'

const fixture = vi.hoisted(() => ({
  account: { userId: 'user', email: 'a@example.test', accessToken: 'fixture-access', refreshToken: 'fixture-refresh', expiresAt: Number.MAX_SAFE_INTEGER },
  records: { routines: [], exercises: [], sessions: [], settings: [], exerciseNotes: [], dietPlans: [], dietDays: [{ date: '2026-12-01' }] },
  linked: false,
  signOut: vi.fn(async () => { throw new Error('offline') }),
  persistSession: vi.fn<(session: CloudSession | null) => Promise<void>>(),
  forgetAccount: vi.fn(),
  linkAccount: vi.fn(() => { fixture.linked = true }),
}))

vi.mock('react-native', () => ({ AppState: {} }))
vi.mock('../db/client', () => ({
  db: { transaction: (job: (tx: object) => void) => job({}) },
  dbReady: Promise.resolve(),
}))
vi.mock('../db/records', () => ({ seedNewInstall: vi.fn() }))
vi.mock('../db/syncStore', () => ({
  readSyncMeta: () => fixture.linked ? { accountId: fixture.account.userId, lastSyncAt: null } : undefined,
  linkSyncAccount: fixture.linkAccount,
  forgetSyncAccount: fixture.forgetAccount,
  createSyncStore: vi.fn(),
}))
vi.mock('../core/syncEngine', () => ({ runSyncCycle: vi.fn(async () => ({ status: 'done', pulled: 0, pushed: 0, conflicts: 0 })) }))
vi.mock('../platform/secureToken', () => ({ setCloudSession: fixture.persistSession }))
vi.mock('./store', () => ({ currentRecords: () => fixture.records, refreshRecords: vi.fn() }))
vi.mock('../core/cloudApi', async (original) => ({
  ...await original<typeof import('../core/cloudApi')>(),
  createCloudApi: () => ({
    signIn: async () => fixture.account,
    hasUserRecords: async () => false,
    signOut: fixture.signOut,
  }),
}))

afterEach(() => vi.unstubAllEnvs())

it('로그아웃은 오프라인에서도 로그인 세션만 지우고 같은 계정 재로그인은 이어간다', async () => {
  vi.stubEnv('EXPO_PUBLIC_SUPABASE_URL', 'https://example.test')
  vi.stubEnv('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_fixture')
  const { authenticate, signOutCloud } = await import('./cloudSync')

  await authenticate(fixture.account.email, 'fixture-password', false)
  await signOutCloud()

  expect(fixture.persistSession).toHaveBeenLastCalledWith(null)
  expect(fixture.signOut).toHaveBeenCalledWith(fixture.account.accessToken)
  expect(fixture.forgetAccount).not.toHaveBeenCalled()
  expect(fixture.linked).toBe(true)
  expect(fixture.records.dietDays).toHaveLength(1)

  await authenticate(fixture.account.email, 'fixture-password', false)
  expect(fixture.persistSession).toHaveBeenLastCalledWith(fixture.account)
  expect(fixture.linkAccount).toHaveBeenCalledTimes(2)
})
