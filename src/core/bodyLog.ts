import { addDays } from './dates'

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
  let trend: number | undefined
  return log.map((entry) => {
    trend = trend === undefined ? entry.kg : trend + 0.25 * (entry.kg - trend)
    return { ...entry, trend: Math.round(trend * 10) / 10 }
  })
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
