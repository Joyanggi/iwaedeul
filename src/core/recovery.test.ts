import { describe, expect, it } from 'vitest'
import { muscleRecovery, RECOVERY_STAGE_LABEL, recoveryLevel, recoveryStage } from './recovery'
import { completedSession, ROUTINE } from './testFixtures'

describe('근육 회복', () => {
  it('세트가 많을수록 오래 걸리고(24시간 + 세트당 4시간, 최대 72), 끝난 지 오래면 다 회복된다', () => {
    // d1: 인클라인 4 = 상부가슴 4세트 → 40시간, 펙덱 3 + 플랫 프레스 3 = 가슴 6세트 → 48시간 (v2.9 ⓪d: 펙덱은 가슴)
    const session = completedSession({ dayId: 'd1', date: '2026-12-08', onlyExercises: ['incline-chest-press', 'pec-deck-fly', 'flat-chest-press'], endedAt: '2026-12-08T10:00:00.000Z' })
    const at = (iso: string) => muscleRecovery([session], ROUTINE, new Date(iso))
    // 24시간 뒤: 가슴 50%·상부가슴 60%(둘 다 회복 중) — 덜 회복된 것부터
    expect(at('2026-12-09T10:00:00.000Z')).toEqual([{ muscle: '가슴', stage: 'recovering' }, { muscle: '상부가슴', stage: 'recovering' }])
    // 37시간 뒤: 가슴 77%(회복 중), 상부가슴 93%(회복됨)
    expect(at('2026-12-09T23:00:00.000Z')).toEqual([{ muscle: '가슴', stage: 'recovering' }, { muscle: '상부가슴', stage: 'recovered' }])
    expect(at('2026-12-11T10:00:00.000Z')).toEqual([]) // 72시간 지나면 목록에서 빠진다
    expect(at('2026-12-08T09:00:00.000Z')).toEqual([]) // 끝나기 전 시각은 셈하지 않는다
  })

  it('같은 부위를 여러 번 했으면 가장 덜 회복된 세션을 따른다', () => {
    // 오래전 세션(인클라인 4 + 펙덱 3, 40시간 경과: 가슴 3세트 need 36시간 → 회복됨)
    const heavy = completedSession({ dayId: 'd1', date: '2026-12-07', onlyExercises: ['incline-chest-press', 'pec-deck-fly'], endedAt: '2026-12-07T18:00:00.000Z' })
    // 방금 세션(펙덱 3세트 → 가슴 36시간, 6시간 경과: 17% 방금)
    const light = completedSession({ dayId: 'd1', date: '2026-12-09', onlyExercises: ['pec-deck-fly'], endedAt: '2026-12-09T04:00:00.000Z' })
    const chest = (sessions: typeof heavy[]) => muscleRecovery(sessions, ROUTINE, new Date('2026-12-09T10:00:00.000Z')).find((r) => r.muscle === '가슴')
    expect(chest([heavy, light])).toEqual({ muscle: '가슴', stage: 'just' })
    expect(chest([heavy])).toEqual({ muscle: '가슴', stage: 'recovered' })
  })
})

describe('회복 단계 — 퍼센트는 내보내지 않고 세 단계만 (v2.9 ⓪d)', () => {
  it('recoveryStage 경계: 90→회복됨, 89→회복 중, 30→회복 중, 29→방금. 지도 색은 0·2·3', () => {
    expect([90, 89, 30, 29, 0, 100].map(recoveryStage)).toEqual(['recovered', 'recovering', 'recovering', 'just', 'just', 'recovered'])
    expect((['recovered', 'recovering', 'just'] as const).map(recoveryLevel)).toEqual([0, 2, 3])
  })

  it('운동 직후는 방금, 30시간 뒤(상부가슴 4세트, need 40시간, 75%)는 회복 중, 72시간이 넘으면 목록에 없다', () => {
    const session = completedSession({ dayId: 'd1', date: '2026-12-08', onlyExercises: ['incline-chest-press', 'pec-deck-fly', 'flat-chest-press'], endedAt: '2026-12-08T10:00:00.000Z' })
    const at = (iso: string, muscle: string) => muscleRecovery([session], ROUTINE, new Date(iso)).find((r) => r.muscle === muscle)?.stage
    expect(at('2026-12-08T10:00:00.000Z', '상부가슴')).toBe('just')
    expect(at('2026-12-09T16:00:00.000Z', '상부가슴')).toBe('recovering')
    expect(at('2026-12-11T11:00:00.000Z', '상부가슴')).toBeUndefined() // 73시간
  })

  it('단계 문구는 방금·회복 중·회복됨, 덜 회복된 부위가 가나다보다 먼저, 체크 안 한 줄·루틴에 없는 줄은 세지 않는다', () => {
    expect(RECOVERY_STAGE_LABEL).toEqual({ just: '방금', recovering: '회복 중', recovered: '회복됨' })
    // 인클라인 4 = 상부가슴 need 40시간, 펙덱 3 = 가슴 need 36시간 → 24시간 뒤 상부가슴 60% < 가슴 67%
    const session = completedSession({ dayId: 'd1', date: '2026-12-08', onlyExercises: ['incline-chest-press', 'pec-deck-fly'], endedAt: '2026-12-08T10:00:00.000Z' })
    const now = new Date('2026-12-09T10:00:00.000Z')
    const base = muscleRecovery([session], ROUTINE, now)
    expect(base.map((r) => r.muscle).slice(0, 2)).toEqual(['상부가슴', '가슴'])
    const [first] = session.entries
    const notDone = { ...first, recordKey: first.recordKey.replace('incline-chest-press', 'lateral-raise'), sets: first.sets.map((s) => ({ ...s, done: false })) }
    const unknown = { ...first, recordKey: first.recordKey.replace('incline-chest-press', 'no-such-exercise') }
    expect(muscleRecovery([{ ...session, entries: [...session.entries, notDone, unknown] }], ROUTINE, now)).toEqual(base)
  })
})
