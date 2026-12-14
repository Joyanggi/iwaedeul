// PLAN v2.9 24.2 HV2(#156): 기록의 Day 바꾸기 시트 후보 — 주차형은 같은 주차 + 짧은 운동일(지휘자 결정)
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { RoutineDay, RoutineTemplate } from '../core/types'
import { dayChangeChoices, sameWeek } from './dayChoices'

const dayOf = (id: string, week?: number) => ({ id, name: id, exercises: [], ...(week === undefined ? {} : { week }) }) as unknown as RoutineDay
const routineOf = (days: RoutineDay[], fallbackDays: RoutineDay[]) => ({ days, fallbackDays }) as unknown as RoutineTemplate
const weekly = routineOf([1, 2, 3].flatMap((week) => ['a', 'b'].map((slot) => dayOf(`w${week}${slot}`, week))), [dayOf('short-a'), dayOf('short-b')])

describe('HV2 기록의 Day 바꾸기 후보 (dayChangeChoices)', () => {
  it('주차형: 기록의 Day와 같은 주차 Day + 짧은 운동일만', () => {
    expect(dayChangeChoices(weekly, weekly.days[2]).map((d) => d.id)).toEqual(['w2a', 'w2b', 'short-a', 'short-b'])
  })
  it('주차형이 아니면 정규 Day 전부 + 짧은 운동일(지금처럼)', () => {
    const plain = routineOf([dayOf('d1'), dayOf('d2'), dayOf('d3')], [dayOf('f1')])
    expect(dayChangeChoices(plain, plain.days[0]).map((d) => d.id)).toEqual(['d1', 'd2', 'd3', 'f1'])
  })
  it('짧은 운동일로 기록했으면(주차 없음) 정규 Day 전부가 후보 — 주차를 알 수 없다', () => {
    expect(dayChangeChoices(weekly, weekly.fallbackDays[0])).toHaveLength(weekly.days.length + weekly.fallbackDays.length)
  })
  it('기록의 지금 Day(정규·짧은 운동일)는 늘 목록에 들어 있다 — 라디오 선택이 사라지지 않는다', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 6 }), fc.integer({ min: 1, max: 4 }), fc.integer({ min: 0, max: 3 }), fc.boolean(), fc.nat(),
      (weeks, slots, shorts, isWeekly, pick) => {
        const days = Array.from({ length: weeks * slots }, (_, i) => dayOf(`d${i}`, isWeekly ? Math.floor(i / slots) + 1 : undefined))
        const routine = routineOf(days, Array.from({ length: shorts }, (_, i) => dayOf(`f${i}`)))
        const all = [...routine.days, ...routine.fallbackDays]
        const current = all[pick % all.length]
        expect(dayChangeChoices(routine, current)).toContain(current)
      }))
  })
  it('종목 추가 시트(WK1)와 같은 거르기 — 기준 Day를 모르면 전부', () => {
    expect(weekly.days.filter(sameWeek(undefined))).toHaveLength(6)
    expect(weekly.days.filter(sameWeek(weekly.days[5])).map((d) => d.id)).toEqual(['w3a', 'w3b'])
  })
})
