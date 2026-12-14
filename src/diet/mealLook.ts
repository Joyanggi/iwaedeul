import type { IconName } from '../ui/Icon'

// 간식이 먼저 — "저녁 간식"은 간식이다
const MEAL_ICONS: [RegExp, IconName][] = [[/간식/, 'snack'], [/아침/, 'breakfast'], [/점심/, 'lunch'], [/저녁/, 'dinner']]

/** 끼니 아이콘(PLAN v2.9 4절)은 시간이 아니라 끼니 이름으로 고른다 — 넷에 맞지 않는 이름은 포크 */
export function mealIcon(name: string): IconName {
  return MEAL_ICONS.find(([pattern]) => pattern.test(name))?.[1] ?? 'food'
}

export const MACRO_LABEL = { carb: '탄수화물', protein: '단백질', fat: '지방' } as const

/** 탄단지 막대 칸(DS8): 열량 비율(g × 4·4·9), 0인 칸은 뺀다. pct는 반올림해 합 100(가장 큰 칸이 나머지를 가진다) */
export function macroShares(grams: { carb: number; protein: number; fat: number }) {
  const cells = (['carb', 'protein', 'fat'] as const).map((macro) => ({ macro, kcal: grams[macro] * (macro === 'fat' ? 9 : 4) }))
    .filter(({ kcal }) => Number.isFinite(kcal) && kcal > 0)
  const total = cells.reduce((sum, { kcal }) => sum + kcal, 0)
  const shares = cells.map((cell) => ({ ...cell, pct: Math.round((cell.kcal / total) * 100) }))
  const largest = shares.reduce<(typeof shares)[number] | undefined>((top, cell) => (!top || cell.kcal > top.kcal ? cell : top), undefined)
  if (largest) largest.pct += 100 - shares.reduce((sum, { pct }) => sum + pct, 0)
  return shares
}
