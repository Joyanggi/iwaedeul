import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { NetworkState } from 'expo-network'
import type { CloudSession } from '../core/cloudApi'
import type { runSyncCycle } from '../core/syncEngine'
import type { RemoteChange } from '../core/syncPlan'

const fixture = vi.hoisted(() => ({
  account: { userId: 'user', email: 'a@example.test', accessToken: 'fixture-access', refreshToken: 'fixture-refresh', expiresAt: Number.MAX_SAFE_INTEGER },
  records: { routines: [], exercises: [], sessions: [], settings: [], exerciseNotes: [], dietPlans: [], dietDays: [{ date: '2026-12-01' }] },
  linked: false,
  signOut: vi.fn(async () => { throw new Error('offline') }),
  persistSession: vi.fn<(session: CloudSession | null) => Promise<void>>(),
  forgetAccount: vi.fn(),
  linkAccount: vi.fn(() => { fixture.linked = true }),
  signUp: vi.fn(),
  supportsProvider: vi.fn<(provider: 'google' | 'apple') => Promise<boolean>>(),
  social: vi.fn<() => Promise<{ code: string; verifier: string } | null>>(),
  exchangeCode: vi.fn<() => Promise<CloudSession>>(),
  push: vi.fn<() => Promise<void>>(),
  cycle: vi.fn<typeof runSyncCycle>(async () => ({ status: 'done', pulled: 0, pushed: 0, conflicts: 0 })),
  effects: [] as (() => void | (() => void))[],
  networkChanged: undefined as ((network: NetworkState) => void) | undefined,
}))

vi.mock('react', async (original) => ({
  ...await original<typeof import('react')>(),
  useEffect: (effect: () => void | (() => void)) => fixture.effects.push(effect),
  useSyncExternalStore: (_subscribe: unknown, getSnapshot: () => unknown) => getSnapshot(),
}))
vi.mock('expo-network', () => ({
  addNetworkStateListener: (listener: (network: NetworkState) => void) => {
    fixture.networkChanged = listener
    return { remove: vi.fn() }
  },
  getNetworkStateAsync: async () => ({}),
}))
vi.mock('react-native', () => ({ AppState: { addEventListener: () => ({ remove: vi.fn() }) } }))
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
vi.mock('../core/syncEngine', () => ({ runSyncCycle: fixture.cycle }))
vi.mock('../platform/secureToken', () => ({ getCloudSession: async () => null, setCloudSession: fixture.persistSession }))
vi.mock('../platform/cloudBrowser', () => ({ openSocialSignIn: fixture.social }))
vi.mock('./store', () => ({ currentRecords: () => fixture.records, refreshRecords: vi.fn(), useRecords: () => ({ revision: 0 }) }))
vi.mock('../core/cloudApi', async (original) => ({
  ...await original<typeof import('../core/cloudApi')>(),
  createCloudApi: () => ({
    signIn: async () => fixture.account,
    signUp: fixture.signUp,
    supportsProvider: fixture.supportsProvider,
    exchangeAuthorizationCode: fixture.exchangeCode,
    hasUserRecords: async () => false,
    signOut: fixture.signOut,
    upsertRecords: fixture.push,
  }),
}))

beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  fixture.linked = false
  fixture.effects.length = 0
  fixture.networkChanged = undefined
  vi.stubEnv('EXPO_PUBLIC_SUPABASE_URL', 'https://example.test')
  vi.stubEnv('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_fixture')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

it('로그아웃은 오프라인에서도 로그인 세션만 지우고 같은 계정 재로그인은 이어간다', async () => {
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

it('이메일 확인이 필요한 가입은 서버 기록과 기기를 연결하지 않고 로그인 안내로 돌아간다', async () => {
  const { CloudError } = await import('../core/cloudApi')
  fixture.signUp.mockRejectedValueOnce(new CloudError('confirmRequired'))
  const { authenticate, useCloudStatus } = await import('./cloudSync')

  await authenticate(' a@example.test ', 'fixture-password', true)

  expect(useCloudStatus().status).toEqual({ kind: 'signedOut', email: 'a@example.test', verifyEmail: true })
  expect(fixture.linkAccount).not.toHaveBeenCalled()
  expect(fixture.persistSession).not.toHaveBeenCalled()
})

it('소셜 로그인에서 인증 코드를 교환한 뒤 기존 계정 동기화 흐름을 사용한다', async () => {
  fixture.supportsProvider.mockResolvedValueOnce(true)
  fixture.social.mockResolvedValueOnce({ code: 'fixture-code', verifier: 'fixture-verifier' })
  fixture.exchangeCode.mockResolvedValueOnce(fixture.account)
  const { authenticateWithProvider, useCloudStatus } = await import('./cloudSync')

  await authenticateWithProvider('google')

  expect(fixture.exchangeCode).toHaveBeenCalledWith('fixture-code', 'fixture-verifier')
  expect(fixture.linkAccount).toHaveBeenCalledOnce()
  expect(fixture.persistSession).toHaveBeenCalledWith(fixture.account)
  expect(useCloudStatus().status.kind).toBe('active')
})

it('서버에서 꺼진 제공자와 브라우저에서 취소한 로그인은 세션을 연결하지 않는다', async () => {
  fixture.supportsProvider.mockResolvedValueOnce(false).mockResolvedValueOnce(true)
  fixture.social.mockResolvedValueOnce(null)
  const { authenticateWithProvider, useCloudStatus } = await import('./cloudSync')

  await authenticateWithProvider('apple')
  expect(fixture.social).not.toHaveBeenCalled()
  await authenticateWithProvider('google')
  expect(useCloudStatus().status.kind).toBe('signedOut')
  expect(fixture.exchangeCode).not.toHaveBeenCalled()
  expect(fixture.linkAccount).not.toHaveBeenCalled()
})

it('오프라인에서는 기록을 기기에 두고 연결 이벤트 뒤에 업로드와 완료 상태를 알린다', async () => {
  vi.useFakeTimers()
  const { authenticate, syncNow, useCloudLifecycle, useCloudStatus } = await import('./cloudSync')
  await authenticate(fixture.account.email, 'fixture-password', false)
  useCloudLifecycle()
  const cleanups = fixture.effects.map((effect) => effect())
  await vi.advanceTimersByTimeAsync(0)

  try {
    fixture.networkChanged?.({ isConnected: false })
    await syncNow()
    expect(useCloudStatus().phase).toBe('offline')
    expect(fixture.cycle).toHaveBeenCalledTimes(1)
    expect(fixture.records.dietDays).toHaveLength(1)

    const changes: RemoteChange[] = [{ tbl: 'dietDays', pk: '2026-12-01', data: fixture.records.dietDays[0], deleted: false }]
    const pending = Promise.withResolvers<void>()
    fixture.push.mockReturnValueOnce(pending.promise)
    fixture.cycle.mockImplementationOnce(async (deps) => {
      await deps.push(changes)
      return { status: 'done', pulled: 0, pushed: 1, conflicts: 0 }
    })

    fixture.networkChanged?.({ isConnected: true })
    await vi.advanceTimersByTimeAsync(0)
    expect(useCloudStatus().phase).toBe('uploading')
    expect(fixture.push).toHaveBeenCalledWith(fixture.account.accessToken, fixture.account.userId, changes)
    pending.resolve()
    await vi.advanceTimersByTimeAsync(0)
    expect(useCloudStatus().phase).toBe('done')
  } finally {
    for (const cleanup of cleanups) if (cleanup) cleanup()
  }
})
