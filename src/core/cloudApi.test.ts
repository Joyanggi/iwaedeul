import { describe, expect, it, vi } from 'vitest'
import { cloudConfig, createCloudApi } from './cloudApi'
import type { RemoteChange } from './syncPlan'

const config = { url: 'https://example.test', publishableKey: 'sb_publishable_example' }
const token = 'fixture-access-token'
const session = { access_token: token, refresh_token: 'next-refresh', expires_at: 100, user: { id: 'id', email: 'a@example.test' } }

describe('TT2 Supabase REST', () => {
  it('HTTPS 프로젝트 주소와 공개용 키만 설정으로 받는다', () => {
    expect(cloudConfig(config.url, config.publishableKey)).toEqual(config)
    expect(cloudConfig('http://example.test', config.publishableKey)).toBeNull()
    expect(cloudConfig(config.url, 'sb_secret_fixture')).toBeNull()
    expect(cloudConfig('https://secret@example.test', config.publishableKey)).toBeNull()
  })

  it('로그인과 갱신에 공개용 헤더를 넣고 액세스 토큰은 기록 요청 인증 헤더에만 넣는다', async () => {
    const send = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(session))
      .mockResolvedValueOnce(Response.json(session))
      .mockResolvedValueOnce(Response.json([]))
    const api = createCloudApi(config, send)
    const loggedIn = await api.signIn('a@example.test', 'fixture-password')
    expect(loggedIn.expiresAt).toBe(100_000)
    expect(await api.refresh('old-refresh')).toMatchObject({ refreshToken: 'next-refresh' })
    await expect(api.hasUserRecords(loggedIn.accessToken)).resolves.toBe(false)
    for (const [url, options] of send.mock.calls) {
      expect(new Headers(options?.headers).get('apikey')).toBe(config.publishableKey)
      expect(String(url)).not.toContain(token)
      expect(String(options?.body)).not.toContain(token)
    }
    expect(new Headers(send.mock.calls[0][1]?.headers).has('Authorization')).toBe(false)
    expect(new Headers(send.mock.calls[2][1]?.headers).get('Authorization')).toBe(`Bearer ${token}`)
    expect(String(send.mock.calls[2][0])).toContain('tbl=neq.settings')
  })

  it.each([
    [400, 'invalid_credentials', 'credentials'],
    [422, 'user_already_exists', 'exists'],
    [422, 'weak_password', 'weakPassword'],
    [400, 'email_not_confirmed', 'confirmRequired'],
    [401, 'unexpected', 'auth'],
    [429, 'unexpected', 'rateLimit'],
    [500, 'unexpected', 'unknown'],
  ])('인증 오류 %i %s는 사용자 메시지에서 서버 문자열을 뺀다', async (status, error_code, kind) => {
    const send = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ error_code, message: token }, { status }))
    const error: unknown = await createCloudApi(config, send).signIn('a@example.test', 'password').catch((e: unknown) => e)
    expect(error).toMatchObject({ kind })
    expect(String(error)).not.toContain(token)
  })

  it('확인 전 가입 응답과 토큰이 반환되는 가입 응답, 네트워크 실패를 구분한다', async () => {
    const send = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(session.user))
      .mockResolvedValueOnce(Response.json(session))
      .mockRejectedValueOnce(new Error(token))
    const api = createCloudApi(config, send)
    await expect(api.signUp('a@example.test', 'password')).rejects.toMatchObject({ kind: 'confirmRequired' })
    await expect(api.signUp('a@example.test', 'password')).resolves.toMatchObject({ userId: 'id' })
    await expect(api.pullRecords(token, null)).rejects.toMatchObject({ kind: 'network' })
  })

  it('설정의 소셜 로그인 지원 여부를 읽고 코드는 PKCE POST 본문으로 교환한다', async () => {
    const send = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ external: { google: true, apple: false } }))
      .mockResolvedValueOnce(Response.json({ external: { google: true, apple: false } }))
      .mockResolvedValueOnce(Response.json(session))
    const api = createCloudApi(config, send)
    await expect(api.supportsProvider('google')).resolves.toBe(true)
    await expect(api.supportsProvider('apple')).resolves.toBe(false)
    await expect(api.exchangeAuthorizationCode('fixture-code', 'fixture-verifier')).resolves.toMatchObject({ userId: 'id' })
    const [url, init] = send.mock.calls[2]
    expect(String(url)).toBe('https://example.test/auth/v1/token?grant_type=pkce')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(String(init?.body))).toEqual({ auth_code: 'fixture-code', code_verifier: 'fixture-verifier' })
  })

  it('확인 메일 재전송에는 가입 주소와 메일 유형만 전송한다', async () => {
    const send = vi.fn<typeof fetch>().mockResolvedValue(Response.json({}))
    await createCloudApi(config, send).resendConfirmation('a@example.test')
    const [url, init] = send.mock.calls[0]
    expect(String(url)).toBe('https://example.test/auth/v1/resend')
    expect(JSON.parse(String(init?.body))).toEqual({ type: 'signup', email: 'a@example.test' })
  })

  const remote = (i: number) => ({
    tbl: 'sessions', pk: String(i), data: null, deleted: true,
    updated_at: new Date(Date.UTC(2026, 11, 3, 12) + i * 10).toISOString(),
  })

  it('1000행 페이지 뒤 커서가 겹치는 기록을 한 번만 반환한다', async () => {
    const page = Array.from({ length: 1000 }, (_, i) => remote(i))
    const send = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(page))
      .mockResolvedValueOnce(Response.json([page[999], remote(1000)]))
    const rows = await createCloudApi(config, send).pullRecords(token, null)
    expect(rows).toHaveLength(1001)
    expect(new URL(String(send.mock.calls[1][0])).searchParams.get('updated_at')).toBe(`gte.${page[999].updated_at}`)
  })

  it('커서가 진행하지 않는 서버 페이지는 오류로 반환한다', async () => {
    const send = vi.fn<typeof fetch>().mockResolvedValue(Response.json(Array.from({ length: 1000 }, () => remote(0))))
    await expect(createCloudApi(config, send).pullRecords(token, null)).rejects.toMatchObject({ kind: 'unknown' })
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('올릴 행을 200개와 UTF-8 1MB로 제한하며 순서와 삭제 표시를 보존한다', async () => {
    const send = vi.fn<typeof fetch>().mockImplementation(async () => new Response(null, { status: 204 }))
    const rows: RemoteChange[] = Array.from({ length: 450 }, (_, i) => ({
      tbl: 'sessions', pk: String(i), deleted: true, data: null,
    }))
    const api = createCloudApi(config, send)
    await api.upsertRecords(token, 'id', rows)
    const bodies = send.mock.calls.map(([, req]) => JSON.parse(String(req?.body)))
    expect(bodies.map((body) => body.length)).toEqual([200, 200, 50])
    expect(bodies.flat()).toEqual(rows.map((row) => ({ user_id: 'id', ...row })))

    send.mockClear()
    const large: RemoteChange[] = Array.from({ length: 5 }, (_, i) => ({
      tbl: 'dietDays', pk: String(i), deleted: false, data: { note: '한'.repeat(134_000) },
    }))
    await api.upsertRecords(token, 'id', large)
    expect(send).toHaveBeenCalledTimes(3)
    expect(send.mock.calls.every(([, req]) => Buffer.byteLength(String(req?.body)) <= 1_000_000)).toBe(true)
  })
})
