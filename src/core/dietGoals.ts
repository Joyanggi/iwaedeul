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

/** 목표 계산기 입력(목표 정하기 시트 아래). 주 운동 횟수 단계는 활동 계수로, 목표는 열량 가감·단백질 g/kg으로 바꾼다 */
export const ACTIVITY_LEVELS = [
  { label: '주 0~2회', factor: 1.375 },
  { label: '주 3~4회', factor: 1.55 },
  { label: '주 5회 이상', factor: 1.725 },
] as const
export const BODY_GOALS = [
  { label: '감량', kcal: -500, proteinPerKg: 2.0 },
  { label: '유지', kcal: 0, proteinPerKg: 1.6 },
  { label: '증량', kcal: 300, proteinPerKg: 1.8 },
] as const
export type GoalCalcInput = { male: boolean; age: number; heightCm: number; weightKg: number; activity: number; goal: number }

/**
 * 하루 열량·단백질 추천(Mifflin-St Jeor 기초대사량 × 활동 계수 ± 목표). 결과는 목표 칸이 받는 범위 안으로 맞춘다.
 * 몸 값이 말이 안 되면(키 100~250, 몸무게 30~300, 나이 14~100 밖) 없음
 */
export function suggestDietGoals({ male, age, heightCm, weightKg, activity, goal }: GoalCalcInput): { kcal: number; proteinG: number; maintenance: number } | null {
  if (!(heightCm >= 100 && heightCm <= 250 && weightKg >= 30 && weightKg <= 300 && age >= 14 && age <= 100)) return null
  const level = ACTIVITY_LEVELS[activity], target = BODY_GOALS[goal]
  if (!level || !target) return null
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + (male ? 5 : -161)
  const maintenance = Math.round(bmr * level.factor / 10) * 10
  const clamp = (value: number, [min, max]: readonly [number, number]) => Math.min(max, Math.max(min, value))
  // 감량도 기초대사량 아래로는 내리지 않는다
  const kcal = clamp(Math.round(Math.max(maintenance + target.kcal, bmr) / 10) * 10, limits.kcal)
  return { kcal, proteinG: clamp(Math.round(weightKg * target.proteinPerKg), limits.proteinG), maintenance }
}
