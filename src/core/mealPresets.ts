import { foodNutrientKeys } from './diet'
import type { DietMeal, FoodLogEntry, FoodNutrients, SettingRow } from './types'

const PREFIX = 'dietMealPreset:'

export type MealFood = FoodNutrients & Pick<FoodLogEntry, 'name' | 'qty' | 'count'>
export type MealPreset = { key: string; name: string; foods: MealFood[] }

export function mealPresetKey(id: string) {
  return PREFIX + id
}

export function mealFood({ name, qty, count, ...values }: MealFood): MealFood {
  const food: MealFood = { name: name.trim(), qty: qty.trim(), count }
  for (const key of foodNutrientKeys) {
    const amount = values[key]
    if (amount !== undefined && Number.isFinite(amount) && amount >= 0) food[key] = amount
  }
  return food
}

function readMealFood(value: unknown): MealFood | null {
  if (!value || typeof value !== 'object') return null
  const item = value as Partial<MealFood>
  if (typeof item.name !== 'string' || !item.name.trim() || typeof item.qty !== 'string'
    || typeof item.count !== 'number' || !Number.isFinite(item.count) || item.count < 0.5) return null
  return mealFood({ ...item, name: item.name, qty: item.qty, count: item.count })
}

/** 한 세트를 설정 행 하나에 저장해 기기 두 곳에서 서로 다른 세트를 수정해도 함께 남도록 한다. */
export function mealPresets(rows: SettingRow[]): MealPreset[] {
  return rows.flatMap(({ key, value }) => {
    if (!key.startsWith(PREFIX) || !value || typeof value !== 'object') return []
    const { name, foods } = value as { name?: unknown; foods?: unknown }
    if (typeof name !== 'string' || !name.trim() || !Array.isArray(foods) || !foods.length) return []
    const items = foods.map(readMealFood)
    return items.every((item) => item !== null) ? [{ key, name: name.trim(), foods: items }] : []
  }).sort((a, b) => a.name.localeCompare(b.name, 'ko'))
}

export function mealLogEntries(foods: MealFood[], meal: Pick<DietMeal, 'id' | 'time'>, nextId: () => string): FoodLogEntry[] {
  return foods.map((food) => ({ ...mealFood(food), id: nextId(), mealId: meal.id, time: meal.time }))
}
