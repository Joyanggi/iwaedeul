import { describe, expect, it } from 'vitest'
import { achievementLabel, achievements, achievementTiers, MEDAL_GROUP, medalMetal, medalName, newDietTier, newlyEarned, tierNumber, tierText } from './achievements'
import { addDays } from './dates'
import { dietDayRecorded } from './diet'
import exercisesJson from '../data/exercises.json'
import { nextWeeklyDay, RETURN_GAP_DAYS, suggestNextDay } from './suggestNextDay'
import { completedSession, DIET_PLANS, ROUTINE } from './testFixtures'
import { makeRecordKey, type DietDay, type Exercise, type Session } from './types'
/** 식단 메달 입력 없음 — 운동 메달만 보는 테스트 */
const NO_DIET = { plans: [], days: [] }

const never = () => false
const CATALOG = new Map((exercisesJson as unknown as Exercise[]).map((e) => [e.id, e]))
const incline = (date: string, weight = 40) => completedSession({ dayId: 'd1', date, weight, onlyExercises: ['incline-chest-press'] })

describe('업적', () => {
  it('운동 횟수: 받은 단계는 처음 넘은 날, 다음 단계까지 남은 수를 센다', () => {
    // 2026-11-02(월)부터 매주 월·목 — 12번, 6주 연속
    const days = Array.from({ length: 6 }, (_, w) => [addDays('2026-11-02', w * 7), addDays('2026-11-05', w * 7)]).flat()
    const list = achievements(days.map((d) => incline(d)), CATALOG, '2026-12-09', never, NO_DIET)
    expect(list.find((a) => a.kind === 'workouts')).toEqual({ kind: 'workouts', value: 12, reached: { tier: 10, date: days[9] }, earned: [{ tier: 1, date: days[0] }, { tier: 10, date: days[9] }], next: 30 })
    // 12/7 주가 마지막 → 오늘(12/9)까지 6주 이어짐, 4주 연속은 넷째 주 첫 운동(11/23)에 받았다
    expect(list.find((a) => a.kind === 'streak')).toEqual({ kind: 'streak', value: 6, reached: { tier: 4, date: '2026-11-23' }, earned: [{ tier: 2, date: '2026-11-09' }, { tier: 4, date: '2026-11-23' }], next: 8 })
    // 인클라인(카탈로그 주 부위 가슴) 4세트 × 12 = 48세트 → 아직 100세트 전
    expect(list.find((a) => a.muscle === '가슴')).toMatchObject({ value: 48, reached: null, next: 100 })
  })

  it('주 연속: 끊겨도 한 번 받은 단계는 남고, 지금 값은 지금 이어지는 주다', () => {
    const weeks = ['2026-10-05', '2026-10-12', '2026-10-19', '2026-10-26', '2026-12-07'].map((d) => incline(d))
    expect(achievements(weeks, CATALOG, '2026-12-09', never, NO_DIET).find((a) => a.kind === 'streak'))
      .toEqual({ kind: 'streak', value: 1, reached: { tier: 4, date: '2026-10-26' }, earned: [{ tier: 2, date: '2026-10-12' }, { tier: 4, date: '2026-10-26' }], next: 8 })
  })

  it('새 기록은 완료 보고처럼 종목당 하나만 세고, 첫 기록은 세지 않는다', () => {
    const list = achievements([incline('2026-12-01', 40), incline('2026-12-03', 42.5), incline('2026-12-05', 42.5)], CATALOG, '2026-12-09', never, NO_DIET)
    expect(list.find((a) => a.kind === 'prs')).toEqual({ kind: 'prs', value: 1, reached: { tier: 1, date: '2026-12-03' }, earned: [{ tier: 1, date: '2026-12-03' }], next: 10 })
  })

  it('부위 누적 세트는 카탈로그 주 부위로 세서 루틴을 지워도 남고, 많은 순으로', () => {
    const day = (date: string) => completedSession({ dayId: 'd1', date, onlyExercises: ['incline-chest-press', 'rear-delt-fly'] })
    // 지운 루틴의 기록도 센다 — 받은 업적이 사라지면 안 된다
    const sessions = Array.from({ length: 25 }, (_, i) => ({ ...day(addDays('2026-10-01', i * 2)), routineId: 'deleted' }))
    const muscles = achievements(sessions, CATALOG, '2026-12-09', never, NO_DIET).filter((a) => a.kind === 'muscle')
    // 인클라인 4세트 × 25 = 100(가슴) → 25번째 날에 100세트, 리어 델트 2세트 × 25 = 50
    expect(muscles.map((a) => [a.muscle, a.value])).toEqual([['가슴', 100], ['후면어깨', 50]])
    expect(muscles[0].reached).toEqual({ tier: 100, date: addDays('2026-10-01', 48) })
    expect(achievementLabel(muscles[0], 500)).toBe('가슴 500세트')
  })

  // DS11: 새 종류 다섯(꾸준한 주·다시 시작·누적 무게·유산소·식단)이 같은 모양으로 더해졌다 — 부위는 기록이 있어야 생긴다
  it('기록이 없으면 다 0이고 첫 단계가 다음이다', () => {
    expect(achievements([], CATALOG, '2026-12-09', never, NO_DIET)).toEqual([
      { kind: 'workouts', value: 0, reached: null, earned: [], next: 1 },
      { kind: 'streak', value: 0, reached: null, earned: [], next: 2 },
      { kind: 'steadyWeeks', value: 0, reached: null, earned: [], next: 1 },
      { kind: 'comeback', value: 0, reached: null, earned: [], next: 1 },
      { kind: 'prs', value: 0, reached: null, earned: [], next: 1 },
      { kind: 'volume', value: 0, reached: null, earned: [], next: 1000 },
      { kind: 'cardio', value: 0, reached: null, earned: [], next: 60 },
      { kind: 'diet', value: 0, reached: null, earned: [], next: 1 },
    ])
  })
})

