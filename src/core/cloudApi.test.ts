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
    const loggedIn = await api.signInWithIdToken('google', 'fixture-google-token', 'fixture-nonce')
    expect(loggedIn.expiresAt).toBe(100_000)
    expect(await api.refresh('old-refresh')).toMatchObject({ refreshToken: 'next-refresh' })
    await expect(api.hasUserRecords(loggedIn.accessToken)).resolves.toBe(false)
    for (const [url, options] of send.mock.calls) {
      expect(new Headers(options?.headers).get('apikey')).toBe(config.publishableKey)
      expect(String(url)).not.toContain(token)
      expect(String(options?.body)).not.toContain(token)
    }
    const [signInUrl, signInRequest] = send.mock.calls[0]
    expect(signInUrl).toBe('https://example.test/auth/v1/token?grant_type=id_token')
    expect(signInRequest?.method).toBe('POST')
    expect(JSON.parse(String(signInRequest?.body))).toEqual({ provider: 'google', id_token: 'fixture-google-token', nonce: 'fixture-nonce' })
    expect(new Headers(signInRequest?.headers).has('Authorization')).toBe(false)
    expect(new Headers(send.mock.calls[2][1]?.headers).get('Authorization')).toBe(`Bearer ${token}`)
    expect(String(send.mock.calls[2][0])).toContain('tbl=neq.settings')
  })

  it.each([
    [400, 'socialFailed'],
    [401, 'socialFailed'],
    [429, 'rateLimit'],
    [500, 'unknown'],
  ])('Google 인증 오류 %i는 사용자 메시지에서 서버 문자열을 뺀다', async (status, kind) => {
    const send = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ message: token }, { status }))
    const error: unknown = await createCloudApi(config, send).signInWithIdToken('google', 'fixture-google-token').catch((e: unknown) => e)
    expect(error).toMatchObject({ kind })
    expect(String(error)).not.toContain(token)
  })

  it('만료된 갱신 토큰과 네트워크 실패를 구분한다', async () => {
    const send = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ message: token }, { status: 400 }))
      .mockRejectedValueOnce(new Error(token))
    const api = createCloudApi(config, send)
    await expect(api.refresh('old-refresh')).rejects.toMatchObject({ kind: 'auth' })
    await expect(api.pullRecords(token, null)).rejects.toMatchObject({ kind: 'network' })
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
