import { describe, expect, it } from 'vitest'
import { makeBackup, parseBackup, SCHEMA_VERSION, type BackupTables } from './backup'
import { expectedExposures, keyARecordKeys } from './dashboard'
import { homeCardState, pickedIdFor } from './dayChoice'
import { findDayForRecord, routineExerciseOfEntry, weeklyVolume } from './derive'
import { exportMarkdown } from './exportMarkdown'
import { buildSession } from './sessionFactory'
import { BUNDLED_DIET_PLANS, BUNDLED_EXERCISES } from './seed'
import { strengthRecordKeys } from './analysis'
import { allRecordKeys } from './history'
import { appendWeekCopy, finalizeRoutine, nextDayId, resolveMuscleTargets, takenDayIds, toDraft, usedKeys } from './routineEdit'
import { nextWeeklyDay, RETURN_GAP_DAYS, returnStepFor, suggestNextDay } from './suggestNextDay'
import { isSyncedKey } from './syncPlan'
import { makeRecordKey } from './types'
import type { RoutineTemplate, Session } from './types'
import { validateRoutine } from './validateRoutine'
import { addDayToWeek, dayTitle, dropLastWeek, firstDayOfWeek, isWeeklyRoutine, rirInputProblem, weekNumbers } from './weekly'
import { BENCH, CRUNCH, CURL, LATERAL, LEG_PRESS, ROW, weeklyLines, weeklyRoutine } from './weeklyFixtures'
import { sess } from './v26Fixtures'
import { ROUTINE } from './testFixtures'

const r = weeklyRoutine()
const day = (week: number, slot: number) => r.days.find((d) => d.week === week && d.name === `Day ${slot}`)!
const done = (week: number, slot: number, date: string, o: Partial<Parameters<typeof sess>[3]> = {}, routine = r): Session =>
  sess(routine, routine.days.find((d) => d.week === week && d.name === `Day ${slot}`)!, date, { id: `${week}-${slot}-${date}`, ...o })
const next = (sessions: Session[], today: string, routine = r) => nextWeeklyDay({ sessions, routine, today })

describe('WK1 주차형 데이터: 같은 자리는 같은 기록 라인', () => {
  it('판별은 week 하나로 한다 — 주차형 7주 × 3일에서 2주차부터는 recordDayId가 1주차 Day id다', () => {
    expect(isWeeklyRoutine(r)).toBe(true)
    expect(isWeeklyRoutine({ ...r, days: r.days.map((d) => ({ ...d, week: undefined })) })).toBe(false)
    expect(weekNumbers(r)).toEqual([1, 2, 3])
    expect(day(1, 1).recordDayId).toBeUndefined()
    expect(day(3, 1).recordDayId).toBe(day(1, 1).id)
    expect(dayTitle(day(3, 2))).toBe('3주차 · Day 2')
    expect(dayTitle({ ...day(3, 2), week: undefined })).toBe('Day 2')
    expect(firstDayOfWeek(r, 2)?.id).toBe(day(2, 1).id)
    expect(validateRoutine(r, BUNDLED_EXERCISES)).toEqual([])
  })
})

