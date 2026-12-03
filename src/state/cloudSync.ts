import { useEffect, useSyncExternalStore } from 'react'
import { AppState } from 'react-native'
import { cloudConfig, CloudError, createCloudApi, type CloudSession } from '../core/cloudApi'
import { pickOpenSession } from '../core/readModel'
import { receiveAccountRecords, runSyncCycle } from '../core/syncEngine'
import { hasUserData, joinCase } from '../core/syncPlan'
import { db, dbReady } from '../db/client'
import { seedNewInstall } from '../db/records'
import { approveSyncDeletions, createSyncStore, forgetSyncAccount, linkSyncAccount, readSyncMeta } from '../db/syncStore'
import { getCloudSession, setCloudSession } from '../platform/secureToken'
import { hashRecord } from '../platform/sha256'
import { currentRecords, refreshRecords, useRecords } from './store'

const config = cloudConfig(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
const api = config && createCloudApi(config)
export const cloudAvailable = api !== null

type CloudStatus =
  | { kind: 'signedOut'; message?: string; email?: string }
  | { kind: 'foreign'; email: string }
  | { kind: 'ask'; email: string; localSessions: number; serverSessions: number; message?: string }
  | { kind: 'active'; email: string; lastSyncAt: string | null; message: string; deletes?: number }

let state: { status: CloudStatus; busy: boolean } = { status: { kind: 'signedOut' }, busy: false }
let session: CloudSession | null = null
let pendingJoin: CloudSession | null = null
let cloudTimer: ReturnType<typeof setTimeout> | undefined
let busy: Promise<void> | null = null
const cloudListeners = new Set<() => void>()

function publishCloudStatus(status = state.status, loading = state.busy) {
  state = { status, busy: loading }
  for (const listener of cloudListeners) listener()
}

function subscribeCloudStatus(listener: () => void) {
  cloudListeners.add(listener)
  return () => { cloudListeners.delete(listener) }
}

export function useCloudStatus() {
  return useSyncExternalStore(subscribeCloudStatus, () => state)
}

export function isCloudBusy() {
  return busy !== null
}

function publishActiveCloudStatus(message: string, deletes?: number) {
  if (session) publishCloudStatus({ kind: 'active', email: session.email, lastSyncAt: readSyncMeta(db)?.lastSyncAt ?? null, message, deletes })
}

class SyncStateError extends Error {}

function run(job: () => Promise<void>) {
  if (!api || busy) return busy ?? Promise.resolve()
  busy = Promise.resolve().then(job).catch(async (error: unknown) => {
    const message = error instanceof CloudError || error instanceof SyncStateError ? error.message : '계정 동기화를 완료할 수 없습니다. 다시 시도해 주세요.'
    if (error instanceof CloudError && error.kind === 'auth' && session) {
      const { email } = session
      session = null
      await setCloudSession(null).catch(() => undefined)
      publishCloudStatus({ kind: 'signedOut', email, message })
    } else if (session) {
      publishActiveCloudStatus(message, state.status.kind === 'active' ? state.status.deletes : undefined)
      if (error instanceof CloudError && (error.kind === 'network' || error.kind === 'rateLimit')) scheduleSync(30_000)
    } else if (pendingJoin && state.status.kind === 'ask') {
      publishCloudStatus({ ...state.status, message })
    } else {
      publishCloudStatus({ kind: 'signedOut', message })
    }
  }).finally(() => {
    busy = null
    publishCloudStatus(state.status, false)
  })
  publishCloudStatus(state.status, true)
  return busy
}

async function readySession(client: NonNullable<typeof api>) {
  if (!session) return null
  if (session.expiresAt - 60_000 > Date.now()) return session
  const next = await client.refresh(session.refreshToken)
  if (next.userId !== session.userId) throw new CloudError('auth')
  await setCloudSession(next)
  session = next
  return next
}

async function sync(client: NonNullable<typeof api>) {
  const current = await readySession(client)
  if (!current) return
  publishActiveCloudStatus('맞추는 중…')
  const store = createSyncStore(db, current.userId)
  let changed = false
  try {
    const result = await runSyncCycle({
      ...store,
      applyPull: (...args) => {
        const applied = store.applyPull(...args)
        changed = applied.applied > 0
        return applied
      },
      digest: hashRecord,
      now: () => new Date(),
      pull: (since) => client.pullRecords(current.accessToken, since),
      push: (rows) => client.upsertRecords(current.accessToken, current.userId, rows),
    })
    if (result.status === 'held') publishActiveCloudStatus('계정에 있는 기록을 지울지 확인해 주세요.', result.deletes)
    else publishActiveCloudStatus(result.pulled || result.pushed ? `맞춤 완료 · 받기 ${result.pulled}건 · 올리기 ${result.pushed}건` : '변경 없음')
  } finally {
    if (changed) refreshRecords()
  }
}

async function download(client: NonNullable<typeof api>, current: CloudSession) {
  const before = currentRecords()
  if (!before || pickOpenSession(before.sessions)) throw new SyncStateError('운동을 마친 뒤 계정 기록을 받을 수 있습니다.')
  await receiveAccountRecords(current.userId, {
    digest: hashRecord,
    now: () => new Date(),
    pull: (since) => client.pullRecords(current.accessToken, since),
    replaceRecords: (...args) => {
      if (currentRecords() !== before) throw new SyncStateError('계정 기록을 받는 중에 이 기기의 기록이 변경됐습니다. 다시 시도해 주세요.')
      db.transaction((tx) => {
        linkSyncAccount(tx, current.userId, current.email)
        seedNewInstall(tx)
        createSyncStore(tx, current.userId).replaceRecords(...args)
      })
    },
  })
  refreshRecords()
}

async function connect(client: NonNullable<typeof api>, current: CloudSession, replace = false) {
  if (replace) await download(client, current)
  else {
    db.transaction((tx) => {
      linkSyncAccount(tx, current.userId, current.email)
      seedNewInstall(tx)
    })
    refreshRecords()
  }
  await setCloudSession(current)
  pendingJoin = null
  session = current
  if (replace) publishActiveCloudStatus('계정 기록을 받았습니다.')
  else await sync(client)
}

export function authenticate(email: string, password: string, signup: boolean) {
  return run(async () => {
    if (!api || session) return
    await dbReady
    const current = await (signup ? api.signUp(email.trim(), password) : api.signIn(email.trim(), password))
    const tables = currentRecords()
    if (!tables) throw new CloudError('unknown')
    const linked = readSyncMeta(db)
    if (linked && linked.accountId !== current.userId && (hasUserData(tables) || pickOpenSession(tables.sessions))) {
      await api.signOut(current.accessToken).catch(() => undefined)
      publishCloudStatus({ kind: 'foreign', email: linked.email })
      return
    }
    const connectCase = joinCase({
      linkedAccountId: linked?.accountId ?? null,
      accountId: current.userId,
      localHasUserData: hasUserData(tables),
      serverHasData: linked?.accountId !== current.userId && await api.hasUserRecords(current.accessToken),
    })
    if (connectCase === 'ask' || (connectCase === 'download' && pickOpenSession(tables.sessions))) {
      const serverSessions = await api.countSessions(current.accessToken)
      pendingJoin = current
      publishCloudStatus({ kind: 'ask', email: current.email, localSessions: tables.sessions.filter((row) => row.endedAt).length, serverSessions })
    } else {
      await connect(api, current, connectCase === 'download')
    }
  })
}

export function resolveCloudJoin(choice: 'merge' | 'download' | 'cancel') {
  return run(async () => {
    if (!api) return
    if (choice === 'cancel') {
      const current = pendingJoin
      pendingJoin = null
      publishCloudStatus({ kind: 'signedOut' })
      if (current) await api.signOut(current.accessToken).catch(() => undefined)
      return
    }
    if (pendingJoin) await connect(api, pendingJoin, choice === 'download')
  })
}

export function syncNow() {
  clearTimeout(cloudTimer)
  cloudTimer = undefined
  return run(async () => { if (api && session && (state.status.kind !== 'active' || state.status.deletes === undefined)) await sync(api) })
}

export function resolveCloudHold(choice: 'push' | 'download') {
  return run(async () => {
    if (!api) return
    const current = await readySession(api)
    if (!current) return
    if (choice === 'push') {
      approveSyncDeletions(db, current.userId)
      await sync(api)
    } else {
      await download(api, current)
      publishActiveCloudStatus('계정 기록을 받았습니다.')
    }
  })
}

export function signOutCloud(deleteAccount = false) {
  return run(async () => {
    clearTimeout(cloudTimer)
    if (!session || !api) return
    if (deleteAccount) {
      const current = await readySession(api)
      if (!current) return
      await api.deleteMyAccount(current.accessToken)
      forgetSyncAccount(db, current.userId)
    }
    const token = session.accessToken
    await setCloudSession(null)
    session = null
    publishCloudStatus({ kind: 'signedOut' })
    if (!deleteAccount) await api.signOut(token).catch(() => undefined)
  })
}

function scheduleSync(delay: number) {
  if (!session || state.status.kind !== 'active' || state.status.deletes !== undefined) return
  clearTimeout(cloudTimer)
  cloudTimer = setTimeout(() => {
    cloudTimer = undefined
    if (busy) void busy.finally(() => scheduleSync(0))
    else void syncNow()
  }, delay)
}

export function useCloudLifecycle() {
  const { revision } = useRecords()
  useEffect(() => {
    if (!api) return
    const client = api
    void run(async () => {
      await dbReady
      const saved = await getCloudSession()
      if (!saved) return
      if (readSyncMeta(db)?.accountId !== saved.userId) {
        await setCloudSession(null)
        return
      }
      session = saved
      await sync(client)
    })
    const listener = AppState.addEventListener('change', (next) => {
      if (next === 'active') scheduleSync(0)
      else if (cloudTimer !== undefined) scheduleSync(0)
    })
    return () => {
      clearTimeout(cloudTimer)
      listener.remove()
    }
  }, [])
  useEffect(() => { scheduleSync(8_000) }, [revision])
}

export function cloudRestoreAccount(): string | undefined {
  return session?.userId
}

export function dismissCloudNotice() {
  if (!busy && state.status.kind === 'foreign') publishCloudStatus({ kind: 'signedOut' })
}