/** 인클라인 한 줄을 서로 다른 기록 키 여럿으로 — 한 운동에 새 기록 여러 개 */
const wide = (date: string, weight: number, keys: number[]): Session => {
  const s = incline(date, weight)
  return { ...s, entries: keys.map((k) => ({ ...s.entries[0], recordKey: makeRecordKey('incline-chest-press', `x${k}`) })) }
}
/** 같은 날(주 연속이 늘지 않게) 시작 시각만 다른 인클라인 n세트 */
const chest = (i: number, sets: number): Session => {
  const s = completedSession({ dayId: 'd1', date: '2026-12-01', startedAt: `2026-12-01T10:${String(i).padStart(2, '0')}:00.000Z`, onlyExercises: ['incline-chest-press'] })
  return { ...s, entries: [{ ...s.entries[0], sets: Array.from({ length: sets }, () => s.entries[0].sets[0]) }] }
}
const find = (list: ReturnType<typeof achievements>, kind: string) => list.find((a) => a.kind === kind)!

describe('메달 (v2.8 GR4)', () => {
  it('earned: 서로 다른 날 10번 마치면 운동 횟수 earned는 [1 첫날, 10 열째 날]이고 reached는 마지막 원소다', () => {
    const days = Array.from({ length: 10 }, (_, i) => addDays('2026-11-02', i))
    const a = find(achievements(days.map((d) => incline(d)), CATALOG, '2026-12-09', never, NO_DIET), 'workouts')
    expect(a.earned).toEqual([{ tier: 1, date: days[0] }, { tier: 10, date: days[9] }])
    expect(a.reached).toEqual({ tier: 10, date: days[9] })
  })

  it('earned: 한 운동으로 새 기록이 0→12개가 되면 1·10 단계 모두 그날이다', () => {
    const keys = Array.from({ length: 12 }, (_, k) => k)
    const a = find(achievements([wide('2026-12-01', 40, keys), wide('2026-12-03', 42.5, keys)], CATALOG, '2026-12-09', never, NO_DIET), 'prs')
    expect(a.value).toBe(12)
    expect(a.earned).toEqual([{ tier: 1, date: '2026-12-03' }, { tier: 10, date: '2026-12-03' }])
  })

  it('earned: 주 연속이 4주까지 갔다 끊기고 다시 2주가 되어도 처음 넘은 날 그대로다', () => {
    const weeks = ['2026-10-05', '2026-10-12', '2026-10-19', '2026-10-26', '2026-11-30', '2026-12-07'].map((d) => incline(d))
    const a = find(achievements(weeks, CATALOG, '2026-12-09', never, NO_DIET), 'streak')
    expect(a.value).toBe(2)
    expect(a.earned).toEqual([{ tier: 2, date: '2026-10-12' }, { tier: 4, date: '2026-10-26' }])
  })

  it('achievementLabel prs는 "누적 새 기록 n개" — 완료 보고의 "새 기록 n개를 세웠어요"(이번 운동)와 구분', () => {
    expect(achievementLabel({ kind: 'prs' }, 10)).toBe('누적 새 기록 10개')
  })

  it('medalMetal: 단계 위치로 동·은·금, 목록 밖 단계는 던진다', () => {
    expect([1, 50, 1000].map((t) => medalMetal('workouts', t))).toEqual(['bronze', 'silver', 'gold'])
    expect([4, 8, 26].map((t) => medalMetal('streak', t))).toEqual(['bronze', 'silver', 'gold'])
    expect([100, 500, 1000].map((t) => medalMetal('muscle', t))).toEqual(['bronze', 'silver', 'gold'])
    expect([30, 200, 300].map((t) => medalMetal('prs', t))).toEqual(['bronze', 'silver', 'gold'])
    expect(() => medalMetal('workouts', 7)).toThrow()
  })

  it('newlyEarned: 이번 운동으로 가슴이 98→103세트면 가슴 100세트 하나(보조 부위는 세지 않는다)', () => {
    const before = [...Array.from({ length: 24 }, (_, i) => chest(i, 4)), chest(24, 2)]
    const today = chest(25, 5)
    const all = [...before, today]
    expect(find(achievements(before, CATALOG, '2026-12-09', never, NO_DIET).filter((a) => a.muscle === '가슴'), 'muscle').value).toBe(98)
    expect(newlyEarned(all, today, CATALOG, '2026-12-01', never)).toEqual([{ kind: 'muscle', muscle: '가슴', tier: 100 }])
  })

  it('newlyEarned: 이 운동에서 처음 한 부위가 한 번에 100세트를 넘으면(뺀 계산에 그 부위가 없음) 그 부위 100세트', () => {
    const past = incline('2026-11-30')
    const today = { ...chest(0, 100), date: '2026-12-01' }
    const back = { ...today, entries: today.entries.map((e) => ({ ...e, recordKey: makeRecordKey('lat-pulldown', 'd1') })) }
    // DS11 새 종류도 같은 규칙으로 따라 나온다(같은 주 둘째 운동 → 꾸준한 주 1, 한 번에 100세트라 누적 1톤) — 부위 메달은 광배 100세트 하나
    expect(newlyEarned([past, back], back, CATALOG, '2026-12-01', never).filter((m) => m.kind === 'muscle')).toEqual([{ kind: 'muscle', muscle: '광배', tier: 100 }])
  })

  it('newlyEarned: 3주 연속이던 사람이 이번 주 첫 운동을 마치면 4주 연속, 같은 주 두 번째 운동은 주 연속이 없고 꾸준한 주 1(DS11)', () => {
    const past = ['2026-11-16', '2026-11-23', '2026-11-30'].map((d) => incline(d))
    const first = incline('2026-12-07')
    const second = incline('2026-12-09')
    expect(newlyEarned([...past, first], first, CATALOG, '2026-12-07', never)).toEqual([{ kind: 'streak', tier: 4 }])
    expect(newlyEarned([...past, first, second], second, CATALOG, '2026-12-09', never)).toEqual([{ kind: 'steadyWeeks', tier: 1 }])
  })

  it('newlyEarned: 이 운동의 새 기록으로 누적 9→10개면 새 기록 10개', () => {
    const keys = Array.from({ length: 10 }, (_, k) => k)
    const sessions = [wide('2026-12-07', 40, keys), wide('2026-12-08', 42.5, keys.slice(0, 9)), wide('2026-12-09', 42.5, [9])]
    expect(newlyEarned(sessions, sessions[2], CATALOG, '2026-12-09', never)).toEqual([{ kind: 'prs', tier: 10 }])
  })

  it('newlyEarned: 운동 횟수는 넣지 않는다(10번째 운동이어도) — 그 답은 isMilestone(workoutOrdinal) 하나', () => {
    const sessions = Array.from({ length: 10 }, (_, i) => incline(addDays('2026-11-02', i)))
    expect(newlyEarned(sessions, sessions[9], CATALOG, '2026-11-11', never).some((m) => m.kind === 'workouts')).toBe(false)
  })
})

