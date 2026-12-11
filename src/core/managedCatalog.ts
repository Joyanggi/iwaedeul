import type { PublicFood } from './publicFood'
import type { Exercise, ExerciseCatalogDetails } from './types'

export type CatalogKind = 'exercise' | 'food'
export type CatalogChange = { id: string; active: boolean; revision: number; data: unknown }
export type ManagedFood = PublicFood & { delivery?: boolean; searchText?: string }

function record(value: unknown) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null
}

function stringList(value: unknown): string[] | undefined {
  return Array.isArray(value) && value.every((item) => typeof item === 'string') ? value : undefined
}

export function parseCatalogChanges(value: unknown, after: number): CatalogChange[] {
  if (!Array.isArray(value)) throw new Error('Invalid catalog page')
  let cursor = after
  return value.map((item) => {
    const row = record(item)
    if (!row || typeof row.id !== 'string' || !row.id || /[@\0]/.test(row.id) || row.id.startsWith('custom-')
      || typeof row.active !== 'boolean' || typeof row.revision !== 'number'
      || !Number.isSafeInteger(row.revision) || row.revision <= cursor) throw new Error('Invalid catalog change')
    cursor = row.revision
    return { id: row.id, active: row.active, revision: row.revision, data: row.data }
  })
}

export function managedExercise(change: CatalogChange, fallback?: Exercise): Exercise | undefined {
  const row = record(change.data)
  if (!row || typeof row.name !== 'string' || !row.name.trim() || row.id !== change.id || row.custom !== undefined) return undefined
  const metadata = record(row.catalog)
  const primary = stringList(metadata?.primary)
  const catalog: ExerciseCatalogDetails | undefined = primary ? {
    primary, secondary: stringList(metadata?.secondary), aliases: stringList(metadata?.aliases),
    equipment: typeof metadata?.equipment === 'string' ? metadata.equipment : undefined,
    difficulty: typeof metadata?.difficulty === 'string' ? metadata.difficulty : undefined,
    mechanic: metadata?.mechanic === 'compound' || metadata?.mechanic === 'isolation' ? metadata.mechanic : fallback?.catalog?.mechanic,
  } : fallback?.catalog
  return {
    ...fallback, id: change.id, name: row.name,
    shortName: typeof row.shortName === 'string' && row.shortName.trim() ? row.shortName : row.name,
    cueTip: typeof row.cueTip === 'string' ? row.cueTip : fallback?.cueTip ?? '',
    cardioType: fallback?.cardioType ?? (typeof row.cardioType === 'string' && row.cardioType.trim() ? row.cardioType : undefined),
    catalog, catalogHidden: !change.active,
  }
}

function nutrient(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null
}

export function managedFood(change: CatalogChange): ManagedFood | undefined {
  const row = record(change.data)
  const basis = nutrient(row?.basis)
  if (!row || row.id !== change.id || typeof row.name !== 'string' || !row.name.trim() || !basis
    || (row.unit !== 'g' && row.unit !== 'mL') || typeof row.source !== 'string' || !row.source.trim()) return undefined
  return {
    id: change.id, basis, name: row.name, unit: row.unit, source: row.source,
    brand: typeof row.brand === 'string' ? row.brand : '',
    sourceUrl: typeof row.sourceUrl === 'string' && /^https?:\/\//.test(row.sourceUrl) ? row.sourceUrl : null,
    kcal: nutrient(row.kcal), proteinG: nutrient(row.proteinG), carbsG: nutrient(row.carbsG), fatG: nutrient(row.fatG),
    packageSize: nutrient(row.packageSize) || null, serving: nutrient(row.serving) || null,
    packaged: row.packaged === 1 ? 1 : 0, delivery: row.delivery === true,
    searchText: typeof row.searchText === 'string' ? row.searchText : undefined,
  }
}
