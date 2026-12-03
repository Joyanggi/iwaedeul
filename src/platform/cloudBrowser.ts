import { openAuthSessionAsync } from 'expo-web-browser'
import { authorizationCode, authorizeUrl, CLOUD_AUTH_REDIRECT, type SocialProvider } from '../core/cloudOAuth'
import { CloudError } from '../core/cloudApi'
import { newId } from './id'
import { pkceChallenge } from './sha256'

export async function openSocialSignIn(origin: string, provider: SocialProvider) {
  const verifier = `${newId()}${newId()}`.replaceAll('-', '')
  const challenge = await pkceChallenge(verifier)
  const result = await openAuthSessionAsync(authorizeUrl(origin, provider, challenge), CLOUD_AUTH_REDIRECT)
  if (result.type === 'cancel' || result.type === 'dismiss') return null
  const code = result.type === 'success' ? authorizationCode(result.url) : null
  if (!code) throw new CloudError('socialFailed')
  return { code, verifier }
}