// ─── PLAN v2.9 DS11 새 메달 종류 ───
/** 끝낸 세트 [무게, 횟수] 목록으로 만든 근력 운동 하나 */
const lift = (date: string, sets: [number, number][], key = makeRecordKey('incline-chest-press', 'd1'), startedAt?: string): Session => {
  const s = completedSession({ dayId: 'd1', date, startedAt, onlyExercises: ['incline-chest-press'] })
  return { ...s, entries: [{ ...s.entries[0], recordKey: key, sets: sets.map(([weight, reps]) => ({ weight, reps, done: true })) }] }
}
/** 유산소만 한 운동(끝낸 근력 세트 없음). done=false면 건너뛴 줄 */
const run = (date: string, minutes: number, done = true): Session => {
  const s = completedSession({ dayId: 'd1', date, onlyExercises: ['incline-chest-press'] })
  return { ...s, entries: [{ ...s.entries[0], recordKey: makeRecordKey('cardio-running', 'd1'), sets: [], cardio: { type: '러닝', minutes, done } }] }
}
const PLAN = DIET_PLANS[0]
const SLOT = PLAN.slots[0]
const eaten = (date: string): DietDay => ({ date, planId: PLAN.id, isTrainingDay: true, slots: {}, log: [{ id: date, time: '12:00', name: '밥', qty: '', count: 1, kcal: 300 }] })
const slotOnly = (date: string): DietDay => ({ date, planId: PLAN.id, isTrainingDay: true, slots: { [SLOT.id]: { checkedItemIds: [SLOT.items[0].id] } } })
const blank = (date: string): DietDay => ({ date, planId: PLAN.id, isTrainingDay: true, slots: {} })

