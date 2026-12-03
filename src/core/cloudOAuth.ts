export type SocialProvider = 'google' | 'apple'
export const CLOUD_AUTH_REDIRECT = 'iwaedeul://auth/callback'

export function authorizeUrl(origin: string, provider: SocialProvider, challenge: string) {
  const params = new URLSearchParams({
    provider,
    redirect_to: CLOUD_AUTH_REDIRECT,
    code_challenge: challenge,
    code_challenge_method: 's256',
  })
  return `${origin}/auth/v1/authorize?${params}`
}

export function isCloudAuthRedirect(url: URL) {
  return url.protocol === 'iwaedeul:' && url.host === 'auth' && url.pathname === '/callback'
    && !url.username && !url.password
}

export function authorizationCode(callback: string): string | null {
  try {
    const url = new URL(callback)
    if (!isCloudAuthRedirect(url) || url.hash || url.searchParams.has('error') || url.searchParams.has('error_code')) return null
    const codes = url.searchParams.getAll('code')
    return codes.length === 1 && codes[0] ? codes[0] : null
  } catch {
    return null
  }
}
