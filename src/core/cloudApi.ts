import { rowKey, syncTables, type RemoteChange, type RemoteSyncRow, type SyncTable } from './syncPlan'

export interface CloudSession {
  accessToken: string
  refreshToken: string
  expiresAt: number
  userId: string
  email: string
}

export interface CloudConfig {
  url: string
  publishableKey: string
}

const messages = {
  credentials: '이메일이나 비밀번호가 맞지 않습니다.',
  exists: '이미 가입된 이메일입니다. 로그인해 주세요.',
  weakPassword: '비밀번호가 서버의 보안 기준을 충족하지 않습니다.',
  confirmRequired: '이메일의 확인 링크를 누른 뒤 로그인해 주세요.',
  socialUnavailable: '이 로그인 방식은 아직 서버에 연결되지 않았어요.',
  socialFailed: '소셜 로그인을 완료할 수 없습니다. 다시 시도해 주세요.',
  auth: '로그인이 만료됐습니다. 다시 로그인해 주세요.',
  rateLimit: '요청이 너무 많습니다. 잠시 후 다시 시도하세요.',
  network: '서버에 연결할 수 없습니다. 연결되면 다시 올립니다.',
  recordTooLarge: '계정에 올리기에는 너무 큰 기록이 있습니다.',
  unknown: '서버 응답을 처리할 수 없습니다.',
}

export class CloudError extends Error {
  constructor(readonly kind: keyof typeof messages) {
    super(messages[kind])
    this.name = 'CloudError'
  }
}

export function cloudConfig(url: string | undefined, publishableKey: string | undefined): CloudConfig | null {
  if (!url || !publishableKey?.startsWith('sb_publishable_')) return null
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash) return null
    return { url: parsed.origin, publishableKey }
  } catch {
    return null
  }
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new CloudError('unknown')
  return value as Record<string, unknown>
}

function list(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new CloudError('unknown')
  return value
}

function authSession(value: unknown, now: number, signup: boolean): CloudSession {
  const body = object(value)
  if (signup && !body.access_token) {
    const user = object(body.user ?? body)
    if (typeof user.id === 'string' && typeof user.email === 'string') throw new CloudError('confirmRequired')
  }
  const user = object(body.user)
  if (typeof body.access_token !== 'string' || !body.access_token || typeof body.refresh_token !== 'string'
    || !body.refresh_token || typeof user.id !== 'string' || !user.id || typeof user.email !== 'string') throw new CloudError('unknown')
  const expiresAt = typeof body.expires_at === 'number' ? body.expires_at * 1000
    : typeof body.expires_in === 'number' ? now + body.expires_in * 1000 : NaN
  if (!Number.isFinite(expiresAt)) throw new CloudError('unknown')
  return { accessToken: body.access_token, refreshToken: body.refresh_token, expiresAt, userId: user.id, email: user.email }
}

function parseRemoteRow(value: unknown): RemoteSyncRow {
  const row = object(value)
  if (!syncTables.includes(row.tbl as SyncTable) || typeof row.pk !== 'string' || !row.pk
    || typeof row.updated_at !== 'string' || !Number.isFinite(Date.parse(row.updated_at))) throw new CloudError('unknown')
  const key = { tbl: row.tbl as SyncTable, pk: row.pk, updatedAt: row.updated_at }
  if (row.deleted === true && row.data === null) return { ...key, deleted: true, data: null }
  if (row.deleted === false && row.data !== null && row.data !== undefined) return { ...key, deleted: false, data: row.data }
  throw new CloudError('unknown')
}

async function json(response: Response): Promise<unknown> {
  try { return await response.json() } catch { throw new CloudError('unknown') }
}

async function responseError(response: Response, refresh: boolean) {
  const body = await json(response).catch(() => null)
  const code = body && typeof body === 'object' && 'error_code' in body ? body.error_code : undefined
  if (code === 'invalid_credentials' || code === 'invalid_grant') return new CloudError(refresh ? 'auth' : 'credentials')
  if (code === 'user_already_exists' || code === 'email_exists') return new CloudError('exists')
  if (code === 'weak_password') return new CloudError('weakPassword')
  if (code === 'email_not_confirmed') return new CloudError('confirmRequired')
  if (response.status === 401 || (refresh && response.status === 400)) return new CloudError('auth')
  if (response.status === 429) return new CloudError('rateLimit')
  return new CloudError('unknown')
}

const PAGE_SIZE = 1000
const BATCH_ROWS = 200
const BATCH_BYTES = 1_000_000

