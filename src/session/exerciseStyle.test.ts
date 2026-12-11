// PLAN v2.8 GR5 — 운동 방식(주력·감각·코어) 표기. 데이터 값 'A'|'B'|'core'는 그대로, 화면 이름·뜻만 바뀐다.
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { routineExerciseOfEntry } from '../core/derive'
import { ROUTINE } from '../core/testFixtures'
import { makeRecordKey, type RoutineExercise, type SessionEntry } from '../core/types'
import { EXERCISE_STYLE, hasMixedStyles } from './exerciseStyle'

const line = (group: RoutineExercise['group'], extra: Partial<RoutineExercise> = {}) => ({ ...ROUTINE.days[0].exercises[0], group, ...extra }) as RoutineExercise
const cardioLine = line('A', { cardio: { type: 'run', minutes: 20 } })
const entryOf = (exerciseId: string, dayId: string, substituteFor?: string) => ({ recordKey: makeRecordKey(exerciseId, dayId), substituteFor, sets: [] }) as unknown as SessionEntry

describe('GR5 방식 이름·뜻 (10.1 문구)', () => {
  it('주력·감각·코어 이름과 뜻 줄이 확정 문구 그대로다', () => {
    expect(EXERCISE_STYLE).toEqual({
      A: { label: '주력', icon: 'strength', hint: '무게를 올려 가는 주 종목' },
      B: { label: '감각', icon: 'target', hint: '목표 근육 느낌에 집중하는 고립 종목' },
      core: { label: '코어', icon: 'core', hint: '코어 보조 종목' },
    })
  })
})

describe('GR5 방식 배지는 방식이 섞인 운동에서만', () => {
  it('A·B가 섞인 Day에서 배지가 보인다 — 실제 d1 루틴(A·B)', () => {
    const lines = ROUTINE.days[0].exercises.map((exercise) => exercise)
    expect(new Set(lines.map((l) => l.group)).size).toBeGreaterThanOrEqual(2)
    expect(hasMixedStyles(lines)).toBe(true)
  })
  it('전부 A인 Day에는 배지가 없다', () => {
    expect(hasMixedStyles([line('A'), line('A'), line('A')])).toBe(false)
  })
  it('코어 종목 + 유산소인 Day에는 배지가 없다 — 유산소 줄의 기본값 A가 집합에 들어가지 않는다', () => {
    expect(hasMixedStyles([line('core'), cardioLine])).toBe(false)
  })
  it('A 종목 + 유산소인 Day에는 배지가 없다', () => {
    expect(hasMixedStyles([line('A'), cardioLine])).toBe(false)
  })
  it('계획 줄을 찾지 못한 종목(undefined)은 집합에 들어가지 않는다', () => {
    expect(hasMixedStyles([line('A'), undefined])).toBe(false)
    expect(hasMixedStyles([line('A'), undefined, line('B')])).toBe(true)
  })
  it('대체 운동으로 바꾼 줄은 원 줄의 방식을 따른다 — routineExerciseOfEntry가 원 계획 줄을 돌려준다', () => {
    const origin = ROUTINE.days[0].exercises[1] // pec-deck-fly (B)
    expect(origin.group).toBe('B')
    const substitute = entryOf('machine-fly', 'd1', makeRecordKey(origin.exerciseId, 'd1'))
    expect(routineExerciseOfEntry(ROUTINE, substitute, 'd1')?.group).toBe('B')
  })
  it('다른 Day에서 얹은 종목은 그 Day 줄의 방식을 따른다', () => {
    const fromD3 = entryOf('crunch', 'd3')
    expect(routineExerciseOfEntry(ROUTINE, fromD3, 'd1')?.group).toBe('core')
  })
  it('계획 줄이 없는 종목은 줄을 못 찾아 undefined다', () => {
    expect(routineExerciseOfEntry(ROUTINE, entryOf('no-such-exercise', 'd1'), 'd1')).toBeUndefined()
  })
})

describe('속성: 방식 섞임 판정 (PLAN v2.8 GR5)', () => {
  const group = fc.constantFrom('A', 'B', 'core' as const)
  it('유산소·찾지 못한 줄을 몇 개 더해도 판정이 바뀌지 않는다', () => {
    fc.assert(fc.property(fc.array(group, { maxLength: 8 }), fc.nat(5), (groups, noise) => {
      const lines = groups.map((g) => line(g))
      const noisy = [...lines, ...Array.from({ length: noise }, (_, i) => (i % 2 ? cardioLine : undefined))]
      expect(hasMixedStyles(noisy)).toBe(hasMixedStyles(lines))
    }))
  })
  it('두 가지 이상의 방식이 있을 때만 참이다', () => {
    fc.assert(fc.property(fc.array(group, { maxLength: 8 }), (groups) => {
      expect(hasMixedStyles(groups.map((g) => line(g)))).toBe(new Set(groups).size >= 2)
    }))
  })
})
