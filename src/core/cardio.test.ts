import { describe, expect, it } from 'vitest'
import { completedCardio } from './cardio'
import { hasStrengthWork } from './derive'
import { healthWorkoutFrom } from './healthWorkout'
import { allRecordKeys, exerciseHistory } from './history'
import { finalizeRoutine, usedKeys } from './routineEdit'
import { BUNDLED_EXERCISES } from './seed'
import { buildSession } from './sessionFactory'
import { applyCardio, applySubstitute } from './sessionOps'
import { entrySetPlan } from './setPlan'
import { availableSubstituteKeys } from './substitute'
import { suggestNextDay } from './suggestNextDay'
import { ROUTINE } from './testFixtures'
import { type RoutineExercise } from './types'
import { validateRoutine } from './validateRoutine'

const now = new Date('2026-12-05T10:00:00Z')
const endedAt = '2026-12-05T11:00:00Z'
const today = '2026-12-05'
const running: RoutineExercise = {
  ...ROUTINE.days[0].exercises[0], exerciseId: 'cardio-running', muscle: '',
  sets: 1, repMin: 1, repMax: 1, cardio: { type: '러닝', minutes: 25 },
}
const routine = finalizeRoutine({
  ...ROUTINE, id: 'user-cardio', days: ROUTINE.days.slice(0, 2).map((day) => ({
    ...day, muscleSets: {}, exercises: [{ ...running }],
  })), fallbackDays: [],
}, undefined, usedKeys([]))
const [day] = routine.days
const build = () => buildSession({ routine, day, mode: 'normal', sessions: [], phase: 0, today, now, sessionId: 'test' }).session

describe('루틴과 기록의 유산소 종목', () => {
  it('계획 시간은 입력값으로 만들고 완료 전에는 기록과 근력 볼륨에 넣지 않는다', () => {
    expect(validateRoutine(routine, BUNDLED_EXERCISES)).toEqual([])
    const session = build()
    const [entry] = session.entries
    expect(entry.sets).toEqual([])
    expect(entry.cardio).toMatchObject({ minutes: 25, done: false })
    expect(entrySetPlan(entry, routine, { kind: 'none' })).toBeUndefined()
    expect(completedCardio({ ...session, endedAt })).toEqual([])
    expect(allRecordKeys([{ ...session, endedAt }], routine)).toEqual([])
  })

  it('완료한 항목과 이전 방식으로 저장한 항목을 같은 종목에서 조회한다', () => {
    const session = build()
    const [entry] = session.entries
    const completed = { ...applyCardio(session, entry.recordKey, { done: true, minutes: 32, distanceKm: 5, note: '보통' }, now), endedAt }
    const legacy = { ...session, id: 'legacy', endedAt, cardio: { type: '달리기', minutes: 20 } }
    expect(hasStrengthWork(completed)).toBe(false)
    expect(healthWorkoutFrom(completed)?.kind).toBe('running')
    expect(exerciseHistory([completed, legacy], entry.recordKey).map((point) => point.cardio?.minutes)).toEqual([32, 20])
    expect(allRecordKeys([completed, legacy], routine)).toMatchObject([{ recordKey: entry.recordKey, sessionCount: 2 }])
    expect(suggestNextDay({ routine, sessions: [completed], today }).day.id).toBe(routine.days[1].id)
  })

  it('선택 목록에 가능한 대체와 원래 운동을 표시하고 완료한 뒤에는 잠근다', () => {
    const session = build()
    const [entry] = session.entries
    const bike = 'cardio-bike@d1'
    const walking = 'cardio-walking@d1'
    expect(availableSubstituteKeys(entry, session.entries, [bike, walking])).toEqual([bike, walking])
    const substituted = applySubstitute(session, entry.recordKey, { recordKey: bike, cardio: { type: '자전거', minutes: 25 } })
    expect(substituted.entries[0]).toMatchObject({ recordKey: bike, substituteFor: entry.recordKey, cardio: { done: false }, sets: [] })
    expect(availableSubstituteKeys(substituted.entries[0], substituted.entries, [bike, walking])).toEqual([entry.recordKey, walking])
    const finished = applyCardio(substituted, bike, { done: true }, now)
    expect(availableSubstituteKeys(finished.entries[0], finished.entries, [bike, walking])).toEqual([])
    expect(applySubstitute(finished, bike, { recordKey: entry.recordKey, cardio: running.cardio! })).toBe(finished)
  })
})
