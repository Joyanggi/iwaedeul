import { describe, expect, it } from 'vitest'
import { muscleRecovery, recoveryLevel, recoveryStage } from './recovery'
import { completedSession, ROUTINE } from './testFixtures'

describe('근육 회복', () => {
  it('세트가 많을수록 오래 걸리고(24시간 + 세트당 4시간, 최대 72), 끝난 지 오래면 다 회복된다', () => {
    // d1: 인클라인 4 + 펙덱 3 = 상부가슴 7세트 → 52시간, 플랫 프레스 3세트(가슴) → 36시간
    const session = completedSession({ dayId: 'd1', date: '2026-12-08', onlyExercises: ['incline-chest-press', 'pec-deck-fly', 'flat-chest-press'], endedAt: '2026-12-08T10:00:00.000Z' })
    const at = (iso: string) => muscleRecovery([session], ROUTINE, new Date(iso))
    // 24시간 뒤: 상부가슴 46%(회복 중), 가슴 67%(회복 중) — 덜 회복된 것부터
    expect(at('2026-12-09T10:00:00.000Z')).toEqual([{ muscle: '상부가슴', stage: 'recovering' }, { muscle: '가슴', stage: 'recovering' }])
    // 33시간 뒤: 가슴 92%(회복됨), 상부가슴 63%
    expect(at('2026-12-09T19:00:00.000Z')).toEqual([{ muscle: '상부가슴', stage: 'recovering' }, { muscle: '가슴', stage: 'recovered' }])
    expect(at('2026-12-11T10:00:00.000Z')).toEqual([]) // 72시간 지나면 목록에서 빠진다
    expect(at('2026-12-08T09:00:00.000Z')).toEqual([]) // 끝나기 전 시각은 셈하지 않는다
  })

  it('같은 부위를 여러 번 했으면 가장 덜 회복된 세션을 따른다', () => {
    // 오래전 무거운 세션(상부가슴 7세트 → 52시간 필요, 40시간 경과: 77% 회복 중)
    const heavy = completedSession({ dayId: 'd1', date: '2026-12-07', onlyExercises: ['incline-chest-press', 'pec-deck-fly'], endedAt: '2026-12-07T18:00:00.000Z' })
    // 방금 가벼운 세션(펙덱 3세트 → 36시간, 6시간 경과: 17% 방금)
    const light = completedSession({ dayId: 'd1', date: '2026-12-09', onlyExercises: ['pec-deck-fly'], endedAt: '2026-12-09T04:00:00.000Z' })
    const upper = muscleRecovery([heavy, light], ROUTINE, new Date('2026-12-09T10:00:00.000Z')).find((r) => r.muscle === '상부가슴')
    expect(upper).toEqual({ muscle: '상부가슴', stage: 'just' })
    expect(muscleRecovery([heavy], ROUTINE, new Date('2026-12-09T10:00:00.000Z'))[0].stage).toBe('recovering')
  })
})

describe('회복 단계 — 퍼센트는 내보내지 않고 세 단계만 (v2.9 ⓪d)', () => {
  it('recoveryStage 경계: 90→회복됨, 89→회복 중, 30→회복 중, 29→방금. 지도 색은 0·2·3', () => {
    expect([90, 89, 30, 29, 0, 100].map(recoveryStage)).toEqual(['recovered', 'recovering', 'recovering', 'just', 'just', 'recovered'])
    expect((['recovered', 'recovering', 'just'] as const).map(recoveryLevel)).toEqual([0, 2, 3])
  })

  it('운동 직후는 방금, 30시간 뒤(상부가슴 7세트, need 52시간, 58%)는 회복 중, 72시간이 넘으면 목록에 없다', () => {
    const session = completedSession({ dayId: 'd1', date: '2026-12-08', onlyExercises: ['incline-chest-press', 'pec-deck-fly', 'flat-chest-press'], endedAt: '2026-12-08T10:00:00.000Z' })
    const at = (iso: string, muscle: string) => muscleRecovery([session], ROUTINE, new Date(iso)).find((r) => r.muscle === muscle)?.stage
    expect(at('2026-12-08T10:00:00.000Z', '상부가슴')).toBe('just')
    expect(at('2026-12-09T16:00:00.000Z', '상부가슴')).toBe('recovering')
    expect(at('2026-12-11T11:00:00.000Z', '상부가슴')).toBeUndefined() // 73시간
  })
})