describe('WK1 계획을 읽는 함수는 세션의 Day를 본다', () => {
  const w3 = done(3, 1, '2026-11-02')
  const bench = w3.entries[0]
  it('W3D1 세션의 벤치 entry에 sessionDayId를 넘기면 W3D1 줄(목표 9회)이 나온다', () => {
    expect(bench.recordKey).toBe(makeRecordKey(BENCH, day(1, 1).id))
    expect(routineExerciseOfEntry(r, bench, w3.dayId)).toMatchObject({ repMin: 9, repMax: 9, targetRir: { min: 1, max: 1 } })
  })
  it('안 넘기면 대표(W1D1) 줄(6회)이 나온다', () => {
    expect(routineExerciseOfEntry(r, bench)).toMatchObject({ repMax: 6, targetRir: { min: 3, max: 3 } })
  })
  it('W2부터 생긴 종목의 entry가 sessionDayId 없이도 찾아지고 부위 볼륨에 들어간다', () => {
    const crunch = w3.entries.find((e) => e.recordKey.startsWith(CRUNCH))!
    expect(routineExerciseOfEntry(r, crunch)?.group).toBe('core')
    expect(weeklyVolume([w3], r, '2026-11-02').sets['코어']).toBe(2)
  })
  it('다른 자리(W1D2)에서 얹은 종목과 주차형 대체 종목도 부위 볼륨에 들어간다', () => {
    const extra = done(3, 1, '2026-11-02', { extraFrom: day(3, 2) })
    expect(extra.entries.at(-1)!.recordKey).toBe(makeRecordKey(LEG_PRESS, day(1, 2).id))
    expect(weeklyVolume([extra], r, '2026-11-02').sets['대퇴사두']).toBe(1)
    // 대체: 원 종목(W3D1 벤치)의 계획을 따른다
    const sub = done(3, 1, '2026-11-02', { sub: true })
    expect(routineExerciseOfEntry(r, sub.entries[0], sub.dayId)).toMatchObject({ repMax: 9, muscle: '가슴' })
    expect(weeklyVolume([sub], r, '2026-11-02').sets['가슴']).toBe(3)
    // 다른 자리에서 W2에야 생긴 종목을 얹어도 찾아진다(3단계)
    const w3d2 = done(3, 2, '2026-11-03')
    const crunchHere = { ...w3d2.entries[0], recordKey: makeRecordKey(CRUNCH, day(1, 1).id) }
    expect(routineExerciseOfEntry(r, crunchHere, w3d2.dayId)?.group).toBe('core')
  })
  it('빠진 주차 Day를 되짚는다 — 지운 Day의 세션도 그 주차 계획을 읽는다(retiredDays)', () => {
    const gone = { ...r, days: r.days.filter((d) => d.id !== day(3, 1).id), retiredDays: [day(3, 1)] }
    expect(routineExerciseOfEntry(gone, bench, w3.dayId)).toMatchObject({ repMax: 9 })
  })
})

describe('WK1 세션 생성: 기록 라인이 주차를 넘어 이어진다', () => {
  it('W3D1의 entry 키는 종목@대표id이고 프리필은 W2D1 세션 기록(같은 라인)을 쓴다 — 처방이 달라 무게는 WK5 e1RM 계산값이다', () => {
    const w2 = done(2, 1, '2026-10-26', { w: 50 })
    const { session } = buildSession({ routine: r, day: day(3, 1), mode: 'normal', sessions: [w2], phase: 1, today: '2026-11-02', sessionId: 'x' })
    expect(session.entries[0].recordKey).toBe(`${BENCH}@${day(1, 1).id}`)
    // WK5: W2(8~9회 × 50kg, 최고 9회 → e1RM 65) → W3(9회 RIR 1 → 10회 환산) = 48.75 → 2.5 단위 내림 47.5 (W1·W2 처방이 다르므로 기록 무게 50 그대로가 아니다)
    expect(session.entries[0].sets[0].weight).toBe(47.5)
  })
  it('증량 판정은 W3D1 줄의 repMax로 한다 — 8회 완주는 2주차(8회)에서는 증량, 3주차(9회)에서는 증량 대신 WK5 e1RM 무게', () => {
    const w2 = done(2, 1, '2026-10-26', { w: 50, full: true }) // 8회
    const again = buildSession({ routine: r, day: day(2, 1), mode: 'normal', sessions: [w2], phase: 1, today: '2026-11-02', sessionId: 'a' })
    expect(again.session.entries[0].sets[0].weight).toBe(52.5)
    const hold = buildSession({ routine: r, day: day(3, 1), mode: 'normal', sessions: [w2], phase: 1, today: '2026-11-02', sessionId: 'b' })
    // WK5: 처방이 바뀐 주차는 증량(보류) 판정 대신 e1RM(50kg × 8회 = 63.3) → 9회 RIR 1(10회 환산) 47.5
    expect(hold.session.entries[0].sets[0].weight).toBe(47.5)
  })
})

