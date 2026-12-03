import { createHash } from 'node:crypto'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const native = vi.hoisted(() => ({ signIn: vi.fn<() => Promise<string | null>>() }))
vi.mock('expo', () => ({ requireOptionalNativeModule: () => native }))
vi.mock('@react-native-google-signin/google-signin', () => ({ GoogleSignin: {} }))
vi.mock('./id', () => ({ newId: () => 'fixture-nonce' }))

beforeEach(() => {
  vi.resetModules()
  native.signIn.mockReset()
  vi.stubEnv('EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID', 'fixture-ios')
  vi.stubEnv('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID', 'fixture-web')
})

afterEach(() => vi.unstubAllEnvs())

it('iOS Google SDK에는 해시를 보내고 Supabase에 전달할 원본 nonce를 돌려준다', async () => {
  native.signIn.mockResolvedValue('fixture-token')
  const { getGoogleCredential } = await import('./googleSignIn')

  await expect(getGoogleCredential()).resolves.toEqual({ idToken: 'fixture-token', nonce: 'fixture-nonce' })
  const digest = createHash('sha256').update('fixture-nonce').digest('hex')
  expect(native.signIn).toHaveBeenCalledWith('fixture-ios', 'fixture-web', digest)
})

it('iOS Google SDK에서 취소하면 인증 정보를 돌려주지 않는다', async () => {
  native.signIn.mockResolvedValue(null)
  const { getGoogleCredential } = await import('./googleSignIn')

  await expect(getGoogleCredential()).resolves.toBeNull()
})
