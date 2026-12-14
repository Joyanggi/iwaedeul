import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { ROUTINE } from '../core/testFixtures'
import type { RoutineDay, RoutineExercise } from '../core/types'
import { colors } from '../ui/tokens'
import { PART_LABEL } from './bodyRegions'
import { dayPlanParts } from './dayPlanParts'

const day = (id: string) => ROUTINE.days.find((d) => d.id === id)!
const ex = (muscle: string, sets: number, over: Partial<RoutineExercise> = {}) => ({ ...day('d1').exercises[0], muscle, sets, ...over }) as RoutineExercise

describe('dayPlanParts — hero 부위 칩 (PLAN v2.9 DS3)', () => {
  it('Pull(광배 10·어깨 6·팔 3세트) → 등·어깨·팔, Push → 가슴·어깨·팔, 하체+코어 → 하체·코어', () => {
    expect(dayPlanParts(day('d2'))).toEqual(['back', 'shoulders', 'arms'])
    expect(dayPlanParts(day('d1'))).toEqual(['chest', 'shoulders', 'arms'])
    expect(dayPlanParts(day('d3'))).toEqual(['legs', 'core'])
  })
  it('세트 수가 부위 색 순서보다 먼저다 — 팔 5세트·가슴 2세트 → 팔·가슴', () => {
    expect(dayPlanParts({ ...day('d1'), exercises: [ex('가슴', 2), ex('팔', 2), ex('팔', 3)] })).toEqual(['arms', 'chest'])
  })
  it('보조 부위는 세지 않는다 — 랫풀다운 4세트에 이두·후면어깨 보조를 붙여도 등 하나', () => {
    expect(dayPlanParts({ ...day('d2'), exercises: [ex('광배', 4, { secondaryMuscles: ['이두', '후면어깨'] })] })).toEqual(['back'])
  })
  it('같은 세트 수면 부위 색 순서(가슴·등·어깨·팔·하체·코어), 칩은 최대 3개 — PART_LABEL 키 순서 = 3.1 부위 색 순서', () => {
    expect(Object.keys(PART_LABEL)).toEqual(Object.keys(colors.light.chartPart))
    const tie: RoutineDay = { ...day('d1'), exercises: [ex('코어', 3), ex('하체', 3), ex('팔', 3), ex('광배', 3)] }
    expect(dayPlanParts(tie)).toEqual(['back', 'arms', 'legs'])
  })
  it('유산소·부위가 없는 이름("전신")은 칩이 없다', () => {
    expect(dayPlanParts({ ...day('d1'), exercises: [ex('전신', 5), ex('하체', 2, { cardio: { type: 'bike', minutes: 20 } })] })).toEqual([])
  })
  it('종목 순서를 바꿔도 같다', () => {
    fc.assert(fc.property(fc.shuffledSubarray(day('d4').exercises), (list) => {
      const ordered = day('d4').exercises.filter((e) => list.includes(e))
      expect(dayPlanParts({ ...day('d4'), exercises: list })).toEqual(dayPlanParts({ ...day('d4'), exercises: ordered }))
    }))
  })
})
