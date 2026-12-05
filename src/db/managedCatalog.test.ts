import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { expect, it } from 'vitest'
import { managedFood, parseCatalogChanges } from '../core/managedCatalog'
import { BUNDLED_EXERCISES } from '../core/seed'
import type { AppDb } from './importBackup'
import { applyExerciseCatalogChanges, exerciseCatalogRevision, mergeExerciseCatalog } from './managedExercises'
import * as schema from './schema'

it('preserves built-in mechanics and personal exercises while applying and archiving managed catalog rows', () => {
  const sqlite = new Database(':memory:')
  try {
    const native = drizzle(sqlite, { schema })
    migrate(native, { migrationsFolder: 'drizzle' })
    const db = native as unknown as AppDb
    const original = BUNDLED_EXERCISES.find(({ id }) => id === 'assisted-pullup')!
    const changed = { ...original, name: '어시스티드 풀업', inverseWeight: false }
    const added = { id: 'managed-row', name: '카탈로그 로우', catalog: { primary: ['등'] } }
    const updates = parseCatalogChanges([
      { id: changed.id, data: changed, active: true, revision: 1 },
      { id: added.id, data: added, active: true, revision: 2 },
      { id: 'malformed-item', data: {}, active: true, revision: 3 },
    ], 0)
    applyExerciseCatalogChanges(db, updates)
    const builtIn = mergeExerciseCatalog(db, [original])
    expect(builtIn).toMatchObject([{ name: changed.name, inverseWeight: true }, { name: added.name, catalogHidden: false }])
    expect(exerciseCatalogRevision(db)).toBe(3)
    applyExerciseCatalogChanges(db, [{ id: added.id, data: added, active: false, revision: 4 }])
    expect(mergeExerciseCatalog(db, [original]).find(({ id }) => id === added.id)?.catalogHidden).toBe(true)
    expect(mergeExerciseCatalog(db, [{ ...original, custom: true }])[0].name).toBe(original.name)
    expect(() => parseCatalogChanges([{ id: original.id, active: true, revision: 4 }], 4)).toThrow()
  } finally { sqlite.close() }
})

it('keeps missing nutrition distinct from zero and rejects an invalid portion basis', () => {
  const id = 'server-food'
  const data = { id, name: '음식', basis: 100, unit: 'g', source: '공식', fatG: 0, kcal: -1, delivery: true }
  expect(managedFood({ id, data, active: true, revision: 1 })).toMatchObject({ fatG: 0, kcal: null, delivery: true })
  expect(managedFood({ id, data: { ...data, basis: 0 }, active: true, revision: 1 })).toBeUndefined()
})
