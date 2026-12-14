/** 하루 식단 목표(칼로리·단백질). 설정 한 칸에 담아 기기 간 동기화·백업을 그대로 탄다 */
export const DIET_GOALS_KEY = 'dietGoals'
export type DietGoals = { kcal: number | null; proteinG: number | null }

// 터무니없는 값(오타 20000 등)은 목표로 받지 않는다
const limits = { kcal: [500, 8000], proteinG: [10, 500] } as const

export function parseDietGoal(text: string, field: keyof DietGoals): number | null | undefined {
  const trimmed = text.trim().replace(',', '')
  if (trimmed === '') return null
  if (!/^\d+$/.test(trimmed)) return undefined
  const value = Number(trimmed)
  const [min, max] = limits[field]
  return value >= min && value <= max ? value : undefined
}

export function readDietGoals(value: unknown): DietGoals {
  const input = value && typeof value === 'object' ? value as Partial<Record<keyof DietGoals, unknown>> : {}
  const pick = (field: keyof DietGoals) => {
    const raw = input[field]
    return typeof raw === 'number' && Number.isInteger(raw) ? parseDietGoal(String(raw), field) ?? null : null
  }
  return { kcal: pick('kcal'), proteinG: pick('proteinG') }
}

/** 열량은 넘으면 경고, 단백질은 채우면 끝이다 */
export function dietGoalProgress(eaten: number, goal: number, field: keyof DietGoals) {
  const unit = field === 'kcal' ? 'kcal' : 'g'
  const left = Math.round(goal - eaten)
  const text = left > 0 ? `${left.toLocaleString()} ${unit} 남았어요`
    : field === 'proteinG' || left === 0 ? '목표를 채웠어요'
    : `목표보다 ${(-left).toLocaleString()} ${unit} 더`
  return { ratio: goal > 0 ? eaten / goal : 0, text, over: field === 'kcal' && left < 0 }
}