describe('WK1 순서 제안 nextWeeklyDay', () => {
  it('세션이 없으면 W1D1부터 시작한다', () => {
    const s = next([], '2026-11-02')
    expect(s).toMatchObject({ rule: 'weeklyOrder', reason: '1주차 · Day 1부터 시작해요', gapDays: null })
    expect(s.day.id).toBe(day(1, 1).id)
  })
  it('마지막이 W1D3면 W2D1, 마지막이 W3D2면 W3D3다', () => {
    expect(next([done(1, 3, '2026-10-20')], '2026-10-21').day.id).toBe(day(2, 1).id)
    expect(next([done(3, 2, '2026-10-20')], '2026-10-21')).toMatchObject({ reason: '3주차 · Day 2 다음 차례예요' })
    expect(next([done(3, 2, '2026-10-20')], '2026-10-21').day.id).toBe(day(3, 3).id)
  })
  it('다른 루틴 세션과 진행 중 세션은 무시한다', () => {
    const other = { ...done(1, 1, '2026-10-20'), routineId: 'other' }
    const open = { ...done(1, 1, '2026-10-20'), endedAt: undefined }
    expect(next([other, open], '2026-10-21').day.id).toBe(day(1, 1).id)
  })
  it('유산소만 있는 Day를 유산소 완료로 마치면 넘어가고, 디로드 세션도 넘어간다', () => {
    const cardioDay = { ...day(1, 1), exercises: [{ ...day(1, 1).exercises[0], cardio: { type: '걷기', minutes: 20 } }] }
    const rc = { ...r, days: r.days.map((d) => (d.id === cardioDay.id ? cardioDay : d)) }
    const base = done(1, 1, '2026-10-20', {}, rc)
    const cardioOnly: Session = { ...base, entries: [{ recordKey: 'x@y', plannedOrder: 1, performedOrder: null, sets: [], compensation: '없음', skipped: false, cardio: { type: '걷기', minutes: 20, done: true } }] }
    expect(next([cardioOnly], '2026-10-21', rc).day.id).toBe(day(1, 2).id)
    expect(next([done(1, 1, '2026-10-20', { mode: 'deload' })], '2026-10-21').day.id).toBe(day(1, 2).id)
  })
  it('마지막 세션의 Day를 지우면 그 앞 세션 기준이다', () => {
    const history = [done(1, 1, '2026-10-19'), done(1, 2, '2026-10-20')]
    const without = { ...r, days: r.days.filter((d) => d.id !== day(1, 2).id) }
    expect(next(history, '2026-10-21', without).day.id).toBe(day(1, 3).id)
  })
  it('suggestNextDay는 주차형이면 순서 제안으로 간다(하체 가드·볼륨 예산을 쓰지 않는다)', () => {
    const s = suggestNextDay({ sessions: [done(1, 1, '2026-10-19')], routine: r, today: '2026-10-20', now: new Date('2026-10-20T12:00:00Z') })
    expect(s.rule).toBe('weeklyOrder')
    expect(s.day.id).toBe(day(1, 2).id)
  })
})

describe('WK1 공백(사람 결정 1): 14일 넘게 쉬면 그 주차 Day 1부터 복귀 조정', () => {
  it('마지막 W3D2 + 20일이면 W3D1 + returnStepFor + 공백 문구', () => {
    const s = next([done(3, 2, '2026-10-01')], '2026-10-21')
    expect(s.day.id).toBe(day(3, 1).id)
    expect(s.returnStep).toEqual(returnStepFor(r, 20))
    expect(s.returnStep).toBeDefined()
    expect(s.reason).toBe('20일 공백 — 3주차 · Day 1부터 가볍게 다시 해요')
  })
  it('마지막이 W2의 끝 Day + 20일이면 W3D1이다', () => {
    expect(next([done(2, 3, '2026-10-01')], '2026-10-21').day.id).toBe(day(3, 1).id)
  })
  it(`${RETURN_GAP_DAYS - 1}일이면 공백 규칙이 없다 · ${RETURN_GAP_DAYS}일부터 건다`, () => {
    const s = next([done(3, 2, '2026-10-08')], '2026-10-21')
    expect(s.returnStep).toBeUndefined()
    expect(s.day.id).toBe(day(3, 3).id)
    expect(next([done(3, 2, '2026-10-07')], '2026-10-21').returnStep).toBeDefined()
  })
})

