import { GoogleSignin } from '@react-native-google-signin/google-signin'
import { requireOptionalNativeModule } from 'expo'
import { CloudError } from '../core/cloudApi'
import { newId } from './id'
import { hashRecord } from './sha256'

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID

type GoogleCredential = { idToken: string; nonce?: string }
type GoogleSignInModule = {
  signIn(clientId: string, serverClientId: string, hashedNonce: string): Promise<string | null>
}
const native = requireOptionalNativeModule<GoogleSignInModule>('IwaedeulGoogleSignIn')

export async function getGoogleCredential(): Promise<GoogleCredential | null> {
  if (!webClientId || (native && !iosClientId)) throw new CloudError('socialUnavailable')
  try {
    if (native && iosClientId) {
      const nonce = newId()
      // Google puts the digest in its token. Supabase verifies it against the original nonce.
      const idToken = await native.signIn(iosClientId, webClientId, await hashRecord(nonce))
      return idToken ? { idToken, nonce } : null
    }
    GoogleSignin.configure({ webClientId })
    await GoogleSignin.hasPlayServices()
    // Every explicit login lets the user switch away from a previously selected account.
    await GoogleSignin.signOut()
    const result = await GoogleSignin.signIn()
    if (result.type === 'cancelled') return null
    if (result.data.idToken) return { idToken: result.data.idToken }
  } catch {
    throw new CloudError('socialFailed')
  }
  throw new CloudError('socialFailed')
}
