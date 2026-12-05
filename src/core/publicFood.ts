import { foodNutrientKeys } from './diet'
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

function normalized(value: string): string {
  return value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
}

export function publicFoodQuery(input: string, packagedOnly = false) {
  const term = normalized(input)
  if (!term) return null
  const tokens = [...new Set(input.normalize('NFKC').split(/\s+|(?<=[가-힣])(?=\d+(?:\.\d+)?(?:g|ml)\b)/i)
    .map(normalized).filter(Boolean))].slice(0, 6)
  const combined = tokens.length > 1 ? ` OR (${tokens.map(() => 'instr(search_text, ?) > 0').join(' AND ')})` : ''
  return {
    sql: `SELECT id, name, brand, basis, unit, kcal, proteinG, carbsG, fatG, source, packaged, packageSize, serving, sourceUrl
      FROM catalog_foods
      WHERE (instr(search_text, ?) > 0${combined})${packagedOnly ? ' AND packaged = 1' : ''}
      ORDER BY CASE
        WHEN search_name = ? THEN 0
        WHEN instr(' ' || search_text || ' ', ' ' || ? || ' ') > 0 THEN 1
        WHEN instr(search_name, ?) = 1 THEN 2
        WHEN instr(search_name, ?) > 0 THEN 3
        ELSE 4 END,
        sourceUrl IS NULL, brand <> '', length(name), name, id
      LIMIT 40`,
    params: [term, ...(tokens.length > 1 ? tokens : []), term, term, term, term],
  }
}

/** Large packages may contain several portions. Use the stated serving or show the nutrient basis. */
export function defaultPublicFoodAmount(food: PublicFood) {
  if (food.packageSize !== null && food.packageSize <= 500) return food.packageSize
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
