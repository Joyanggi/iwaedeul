import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { muscleBars } from './dashboard'
import { weeklyVolume } from './derive'
import { muscleRecovery } from './recovery'
import { deriveMuscleShares, resolveMuscleTargets } from './routineEdit'
import { suggestNextDay } from './suggestNextDay'
import { completedSession, ROUTINE } from './testFixtures'
import { muscleShares, SECONDARY_SET_SHARE, type RoutineExercise, type RoutineTemplate } from './types'

/**
 * v2.9 ⓪d 운동학 보정 (사람 결정 2026-12-11). 근거 표는 DEV-RECORD-v2.9 "PR ⓪d 운동학 보정".
 */

/** 피지크 픽스처의 d1 플랫 프레스(가슴 3세트)에 보조 부위 삼두를 단 루틴. 삼두 목표는 ⓪d 전 방식(보조 1세트)으로 저장된 auto 3 */
function withSecondary(): RoutineTemplate {
  const routine = structuredClone(ROUTINE)
  const press = routine.days.find((d) => d.id === 'd1')!.exercises.find((e) => e.exerciseId === 'flat-chest-press')!
  press.secondaryMuscles = ['삼두']
  routine.muscleTargets['삼두'] = { target: 3, weight: 1, auto: true }
  return routine
}
const pressOnly = (date: string) => completedSession({ dayId: 'd1', date, onlyExercises: ['flat-chest-press'], endedAt: `${date}T10:00:00.000Z` })

describe('⓪d-1 보조 부위는 세트당 0.5 (Pelland 외 2026 fractional)', () => {
  it('muscleShares: 주 부위 1, 보조 0.5, 주 부위가 보조에도 적혀 있으면 1, 유산소는 없음', () => {
    const ex = { muscle: '가슴', secondaryMuscles: ['삼두', '가슴', '어깨'] } as RoutineExercise
    expect(muscleShares(ex)).toEqual([['가슴', 1], ['삼두', 0.5], ['어깨', 0.5]])
    expect(muscleShares({ ...ex, cardio: { type: '걷기', minutes: 10 } })).toEqual([])
  })

  it('weeklyVolume: 플랫 프레스 3세트 → 가슴 3, 삼두 1.5. 노출 횟수는 보조도 1회', () => {
    const week = weeklyVolume([pressOnly('2026-12-08')], withSecondary(), '2026-12-08')
    expect(week.sets).toEqual({ 가슴: 3, 삼두: 1.5 })
    expect(week.exposures).toEqual({ 가슴: 1, 삼두: 1 })
  })

  it('muscleRecovery: 보조 부위의 필요 시간은 24 + 4 × 1.5 = 30시간 (가슴은 36시간)', () => {
    const at24 = muscleRecovery([pressOnly('2026-12-08')], withSecondary(), new Date('2026-12-09T10:00:00.000Z'))
    expect(at24.find((r) => r.muscle === '삼두')?.percent).toBe(80) // 24/30
    expect(at24.find((r) => r.muscle === '가슴')?.percent).toBe(67) // 24/36
  })

  it('auto 목표는 보조 0.5로 다시 센다 — ⓪d 전에 저장된 auto 3도 다시 저장하지 않고 1.5로 읽는다', () => {
    const routine = withSecondary()
    expect(resolveMuscleTargets(routine)['삼두'].target).toBe(1.5)
    expect(deriveMuscleShares(routine.days.find((d) => d.id === 'd1')!.exercises)['삼두']).toBe(1.5)
    const bar = muscleBars([pressOnly('2026-12-08')], routine, '2026-12-08').bars.find((b) => b.muscle === '삼두')
    expect(bar).toMatchObject({ performed: 1.5, target: 1.5 })
    // 손으로 정한 목표(auto 없음)는 그대로
    expect(resolveMuscleTargets(ROUTINE)['측면어깨'].target).toBe(11)
  })

  it('볼륨 예산: 플랫 프레스를 한 주에는 삼두 부족분이 0이라 d1 점수에 삼두가 없다(옛 셈이면 목표 3에 1.5 모자라 남는다)', () => {
    const routine = withSecondary()
    const contributions = (sessions: ReturnType<typeof pressOnly>[]) => suggestNextDay({ sessions, routine, today: '2026-12-09', now: new Date('2026-12-09T12:00:00.000Z') })
      .scores.find((s) => s.dayId === 'd1')!.contributions.find((c) => c.muscle === '삼두')
    expect(contributions([pressOnly('2026-12-08')])).toBeUndefined()
    // 이번 주 기록이 없으면 d1이 삼두 1.5를 공급한다(공급량도 보조 0.5)
    expect(contributions([pressOnly('2026-12-01')])?.sets).toBe(1.5)
  })

  it('속성: weeklyVolume 합 = Σ 세트 × (1 + 0.5 × 보조 부위 수), 공급량 합도 같은 셈', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 3 }), fc.integer({ min: 1, max: 6 }), (extra, sets) => {
      const routine = structuredClone(ROUTINE)
      const ex = routine.days.find((d) => d.id === 'd1')!.exercises.find((e) => e.exerciseId === 'flat-chest-press')!
      const secondary = ['삼두', '어깨', '코어'].slice(0, extra)
      ex.secondaryMuscles = secondary
      ex.sets = sets
      for (const m of secondary) routine.muscleTargets[m] = { target: 1, weight: 1 }
      const session = completedSession({ dayId: 'd1', date: '2026-12-08', onlyExercises: ['flat-chest-press'] })
      session.entries[0].sets = session.entries[0].sets.slice(0, Math.min(sets, 3))
      const done = session.entries[0].sets.length
      const total = Object.values(weeklyVolume([session], routine, '2026-12-08').sets).reduce((a, b) => a + b, 0)
      expect(total).toBe(done * (1 + SECONDARY_SET_SHARE * extra))
      const supply = Object.values(deriveMuscleShares([ex])).reduce((a, b) => a + b, 0)
      expect(supply).toBe(sets * (1 + SECONDARY_SET_SHARE * extra))
    }))
  })
})
