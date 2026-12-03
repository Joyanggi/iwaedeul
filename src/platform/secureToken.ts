import * as SecureStore from 'expo-secure-store'

// Gist 토큰은 Keychain에만 둔다. SQLite·로그·화면에는 넣지 않는다 (PLAN v2.1 VV7)
const KEY = 'gistToken'
const OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK }

export function getGistToken(): Promise<string | null> {
  return SecureStore.getItemAsync(KEY, OPTIONS)
}

export function setGistToken(value: string): Promise<void> {
  return SecureStore.setItemAsync(KEY, value, OPTIONS)
}

export function clearGistToken(): Promise<void> {
  return SecureStore.deleteItemAsync(KEY, OPTIONS)
}
