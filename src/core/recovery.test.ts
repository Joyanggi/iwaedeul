import { describe, expect, it } from 'vitest'
import { muscleRecovery, recoveryLevel } from './recovery'
import { completedSession, ROUTINE } from './testFixtures'

describe('근육 회복', () => {
  it('세트가 많을수록 오래 걸리고(24시간 + 세트당 4시간, 최대 72), 끝난 지 오래면 다 회복된다', () => {
    // d1: 인클라인 4 + 펙덱 3 = 상부가슴 7세트 → 52시간, 플랫 프레스 3세트(가슴) → 36시간
    const session = completedSession({ dayId: 'd1', date: '2026-12-08', onlyExercises: ['incline-chest-press', 'pec-deck-fly', 'flat-chest-press'], endedAt: '2026-12-08T10:00:00.000Z' })
    const at = (iso: string) => muscleRecovery([session], ROUTINE, new Date(iso))
    const day1 = at('2026-12-09T10:00:00.000Z') // 24시간 뒤
    expect(day1.find((r) => r.muscle === '상부가슴')).toMatchObject({ percent: 46, hoursLeft: 23 }) // 52×0.9 − 24
    expect(day1.find((r) => r.muscle === '가슴')).toMatchObject({ percent: 67, hoursLeft: 9 }) // 36×0.9 − 24 = 8.4
    expect(day1[0].muscle).toBe('상부가슴') // 덜 회복된 것부터
    expect(at('2026-12-11T10:00:00.000Z')).toEqual([]) // 72시간 지나면 목록에서 빠진다
    expect(at('2026-12-08T09:00:00.000Z')).toEqual([]) // 끝나기 전 시각은 셈하지 않는다
  })

  it('같은 부위를 여러 번 했으면 %는 가장 덜 회복된 세션, 남은 시간은 가장 오래 남은 세션을 따른다', () => {
    // 오래전 무거운 세션(상부가슴 7세트 → 52시간 필요, 40시간 경과: 77%, 90%까지 7시간)
    const heavy = completedSession({ dayId: 'd1', date: '2026-12-07', onlyExercises: ['incline-chest-press', 'pec-deck-fly'], endedAt: '2026-12-07T18:00:00.000Z' })
    // 방금 가벼운 세션(펙덱 3세트 → 36시간, 6시간 경과: 17%, 90%까지 27시간)
    const light = completedSession({ dayId: 'd1', date: '2026-12-09', onlyExercises: ['pec-deck-fly'], endedAt: '2026-12-09T04:00:00.000Z' })
    const upper = muscleRecovery([heavy, light], ROUTINE, new Date('2026-12-09T10:00:00.000Z')).find((r) => r.muscle === '상부가슴')
    expect(upper).toEqual({ muscle: '상부가슴', percent: 17, hoursLeft: 27 })
  })
})

describe('recoveryLevel — 회복 퍼센트를 지도 색 단계로 (PLAN v2.8 GR2)', () => {
  it('경계: 90→0, 89→1, 60→1, 59→2, 30→2, 29→3, 0→3, 100→0', () => {
    expect([90, 89, 60, 59, 30, 29, 0, 100].map(recoveryLevel)).toEqual([0, 1, 1, 2, 2, 3, 3, 0])
  })

  it('운동 직후는 3단계, 30시간 뒤(상부가슴 7세트, need 52시간, 58%)는 2단계, 가슴 3세트 24시간 뒤(need 36시간, 67%)는 1단계, 72시간이 넘으면 목록에 없다', () => {
    const session = completedSession({ dayId: 'd1', date: '2026-12-08', onlyExercises: ['incline-chest-press', 'pec-deck-fly', 'flat-chest-press'], endedAt: '2026-12-08T10:00:00.000Z' })
    const at = (iso: string, muscle: string) => muscleRecovery([session], ROUTINE, new Date(iso)).find((r) => r.muscle === muscle)
    const levelOf = (iso: string, muscle: string) => { const r = at(iso, muscle); return r && recoveryLevel(r.percent) }
    expect(levelOf('2026-12-08T10:00:00.000Z', '상부가슴')).toBe(3)
    expect(at('2026-12-09T16:00:00.000Z', '상부가슴')?.percent).toBe(58)
    expect(levelOf('2026-12-09T16:00:00.000Z', '상부가슴')).toBe(2)
    expect(at('2026-12-09T10:00:00.000Z', '가슴')?.percent).toBe(67)
    expect(levelOf('2026-12-09T10:00:00.000Z', '가슴')).toBe(1)
    expect(at('2026-12-11T11:00:00.000Z', '상부가슴')).toBeUndefined() // 73시간
  })
})