describe('WK1 프로그램 완료와 다시 시작(사람 결정 2)', () => {
  const last = done(3, 3, '2026-10-01')
  it('마지막이 끝 Day면 programDone이다 — day는 days[0]이고 30일 공백이어도 returnStep이 없다', () => {
    const s = next([last], '2026-10-31')
    expect(s).toMatchObject({ programDone: true, rule: 'weeklyOrder', reason: '프로그램을 끝까지 마쳤어요', gapDays: 30 })
    expect(s.day.id).toBe(day(1, 1).id)
    expect(s.returnStep).toBeUndefined()
  })
  it('restartedAt이 그 세션 뒤면 W1D1이고 이유는 "1주차 · Day 1부터 시작해요"다', () => {
    const s = next([last], '2026-10-02', { ...r, restartedAt: '2026-10-02T00:00:00.000Z' })
    expect(s.programDone).toBeUndefined()
    expect(s.day.id).toBe(day(1, 1).id)
    expect(s.reason).toBe('1주차 · Day 1부터 시작해요')
  })
  it('다시 시작 뒤에 20일 공백이면 W1D1 + returnStep이다', () => {
    const s = next([last], '2026-10-21', { ...r, restartedAt: '2026-10-02T00:00:00.000Z' })
    expect(s.day.id).toBe(day(1, 1).id)
    expect(s.returnStep).toBeDefined()
  })
  it('다시 시작 뒤 W1D1을 마치면 W1D2다 — restartedAt을 지워도 W1D2이고, restartedAt보다 먼저 시작한 세션은 세지 않는다', () => {
    const restarted = { ...r, restartedAt: '2026-10-02T00:00:00.000Z' }
    const again = done(1, 1, '2026-10-03')
    expect(next([last, again], '2026-10-04', restarted).day.id).toBe(day(1, 2).id)
    const cleared = { ...restarted, restartedAt: undefined }
    expect(next([last, again], '2026-10-04', cleared).day.id).toBe(day(1, 2).id)
    expect(next([again], '2026-10-04', { ...r, restartedAt: '2026-10-03T23:00:00.000Z' }).day.id).toBe(day(1, 1).id)
  })
  it('값이 이상한 restartedAt은 없는 것으로 본다', () => {
    expect(next([last], '2026-10-31', { ...r, restartedAt: 'not-a-date' }).programDone).toBe(true)
  })
})

describe('WK1 homeCardState: 완료 카드', () => {
  const args = { routine: r, suggested: day(1, 1), suggestionReason: '프로그램을 끝까지 마쳤어요', pickedDayId: null, openDayId: null }
  it('제안이 완료이고 고른 Day·열린 세션이 없을 때만 programDone·cta 다시 시작이다', () => {
    expect(homeCardState({ ...args, programDone: true })).toMatchObject({ programDone: true, cta: '다시 시작', resuming: false })
    expect(homeCardState(args).programDone).toBeUndefined()
  })
  it('Day를 고르면 그 Day 카드다', () => {
    const card = homeCardState({ ...args, programDone: true, pickedDayId: day(2, 2).id })
    expect(card.programDone).toBeUndefined()
    expect(card.day.id).toBe(day(2, 2).id)
    expect(card.cta).toBe('2주차 · Day 2 시작')
  })
  it('열린 세션이 있으면 이어서 하기가 이긴다', () => {
    expect(homeCardState({ ...args, programDone: true, openDayId: day(1, 1).id })).toMatchObject({ resuming: true, cta: '이어서 하기' })
  })
})

