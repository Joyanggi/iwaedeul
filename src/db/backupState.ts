import type { AppDb } from './importBackup'
import { writeSetting } from './records'

export type GistLink = { id: string; updatedAt: string; version?: string }

export function writeGistLink(db: AppDb, link: GistLink, uploaded = false) {
  writeSetting(db, 'gistId', link.id)
  writeSetting(db, 'nativeGistSync', link)
  if (uploaded) writeSetting(db, 'lastBackupAt', link.updatedAt)
}