export function createCloudApi(config: CloudConfig, send: typeof fetch = fetch, now = Date.now) {
  async function request(path: string, options: RequestInit = {}, token?: string) {
    const headers = new Headers(options.headers)
    headers.set('apikey', config.publishableKey)
    if (options.body !== undefined) headers.set('Content-Type', 'application/json')
    if (token) headers.set('Authorization', `Bearer ${token}`)
    let response: Response
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 20_000)
    try {
      response = await send(config.url + path, { ...options, headers, signal: controller.signal })
    } catch {
      throw new CloudError('network')
    } finally {
      clearTimeout(timeout)
    }
    if (!response.ok) throw await responseError(response, path.endsWith('grant_type=refresh_token'))
    return response
  }

  async function authenticate(path: string, body: object, signup = false) {
    const response = await request(path, { method: 'POST', body: JSON.stringify(body) })
    return authSession(await json(response), now(), signup)
  }

  return {
    signUp: (email: string, password: string) => authenticate('/auth/v1/signup', { email, password }, true),
    signIn: (email: string, password: string) => authenticate('/auth/v1/token?grant_type=password', { email, password }),
    async resendConfirmation(email: string) {
      await request('/auth/v1/resend', { method: 'POST', body: JSON.stringify({ type: 'signup', email }) })
    },
    async supportsProvider(provider: 'google' | 'apple') {
      const body = object(await json(await request('/auth/v1/settings')))
      return object(body.external)[provider] === true
    },
    exchangeAuthorizationCode: (code: string, verifier: string) =>
      authenticate('/auth/v1/token?grant_type=pkce', { auth_code: code, code_verifier: verifier }),
    refresh: (refreshToken: string) => authenticate('/auth/v1/token?grant_type=refresh_token', { refresh_token: refreshToken }),
    async signOut(token: string) {
      await request('/auth/v1/logout?scope=local', { method: 'POST' }, token)
    },
    async pullRecords(token: string, since: string | null) {
      const result = new Map<string, RemoteSyncRow>()
      let next = since
      for (;;) {
        const query = new URLSearchParams({ select: 'tbl,pk,data,deleted,updated_at', order: 'updated_at.asc,tbl.asc,pk.asc', limit: String(PAGE_SIZE) })
        if (next !== null) query.set('updated_at', `gte.${next}`)
        const rows = list(await json(await request(`/rest/v1/records?${query}`, {}, token))).map(parseRemoteRow)
        for (const row of rows) result.set(rowKey(row), row)
        if (rows.length < PAGE_SIZE) return [...result.values()]
        const last = rows[rows.length - 1].updatedAt
        if (last === next || last === rows[0].updatedAt) throw new CloudError('unknown')
        next = last
      }
    },
    async hasUserRecords(token: string) {
      const response = await request('/rest/v1/records?select=pk&deleted=is.false&tbl=neq.settings&limit=1', {}, token)
      return list(await json(response)).length > 0
    },
    async countSessions(token: string) {
      const response = await request('/rest/v1/records?tbl=eq.sessions&deleted=is.false', {
        method: 'HEAD', headers: { Prefer: 'count=exact' },
      }, token)
      const match = response.headers.get('Content-Range')?.match(/\/(\d+)$/)
      if (!match) throw new CloudError('unknown')
      return Number(match[1])
    },
    async upsertRecords(token: string, userId: string, rows: readonly RemoteChange[]) {
      const encoder = new TextEncoder()
      const serialized = rows.map((row) => {
        const text = JSON.stringify({ user_id: userId, tbl: row.tbl, pk: row.pk, deleted: row.deleted, data: row.data })
        const bytes = encoder.encode(text).length
        if (bytes + 2 > BATCH_BYTES) throw new CloudError('recordTooLarge')
        return { text, bytes }
      })
      const options = { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } }
      const path = '/rest/v1/records?on_conflict=user_id,tbl,pk'
      let batch: string[] = []
      let size = 2
      for (const row of serialized) {
        if (batch.length === BATCH_ROWS || size + row.bytes + Number(batch.length > 0) > BATCH_BYTES) {
          await request(path, { ...options, body: `[${batch.join(',')}]` }, token)
          batch = []
          size = 2
        }
        size += row.bytes + Number(batch.length > 0)
        batch.push(row.text)
      }
      if (batch.length) await request(path, { ...options, body: `[${batch.join(',')}]` }, token)
    },
    async deleteMyAccount(token: string) {
      await request('/rest/v1/rpc/delete_my_account', { method: 'POST', body: '{}' }, token)
    },
  }
}
