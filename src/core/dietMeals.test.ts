import { expect, it } from 'vitest'
import { dietMonthStats, summarizeDietDay } from './diet'
import { mealSchedule, mealsWithChange, PERSONAL_DIET_PLAN } from './dietMeals'
import { applyAddLog, emptyDietDay } from './dietOps'
import { exportMarkdown } from './exportMarkdown'
import { ROUTINE } from './testFixtures'

const date = '2026-12-04'
const breakfast = { id: 'breakfast', name: '아침', time: '08:00' }
const evening = { id: 'snack', name: ' 야식 ', time: '23:10' }

it('아침·점심·저녁을 시작점으로 제공하고 날짜별 구성은 이후 기본값 편집으로 바뀌지 않는다', () => {
  const defaults = mealSchedule(undefined, undefined)
  expect(defaults.map(({ name }) => name)).toEqual(['아침', '점심', '저녁'])
  const day = { ...emptyDietDay(date, PERSONAL_DIET_PLAN.id, false), meals: defaults }
  const changed = mealsWithChange(defaults, evening)!
  expect(mealSchedule(undefined, changed).at(-1)).toEqual({ ...evening, name: '야식' })
  expect(mealSchedule(day, changed)).toEqual(defaults)
  expect(mealSchedule({ ...day, meals: [] }, changed)).toEqual([])
  expect(mealsWithChange(defaults, { ...breakfast, time: '8:30' })).toContainEqual({ ...breakfast, time: '08:30' })
  expect(mealsWithChange(changed, { ...evening, time: '24:00' })).toBeNull()
})

it('새 식단은 레거시 플랜 없이도 기록 달력·영양 합계·Markdown에 표시된다', () => {
  const base = { ...emptyDietDay(date, PERSONAL_DIET_PLAN.id, false), meals: [breakfast] }
  const day = applyAddLog(base, { id: 'food', mealId: breakfast.id, time: '08:30', name: '요거트', qty: '100g', kcal: 70, proteinG: 4, count: 1.5 })
  expect(summarizeDietDay(PERSONAL_DIET_PLAN, day)).toMatchObject({ kcal: 105, proteinG: 6, logCount: 1, loggedSlots: 0 })
  expect(dietMonthStats([day], [], date).partialDates.has(date)).toBe(true)
  const markdown = exportMarkdown({ sessions: [], routine: ROUTINE, catalog: new Map(), phase: 0, range: { from: date, to: date }, dietDays: [day] })
  expect(markdown).toContain('[아침] 08:30 요거트')
  expect(markdown).toContain('105kcal · 단백질 6g')
  expect(markdown).not.toContain('/ 0g')
})