describe('WK1 루틴 저장', () => {
  const weekRoutine = (chestPerWeek: number[]): RoutineTemplate => {
    const base = weeklyRoutine(chestPerWeek.length)
    return {
      ...base,
      days: base.days.map((d) => ({
        ...d,
        exercises: d.exercises.map((e) => (e.exerciseId === BENCH ? { ...e, sets: chestPerWeek[(d.week ?? 1) - 1] } : e)),
      })),
    }
  }
  it('resolveMuscleTargets: 가슴이 1주차 10, 2주차 14면 auto 목표는 12다', () => {
    const t = resolveMuscleTargets({ ...weekRoutine([10, 14]), muscleTargets: { 가슴: { target: 0, weight: 1, auto: true } } })
    expect(t['가슴'].target).toBe(12)
  })
  it('resolveMuscleTargets: 몇 주에만 하는 부위도 평균이 0으로 내려가지 않는다', () => {
    const t = resolveMuscleTargets({ ...weekRoutine([1, 0, 0, 0, 0, 0, 0]), muscleTargets: { 가슴: { target: 0, weight: 1, auto: true } } })
    expect(t['가슴'].target).toBe(1)
  })
  it('pickedIdFor: 완료 카드에서 첫 Day를 골라도 직접 선택으로 남는다(그 Day 카드가 된다). 완료가 아니면 제안을 다시 고르면 지워진다', () => {
    expect(pickedIdFor('d1', 'd1', undefined, true)).toBe('d1')
    expect(pickedIdFor('d1', 'd1')).toBeNull()
    expect(pickedIdFor('d1', 'd1', 'd2', true)).toBe('d1')
  })
  it('finalizeRoutine: 7주 × 3일이면 weeklySessions 3, 일반 루틴은 손대지 않는다', () => {
    expect(weeklyRoutine(7).weeklySessions).toBe(3)
    expect(weeklyRoutine(7).days).toHaveLength(21)
  })
  it('finalizeRoutine: 주차마다 Day 수가 다르면 weeklySessions는 최댓값이다', () => {
    const draft = toDraft(r)
    draft.days = draft.days.filter((d) => d.id !== day(2, 3).id) // 3 · 2 · 3
    expect(finalizeRoutine(draft, r, usedKeys([])).weeklySessions).toBe(3)
    draft.days = draft.days.filter((d) => d.id !== day(1, 3).id && d.id !== day(3, 3).id) // 2 · 2 · 2
    expect(finalizeRoutine(draft, r, usedKeys([])).weeklySessions).toBe(2)
  })
  it('기록 있는 종목을 W3D1에서 빼면 W3D1의 retiredExercises로 남는다', () => {
    const draft = toDraft(r)
    const w3d1 = draft.days.find((d) => d.id === day(3, 1).id)!
    w3d1.exercises = w3d1.exercises.filter((e) => e.exerciseId !== BENCH)
    const used = usedKeys([done(3, 1, '2026-11-02')])
    const out = finalizeRoutine(draft, r, used)
    expect(out.days.find((d) => d.id === day(3, 1).id)?.retiredExercises?.map((e) => e.exerciseId)).toEqual([BENCH])
  })
  it('restartedAt은 finalizeRoutine과 백업 왕복에서 남는다', () => {
    const draft = toDraft({ ...r, restartedAt: '2026-10-02T00:00:00.000Z' })
    expect(finalizeRoutine(draft, r, usedKeys([])).restartedAt).toBe('2026-10-02T00:00:00.000Z')
  })
  it('takenDayIds는 대표가 지워진 recordDayId 값을 포함한다 — nextDayId가 그 id를 돌려주지 않는다', () => {
    const orphan: RoutineTemplate = { ...r, days: r.days.filter((d) => d.id !== 'd1') }
    expect(orphan.days.some((d) => d.id === 'd1')).toBe(false)
    const taken = takenDayIds([], [], orphan)
    expect(taken.has('d1')).toBe(true)
    expect(taken.has('d2')).toBe(true)
    expect(nextDayId(new Set([...taken].filter((id) => id !== 'd1' && id !== 'd2')))).toBe('d1')
    expect(nextDayId(taken)).not.toBe('d1')
  })
})

describe('WK1 대시보드·분석의 자리 기준', () => {
  it('expectedExposures: 3주 모두 Day 1에만 있는 부위는 1이다(주차가 노출 횟수를 늘리지 않는다)', () => {
    expect(expectedExposures(r, '가슴')).toBe(1)
    expect(expectedExposures(r, '코어')).toBe(1)
  })
  it('keyARecordKeys는 종목@대표id만 돌려주고 겹치지 않는다', () => {
    const keys = keyARecordKeys(r)
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys.every((k) => /@d[123]$/.test(k))).toBe(true)
  })
  it('분석·기록 순서 맵은 처음 나온 자리를 쓴다 — 마지막 주차에 없는 Day의 종목이 벤치 앞으로 밀리지 않는다', () => {
    // 3주차에는 Day 3이 없다 — 마지막 등장 위치로 순서를 매기면 Day 3의 종목이 3주차 Day 1(벤치)보다 앞선다
    const trimmed: RoutineTemplate = { ...r, days: r.days.filter((d) => d.id !== day(3, 3).id) }
    const all = [done(1, 1, '2026-10-05'), done(1, 3, '2026-10-07'), done(3, 1, '2026-11-02')]
    const first = (keys: { recordKey: string }[]) => keys.map((k) => k.recordKey.split('@')[0])
    expect(first(strengthRecordKeys(all, trimmed))).toEqual([BENCH, ROW, CURL, LATERAL])
    expect(first(allRecordKeys(all, trimmed))).toEqual([BENCH, ROW, CURL, LATERAL, CRUNCH])
  })
})

