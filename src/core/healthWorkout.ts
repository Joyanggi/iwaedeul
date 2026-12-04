import { hasStrengthWork } from './derive'
import type { Session } from './types'

const cardioKinds = new Map<string, string>([
  ['걷기', 'walking'], ['러닝', 'running'], ['달리기', 'running'], ['자전거', 'cycling'], ['싸이클', 'cycling'],
  ['스텝밀', 'stairs'], ['천국의 계단', 'stairs'],
] as const)

export function healthWorkoutFrom(session: Session) {
  if (!session.endedAt) return undefined
  const start = new Date(session.startedAt).getTime()
  const end = new Date(session.endedAt).getTime()
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return undefined

  if (hasStrengthWork(session)) return { id: session.id, start, end, kind: 'strength' as const }
  if (!session.cardio || !Number.isFinite(session.cardio.minutes) || session.cardio.minutes <= 0) return undefined
  const cardioStart = Math.max(start, end - session.cardio.minutes * 60_000)
  const kind = cardioKinds.get(session.cardio.type.trim()) ?? 'other'
  return { id: session.id, start: cardioStart, end, kind }
}
