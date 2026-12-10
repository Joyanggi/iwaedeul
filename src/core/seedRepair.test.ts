import { describe, expect, it } from 'vitest'
import { validateRoutine } from './validateRoutine'
import { BUNDLED_EXERCISES } from './seed'
import { ROUTINE } from './testFixtures'
import { parseBackup, SCHEMA_VERSION } from './backup'
import { recordDayIdOf } from './types'
import type { RoutineTemplate } from './types'

/** 마일스톤 1 시점의 저장본 — fallbackDays에 recordDayId가 없다 */
function withoutRecordDayId(): RoutineTemplate {
  return {
    ...ROUTINE,
    fallbackDays: ROUTINE.fallbackDays.map((d) => {
      const { recordDayId: _drop, ...rest } = d
      return rest
    }),
  }
}

describe('시드 자기복구 (저장된 루틴이 번들과 어긋난 경우)', () => {
  it('번들 루틴은 정합성 검사를 통과한다', () => {
    expect(validateRoutine(ROUTINE, BUNDLED_EXERCISES)).toEqual([])
  })

  it('recordDayId가 빠진 저장본은 검사에서 걸린다 — ensureSeed가 이걸 보고 되돌린다', () => {
    const problems = validateRoutine(withoutRecordDayId(), BUNDLED_EXERCISES)
    expect(problems.length).toBeGreaterThan(0)
    expect(problems.join(' ')).toContain('recordDayId')
  })

  it('fallbackDays 전부에 recordDayId가 있고 정규 Day를 가리킨다', () => {
    // 없으면 recordDayIdOf가 자기 id로 폴백해서 fallback 세션이 @fallback-push에 쌓인다
    for (const day of ROUTINE.fallbackDays) {
      expect(day.recordDayId, day.id).toBeTruthy()
      expect(recordDayIdOf(day), day.id).toBe(day.recordDayId)
      expect(ROUTINE.days.some((d) => d.id === day.recordDayId), day.id).toBe(true)
    }
  })
})

describe('백업 왕복 — 앱은 자기 백업을 복원할 수 있어야 한다', () => {
  const backupOf = (routine: RoutineTemplate) =>
    JSON.stringify({
      app: 'workout-tracker',
      schemaVersion: SCHEMA_VERSION,
      exportedAt: '2026-07-31T00:00:00.000Z',
      routines: [routine],
      exercises: BUNDLED_EXERCISES,
      sessions: [],
      settings: [],
      exerciseNotes: [],
    })

  it('번들 루틴으로 만든 백업은 복원 가능하다', () => {
    const parsed = parseBackup(backupOf(ROUTINE))
    expect('problems' in parsed ? parsed.problems : []).toEqual([])
  })

  it('PD4 repairLegacyRoutine: recordDayId가 빠진 옛 physique-v2.4 백업은 fallback-push→d1·fallback-pull→d2로 보정한다 (R1)', () => {
    /*
      이 테스트는 원래 "거부된다"를 단정했다 — 그때는 그게 실제 증상이었다.
      R1에서 파싱 경계에 보정 shim을 넣었으므로 기대가 반대로 바뀌는 것이 맞다:
      백업은 됐는데 복원이 막히는 상태를 남겨두면 기기를 바꾸는 순간에야 알게 된다.
    */
    const parsed = parseBackup(backupOf(withoutRecordDayId()))
    expect('problems' in parsed).toBe(false)
    if ('problems' in parsed) return
    const fallbacks = parsed.file.routines[0].fallbackDays
    expect(fallbacks.every((d) => Boolean(d.recordDayId))).toBe(true)
    // 코드에 남은 id 대응표 리터럴대로 채워졌다 — 번들 루틴은 v2.7에서 지웠다(PLAN v2.7 3.7)
    expect(fallbacks.map((d) => [d.id, d.recordDayId])).toEqual([['fallback-push', 'd1'], ['fallback-pull', 'd2']])
    expect(fallbacks.map((d) => d.recordDayId)).toEqual(ROUTINE.fallbackDays.map((d) => d.recordDayId))
  })

  it('PD4 repairLegacyRoutine: 다른 루틴 id는 보정하지 않는다 (보정 범위를 좁게 유지)', () => {
    const foreign: RoutineTemplate = { ...withoutRecordDayId(), id: 'someone-elses-routine' }
    const parsed = parseBackup(backupOf(foreign))
    expect('problems' in parsed).toBe(true)
    if ('problems' in parsed) expect(parsed.problems.join(' ')).toContain('recordDayId')
  })
})
