import { foodNutrientKeys } from './diet'
import { normalizeCatalogSearch as normalized } from './catalogSearch'
import type { FoodNutrients } from './types'

export type PublicFood = {
  id: string
  name: string
  brand: string
  basis: number
  unit: 'g' | 'mL'
  source: string
  packaged: 0 | 1
  packageSize: number | null
  serving: number | null
  sourceUrl: string | null
} & Record<keyof FoodNutrients, number | null>

export function publicFoodQuery(input: string, packagedOnly = false, deliveryOnly = false) {
  const term = normalized(input)
  if (!term) return deliveryOnly ? {
    sql: `SELECT id, name, brand, basis, unit, kcal, proteinG, carbsG, fatG, source, packaged, packageSize, serving, sourceUrl
      FROM catalog_foods WHERE delivery = 1 ORDER BY brand, id LIMIT 40`,
    params: [],
  } : null
  const words = input.normalize('NFKC').replace(/(\d)\s+(g|ml)\b/gi, '$1$2')
    .split(/\s+|(?<=[가-힣])(?=\d+(?:\.\d+)?(?:g|ml)\b)/i)
  const tokens = [...new Set(words.map(normalized).filter(Boolean))].slice(0, 6)
  const size = /^(\d+(?:\.\d+)?)(g|ml)$/i.exec(words.filter(Boolean).at(-1) ?? '')
  const combined = tokens.length > 1 ? ` OR (${tokens.map(() => 'instr(search_text, ?) > 0').join(' AND ')})` : ''
  // Numeric claims such as '40g' can also be part of the official product name.
  const sizeFilter = size ? ' AND (packageSize IS NULL OR (packageSize = ? AND unit = ?) OR instr(search_name, ?) > 0)' : ''
  return {
    sql: `SELECT id, name, brand, basis, unit, kcal, proteinG, carbsG, fatG, source, packaged, packageSize, serving, sourceUrl
      FROM catalog_foods
      WHERE (instr(search_text, ?) > 0${combined})${packagedOnly ? ' AND packaged = 1' : ''}${deliveryOnly ? ' AND delivery = 1' : ''}${sizeFilter}
      ORDER BY CASE
        WHEN search_name = ? THEN 0
        WHEN instr(' ' || search_text || ' ', ' ' || ? || ' ') > 0 THEN 1
        WHEN instr(search_name, ?) = 1 THEN 2
        WHEN instr(search_name, ?) > 0 THEN 3
        ELSE 4 END,
        sourceUrl IS NULL, brand <> '', length(name), name, id
      LIMIT 40`,
    params: [term, ...(tokens.length > 1 ? tokens : []),
      ...(size ? [Number(size[1]), size[2].toLowerCase() === 'ml' ? 'mL' : 'g', normalized(size[0])] : []),
      term, term, term, term],
  }
}

/** Large packages may contain several portions. Use the stated serving or show the nutrient basis. */
export function defaultPublicFoodAmount(food: PublicFood) {
  const { packageSize, serving } = food
  if (packageSize !== null && packageSize <= 500 && (serving === null || packageSize < 2 * serving)) return packageSize
  return food.serving ?? food.basis
}

export function publicFoodPortion(food: PublicFood, input: string) {
  const text = input.trim().replace(',', '.')
  if (!/^\d+(?:\.\d+)?$/.test(text)) return null
  const amount = Number(text)
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000) return null
  const nutrients: FoodNutrients = {}
  for (const key of foodNutrientKeys) {
    const value = food[key]
    if (value !== null) nutrients[key] = Math.round(value * (amount / food.basis) * 100) / 100
  }
  return { name: food.brand ? `${food.name} (${food.brand})` : food.name, qty: `${amount}${food.unit}`, count: 1, ...nutrients }
}
