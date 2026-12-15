import { describe, expect, it } from 'vitest'
import { previousSameDay, weekStreak, workoutOrdinal } from './consistency'
import { homeCardState, pickedIdFor } from './dayChoice'
import { daysSinceDay, findDay, weeklyVolume } from './derive'
import { canSaveWorkout, EMPTY_FREE_WORKOUT_NOTE, FREE_DAY, FREE_DAY_ID, isFreeSession, sessionDayName, sessionDayOf } from './freeWorkout'
import { healthWorkoutFrom } from './healthWorkout'
import { summarize } from './history'
import { completedCount } from './level'
import { muscleRecovery } from './recovery'
import { nextWeeklyDay, suggestNextDay } from './suggestNextDay'
import { completedSession, ROUTINE } from './testFixtures'
import { makeRecordKey } from './types'
import type { RoutineTemplate, Session, SessionEntry } from './types'
import { sess } from './v26Fixtures'
import { weeklyRoutine } from './weeklyFixtures'

/** PLAN v2.9 24.1 FW1 — 자유 운동(세션 dayId 'free', 루틴 종목은 원래 Day 줄, 유산소는 `@free`) */

const strength = (exerciseId: string, dayId: string, sets: number, at: string): SessionEntry => ({
  recordKey: makeRecordKey(exerciseId, dayId), plannedOrder: 1, performedOrder: 1, firstSetAt: at, extra: true, skipped: false,
  sets: Array.from({ length: sets }, () => ({ weight: 20, reps: 10, done: true, doneAt: at })),
})
const cardio = (type: string, minutes: number): SessionEntry => ({
  recordKey: makeRecordKey(`cardio-${type}`, FREE_DAY_ID), plannedOrder: 2, performedOrder: 2, extra: true, skipped: false, sets: [],
  cardio: { type, minutes, done: true },
})
function freeSession(date: string, entries: SessionEntry[], o: { id?: string; routine?: RoutineTemplate; end?: string } = {}): Session {
  return {
    id: o.id ?? `free-${date}`, date, dayId: FREE_DAY_ID, routineId: (o.routine ?? ROUTINE).id, mode: 'normal',
    startedAt: `${date}T18:00:00.000Z`, endedAt: o.end ?? `${date}T19:00:00.000Z`, entries,
  }
}

describe('FW1 자유 운동 Day', () => {
  it('FREE_DAY는 루틴에 없는 가상 Day다 — 이름 "자유 운동", 계획 종목·부위 없음', () => {
    expect(FREE_DAY).toEqual({ id: 'free', name: '자유 운동', subtitle: '종목을 직접 골라 넣어요', isBuffer: false, exercises: [], muscleSets: {} })
    expect(findDay(ROUTINE, FREE_DAY_ID)).toBeUndefined()
    expect(sessionDayOf(ROUTINE, FREE_DAY_ID)).toBe(FREE_DAY)
    expect(sessionDayOf(ROUTINE, 'd1')?.id).toBe('d1')
    expect(isFreeSession({ dayId: 'free' })).toBe(true)
    expect(isFreeSession({ dayId: 'd1' })).toBe(false)
  })
  it('화면 이름: 자유 운동은 루틴이 없어도 "자유 운동", 모르는 Day는 id 그대로 (날 글자 free를 보이지 않는다)', () => {
    expect(sessionDayName(undefined, FREE_DAY_ID)).toBe('자유 운동')
    expect(sessionDayName(ROUTINE, FREE_DAY_ID)).toBe('자유 운동')
    expect(sessionDayName(ROUTINE, 'd2')).toBe('Day 2 — Pull')
    expect(sessionDayName(undefined, 'd2')).toBe('d2')
  })
})

