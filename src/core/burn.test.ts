// #162 소모 칼로리(사람 결정 2026-12-17): 근력 시간 × MET 5 × kg + 유산소 종류별 MET × kg × 분 ÷ 60. 저장하지 않고 매번 계산한다
import { describe, expect, it } from 'vitest'
import { dayBurnKcal, END_GRACE_MINUTES, MAX_STRENGTH_MINUTES, sessionBurnKcal, weightOn } from './burn'
import { cardioMet, CARDIO_TYPES } from './cardio'
import type { Session, SessionEntry } from './types'

const log = [{ date: '2026-12-01', kg: 70 }, { date: '2026-12-10', kg: 80 }]
const strength = (doneAt?: string): SessionEntry => ({
  recordKey: 'bench@d1', plannedOrder: 0, performedOrder: 0, skipped: false,
  sets: [{ weight: 60, reps: 8, done: true, doneAt }],
})
const cardio = (type: string, minutes: number, done = true): SessionEntry => ({
  recordKey: `cardio@d1-${type}`, plannedOrder: 1, performedOrder: 1, skipped: false, sets: [], cardio: { type, minutes, done },
})
const session = (over: Partial<Session> = {}): Session => ({
  id: 's', date: '2026-12-05', dayId: 'd1', routineId: 'r', mode: 'normal',
  startedAt: '2026-12-05T10:00:00Z', endedAt: '2026-12-05T11:00:00Z', entries: [strength()], ...over,
})

describe('체중: 그 날짜(포함) 이전 가장 최근 값', () => {
  it('그날 이전 마지막 기록, 같은 날은 그날 값, 이전 기록이 없으면 undefined', () => {
    expect(weightOn(log, '2026-12-05')).toBe(70)
    expect(weightOn(log, '2026-12-10')).toBe(80)
    expect(weightOn(log, '2026-11-30')).toBeUndefined()
  })
})