describe('WK1 검증 V1~V5', () => {
  const problems = (routine: RoutineTemplate) => validateRoutine(routine, BUNDLED_EXERCISES)
  const patch = (fn: (days: RoutineTemplate['days']) => RoutineTemplate['days'], base = r): RoutineTemplate => ({ ...base, days: fn(base.days.map((d) => ({ ...d }))) })
  it('V1: 주차 없는 운동일이 섞이면 문제 하나', () => {
    const bad = patch((days) => days.map((d) => (d.id === 'd5' ? { ...d, week: undefined } : d)))
    expect(problems(bad)).toContain('days/d5: 주차 없는 운동일이 섞임')
  })
  it('V1: 주차가 거꾸로면 문제 하나', () => {
    const bad = patch((days) => days.map((d) => (d.id === 'd5' ? { ...d, week: 1 } : d)))
    expect(problems(bad).filter((p) => p.includes('거꾸로'))).toEqual(['days/d5: 주차 순서가 거꾸로'])
  })
  it('V2: 주차형에 하한 모드가 있으면 문제', () => {
    expect(problems({ ...r, fallbackDays: [{ ...r.days[0], id: 'fb', recordDayId: 'd1' }] })).toContain('주차형 루틴에는 하한 모드 없음')
  })
  it('V3: recordDayId 대상이 대표 Day가 아니면 문제, 대표가 지워져 없으면 괜찮다', () => {
    const bad = patch((days) => days.map((d) => (d.id === 'd7' ? { ...d, recordDayId: 'd4' } : d)))
    expect(problems(bad)).toContain('days/d7: recordDayId 대상이 대표 Day가 아님')
    expect(problems({ ...patch((days) => days.filter((d) => d.id !== 'd1')), rules: { ...r.rules, lowerBodyDayId: 'd2' } })).toEqual([])
  })
  it('V3: 일반 루틴의 정규 Day에 recordDayId가 있으면 문제다', () => {
    const plain = patch((days) => days.map((d, i) => ({ ...d, week: undefined, ...(i === 0 ? { recordDayId: 'd9' } : {}) })))
    expect(problems(plain)).toContain('days/d1: recordDayId는 주차형에서만 씀')
  })
  it('V4: 같은 주차에서 같은 자리가 겹치면 문제 하나', () => {
    const bad = patch((days) => days.map((d) => (d.id === 'd6' ? { ...d, recordDayId: 'd2' } : d)))
    expect(problems(bad).filter((p) => p === '2주차: 같은 자리 Day 두 개')).toHaveLength(1)
  })
  it('V5: targetRir는 정수 0~10이고 min ≤ max다', () => {
    const rir = (targetRir: { min: number; max: number }) => patch((days) => days.map((d) => (d.id === 'd1' ? { ...d, exercises: d.exercises.map((e, i) => (i === 0 ? { ...e, targetRir } : e)) } : d)))
    for (const bad of [{ min: 3, max: 2 }, { min: -1, max: 2 }, { min: 1, max: 11 }, { min: 1.5, max: 2 }]) {
      expect(problems(rir(bad)).filter((p) => p.endsWith('목표 RIR 범위'))).toHaveLength(1)
    }
    expect(problems(rir({ min: 0, max: 10 }))).toEqual([])
  })
})

describe('WK1 내보내기', () => {
  const sessions = [done(3, 1, '2026-11-02', { w: 50, full: true })]
  const text = exportMarkdown({ sessions: [{ ...sessions[0], entries: sessions[0].entries.map((e, i) => (i === 0 ? { ...e, sets: e.sets.map((s) => ({ ...s, rir: 1 })) } : e)) }], routine: r, catalog: new Map(BUNDLED_EXERCISES.map((e) => [e.id, e])), phase: 1, range: { from: '2026-11-01', to: '2026-11-30' } })
  it('세션 제목에 주차가 붙는다', () => {
    expect(text).toContain('3주차 · Day 1')
  })
  it('targetRir 줄은 실제 RIR을 찍는다 — 짐박스가 아니어도', () => {
    expect(text).toContain('RIR: 1 / 1 / 1')
  })
})

