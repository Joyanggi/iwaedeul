import { eq } from 'drizzle-orm'
import { GYMBOX_CATALOG } from '../core/gymbox'
import { managedExercise, type CatalogChange } from '../core/managedCatalog'
import { BUNDLED_EXERCISES } from '../core/seed'
import type { Exercise } from '../core/types'
import type { AppDb } from './importBackup'
import { managedCatalogMeta, managedExercises } from './schema'

const bundled = new Map([...BUNDLED_EXERCISES, ...GYMBOX_CATALOG].map((exercise) => [exercise.id, exercise]))
const kind = 'exercise'

export function exerciseCatalogRevision(db: AppDb) {
  return db.select().from(managedCatalogMeta).where(eq(managedCatalogMeta.id, kind)).get()?.body.revision ?? 0
}

export function applyExerciseCatalogChanges(db: AppDb, rows: CatalogChange[]) {
  if (!rows.length) return
  db.transaction((tx) => {
    for (const change of rows) {
      const previous = tx.select().from(managedExercises).where(eq(managedExercises.id, change.id)).get()?.body
      const body = managedExercise(change, bundled.get(change.id) ?? previous)
      if (body) tx.insert(managedExercises).values({ id: change.id, body })
        .onConflictDoUpdate({ target: managedExercises.id, set: { body } }).run()
    }
    const body = { revision: rows[rows.length - 1].revision }
    tx.insert(managedCatalogMeta).values({ id: kind, body })
      .onConflictDoUpdate({ target: managedCatalogMeta.id, set: { body } }).run()
  })
}

export function mergeExerciseCatalog(db: AppDb, exercises: Exercise[]) {
  const result = new Map(exercises.map((exercise) => [exercise.id, exercise]))
  for (const { id, body } of db.select().from(managedExercises).all()) {
    if (!result.get(id)?.custom) result.set(id, body)
  }
  return [...result.values()]
}