describe('세션 하나의 예상 소모 kcal', () => {
  it('근력 60분 × MET 5 × 70kg = 350', () => expect(sessionBurnKcal(session(), log)).toBe(350))
  it('체중이 없으면 null(계산하지 않는다) — 세션 뒤에 적은 체중도 쓰지 않는다', () => {
    expect(sessionBurnKcal(session(), [])).toBeNull()
    expect(sessionBurnKcal(session({ date: '2026-11-30' }), log)).toBeNull()
  })
  it('유산소는 종류별 MET × kg × 분 ÷ 60이고, 그 분은 근력 시간에서 뺀다: 달리기 30분(8) + 근력 30분(5)', () => {
    // 8 × 70 × 0.5 + 5 × 70 × 0.5 = 280 + 175
    expect(sessionBurnKcal(session({ entries: [strength(), cardio('러닝', 30)] }), log)).toBe(455)
  })
  it('끝내지 않은 유산소는 넣지 않는다', () => {
    expect(sessionBurnKcal(session({ entries: [strength(), cardio('러닝', 30, false)] }), log)).toBe(350)
  })
  it('옛 세션 유산소(session.cardio)도 센다 — 근력 세트가 없으면 근력 시간은 0', () => {
    // 자전거 MET 7 × 70 × 40/60 = 326.67
    expect(sessionBurnKcal(session({ entries: [], cardio: { type: '자전거', minutes: 40 } }), log)).toBe(327)
  })
  it('유산소 분이 세션 시간보다 길면 근력은 0(음수가 되지 않는다)', () => {
    // 걷기 3.5 × 70 × 90/60 = 367.5 → 368
    expect(sessionBurnKcal(session({ entries: [strength(), cardio('걷기', 90)] }), log)).toBe(368)
  })
  it('끝 시각이 없으면 마지막 세트 시각까지, 그것도 없으면 0', () => {
    const entries = [strength('2026-12-05T10:30:00Z'), strength('2026-12-05T10:12:00Z')]
    expect(sessionBurnKcal(session({ endedAt: undefined, entries }), log)).toBe(175)
    expect(sessionBurnKcal(session({ endedAt: undefined }), log)).toBe(0)
  })
  it('끝이 시작보다 앞이거나 읽을 수 없으면 마지막 세트 시각을 쓴다', () => {
    const entries = [strength('2026-12-05T10:30:00Z')]
    expect(sessionBurnKcal(session({ endedAt: '2026-12-05T09:00:00Z', entries }), log)).toBe(175)
    expect(sessionBurnKcal(session({ endedAt: 'garbage', entries }), log)).toBe(175)
    expect(sessionBurnKcal(session({ startedAt: 'garbage' }), log)).toBe(0)
  })
  it(`끝내기를 잊어도(끝이 마지막 세트 + 유산소 분 + ${END_GRACE_MINUTES}분보다 늦으면) 그 시각에서 멈춘다 — 경계 바로 안·밖`, () => {
    const entries = [strength('2026-12-05T10:45:00Z')]
    expect(sessionBurnKcal(session({ entries, endedAt: '2026-12-05T10:59:00Z' }), log)).toBe(Math.round(59 * 5 * 70 / 60))
    expect(sessionBurnKcal(session({ entries, endedAt: '2026-12-05T11:01:00Z' }), log)).toBe(350)
    expect(sessionBurnKcal(session({ entries, endedAt: '2026-12-06T08:00:00Z' }), log)).toBe(350)
    // 근력 뒤 유산소 30분(세트 시각이 없다): 끝 11:30까지 인정 → 근력 60분 + 러닝 30분
    expect(sessionBurnKcal(session({ entries: [...entries, cardio('러닝', 30)], endedAt: '2026-12-05T11:30:00Z' }), log)).toBe(350 + 280)
  })
  it('건너뛴 종목의 세트는 근력으로 세지 않는다', () => {
    expect(sessionBurnKcal(session({ entries: [{ ...strength('2026-12-05T10:30:00Z'), skipped: true }] }), log)).toBe(0)
  })
  it(`근력 시간은 ${MAX_STRENGTH_MINUTES}분에서 멈춘다(끝내기를 잊은 세션) — 경계 바로 아래·위`, () => {
    const per = 5 * 70 / 60
    expect(sessionBurnKcal(session({ endedAt: '2026-12-05T13:59:00Z' }), log)).toBe(Math.round(239 * per))
    expect(sessionBurnKcal(session({ endedAt: '2026-12-05T14:00:00Z' }), log)).toBe(Math.round(240 * per))
    expect(sessionBurnKcal(session({ endedAt: '2026-12-06T10:00:00Z' }), log)).toBe(Math.round(240 * per))
  })
})

describe('유산소 종류별 MET (Compendium)', () => {
  it('걷기 3.5 · 달리기(러닝·옛 이름 달리기) 8 · 자전거 7 · 계단(천국의 계단·마이마운틴·스텝밀) 9 · 기타·모르는 이름 5', () => {
    expect([cardioMet('걷기'), cardioMet('러닝'), cardioMet('달리기'), cardioMet('자전거')]).toEqual([3.5, 8, 8, 7])
    expect([cardioMet('천국의 계단'), cardioMet('마이마운틴'), cardioMet('스텝밀')]).toEqual([9, 9, 9])
    expect([cardioMet('기타'), cardioMet('수영'), cardioMet(' 러닝 ')]).toEqual([5, 5, 8])
  })
  it('기본 종류 버튼(CARDIO_TYPES) 전부 MET이 있다', () => {
    for (const { name } of CARDIO_TYPES) expect(cardioMet(name)).toBeGreaterThan(0)
  })
})

describe('그 날짜에 끝낸 세션의 합(식단 합계 카드)', () => {
  it('같은 날 끝낸 세션만 더한다 — 다른 날·끝내지 않은 세션은 빼고', () => {
    const sessions = [session(), session({ id: 'b' }), session({ id: 'c', endedAt: undefined }), session({ id: 'd', date: '2026-12-06' })]
    expect(dayBurnKcal(sessions, '2026-12-05', log)).toBe(700)
  })
  it('운동 없는 날·체중 없는 날·0 kcal인 날은 null(숨김)', () => {
    expect(dayBurnKcal([session()], '2026-12-04', log)).toBeNull()
    expect(dayBurnKcal([session()], '2026-12-05', [])).toBeNull()
    expect(dayBurnKcal([session({ entries: [] })], '2026-12-05', log)).toBeNull()
  })
})