describe('새 메달 종류 (PLAN v2.9 DS11)', () => {
  it('volume: 600kg + 500kg 두 운동 → 둘째 날 누적 1톤, 어시스트 종목은 세지 않는다', () => {
    const assisted = makeRecordKey('assisted-pullup', 'd1')
    const sessions = [lift('2026-12-01', [[60, 10]]), lift('2026-12-02', [[50, 10]]), lift('2026-12-03', [[300, 10]], assisted)]
    const a = find(achievements(sessions, CATALOG, '2026-12-09', (key) => key === assisted, NO_DIET), 'volume')
    expect(a.value).toBe(1100)
    expect(a.earned).toEqual([{ tier: 1000, date: '2026-12-02' }])
    expect(tierText('volume', a.value)).toBe('1.1톤')
  })

  it('steadyWeeks: 한 주에 두 번 → 그 둘째 날 1, 같은 날 두 번도 2번이다', () => {
    const a = find(achievements([incline('2026-12-01'), incline('2026-12-03')], CATALOG, '2026-12-09', never, NO_DIET), 'steadyWeeks')
    expect(a.earned).toEqual([{ tier: 1, date: '2026-12-03' }])
    const sameDay = [lift('2026-12-01', [[40, 10]], undefined, '2026-12-01T08:00:00.000Z'), lift('2026-12-01', [[40, 10]], undefined, '2026-12-01T19:00:00.000Z')]
    expect(find(achievements(sameDay, CATALOG, '2026-12-09', never, NO_DIET), 'steadyWeeks').value).toBe(1)
    // 한 주에 세 번이어도 그 주 하나
    expect(find(achievements([incline('2026-12-01'), incline('2026-12-02'), incline('2026-12-03')], CATALOG, '2026-12-09', never, NO_DIET), 'steadyWeeks').value).toBe(1)
  })

  it('steadyWeeks: 다른 주에 한 번씩 두 번 → 0', () => {
    expect(find(achievements([incline('2026-11-30'), incline('2026-12-07')], CATALOG, '2026-12-09', never, NO_DIET), 'steadyWeeks').value).toBe(0)
  })

  it('comeback: 근력 14일 공백 뒤 → 1, 13일 → 0, 첫 근력 운동 → 0', () => {
    const value = (sessions: Session[]) => find(achievements(sessions, CATALOG, '2026-12-31', never, NO_DIET), 'comeback')
    expect(value([incline('2026-12-01')]).value).toBe(0)
    expect(value([incline('2026-12-01'), incline('2026-12-14')]).value).toBe(0)
    expect(value([incline('2026-12-01'), incline('2026-12-15')]).earned).toEqual([{ tier: 1, date: '2026-12-15' }])
  })

  it('comeback: 공백 뒤 같은 날 두 번째 근력 운동은 세지 않는다(같은 날 앞 세션과 공백 0 — 앱도 그때는 복귀가 아니다)', () => {
    const first = lift('2026-12-15', [[40, 10]], undefined, '2026-12-15T08:00:00.000Z')
    const second = lift('2026-12-15', [[40, 10]], undefined, '2026-12-15T19:00:00.000Z')
    const sessions = [incline('2026-12-01'), second, first]
    expect(find(achievements(sessions, CATALOG, '2026-12-31', never, NO_DIET), 'comeback').value).toBe(1)
    expect(suggestNextDay({ sessions: [incline('2026-12-01'), first], routine: ROUTINE, today: '2026-12-15' }).gapDays).toBe(0)
  })

  it('comeback: 나중에 적은 지난 기록(시작 시각이 더 늦다)도 날짜로 앞뒤를 본다 — 받은 날이 그 기록 날짜다', () => {
    // 11-20 기록을 11-25 운동 뒤에 적었다: 11-20은 11-01과 19일 공백(복귀), 11-25는 11-20과 5일
    const sessions = [lift('2026-11-01', [[40, 10]]), lift('2026-11-25', [[40, 10]]), lift('2026-11-20', [[40, 10]], undefined, '2026-11-26T09:00:00.000Z')]
    expect(find(achievements(sessions, CATALOG, '2026-12-31', never, NO_DIET), 'comeback').earned).toEqual([{ tier: 1, date: '2026-11-20' }])
  })

  it('comeback: 유산소만 3주 한 뒤 근력 → 1이고, 같은 기록으로 그날 부른 suggestNextDay·nextWeeklyDay의 gapDays ≥ 14(복귀)', () => {
    const before = [incline('2026-11-02'), run('2026-11-09', 30), run('2026-11-16', 30), run('2026-11-23', 30)]
    const back = incline('2026-11-24')
    expect(find(achievements([...before, back], CATALOG, '2026-12-31', never, NO_DIET), 'comeback').earned).toEqual([{ tier: 1, date: '2026-11-24' }])
    expect(suggestNextDay({ sessions: before, routine: ROUTINE, today: back.date })).toMatchObject({ rule: 'returnGap', gapDays: 22 })
    expect(nextWeeklyDay({ sessions: before, routine: ROUTINE, today: back.date }).gapDays).toBeGreaterThanOrEqual(RETURN_GAP_DAYS)
  })

  it('comeback: 3주 쉬고 유산소만 → 0(유산소는 공백을 끊지도 세지도 않는다) — 다음 날 근력이 복귀 1이고 앱도 그날 복귀다', () => {
    const before = [incline('2026-11-02'), run('2026-11-23', 40)]
    expect(find(achievements(before, CATALOG, '2026-12-31', never, NO_DIET), 'comeback').value).toBe(0)
    expect(find(achievements([...before, incline('2026-11-24')], CATALOG, '2026-12-31', never, NO_DIET), 'comeback').value).toBe(1)
    expect(suggestNextDay({ sessions: before, routine: ROUTINE, today: '2026-11-24' }).gapDays).toBe(22)
  })

  it('cardio: 30분씩 두 번 → 둘째 날 1시간, 건너뛴 유산소 줄은 세지 않는다', () => {
    const a = find(achievements([run('2026-12-01', 30), run('2026-12-02', 45, false), run('2026-12-03', 30)], CATALOG, '2026-12-09', never, NO_DIET), 'cardio')
    expect(a.value).toBe(60)
    expect(a.earned).toEqual([{ tier: 60, date: '2026-12-03' }])
    expect(achievementLabel(a, 600)).toBe('유산소 10시간')
  })

  it('diet: 식단 일수 = dietDayRecorded가 참인 날 — 끼니 슬롯만 기록한 날도 세고, 키만 있고 log·slots가 빈 날은 세지 않는다', () => {
    const days = [eaten('2026-12-01'), slotOnly('2026-12-02'), blank('2026-12-03')]
    const a = find(achievements([], CATALOG, '2026-12-09', never, { plans: DIET_PLANS, days }), 'diet')
    expect(a.value).toBe(days.filter((d) => dietDayRecorded(d, DIET_PLANS)).length)
    expect(a.value).toBe(2)
    expect(a.earned).toEqual([{ tier: 1, date: '2026-12-01' }])
  })

  it('diet: 그날의 식단표로 판정한다 — 둘째 식단표의 끼니만 기록한 날도 센다', () => {
    // 첫 식단표에 없는 끼니(운동 전 'pre' 같은)만 기록한 날 — 식단표를 잘못 고르면 기록이 안 보인다
    const own = (id: string) => !PLAN.slots.some((s) => s.id === id)
    const other = DIET_PLANS.find((p) => p.slots.some((slot) => own(slot.id)))!
    const slot = other.slots.find((x) => own(x.id))!
    const day: DietDay = { date: '2026-12-01', planId: other.id, isTrainingDay: true, slots: { [slot.id]: { checkedItemIds: [slot.items[0].id] } } }
    expect(dietDayRecorded(day, DIET_PLANS)).toBe(true)
    expect(find(achievements([], CATALOG, '2026-12-09', never, { plans: DIET_PLANS, days: [day] }), 'diet').value).toBe(1)
  })

  it('diet: 7일 기록 → 일곱째 날 "식단 일주일"', () => {
    const days = Array.from({ length: 7 }, (_, i) => eaten(addDays('2026-12-01', i))).reverse()
    const a = find(achievements([], CATALOG, '2026-12-09', never, { plans: DIET_PLANS, days }), 'diet')
    expect(a.reached).toEqual({ tier: 7, date: '2026-12-07' })
    expect(medalName('diet', a.reached!.tier)).toBe('식단 일주일')
  })

  it('newlyEarned는 세션 종류의 새 메달을 돌려주고 식단은 돌려주지 않는다(식단은 저장 토스트)', () => {
    const sessions = [incline('2026-12-01'), incline('2026-12-03')]
    // 픽스처 인클라인은 40kg × 6회 × 4세트 = 960kg — 둘째 운동에서 누적 1톤도 넘는다
    expect(newlyEarned(sessions, sessions[1], CATALOG, '2026-12-03', never)).toEqual([{ kind: 'steadyWeeks', tier: 1 }, { kind: 'volume', tier: 1000 }])
    expect(newlyEarned(sessions, sessions[1], CATALOG, '2026-12-03', never).some((m) => m.kind === 'diet')).toBe(false)
  })

  it('newDietTier: 그날 기록 없음 → 있음으로 바뀌어 단계를 넘을 때만, 이미 기록한 날을 고치면 null', () => {
    const six = Array.from({ length: 6 }, (_, i) => eaten(addDays('2026-12-01', i)))
    const tier = (before: DietDay[], saved: DietDay) => newDietTier({ plans: DIET_PLANS, days: before },
      { plans: DIET_PLANS, days: [...before.filter((d) => d.date !== saved.date), saved] })
    expect(tier(six, eaten('2026-12-07'))).toBe(7)
    expect(tier([...six, blank('2026-12-07')], slotOnly('2026-12-07'))).toBe(7)
    expect(tier([...six, eaten('2026-12-07')], eaten('2026-12-07'))).toBeNull()
    // 기록이 있던 여섯째 날을 고쳐도 일곱째가 되지 않는다(이미 센 날)
    expect(tier(six, eaten('2026-12-06'))).toBeNull()
    expect(tier(six, blank('2026-12-07'))).toBeNull()
    expect(tier(six.slice(1), eaten('2026-12-07'))).toBeNull()
    expect(tier([], eaten('2026-12-07'))).toBe(1)
    // 기록 없는 다른 날은 세지 않는다
    expect(tier([...six, blank('2026-11-30')], eaten('2026-12-07'))).toBe(7)
  })

  it('새 종류는 날짜 순 — 나중에 적은 지난 운동도 그 날짜 자리에서 더한다(1톤을 넘긴 날이 시작 시각 순과 다르다)', () => {
    // 12-01 900kg, 12-10 200kg, 그 뒤에 12-05 200kg를 적었다 → 날짜 순 900 → 1,100(12-05). 시작 시각 순이면 900 → 1,100(12-10)
    const sessions = [lift('2026-12-01', [[90, 10]]), lift('2026-12-10', [[20, 10]]), lift('2026-12-05', [[20, 10]], undefined, '2026-12-11T09:00:00.000Z')]
    expect(find(achievements(sessions, CATALOG, '2026-12-31', never, NO_DIET), 'volume').earned).toEqual([{ tier: 1000, date: '2026-12-05' }])
  })

  it('이름(사람 결정 14): 조건 표 그대로, 이름이 없는 단계는 조건 글자', () => {
    // 이름 있는 종류는 단계 전부를 PLAN DS11 설계 C·B 표와 맞춘다
    expect(achievementTiers('workouts').map((t) => medalName('workouts', t)))
      .toEqual(['첫 출석', '열 번 출석', '운동이 일상', '반백 번', '백 번 출석', '이백 번 출석', '삼백 번 출석', '오백 번 출석', '천 번 출석'])
    expect(achievementTiers('streak').map((t) => medalName('streak', t))).toEqual(['불씨', '불이 붙었어요', '두 달째 활활', '한 계절 내내', '반년 내내', '일 년 내내'])
    expect(achievementTiers('diet').map((t) => medalName('diet', t))).toEqual(['식단 첫 기록', '식단 일주일', '식단 한 달', '식단 백 일', '식단 일 년'])
    expect(achievementLabel({ kind: 'streak' }, 4)).toBe('4주 연속')
    expect([1, 3, 5].map((t) => medalName('comeback', t))).toEqual(['다시 시작', '또 돌아왔어요', '오뚝이'])
    expect([1, 10].map((t) => medalName('prs', t))).toEqual(['한계 돌파', '누적 새 기록 10개'])
    expect([100, 500, 1000].map((t) => medalName('muscle', t, '가슴'))).toEqual(['가슴 입문', '가슴 단골', '가슴 장인'])
    expect([medalName('volume', 10_000), medalName('steadyWeeks', 4), medalName('cardio', 6_000)]).toEqual(['누적 10톤', '꾸준한 주 4번', '유산소 100시간'])
    expect(achievementLabel({ kind: 'workouts' }, 30)).toBe('운동 30번')
    expect([achievementLabel({ kind: 'comeback' }, 3), achievementLabel({ kind: 'diet' }, 7), achievementLabel({ kind: 'steadyWeeks' }, 12)])
      .toEqual(['다시 시작 3번', '식단 기록 7일', '꾸준한 주 12번'])
  })

  it('tierText: 지금 값은 내리고 남은 양은 올린다 — 남았는데 "0톤"이 되지 않는다', () => {
    expect(tierText('volume', 1_999)).toBe('1.9톤')
    expect(tierText('volume', 50, true)).toBe('0.1톤')
    expect(tierText('volume', 700, true)).toBe('0.7톤')
    expect(tierText('cardio', 90)).toBe('1.5시간')
    expect(tierText('workouts', 1000)).toBe('1,000번')
    expect([tierNumber('volume', 1_999), tierNumber('cardio', 18_000)]).toEqual(['1.9', '300'])
  })

  it('MEDAL_GROUP·단계·이름이 모든 종류의 모든 단계를 덮고, 묶음은 꾸준함·힘·몸·식단', () => {
    const kinds = Object.keys(MEDAL_GROUP) as (keyof typeof MEDAL_GROUP)[]
    expect(kinds).toHaveLength(9)
    expect(new Set(Object.values(MEDAL_GROUP))).toEqual(new Set(['steady', 'strength', 'body', 'diet']))
    for (const kind of kinds) for (const tier of achievementTiers(kind)) expect(medalName(kind, tier, '가슴')).not.toMatch(/undefined/)
  })
})
