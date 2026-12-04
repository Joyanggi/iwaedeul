import { describe, expect, it } from 'vitest'
import { healthWorkoutFrom } from './healthWorkout'
import { completedSession } from './testFixtures'

const standard = completedSession({ dayId: 'd1', date: '2026-08-04' })

describe('Apple 건강에 보내는 운동', () => {
  it('완료한 근력 운동의 종류와 시간만 전달한다', () => {
    const workout = healthWorkoutFrom(standard)
    expect(workout).toEqual({
      id: standard.id, kind: 'strength',
      start: Date.parse(standard.startedAt), end: Date.parse(standard.endedAt!),
    })
  })

  it('별도 유산소만 있는 기록은 실제 유산소 시간과 운동 종류를 쓴다', () => {
    const workout = healthWorkoutFrom({
      ...standard, entries: [], cardio: { type: '자전거', minutes: 8 },
      startedAt: '2026-08-04T11:30:00Z', endedAt: '2026-08-04T12:00:00Z',
    })
    expect(workout).toMatchObject({
      kind: 'cycling', start: Date.parse('2026-08-04T11:52:00Z'), end: Date.parse('2026-08-04T12:00:00Z'),
    })
  })

  it('진행 중인 운동, 빈 기록, 잘못된 시각을 건너뛴다', () => {
    expect(healthWorkoutFrom({ ...standard, endedAt: undefined })).toBeUndefined()
    expect(healthWorkoutFrom({ ...standard, entries: [] })).toBeUndefined()
    expect(healthWorkoutFrom({ ...standard, endedAt: standard.startedAt })).toBeUndefined()
  })
})
