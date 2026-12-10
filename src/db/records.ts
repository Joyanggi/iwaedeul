import { eq, isNull } from 'drizzle-orm'
import { GYMBOX_CATALOG, GYMBOX_INSTALLED_KEY, GYMBOX_ROUTINE } from '../core/gymbox'
import { isLegacyRoutine, OWNED_DATA_VERSION, upgradeLegacyData } from '../core/legacyData'
import { isSecretSettingKey } from '../core/secrets'
import { pickActiveRoutine, settingValue } from '../core/readModel'
import { exerciseInUse, routineExerciseIds, usedKeys } from '../core/routineEdit'
import { BUNDLED_DIET_PLANS, BUNDLED_EXERCISES, BUNDLED_ROUTINE } from '../core/seed'
import type { DietDay, DietPlan, Exercise, ExerciseSetting, RoutineTemplate, Session } from '../core/types'
import type { AppDb } from './importBackup'
import { readAllTables } from './readAll'
import { dietDayRow, dietPlanRow, exerciseNoteRow, exerciseRow, routineRow, sessionRow, settingsRow } from './rows'
import * as t from './schema'
import { markSyncAdopt } from './syncStore'

export function writeSetting(db: AppDb, key: string, value: unknown) {
  if (isSecretSettingKey(key)) throw new Error('비밀값은 설정 테이블에 저장할 수 없습니다.')
  const row = settingsRow({ key, value })
  db.insert(t.settings).values(row).onConflictDoUpdate({ target: t.settings.key, set: { body: row.body } }).run()
}

export function installExerciseLibrary(db: AppDb, existing: Exercise[]): boolean {
  const byId = new Map(existing.map((exercise) => [exercise.id, exercise]))
  const missing = BUNDLED_EXERCISES.filter((exercise) => !byId.has(exercise.id))
  const enrich = BUNDLED_EXERCISES.filter((exercise) => {
    const current = byId.get(exercise.id)
    return current && !current.custom && !current.catalog && exercise.catalog
  })
  if (!missing.length && !enrich.length) return false
  db.transaction((tx) => {
    for (let offset = 0; offset < missing.length; offset += 100) {
      tx.insert(t.exercises).values(missing.slice(offset, offset + 100).map(exerciseRow)).onConflictDoNothing().run()
    }
    for (const exercise of enrich) {
      const current = byId.get(exercise.id)
      if (current) tx.update(t.exercises).set({ body: { ...current, catalog: exercise.catalog } }).where(eq(t.exercises.id, exercise.id)).run()
    }
  })
  return true
}

function gymboxInstalled(db: AppDb) {
  return db.select({ body: t.settings.body }).from(t.settings).where(eq(t.settings.key, GYMBOX_INSTALLED_KEY)).get()?.body.value === true
}

export function seedNewInstall(db: AppDb) {
  db.transaction((tx) => {
    if (tx.select({ id: t.routines.id }).from(t.routines).get()) return
    tx.insert(t.routines).values([routineRow(BUNDLED_ROUTINE), routineRow(GYMBOX_ROUTINE)]).run()
    installExerciseLibrary(tx, tx.select({ body: t.exercises.body }).from(t.exercises).all().map(({ body }) => body))
    tx.insert(t.exercises).values(GYMBOX_CATALOG.map(exerciseRow)).onConflictDoNothing().run()
    for (const plan of BUNDLED_DIET_PLANS) tx.insert(t.dietPlans).values(dietPlanRow(plan)).onConflictDoNothing().run()
    writeSetting(tx, 'activeRoutineId', GYMBOX_ROUTINE.id)
    writeSetting(tx, GYMBOX_INSTALLED_KEY, true)
  })
}

export function needsGymboxInstall(db: AppDb) {
  return !gymboxInstalled(db) || !db.select({ id: t.dietPlans.id }).from(t.dietPlans).get()
}

export function installGymbox(db: AppDb) {
  db.transaction((tx) => {
    const previous = tx.select({ body: t.routines.body }).from(t.routines).all().map((row) => row.body)
    const active = tx.select({ body: t.settings.body }).from(t.settings).where(eq(t.settings.key, 'activeRoutineId')).get()?.body.value
    const selected = pickActiveRoutine(previous, typeof active === 'string' ? active : null)
    if (selected && selected.id !== active) writeSetting(tx, 'activeRoutineId', selected.id)
    if (!gymboxInstalled(tx)) {
      tx.insert(t.routines).values(routineRow(GYMBOX_ROUTINE)).onConflictDoNothing().run()
      writeSetting(tx, GYMBOX_INSTALLED_KEY, true)
    }
    if (!tx.select({ id: t.dietPlans.id }).from(t.dietPlans).get()) {
      for (const plan of BUNDLED_DIET_PLANS) tx.insert(t.dietPlans).values(dietPlanRow(plan)).run()
    }
    for (const exercise of GYMBOX_CATALOG) tx.insert(t.exercises).values(exerciseRow(exercise)).onConflictDoNothing().run()
  })
}

