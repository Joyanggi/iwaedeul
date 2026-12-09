import { addDays, daysBetween } from './dates'

/**
 * 체중 기록 (PLAN v2.5 §4). 날짜마다 설정 한 칸(`bodyLog:YYYY-MM-DD`) — 동기화가 행 단위라
 * 두 기기에서 다른 날을 적어도 날짜끼리 합쳐진다. 지우면 값을 null로 남겨 지운 것도 전해진다.
 */
export const BODY_LOG_PREFIX = 'bodyLog:'
export type BodyEntry = { date: string; kg: number }

export const bodyLogKey = (date: string) => `${BODY_LOG_PREFIX}${date}`
const isKg = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 20 && value <= 300

export function readBodyLog(settings: { key: string; value: unknown }[]): BodyEntry[] {
  const out: BodyEntry[] = []
  for (const { key, value } of settings) {
    if (!key.startsWith(BODY_LOG_PREFIX)) continue
    const date = key.slice(BODY_LOG_PREFIX.length)
    const kg = (value as { kg?: unknown } | null)?.kg
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && isKg(kg)) out.push({ date, kg })
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

export function parseBodyKg(text: string): number | undefined {
  const value = Number(text.trim().replace(',', '.'))
  return text.trim() !== '' && isKg(value) ? Math.round(value * 10) / 10 : undefined
}

/** 한 날짜를 적거나(kg) 지운(null) 뒤의 기록 */
export function withBodyEntry(log: BodyEntry[], date: string, kg: number | null): BodyEntry[] {
  const rest = log.filter((e) => e.date !== date)
  return kg === null ? rest : [...rest, { date, kg }].sort((a, b) => a.date.localeCompare(b.date))
}

/**
 * 하루하루 들쭉날쭉한 체중에서 흐름만 본다(지수 이동 평균, α 0.25 — 대략 최근 1주의 무게).
 * 기록 사이가 비어도 기록 순서대로만 반영한다.
 */
export function bodyTrend(log: BodyEntry[]): { date: string; kg: number; trend: number }[] {
  const raw = rawTrend(log)
  return log.map((entry, i) => ({ ...entry, trend: Math.round(raw[i] * 10) / 10 }))
}

function rawTrend(log: BodyEntry[]): number[] {
  let trend: number | undefined
  return log.map((entry) => trend = trend === undefined ? entry.kg : trend + 0.25 * (entry.kg - trend))
}

/** 최근 추세값과 4주 전(그날 또는 그 전 마지막 기록) 추세값의 차. 4주 전 기록이 없으면 없음 */
export function fourWeekChange(log: BodyEntry[]): number | undefined {
  const trend = bodyTrend(log)
  const last = trend.at(-1)
  if (!last) return undefined
  const cutoff = addDays(last.date, -28)
  const before = [...trend].reverse().find((point) => point.date <= cutoff)
  return before ? Math.round((last.trend - before.trend) * 10) / 10 : undefined
}

/**
 * 유지 열량 추정 (PLAN v2.5 §4 B2). 어제까지 21일 중 제대로 적은 날(1000 kcal 이상)이 14일, 체중이 8번 이상이고
 * 첫 체중과 마지막 체중이 14일 이상 떨어져 있을 때만 `평균 섭취 − 추세 변화(kg) × 7700 ÷ 일수`.
 * 조건이 안 되거나 결과가 사람에게 말이 안 되는 값(1200~5000 밖, 오타 체중 등)이면 undefined — 화면은 아무것도 안 보인다.
 */
export function maintenanceKcal(intake: { date: string; kcal: number }[], log: BodyEntry[], today: string): number | undefined {
  const from = addDays(today, -21)
  const inWindow = (date: string) => date >= from && date < today
  // 단백질 셰이크만 적은 날처럼 덜 적은 날은 하루 섭취로 치면 유지 열량이 낮게 나온다
  const eaten = intake.filter((d) => d.kcal >= 1000 && inWindow(d.date))
  const raw = rawTrend(log)
  const trend = log.map((entry, i) => ({ date: entry.date, trend: raw[i] })).filter((p) => inWindow(p.date))
  if (eaten.length < 14 || trend.length < 8) return undefined
  const days = daysBetween(trend[0].date, trend.at(-1)!.date)
  if (days < 14) return undefined
  const average = eaten.reduce((sum, d) => sum + d.kcal, 0) / eaten.length
  const kcal = Math.round((average - (trend.at(-1)!.trend - trend[0].trend) * 7700 / days) / 10) * 10
  return kcal >= 1200 && kcal <= 5000 ? kcal : undefined
}