describe('FW1 homeCardState·pickedIdFor — 카드 = 시작 = FREE_DAY (R9)', () => {
  const suggested = findDay(ROUTINE, 'd2')!
  const card = (pickedDayId: string | null, openDayId: string | null) =>
    homeCardState({ routine: ROUTINE, suggested, suggestionReason: '제안 이유', pickedDayId, openDayId })
  it('고른 값 FREE → FREE_DAY 카드, 이어 하기 아님, cta "자유 운동 시작"', () => {
    const c = card(FREE_DAY_ID, null)
    expect(c.day).toBe(FREE_DAY)
    expect(c.resuming).toBe(false)
    expect(c.cta).toBe('자유 운동 시작')
  })
  it('열린 세션 FREE·고른 값 없음 → FREE_DAY 이어 하기 카드 (제안 Day로 되돌리지 않는다)', () => {
    const c = card(null, FREE_DAY_ID)
    expect(c.day).toBe(FREE_DAY)
    expect(c.resuming).toBe(true)
  })
  it('열린 세션 Day 2 + 고른 값 FREE → FREE 카드 (갈아타기 — AA1 그대로)', () => {
    const c = card(FREE_DAY_ID, 'd2')
    expect(c.day).toBe(FREE_DAY)
    expect(c.resuming).toBe(false)
  })
  it('완료 카드(주차형 끝)에서도 FREE를 고르면 FREE 카드', () => {
    const c = homeCardState({ routine: ROUTINE, suggested, suggestionReason: '', pickedDayId: FREE_DAY_ID, openDayId: null, programDone: true })
    expect(c.day).toBe(FREE_DAY)
    expect(c.programDone).toBeUndefined()
  })
  it('모르는 Day id는 지금처럼 제안으로 되돌린다', () => {
    expect(card('nope', null).day).toBe(suggested)
    expect(card(null, 'nope').day).toBe(suggested)
  })
  it('진행 중 자유 운동에서 FREE를 다시 고르면 고르기를 지운다 → 이어 하기 카드', () => {
    expect(pickedIdFor(FREE_DAY_ID, 'd2', FREE_DAY_ID)).toBeNull()
    expect(pickedIdFor(FREE_DAY_ID, 'd2')).toBe(FREE_DAY_ID)
  })
})

describe('FW1 완료 화면·기록 탭', () => {
  it('previousSameDay(자유 운동) → undefined — 앞에 자유 운동이 있어도 비교하지 않는다', () => {
    const before = freeSession('2026-12-01', [strength('lateral-raise', 'd1', 3, '2026-12-01T18:00:00.000Z')])
    const now = freeSession('2026-12-08', [strength('lateral-raise', 'd1', 3, '2026-12-08T18:00:00.000Z')])
    expect(previousSameDay([before, now], now)).toBeUndefined()
    // 루틴 Day는 지금처럼
    const d1a = completedSession({ dayId: 'd1', date: '2026-12-01' })
    const d1b = completedSession({ dayId: 'd1', date: '2026-12-08' })
    expect(previousSameDay([d1a, before, d1b], d1b)?.id).toBe(d1a.id)
  })
  it('summarize(자유 운동).dayName → "자유 운동"', () => {
    expect(summarize(freeSession('2026-12-08', [cardio('러닝', 30)]), ROUTINE).dayName).toBe('자유 운동')
  })
})

describe('FW1 판정 — 직전 자유 운동의 24시간 회복 감점 (R18)', () => {
  // d1 Push(가슴 6/22) · d2 Pull · d3 하체(하체 가드 10일 안) 뒤 자유 운동
  const history = [
    completedSession({ dayId: 'd1', date: '2026-12-07' }),
    completedSession({ dayId: 'd2', date: '2026-12-08' }),
    completedSession({ dayId: 'd3', date: '2026-12-10' }),
  ]
  const today = '2026-12-15'
  const now = new Date('2026-12-15T05:00:00.000Z') // 자유 운동이 끝난 지 10시간
  const chest = freeSession('2026-12-14', [
    strength('pec-deck-fly', 'd1', 3, '2026-12-14T18:00:00.000Z'),
    strength('flat-chest-press', 'd1', 3, '2026-12-14T18:10:00.000Z'),
  ])
  const scoreOf = (sessions: Session[], dayId: string) =>
    suggestNextDay({ sessions, routine: ROUTINE, today, now }).scores.find((s) => s.dayId === dayId)!

  it('가슴 루틴 줄 6세트 자유 운동이 직전 근력 세션이면 Push Day가 penalized', () => {
    expect(scoreOf([...history, chest], 'd1').penalized).toBe(true)
    expect(scoreOf([...history, chest], 'd2').penalized).toBe(false) // 가슴이 주요 부위가 아닌 Day는 그대로
  })
  it('유산소 @free만 한 자유 운동은 근력 세션이 아니라 직전이 아니다 — 감점 없음', () => {
    const run = freeSession('2026-12-14', [cardio('러닝', 30)])
    expect(scoreOf([...history, run], 'd1').penalized).toBe(false)
  })
  it('weeklyVolume·muscleRecovery는 자유 운동의 루틴 줄 세트를 세고 @free 유산소는 세지 않는다', () => {
    const mixed = freeSession('2026-12-14', [strength('lateral-raise', 'd1', 3, '2026-12-14T18:00:00.000Z'), cardio('러닝', 30)])
    const week = weeklyVolume([mixed], ROUTINE, '2026-12-14')
    expect(week.sets).toEqual({ 측면어깨: 3 })
    expect(week.sessionCount).toBe(1)
    expect(muscleRecovery([mixed], ROUTINE, now).map((r) => r.muscle)).toEqual(['측면어깨'])
  })
})

