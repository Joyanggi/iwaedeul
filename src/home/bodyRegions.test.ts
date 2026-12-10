import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { regionLevels } from './bodyRegions'

describe('regionLevels — 볼륨·회복 보기가 같이 쓰는 영역 단계 (PLAN v2.8 GR2)', () => {
  it('운동 직후 가슴(회복 3단계)은 chest 3', () => {
    expect(regionLevels([{ muscle: '가슴', level: 3 }])('chest')).toBe(3)
  })
  it('넓은 영역 "팔"은 이두·삼두 모두에 같은 단계를 준다', () => {
    const level = regionLevels([{ muscle: '팔', level: 2 }])
    expect([level('biceps'), level('triceps'), level('arms')]).toEqual([2, 2, 2])
  })
  it('같은 영역에 두 부위가 겹치면 큰 단계(= 덜 회복) — 가슴 1·흉근 3 → chest 3', () => {
    expect(regionLevels([{ muscle: '가슴', level: 1 }, { muscle: '흉근', level: 3 }])('chest')).toBe(3)
  })
  it('영역이 없는 부위("전신")는 어떤 영역도 칠하지 않는다', () => {
    const level = regionLevels([{ muscle: '전신', level: 3 }])
    for (const region of ['chest', 'arms', 'legs', 'core', 'lats', 'shoulders'] as const) expect(level(region)).toBe(0)
  })
  it('자기 값이 넓은 영역보다 먼저다 — 어깨 2·후면 어깨 1 → rearShoulders 1, frontShoulders 2', () => {
    const level = regionLevels([{ muscle: '어깨', level: 2 }, { muscle: '후면 어깨', level: 1 }])
    expect([level('rearShoulders'), level('frontShoulders')]).toEqual([1, 2])
  })

  const items = fc.array(fc.record({
    muscle: fc.constantFrom('가슴', '흉근', '팔', '이두', '어깨', '후면 어깨', '하체', '대퇴사두', '코어', '전신', '등'),
    level: fc.integer({ min: 0, max: 4 }),
  }), { maxLength: 8 })
  const regions = ['chest', 'biceps', 'triceps', 'arms', 'shoulders', 'frontShoulders', 'rearShoulders', 'quads', 'legs', 'core', 'lats'] as const

  it('결과는 늘 0 이상, 입력 단계의 최댓값 이하다', () => {
    fc.assert(fc.property(items, (list) => {
      const level = regionLevels(list)
      const max = Math.max(0, ...list.map((i) => i.level))
      for (const r of regions) expect(level(r)).toBeGreaterThanOrEqual(0)
      for (const r of regions) expect(level(r)).toBeLessThanOrEqual(max)
    }))
  })
  it('입력 순서를 바꿔도 결과가 같다', () => {
    fc.assert(fc.property(items, (list) => {
      const a = regionLevels(list)
      const b = regionLevels([...list].reverse())
      for (const r of regions) expect(a(r)).toBe(b(r))
    }))
  })
})
