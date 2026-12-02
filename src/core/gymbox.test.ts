import { describe, expect, it } from 'vitest'
import { APP_ID, SCHEMA_VERSION, parseBackup } from './backup'
import { weeklyVolume } from './derive'
import { GYMBOX_CATALOG, GYMBOX_HIP_THRUST, GYMBOX_ROUTINE, gymboxNextDay, gymboxPlan, gymboxSchedule } from './gymbox'
import { judgeProgression } from './progression'
import { finalizeRoutine, toDraft, usedKeys } from './routineEdit'
import { BUNDLED_EXERCISES, BUNDLED_ROUTINE } from './seed'
import { buildSession } from './sessionFactory'
import type { RoutineDay } from './types'
import { validateRoutine } from './validateRoutine'

const gymbox = GYMBOX_ROUTINE
const total = (day: RoutineDay, date: string, hip = false) => [...gymboxPlan(day, date, hip).values()].reduce((sum, n) => sum + n, 0)

describe('짐박스 v3.0', () => {
  it('기존 루틴과 기구 식별자가 겹치지 않고 두 루틴이 한 백업으로 왕복된다', () => {
    expect(GYMBOX_CATALOG.every((e) => !BUNDLED_EXERCISES.some((old) => old.id === e.id))).toBe(true)
    expect(gymbox.days.every((d) => !BUNDLED_ROUTINE.days.some((old) => old.id === d.id))).toBe(true)
    expect(validateRoutine(gymbox, GYMBOX_CATALOG)).toEqual([])
    expect(GYMBOX_CATALOG.flatMap((e) => e.substitutes ?? []).every((s) => GYMBOX_CATALOG.some((e) => e.id === s.exerciseId))).toBe(true)
    const parsed = parseBackup(JSON.stringify({
      app: APP_ID, schemaVersion: SCHEMA_VERSION, exportedAt: '2026-12-02T10:00:00Z',
      routines: [gymbox, BUNDLED_ROUTINE], exercises: [...BUNDLED_EXERCISES, ...GYMBOX_CATALOG], sessions: [], settings: [],
    }))
    expect('file' in parsed && parsed.file.routines.map((r) => r.id)).toEqual([gymbox.id, BUNDLED_ROUTINE.id])
  })

  it('요일과 연습 횟수에 따라 계획을 고르고 하체를 포함한다', () => {
    expect(gymboxSchedule(gymbox, 4).map((p) => p.weekday)).toEqual([0, 1, 3, 5])
    expect(gymboxSchedule(gymbox, 3).map((p) => p.day.id)).toEqual(['gymbox-upper-a', 'gymbox-lower', 'gymbox-upper'])
    expect(gymboxSchedule(gymbox, 2).map((p) => total(p.day, '2026-12-21'))).toEqual([10, 10])
    expect(gymboxNextDay(gymbox, [], '2026-12-10', 4).day.id).toBe('gymbox-lower')
  })

  it('12월 7일·14일·21일과 힙 쓰러스트 전환을 경계에서 적용한다', () => {
    const lower = gymbox.days[2]
    for (const day of gymbox.days) {
      expect([...gymboxPlan(day, '2026-12-07', true).values()].every((count) => count >= 1 && count <= 2)).toBe(true)
      const ratio = total(day, '2026-12-14') / total(day, '2026-12-21')
      expect(ratio).toBeGreaterThanOrEqual(0.7)
      expect(ratio).toBeLessThanOrEqual(0.8)
    }
    expect(gymboxPlan(lower, '2026-12-20', true).has(GYMBOX_HIP_THRUST)).toBe(false)
    expect(gymboxPlan(lower, '2026-12-21', false).has(GYMBOX_HIP_THRUST)).toBe(false)
    expect(gymboxPlan(lower, '2026-12-21', true).get(GYMBOX_HIP_THRUST)).toBe(2)
    expect(gymbox.days.reduce((sum, d) => sum + total(d, '2026-12-21'), 0)).toBe(63)
    expect(gymbox.days.reduce((sum, d) => sum + total(d, '2026-12-21', true), 0)).toBe(65)
  })

  it('하체 세트 수 하나를 대퇴사두근과 대둔근에 산입하고 원래 생성 세트 수를 기록한다', () => {
    const day = gymbox.days[2]
    const today = '2026-12-07'
    const { session } = buildSession({ routine: gymbox, day, today, sessions: [], phase: 0, mode: 'normal', setLimits: gymboxPlan(day, today, false), sessionId: 'gymbox' })
    expect(session.entries[0]).toMatchObject({ plannedSets: 3, generatedSets: 2 })
    session.entries[0].sets[0].done = true
    session.endedAt = '2026-12-07T11:00:00Z'
    expect(weeklyVolume([session], gymbox, today).sets).toEqual({ 대퇴사두근: 1, 대둔근: 1 })
  })

  it('고립 운동도 정규 기간의 반복수·RIR로 판정하며 레거시 B그룹은 그대로다', () => {
    const line = gymbox.days[0].exercises[2]
    const sets = [{ weight: 20, reps: 15, rir: 2 }, { weight: 20, reps: 15, rir: 1 }]
    const args = { routine: gymbox, routineExercise: line, phase: 0 as const, sets, date: '2026-12-21' }
    expect(judgeProgression(args)?.kind).toBe('up')
    expect(judgeProgression({ ...args, date: '2026-12-20' })?.kind).toBe('hold')
    expect(judgeProgression({ ...args, sets: [{ ...sets[0], rir: undefined }, sets[1]] })?.kind).toBe('hold')
    expect(judgeProgression({ ...args, routine: BUNDLED_ROUTINE })).toBeUndefined()
  })

  it('루틴 편집으로 축소안과 보조 부위가 유실되지 않는다', () => {
    const edited = finalizeRoutine(toDraft(gymbox), gymbox, usedKeys([]))
    expect(edited.fallbackDays).toHaveLength(3)
    expect(edited.days[2].muscleSets.대둔근).toBe(5)
    expect(validateRoutine(edited, GYMBOX_CATALOG)).toEqual([])
  })
})
