import { useSyncExternalStore } from 'react'
import { SYNC_BOOKKEEPING_KEYS, type BackupTables } from '../core/backup'
import { localizeExercise } from '../core/exerciseSearch'
import { db, dbReady } from '../db/client'
import { mergeExerciseCatalog } from '../db/managedExercises'
import { readAllTables } from '../db/readAll'
import * as records from '../db/records'
import type { Session } from '../core/types'
import { canSaveWorkout } from '../core/freeWorkout'
import { healthWorkoutStatus, setHealthWorkoutSync, writeHealthWorkout } from '../platform/workoutDevice'

type Snapshot = { tables: BackupTables | null; failed: boolean; revision: number }
let snapshot: Snapshot = { tables: null, failed: false, revision: 0 }
const listeners = new Set<() => void>()

function publish(next: Omit<Snapshot, 'revision'>, changed = false) {
  snapshot = { ...next, revision: snapshot.revision + (changed ? 1 : 0) }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

function replaceRow<K extends keyof BackupTables>(
  table: K,
  key: (row: BackupTables[K][number]) => string,
  id: string,
  row?: BackupTables[K][number],
) {
  if (!snapshot.tables) return
  const rows = snapshot.tables[table].filter((item) => key(item) !== id)
  if (row) rows.push(row)
  publish({ tables: { ...snapshot.tables, [table]: rows }, failed: false }, table !== 'settings' || !SYNC_BOOKKEEPING_KEYS.includes(id))
}

/** 옛 짐박스 모양 변환(PLAN v2.7 3.2). 진행 중 세션이 있으면 미뤄지므로 운동을 마치거나 버린 뒤에도 부른다 */
function upgradeLegacy(): boolean {
  try {
    return records.applyLegacyUpgrade(db)
  } catch {
    // 한 트랜잭션이라 되돌아가 옛 모양 그대로 남는다. 기록은 쓰지 않으니 잃지 않고, 다음 refreshRecords에 다시 한다(PLAN v2.7 3.4)
    return false
  }
}

export function refreshRecords(changed = false) {
  let tables = readAllTables(db)
  // 카탈로그가 있으면(startFresh를 지난 기기) 루틴이 아직 없어도 업데이트된 카탈로그를 받는다(PLAN v2.7 PD5)
  if (tables.exercises.length && records.installExerciseLibrary(db, tables.exercises)) tables = readAllTables(db)
  if (tables.routines.length && upgradeLegacy()) tables = readAllTables(db)
  // 저장된 행은 영어 이름이라 읽을 때 한국어 표시 이름으로 바꾼다 (v2.6 실기기 버그)
  if (tables.exercises.length) tables.exercises = mergeExerciseCatalog(db, tables.exercises).map(localizeExercise)
  publish({ tables, failed: false }, changed)
}

void dbReady.then(() => refreshRecords()).catch(() => publish({ tables: null, failed: true }))

export function useRecords() {
  return useSyncExternalStore(subscribe, () => snapshot)
}

export function startFresh() {
  records.seedNewInstall(db)
  refreshRecords()
}

export function saveSetting(key: string, value: unknown) {
  records.writeSetting(db, key, value)
  replaceRow('settings', (r) => r.key, key, { key, value })
}

export function startSession(session: Parameters<typeof records.insertSession>[1]) {
  if (!records.insertSession(db, session)) return false
  replaceRow('sessions', (s) => s.id, session.id, session)
  return true
}

export function changeSession(id: string, change: Parameters<typeof records.updateSession>[2]) {
  const value = records.updateSession(db, id, change)
  if (value) replaceRow('sessions', (s) => s.id, id, value)
  return value
}

/** 건강 앱 권한을 한 번도 묻지 않은 기기('unset')만 처음 운동을 마칠 때 묻고 자동 저장을 켠다. 거절하거나 설정에서 끄면 다시 켜지 않는다 */
async function saveToHealth(session: Session) {
  if (healthWorkoutStatus() === 'unset') await setHealthWorkoutSync(true)
  return writeHealthWorkout(session, true)
}

/** 로컬 완료를 먼저 확정한다. 건강 연동이 실패해도 운동 기록을 보존한다. 저장할 수 없는 운동(종목 0개 자유 운동)은 마치지 않고 undefined */
export function finishSession(id: string, onHealth?: (saved: boolean) => void) {
  let justFinished = false
  let blocked = false
  const session = changeSession(id, (current) => {
    if (current.endedAt) return current
    if (!canSaveWorkout(current)) { blocked = true; return current }
    justFinished = true
    return { ...current, endedAt: new Date().toISOString() }
  })
  if (session && justFinished) {
    if (upgradeLegacy()) refreshRecords(true)
    void saveToHealth(session).then((saved) => onHealth?.(saved), () => onHealth?.(false))
  }
  return blocked ? undefined : session
}

export function removeSession(id: string) {
  records.deleteSession(db, id)
  replaceRow('sessions', (s) => s.id, id)
  if (upgradeLegacy()) refreshRecords(true)
}

/** 저장한 날을 돌려준다 — 식단 화면이 저장 직후 새 식단 메달을 판정한다(PLAN v2.9 DS11) */
export function changeDietDay(date: string, change: Parameters<typeof records.writeDietDay>[2]) {
  const day = records.writeDietDay(db, date, change)
  replaceRow('dietDays', (d) => d.date, date, day)
  return day
}

export function removeDietDay(date: string) {
  records.deleteDietDay(db, date)
  replaceRow('dietDays', (d) => d.date, date)
}

export function saveExerciseNote(note: Parameters<typeof records.writeExerciseNote>[1]) {
  records.writeExerciseNote(db, note)
  replaceRow('exerciseNotes', (n) => n.recordKey, note.recordKey, note)
}

export function saveDietPlan(plans: Parameters<typeof records.addDietPlans>[1]) {
  records.addDietPlans(db, plans)
  refreshRecords(true)
}

export function saveRoutine(routine: Parameters<typeof records.writeRoutine>[1], catalog?: Parameters<typeof records.writeRoutine>[2]) {
  records.writeRoutine(db, routine, catalog)
  refreshRecords(true)
}

export function removeRoutine(id: string) {
  records.deleteRoutine(db, id)
  refreshRecords(true)
}

export function currentRecords() {
  return snapshot.tables
}

export function saveCustomExercise(exercise: Parameters<typeof records.writeCustomExercise>[1]) {
  records.writeCustomExercise(db, exercise)
  replaceRow('exercises', (e) => e.id, exercise.id, exercise)
}


export function removeCustomExercise(id: string) {
  records.deleteCustomExercise(db, id)
  replaceRow('exercises', (e) => e.id, id)
}
