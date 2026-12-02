import { useEffect, useSyncExternalStore } from 'react'
import { AppState } from 'react-native'
import { APP_ID, SCHEMA_VERSION, SYNC_BOOKKEEPING_KEYS, contentDigest, parseBackup, sortTables, stripSecrets, toTables, type BackupFile, type BackupTables } from '../core/backup'
import { createGist, findBackupGist, GistError, readGist, updateGist } from '../core/gist'
import { pickOpenSession, settingValue } from '../core/readModel'
import { writeGistLink, type GistLink } from '../db/backupState'
import { db } from '../db/client'
import { importBackup } from '../db/importBackup'
import { getGistToken } from '../platform/secureToken'
import { currentRecords, refreshRecords, useRecords } from './store'

type BackupStatus = { kind: 'idle' | 'running' | 'done' | 'error' | 'conflict'; message: string }
let status: BackupStatus = { kind: 'idle', message: '' }
const backupListeners = new Set<() => void>()
let backupInFlight: Promise<BackupStatus> | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let restoring = false

function subscribeBackupStatus(listener: () => void) {
  backupListeners.add(listener)
  return () => { backupListeners.delete(listener) }
}

function publishBackupStatus(next: BackupStatus) {
  status = next
  for (const listener of backupListeners) listener()
  return next
}

export function useBackupStatus() {
  return useSyncExternalStore(subscribeBackupStatus, () => status)
}

export function makeBackup(tables: BackupTables): BackupFile {
  const sorted = sortTables(tables)
  return {
    ...sorted, app: APP_ID, schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(),
    settings: stripSecrets(sorted.settings).filter((row) => !SYNC_BOOKKEEPING_KEYS.includes(row.key)),
  }
}

export function isBackupRunning() {
  return backupInFlight !== null
}

export function restoreFile(file: BackupFile, link?: GistLink) {
  if (backupInFlight || restoring) throw new Error('백업이 끝난 뒤 가져오기를 다시 시작해 주세요.')
  if (pickOpenSession(currentRecords()?.sessions ?? [])) throw new Error('운동을 마친 뒤 가져올 수 있습니다.')
  restoring = true
  try {
    const safe = { ...file, settings: file.settings.filter((row) => !SYNC_BOOKKEEPING_KEYS.includes(row.key)) }
    const outcome = importBackup(db, safe, new Date(), link)
    if (outcome.ok) {
      refreshRecords()
      publishBackupStatus({ kind: 'idle', message: '' })
    }
    return outcome
  } finally { restoring = false }
}

async function upload(makeNew: boolean): Promise<BackupStatus> {
  try {
    const token = await getGistToken()
    if (!token) return { kind: 'error', message: 'Gist 토큰을 설정해 주세요.' }
    const initial = currentRecords()
    if (!initial || !initial.routines.length) return { kind: 'error', message: '백업할 기록을 준비해 주세요.' }
    if (pickOpenSession(initial.sessions)) return { kind: 'error', message: '운동을 마친 뒤 Gist에 올릴 수 있습니다.' }
    const link = settingValue<GistLink | null>(initial.settings, 'nativeGistSync', null)
    let remote: Awaited<ReturnType<typeof readGist>> | undefined
    if (!makeNew) {
      if (link) {
        remote = await readGist(token, link.id)
        if (remote.info.updatedAt !== link.updatedAt || (link.version && remote.info.version !== link.version)) {
          return { kind: 'conflict', message: '연결된 Gist가 다른 곳에서 갱신됐습니다. Gist를 확인하거나 별도 Gist에 백업하세요.' }
        }
      } else {
        try {
          await findBackupGist(token)
          return { kind: 'conflict', message: '기존 Gist 백업이 있습니다. 기존 기록을 가져오거나 별도 Gist에 백업하세요.' }
        } catch (error) {
          if (!(error instanceof GistError) || error.kind !== 'notFound') throw error
        }
      }
    }
    const latest = currentRecords()
    if (!latest || pickOpenSession(latest.sessions)) return { kind: 'error', message: '운동을 마친 뒤 다시 백업해 주세요.' }
    const file = makeBackup(latest)
    if (remote) {
      const parsed = parseBackup(remote.content)
      if (!('problems' in parsed) && contentDigest(toTables(parsed.file)) === contentDigest(toTables(file))) {
        return { kind: 'done', message: 'Gist와 기기 기록이 같습니다.' }
      }
    }
    const content = JSON.stringify(file, null, 2)
    const result = remote ? await updateGist(token, remote.info.gistId, content) : await createGist(token, content)
    if (await getGistToken() === token) {
      db.transaction((tx) => writeGistLink(tx, { id: result.gistId, updatedAt: result.updatedAt, version: result.version }, true))
      refreshRecords()
    }
    return { kind: 'done', message: 'Gist 백업을 저장했습니다.' }
  } catch (error) {
    return { kind: 'error', message: error instanceof GistError ? error.message : 'Gist 백업을 저장하지 못했습니다.' }
  }
}

export function backUpNow(makeNew = false) {
  if (backupInFlight) return backupInFlight
  if (restoring) return Promise.resolve(publishBackupStatus({ kind: 'error', message: '가져오기가 끝난 뒤 다시 시도해 주세요.' }))
  publishBackupStatus({ kind: 'running', message: 'Gist 백업 확인 중…' })
  backupInFlight = upload(makeNew).then(publishBackupStatus).finally(() => { backupInFlight = null })
  return backupInFlight
}

export function useAutoBackup() {
  const { tables, revision } = useRecords()
  const ready = tables !== null
  const enabled = ready && settingValue(tables.settings, 'gistAutoBackup', false)
  const open = ready && Boolean(pickOpenSession(tables.sessions))
  useEffect(() => {
    if (!ready || !enabled || open) return
    function schedule(delay: number) {
      clearTimeout(timer)
      timer = setTimeout(() => {
        timer = undefined
        if (backupInFlight) {
          void backupInFlight.finally(() => { if (settingValue(currentRecords()?.settings ?? [], 'gistAutoBackup', false)) void backUpNow() })
        } else {
          void backUpNow()
        }
      }, delay)
    }
    schedule(8000)
    const handle = AppState.addEventListener('change', (state) => {
      if (state === 'active') schedule(1500)
      else if (timer !== undefined) schedule(0)
    })
    return () => { clearTimeout(timer); timer = undefined; handle.remove() }
  }, [ready, enabled, open, revision])
}