interface LegacyOriginals {
  at: string
  routines: RoutineTemplate[]
  exercises: Exercise[]
}

/** id별로 처음 원본을 남기고 새 id만 더한다 — 나중에 받은 옛 모양 포크가 앞선 원본을 덮지 않게 */
function mergeOriginals(previous: LegacyOriginals | undefined, next: LegacyOriginals): LegacyOriginals {
  if (!previous) return next
  const add = <T extends { id: string }>(kept: T[], more: T[]) => [...kept, ...more.filter((row) => !kept.some((k) => k.id === row.id))]
  return { at: previous.at, routines: add(previous.routines, next.routines), exercises: add(previous.exercises, next.exercises) }
}

/**
 * 옛 짐박스 모양을 일반 데이터로 바꾸고(PLAN v2.7 3.1·3.4), 소유가 바뀐 뒤 첫 동기화를 세운다(3.6).
 * 바뀐 행·바꾸기 전 원본(`legacyOriginals`)·`ownedDataVersion`·동기화 메타를 **한 트랜잭션**에 쓴다 — 실패하면 옛 모양 그대로 남고
 * 다음 refreshRecords에 다시 한다. 진행 중 세션이 있으면 아무것도 쓰지 않는다(열린 세션의 Day를 바꾸지 않는다). 썼으면 참.
 */
export function applyLegacyUpgrade(db: AppDb, now = new Date()): boolean {
  return db.transaction((tx) => {
    const tables = readAllTables(tx)
    if (tables.sessions.some((session) => !session.endedAt)) return false
    const { tables: next, changed } = upgradeLegacyData(tables)
    const version = settingValue<unknown>(tables.settings, 'ownedDataVersion', 0)
    // 검증에 걸려 옛 모양으로 남은 루틴이 있으면 버전을 올리지 않는다(PLAN v2.7 3.4) — 고친 뒤 다시 한다
    const behind = (typeof version !== 'number' || version < OWNED_DATA_VERSION) && !next.routines.some(isLegacyRoutine)
    if (!behind && changed.routines.length === 0 && changed.exercises.length === 0) return false

    const routines = next.routines.filter((row) => changed.routines.includes(row.id))
    const exercises = next.exercises.filter((row) => changed.exercises.includes(row.id))
    for (const row of routines.map(routineRow)) tx.update(t.routines).set({ body: row.body }).where(eq(t.routines.id, row.id)).run()
    for (const row of exercises.map(exerciseRow)) tx.update(t.exercises).set({ body: row.body }).where(eq(t.exercises.id, row.id)).run()
    if (routines.length > 0 || exercises.length > 0) {
      const originals = {
        at: now.toISOString(),
        routines: tables.routines.filter((row) => changed.routines.includes(row.id)),
        exercises: tables.exercises.filter((row) => changed.exercises.includes(row.id)),
      }
      writeSetting(tx, 'legacyOriginals', mergeOriginals(settingValue<LegacyOriginals | undefined>(tables.settings, 'legacyOriginals', undefined), originals))
    }
    if (behind) {
      writeSetting(tx, 'ownedDataVersion', OWNED_DATA_VERSION)
      markSyncAdopt(tx)
    }
    return true
  })
}

export function insertSession(db: AppDb, session: Session): boolean {
  return db.transaction((tx) => {
    if (tx.select({ id: t.sessions.id }).from(t.sessions).where(isNull(t.sessions.endedAt)).get()) return false
    tx.insert(t.sessions).values(sessionRow(session)).run()
    return true
  })
}

export function updateSession(db: AppDb, id: string, change: (current: Session) => Session): Session | undefined {
  return db.transaction((tx) => {
    const current = tx.select({ body: t.sessions.body }).from(t.sessions).where(eq(t.sessions.id, id)).get()?.body
    if (!current) return undefined
    const next = change(current)
    if (next !== current) tx.update(t.sessions).set(sessionRow(next)).where(eq(t.sessions.id, id)).run()
    return next
  })
}