describe('WK1 백업·동기화', () => {
  it('백업 만들기 → 복원 왕복에서 week·recordDayId·targetRir·openReps·restartedAt이 남고 SCHEMA_VERSION은 3이다', () => {
    const tables: BackupTables = {
      routines: [{ ...r, restartedAt: '2026-10-02T00:00:00.000Z' }], exercises: BUNDLED_EXERCISES, sessions: [], settings: [],
      exerciseNotes: [], dietPlans: BUNDLED_DIET_PLANS, dietDays: [],
    }
    const parsed = parseBackup(JSON.stringify(makeBackup(tables)))
    if (!('file' in parsed)) throw new Error('parse failed')
    const back = parsed.file.routines[0]
    expect(back.restartedAt).toBe('2026-10-02T00:00:00.000Z')
    expect(back.days[3].week).toBe(2)
    expect(back.days[3].recordDayId).toBe('d1')
    expect(back.days[0].exercises[0].targetRir).toEqual({ min: 3, max: 3 })
    expect(back.days[2].exercises[1].openReps).toBe(true)
    expect(SCHEMA_VERSION).toBe(3)
    expect(isSyncedKey('routines', 'user-weekly')).toBe(true)
  })
})

describe('WK3 편집: 주차 추가·삭제', () => {
  const taken = (draft: RoutineTemplate) => takenDayIds([], [], draft)
  const slots = (days: RoutineTemplate['days']) => days.map((d) => d.recordDayId ?? d.id)

  it('appendWeekCopy: 새 id는 taken에 없고 서로 다르며, 새 주차의 자리 목록은 원본 주차와 같다', () => {
    const draft = toDraft(r)
    const out = appendWeekCopy(draft, taken(draft))
    const added = out.days.slice(draft.days.length)
    expect(added).toHaveLength(3)
    expect(new Set(added.map((d) => d.id)).size).toBe(3)
    for (const d of added) expect(taken(draft).has(d.id)).toBe(false)
    expect(added.every((d) => d.week === 4)).toBe(true)
    expect(slots(added)).toEqual(slots(draft.days.filter((d) => d.week === 3)))
    expect(added.map((d) => d.name)).toEqual(['Day 1', 'Day 2', 'Day 3'])
    expect(weekNumbers(out)).toEqual([1, 2, 3, 4])
  })
  it('appendWeekCopy: 1주차만 있는 루틴을 복사하면 새 Day의 recordDayId는 원본 Day의 id다', () => {
    const base = toDraft(r)
    const draft = { ...base, days: base.days.filter((d) => d.week === 1) }
    const added = appendWeekCopy(draft, taken(draft)).days.slice(draft.days.length)
    expect(added.map((d) => d.recordDayId)).toEqual(draft.days.map((d) => d.id))
  })
  it('appendWeekCopy: finalizeRoutine 뒤 validateRoutine이 통과하고 주 목표 횟수는 그대로다', () => {
    const draft = toDraft(r)
    const out = finalizeRoutine(appendWeekCopy(draft, taken(draft)), r, usedKeys([]))
    expect(validateRoutine(out, BUNDLED_EXERCISES)).toEqual([])
    expect(out.weeklySessions).toBe(3)
  })
  it('appendWeekCopy: 원본 주차 줄을 고쳐도 복사본은 바뀌지 않고, 보관 종목은 복사하지 않는다', () => {
    const draft = toDraft(r)
    draft.days[6].retiredExercises = [{ ...draft.days[6].exercises[0], exerciseId: LATERAL }]
    const out = appendWeekCopy(draft, taken(draft))
    draft.days[6].exercises[0].repMax = 99
    draft.days[6].exercises[0].targetRir = { min: 0, max: 0 }
    const copy = out.days[9]
    expect(copy.exercises[0].repMax).toBe(9)
    expect(copy.exercises[0].targetRir).toEqual({ min: 1, max: 1 })
    expect(copy.retiredExercises).toBeUndefined()
    expect(out.days[6].exercises[0].repMax).toBe(99)
  })
  it('appendWeekCopy: 연달아 두 번 복사해도 id가 겹치지 않는다 (편집 화면이 주차 추가를 두 번 누른 경우)', () => {
    const draft = toDraft(r)
    const once = appendWeekCopy(draft, taken(draft))
    const twice = appendWeekCopy(once, taken(once))
    expect(new Set(twice.days.map((d) => d.id)).size).toBe(15)
    expect(weekNumbers(twice)).toEqual([1, 2, 3, 4, 5])
    expect(validateRoutine(finalizeRoutine(twice, r, usedKeys([])), BUNDLED_EXERCISES)).toEqual([])
  })
  it('appendWeekCopy: 주차가 없는 일반 루틴은 그대로다', () => {
    expect(appendWeekCopy(ROUTINE, new Set())).toBe(ROUTINE)
  })

  it('dropLastWeek 뒤 기록이 있는 Day는 retiredDays에 있고, 그 Day의 세션은 여전히 findDayForRecord로 찾힌다', () => {
    const session = done(3, 1, '2026-11-02')
    const out = finalizeRoutine(dropLastWeek(toDraft(r)), r, usedKeys([session]))
    expect(weekNumbers(out)).toEqual([1, 2])
    expect(out.retiredDays?.map((d) => d.id)).toEqual([day(3, 1).id])
    expect(findDayForRecord(out, session.dayId)?.week).toBe(3)
    expect(validateRoutine(out, BUNDLED_EXERCISES)).toEqual([])
  })
  it('dropLastWeek: 기록이 없으면 보관하지 않고, 주차가 하나뿐이면 지우지 않는다', () => {
    expect(finalizeRoutine(dropLastWeek(toDraft(r)), r, usedKeys([])).retiredDays).toBeUndefined()
    const one = weeklyRoutine(1)
    expect(dropLastWeek(one)).toBe(one)
  })
  it('주차를 지운 뒤 다시 추가해도 보관된 Day의 id를 쓰지 않는다', () => {
    const saved = finalizeRoutine(dropLastWeek(toDraft(r)), r, usedKeys([done(3, 1, '2026-11-02')]))
    const draft = toDraft(saved)
    const out = appendWeekCopy(draft, takenDayIds([saved], [done(3, 1, '2026-11-02')], draft))
    const retired = new Set(saved.retiredDays?.map((d) => d.id))
    expect(out.days.slice(draft.days.length).some((d) => retired.has(d.id))).toBe(false)
  })

  it('addDayToWeek: 고른 주차의 마지막 Day 뒤에 들어가 주차 순서가 거꾸로 되지 않는다. 이름은 Day n, recordDayId는 없다', () => {
    const draft = toDraft(r)
    const out = addDayToWeek(draft, 'd99', 2)
    const at = out.days.findIndex((d) => d.id === 'd99')
    expect(out.days[at]).toMatchObject({ week: 2, name: 'Day 4', exercises: [] })
    expect(out.days[at].recordDayId).toBeUndefined()
    expect(out.days[at - 1].week).toBe(2)
    expect(out.days[at + 1].week).toBe(3)
    expect(validateRoutine(finalizeRoutine({ ...out, days: out.days.map((d) => (d.id === 'd99' ? { ...d, exercises: weeklyLines(1, 2) } : d)) }, r, usedKeys([])), BUNDLED_EXERCISES)).toEqual([])
  })
  it('addDayToWeek: 빈 주차형 초안의 첫 Day는 1주차이고, 일반 루틴(week 없음)은 끝에 붙고 week가 생기지 않는다', () => {
    const empty = { ...toDraft(r), days: [] }
    expect(addDayToWeek(empty, 'd1', 1).days).toMatchObject([{ id: 'd1', week: 1, name: 'Day 1' }])
    const general = addDayToWeek(toDraft(ROUTINE), 'd99')
    expect(general.days.at(-1)).toMatchObject({ id: 'd99', name: `Day ${ROUTINE.days.length + 1}` })
    expect(general.days.at(-1)?.week).toBeUndefined()
    expect(isWeeklyRoutine(general)).toBe(false)
  })

  it('rirInputProblem: 최소 > 최대는 "목표 RIR 최소가 최대보다 커요", 한쪽만 적으면 막고, 둘 다 비면 없음이다', () => {
    expect(rirInputProblem(3, 1)).toBe('목표 RIR 최소가 최대보다 커요')
    expect(rirInputProblem(2, undefined)).toContain('둘 다')
    expect(rirInputProblem(undefined, undefined)).toBeUndefined()
    expect(rirInputProblem(1, 3)).toBeUndefined()
    expect(rirInputProblem(0, 0)).toBeUndefined()
    expect(rirInputProblem(0, 11)).toContain('0~10')
  })
})
