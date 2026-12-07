import { eq, isNull } from 'drizzle-orm'
import { GYMBOX_CATALOG, GYMBOX_INSTALLED_KEY, GYMBOX_ROUTINE } from '../core/gymbox'
import { isSecretSettingKey } from '../core/secrets'
import { pickActiveRoutine } from '../core/readModel'
import { exerciseInUse, routineExerciseIds, usedKeys } from '../core/routineEdit'
import { BUNDLED_DIET_PLANS, BUNDLED_EXERCISES, BUNDLED_ROUTINE } from '../core/seed'
import type { DietDay, DietPlan, Exercise, ExerciseSetting, RoutineTemplate, Session } from '../core/types'
import type { AppDb } from './importBackup'
import { dietDayRow, dietPlanRow, exerciseNoteRow, exerciseRow, routineRow, sessionRow, settingsRow } from './rows'
import * as t from './schema'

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
