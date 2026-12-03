import * as SecureStore from 'expo-secure-store'
import type { CloudSession } from '../core/cloudApi'

const OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK }

export function clearLegacyGistToken(): Promise<void> {
  return SecureStore.deleteItemAsync('gistToken', OPTIONS)
}

const CLOUD_KEY = 'cloudSession'

export async function getCloudSession(): Promise<CloudSession | null> {
  const raw = await SecureStore.getItemAsync(CLOUD_KEY, OPTIONS)
  if (!raw) return null
  try {
    const session = JSON.parse(raw) as Partial<CloudSession> | null
    if (!session || typeof session.accessToken !== 'string' || typeof session.refreshToken !== 'string'
      || typeof session.userId !== 'string' || typeof session.email !== 'string'
      || typeof session.expiresAt !== 'number' || !Number.isFinite(session.expiresAt)) return null
    return { accessToken: session.accessToken, refreshToken: session.refreshToken,
      userId: session.userId, email: session.email, expiresAt: session.expiresAt }
  } catch {
    return null
  }
}

export function setCloudSession(session: CloudSession | null): Promise<void> {
  return session === null
    ? SecureStore.deleteItemAsync(CLOUD_KEY, OPTIONS)
    : SecureStore.setItemAsync(CLOUD_KEY, JSON.stringify(session), OPTIONS)
}
