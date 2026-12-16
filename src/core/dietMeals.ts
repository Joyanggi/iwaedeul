import type { DietDay, DietMeal, DietPlan } from './types'

export const PERSONAL_DIET_PLAN: DietPlan = {
  id: 'personal-meals', name: '개인 식단', kcalLabel: '', slots: [], seedRevision: 0,
}

const CLOCK_TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/

const DEFAULT_MEALS: DietMeal[] = [
  { id: 'breakfast', name: '아침', time: '08:00' },
  { id: 'lunch', name: '점심', time: '12:30' },
  // 간식(사람 결정 2026-12-16) — 애슬로직 끼니 타일 넷. 기본값이라 식사 시간을 저장한 사람·날에는 붙지 않는다
  { id: 'snack', name: '간식', time: '15:30' },
  { id: 'dinner', name: '저녁', time: '19:00' },
]

export function mealSchedule(day: DietDay | undefined, defaults: DietMeal[] | undefined) {
  const schedule = Array.isArray(day?.meals) ? day.meals : Array.isArray(defaults) ? defaults : DEFAULT_MEALS
  const valid = new Map<string, DietMeal>()
  for (const meal of schedule) {
    if (typeof meal?.id === 'string' && meal.id && typeof meal.name === 'string' && meal.name.trim()
      && typeof meal.time === 'string' && CLOCK_TIME.test(meal.time)) valid.set(meal.id, meal)
  }
  return [...valid.values()].sort((a, b) => a.time.localeCompare(b.time))
}

export function mealsWithChange(meals: DietMeal[], meal: DietMeal): DietMeal[] | null {
  const name = meal.name.trim()
  const time = meal.time.trim().replace(/^(\d):/, '0$1:')
  if (!name || !CLOCK_TIME.test(time)) return null
  const saved = { ...meal, name, time }
  return meals.some((item) => item.id === meal.id)
    ? meals.map((item) => item.id === meal.id ? saved : item)
    : [...meals, saved]
}
