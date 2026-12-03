import type { BackupFile } from '../core/backup'
import { pickOpenSession } from '../core/readModel'
import { db } from '../db/client'
import { importBackup } from '../db/importBackup'
import { cloudRestoreAccount, isCloudBusy } from './cloudSync'
import { currentRecords, refreshRecords } from './store'

export function restoreFile(file: BackupFile) {
  if (isCloudBusy()) throw new Error('동기화가 끝난 뒤 복원해 주세요.')
  if (pickOpenSession(currentRecords()?.sessions ?? [])) throw new Error('운동을 마친 뒤 복원해 주세요.')

  const account = cloudRestoreAccount()
  const outcome = importBackup(db, file, new Date(), account)
  if (outcome.ok) refreshRecords(Boolean(account))
  return outcome
}
