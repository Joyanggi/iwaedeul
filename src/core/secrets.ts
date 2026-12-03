// 비밀 설정은 네이티브 키체인에 두며 SQLite 쓰기, 가져오기와 백업에서 차단한다.
export const SECRET_SETTING_KEYS: readonly string[] = ['gistToken', 'cloudSession']
export const LEGACY_GIST_SETTINGS = ['gistId', 'lastBackupAt', 'lastBackupHash', 'nativeGistSync', 'gistBackupPending', 'gistAutoBackup'] as const

export function isSecretSettingKey(key: string): boolean {
  return SECRET_SETTING_KEYS.includes(key)
}
