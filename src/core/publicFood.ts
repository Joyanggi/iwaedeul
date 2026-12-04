import { foodNutrientKeys } from './diet'
import type { FoodNutrients } from './types'

export type PublicFood = {
  id: string
  name: string
  brand: string
  basis: number
  unit: 'g' | 'mL'
  source: string
} & Record<keyof FoodNutrients, number | null>

function normalized(value: string): string {
  return value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
}

export function publicFoodQuery(input: string) {
  const term = normalized(input)
  if (!term) return null
  const tokens = [...new Set(input.normalize('NFKC').split(/\s+/).map(normalized).filter(Boolean))].slice(0, 6)
  const combined = tokens.length > 1 ? ` OR (${tokens.map(() => 'instr(search_text, ?) > 0').join(' AND ')})` : ''
  return {
    sql: `SELECT id, name, brand, basis, unit, kcal, proteinG, carbsG, fatG, source FROM catalog_foods
      WHERE instr(search_text, ?) > 0${combined}
      ORDER BY CASE
        WHEN search_name = ? THEN 0
        WHEN instr(' ' || search_text || ' ', ' ' || ? || ' ') > 0 THEN 1
        WHEN instr(search_name, ?) = 1 THEN 2
        WHEN instr(search_name, ?) > 0 THEN 3
        ELSE 4 END,
        brand <> '', unit <> 'g', length(name), name, id
      LIMIT 40`,
    params: [term, ...(tokens.length > 1 ? tokens : []), term, term, term, term],
  }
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