describe('FW1 세는 것 — 마친 운동 한 기준, Day 순서는 그대로', () => {
  it('주차형: 자유 운동 뒤 nextWeeklyDay의 다음 Day가 그대로', () => {
    const routine = weeklyRoutine()
    const first = sess(routine, routine.days[0], '2026-12-07', { id: 'w1' })
    const free = freeSession('2026-12-09', [strength(routine.days[0].exercises[0].exerciseId, 'd1', 2, '2026-12-09T18:00:00.000Z')], { routine })
    const without = nextWeeklyDay({ sessions: [first], routine, today: '2026-12-10' })
    const withFree = nextWeeklyDay({ sessions: [free, first], routine, today: '2026-12-10' })
    expect(withFree.day.id).toBe(without.day.id)
    expect(withFree.day.id).toBe(routine.days[1].id)
  })
  it('weekStreak·workoutOrdinal·completedCount가 자유 운동을 하나로 센다', () => {
    const d1 = completedSession({ dayId: 'd1', date: '2026-12-07' })
    const free = freeSession('2026-12-09', [cardio('러닝', 30)])
    expect(weekStreak([free], '2026-12-10')).toBe(1)
    expect(workoutOrdinal([d1, free], free)).toBe(2)
    expect(completedCount([d1, free])).toBe(2)
  })
  it('healthWorkoutFrom(유산소만 자유 운동) → 러닝', () => {
    expect(healthWorkoutFrom(freeSession('2026-12-09', [cardio('러닝', 30)]))?.kind).toBe('running')
  })
})

describe('FW1 Day 순서·하체 가드는 움직이지 않는다 (리뷰 지적)', () => {
  it('하체 줄(@d3)을 먼저 넣은 자유 운동은 하체 Day를 한 것이 아니다 — 하체 가드가 그대로 걸린다', () => {
    const d3 = completedSession({ dayId: 'd3', date: '2026-12-01' }) // 하체 가드 10일
    const d1 = completedSession({ dayId: 'd1', date: '2026-12-08' })
    const legs = freeSession('2026-12-11', [strength('leg-extension', 'd3', 3, '2026-12-11T18:00:00.000Z'), strength('pec-deck-fly', 'd1', 3, '2026-12-11T18:10:00.000Z')])
    expect(daysSinceDay([legs, d1, d3], 'd3', '2026-12-12')).toBe(11)
    const s = suggestNextDay({ sessions: [legs, d1, d3], routine: ROUTINE, today: '2026-12-12', now: new Date('2026-12-12T12:00:00.000Z') })
    expect([s.rule, s.day.id]).toEqual(['lowerBodyGuard', 'd3'])
  })
})

describe('종목 0개 자유 운동은 저장할 수 없다 (사람 결정 2026-12-15, PR #166)', () => {
  it('종목 0개 자유 운동만 저장할 수 없다 — 종목이 있는 자유 운동·루틴 Day(종목 0개여도)는 그대로', () => {
    expect(canSaveWorkout({ dayId: FREE_DAY_ID, entries: [] })).toBe(false)
    expect(canSaveWorkout({ dayId: FREE_DAY_ID, entries: [cardio('러닝', 30)] })).toBe(true)
    expect(canSaveWorkout({ dayId: 'd1', entries: [] })).toBe(true)
    expect(canSaveWorkout(completedSession({ dayId: 'd1', date: '2026-12-08' }))).toBe(true)
  })
  it('이유 한 줄은 짧은 쉬운 말', () => {
    expect(EMPTY_FREE_WORKOUT_NOTE).toBe('종목을 하나 이상 넣어야 저장할 수 있어요.')
  })
})
