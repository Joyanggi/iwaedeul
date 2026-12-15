import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { BackupTables } from '../core/backup'
import { FREE_DAY_ID } from '../core/freeWorkout'
import { ROUTINE, completedSession } from '../core/testFixtures'
import type { Session } from '../core/types'

const started: Session[] = []
vi.mock('../state/store', () => ({ startSession: (s: Session) => { started.push(s); return true } }))
vi.mock('../platform/id', () => ({ newId: () => 'new-session' }))
const { startWorkout } = await import('./startWorkout')

/** PLAN v2.9 24.1 FW1 — 자유 운동 시작은 빈 세션이고 가볍게·복귀를 무시한다 */
describe('FW1 startWorkout(FREE)', () => {
  const tables = (sessions: Session[]) => ({
    routines: [ROUTINE], sessions, exercises: [], exerciseNotes: [], settings: [{ key: 'activeRoutineId', value: ROUTINE.id }],
  }) as unknown as BackupTables
  beforeEach(() => { started.length = 0 })

  it.each([
    ['평소', [], false, false],
    ['14일 넘은 공백 + applyReturn true', [completedSession({ dayId: 'd1', date: '2026-01-02' })], false, true],
    ['deload true', [], true, false],
  ] as const)('%s → dayId free·지금 루틴·mode normal·종목 0개', (_, sessions, deload, applyReturn) => {
    expect(startWorkout(tables([...sessions]), FREE_DAY_ID, deload, applyReturn)).toBe(true)
    expect(started).toHaveLength(1)
    expect(started[0]).toMatchObject({ dayId: 'free', routineId: ROUTINE.id, mode: 'normal', entries: [] })
    expect(started[0].modeAdjust).toBeUndefined()
  })
  it('루틴 Day는 지금처럼 — deload true면 deload', () => {
    expect(startWorkout(tables([]), 'd1', true, false)).toBe(true)
    expect(started[0]).toMatchObject({ dayId: 'd1', mode: 'deload' })
    expect(started[0].entries.length).toBeGreaterThan(0)
  })
})