export function deleteSession(db: AppDb, id: string) {
  db.delete(t.sessions).where(eq(t.sessions.id, id)).run()
}

export function writeDietDay(db: AppDb, date: string, change: (current?: DietDay) => DietDay) {
  return db.transaction((tx) => {
    const current = tx.select({ body: t.dietDays.body }).from(t.dietDays).where(eq(t.dietDays.date, date)).get()?.body
    const next = change(current)
    const row = dietDayRow(next)
    tx.insert(t.dietDays).values(row).onConflictDoUpdate({ target: t.dietDays.date, set: { body: row.body } }).run()
    return next
  })
}

export function deleteDietDay(db: AppDb, date: string) {
  db.delete(t.dietDays).where(eq(t.dietDays.date, date)).run()
}

export function addDietPlans(db: AppDb, plans: DietPlan[]) {
  db.transaction((tx) => {
    for (const plan of plans) tx.insert(t.dietPlans).values(dietPlanRow(plan)).run()
  })
}

export function writeExerciseNote(db: AppDb, note: ExerciseSetting) {
  const row = exerciseNoteRow(note)
  db.insert(t.exerciseNotes).values(row).onConflictDoUpdate({ target: t.exerciseNotes.recordKey, set: { body: row.body } }).run()
}

export function writeRoutine(db: AppDb, routine: RoutineTemplate, catalog: Exercise[] = []) {
  db.transaction((tx) => {
    if (tx.select({ id: t.sessions.id }).from(t.sessions).where(isNull(t.sessions.endedAt)).get()) {
      throw new Error('운동을 마친 뒤 루틴을 바꿀 수 있습니다.')
    }
    const row = routineRow(routine)
    tx.insert(t.routines).values(row).onConflictDoUpdate({ target: t.routines.id, set: { body: row.body } }).run()
    const usedIds = routineExerciseIds(routine)
    // Save a catalog snapshot for backup and record labels. Newer public edits stay in the device catalog.
    const managed = tx.select().from(t.managedExercises).all()
      .filter(({ id }) => usedIds.has(id) && !catalog.some((item) => item.id === id))
    for (const { body } of managed) tx.insert(t.exercises).values(exerciseRow(body)).onConflictDoNothing().run()
    for (const exercise of catalog) {
      const item = exerciseRow(exercise)
      tx.insert(t.exercises).values(item).onConflictDoUpdate({ target: t.exercises.id, set: { body: item.body } }).run()
    }
    writeSetting(tx, 'activeRoutineId', routine.id)
  })
}

export function deleteRoutine(db: AppDb, id: string) {
  db.transaction((tx) => {
    const stored = tx.select().from(t.routines).all()
    const active = tx.select({ body: t.settings.body }).from(t.settings).where(eq(t.settings.key, 'activeRoutineId')).get()?.body.value
    if (stored.length <= 1 || active === id) throw new Error('이 루틴은 삭제할 수 없습니다.')
    if (tx.select({ id: t.sessions.id }).from(t.sessions).where(eq(t.sessions.routineId, id)).get()) {
      throw new Error('이 루틴에 연결된 운동 기록이 있습니다.')
    }
    tx.delete(t.routines).where(eq(t.routines.id, id)).run()
  })
}

export function writeCustomExercise(db: AppDb, exercise: Exercise) {
  if (exercise.custom !== true || !exercise.id.startsWith('custom-')) throw new Error('직접 만든 종목만 저장할 수 있습니다.')
  const row = exerciseRow(exercise)
  db.insert(t.exercises).values(row).onConflictDoUpdate({ target: t.exercises.id, set: { body: row.body } }).run()
}

export function deleteCustomExercise(db: AppDb, id: string) {
  db.transaction((tx) => {
    const stored = tx.select().from(t.exercises).where(eq(t.exercises.id, id)).get()?.body
    if (!stored?.custom) throw new Error('직접 만든 종목만 삭제할 수 있습니다.')
    const used = usedKeys(tx.select({ body: t.sessions.body }).from(t.sessions).all().map((s) => s.body))
    const routines = tx.select({ body: t.routines.body }).from(t.routines).all().map((r) => r.body)
    if (exerciseInUse(id, routines, used)) throw new Error('루틴이나 기록에서 쓰는 종목은 삭제할 수 없습니다.')
    tx.delete(t.exercises).where(eq(t.exercises.id, id)).run()
  })
}
