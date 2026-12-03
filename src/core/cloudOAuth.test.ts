import { expect, it } from 'vitest'
import { authorizationCode, authorizeUrl, CLOUD_AUTH_REDIRECT } from './cloudOAuth'

it('승인 URL은 앱 콜백과 S256 챌린지를 사용한다', () => {
  const url = new URL(authorizeUrl('https://example.test', 'google', 'test-challenge'))
  expect(url.origin + url.pathname).toBe('https://example.test/auth/v1/authorize')
  expect(Object.fromEntries(url.searchParams)).toEqual({
    provider: 'google', redirect_to: CLOUD_AUTH_REDIRECT, code_challenge: 'test-challenge', code_challenge_method: 's256',
  })
})

it('앱의 지정된 콜백에서 전달한 인증 코드 하나만 받는다', () => {
  expect(authorizationCode(`${CLOUD_AUTH_REDIRECT}?code=example-code`)).toBe('example-code')
  for (const candidate of [
    'https://auth/callback?code=example-code',
    'iwaedeul://other/callback?code=example-code',
    `${CLOUD_AUTH_REDIRECT}?code=x&code=y`,
    `${CLOUD_AUTH_REDIRECT}?error=access_denied&code=x`,
    `${CLOUD_AUTH_REDIRECT}#access_token=token`,
  ]) expect(authorizationCode(candidate)).toBeNull()
})
