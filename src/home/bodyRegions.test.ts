import { readdirSync, readFileSync } from 'node:fs'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { MUSCLE_SUGGESTIONS } from '../core/routineEdit'
import { ROUTINE, completedSession } from '../core/testFixtures'
import type { RoutineTemplate, Session } from '../core/types'
import { dayParts, drawOrder, partOf, regionLevels } from './bodyRegions'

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

describe('partOf — 부위 이름 → 부위 색 키 (PLAN v2.9 DS3 검증)', () => {
  const names = fc.constantFrom(...MUSCLE_SUGGESTIONS, '흉근', '전면 어깨', '전완', '허리', '승모', '엉덩이', '종아리', '복근', '전신', '스트레칭')
  it('기본 부위 목록(MUSCLE_SUGGESTIONS)의 모든 이름이 부위 하나로 간다 — 빈 값 없음', () => {
    for (const muscle of MUSCLE_SUGGESTIONS) expect(partOf(muscle), muscle).toBeDefined()
  })
  it('영역이 없는 이름("전신"·자유 입력)은 부위가 없다 — 점·칩을 그리지 않는다', () => {
    expect([partOf('전신'), partOf('스트레칭')]).toEqual([undefined, undefined])
  })
  it('같은 입력은 같은 부위(결정적)', () => {
    fc.assert(fc.property(fc.oneof(names, fc.string()), (muscle) => { expect(partOf(muscle)).toBe(partOf(muscle)) }))
  })
  it('근육 지도가 같은 영역으로 보내는 이름은 같은 부위', () => {
    const regions = ['chest', 'upperChest', 'shoulders', 'frontShoulders', 'rearShoulders', 'biceps', 'triceps', 'arms', 'forearms', 'core',
      'upperBack', 'lats', 'lowerBack', 'hips', 'quads', 'hamstrings', 'adductors', 'calves', 'legs'] as const
    const lit = (muscle: string) => { const level = regionLevels([{ muscle, level: 1 }]); return regions.filter((r) => level(r) > 0).join() }
    fc.assert(fc.property(names, names, (a, b) => { if (lit(a) === lit(b)) expect(partOf(a)).toBe(partOf(b)) }))
  })
})

describe('dayParts — 기록 달력의 부위 점 (PLAN v2.9 DS6)', () => {
  const routineOf = (id: string) => (id === ROUTINE.id ? ROUTINE : undefined)
  it('Push 날(가슴 10·어깨 9·팔 3세트) → 세트 많은 순 가슴·어깨·팔', () => {
    expect(dayParts([completedSession({ dayId: 'd1', date: '2026-12-01' })], routineOf)).toEqual(['chest', 'shoulders', 'arms'])
  })
  it('하루 두 번 운동하면 두 세션을 합쳐 센다 — Push + 하체(하체 12) → 하체·가슴·어깨', () => {
    const sessions = [completedSession({ dayId: 'd1', date: '2026-12-01' }), completedSession({ dayId: 'd3', date: '2026-12-01' })]
    expect(dayParts(sessions, routineOf)).toEqual(['legs', 'chest', 'shoulders'])
  })
  it('점은 최대 3개, 끝내지 않은 세트는 세지 않는다', () => {
    const session = completedSession({ dayId: 'd1', date: '2026-12-01' })
    const undone: Session = { ...session, entries: session.entries.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, done: false })) })) }
    expect(dayParts([undone], routineOf)).toEqual([])
  })
  it('보조 부위만 겹치는 날은 점이 주 부위로만 — 광배 주·이두·후면어깨 보조인 랫풀다운만 한 날은 등 하나(⓪d 0.5 넣지 않음)', () => {
    const routine: RoutineTemplate = { ...ROUTINE, days: ROUTINE.days.map((day) => ({ ...day,
      exercises: day.exercises.map((ex) => ex.exerciseId === 'lat-pulldown' ? { ...ex, secondaryMuscles: ['이두', '후면어깨'] } : ex) })) }
    const session = completedSession({ dayId: 'd2', date: '2026-12-02', onlyExercises: ['lat-pulldown'] })
    expect(dayParts([session], () => routine)).toEqual(['back'])
  })
  it('대체 수행은 원 종목의 부위로 센다(T8) — 가슴 프레스 자리에서 다른 기구를 써도 가슴', () => {
    const session = completedSession({ dayId: 'd1', date: '2026-12-01', onlyExercises: ['flat-chest-press'] })
    const swapped: Session = { ...session, entries: session.entries.map((e) => ({ ...e, recordKey: 'dumbbell-press@d1', substituteFor: e.recordKey })) }
    expect(dayParts([swapped], routineOf)).toEqual(['chest'])
  })
  it('루틴을 찾지 못한 세션은 점이 없다(지운 루틴)', () => {
    expect(dayParts([completedSession({ dayId: 'd1', date: '2026-12-01' })], () => undefined)).toEqual([])
  })
  it('세션 순서를 바꿔도 같다', () => {
    const all = (['d1', 'd2', 'd3', 'd4'] as const).map((dayId) => completedSession({ dayId, date: '2026-12-03' }))
    fc.assert(fc.property(fc.subarray(all), fc.boolean(), (list, flip) => {
      expect(dayParts(flip ? [...list].reverse() : list, routineOf)).toEqual(dayParts(list, routineOf))
    }))
  })
})

// 근육 지도 그림 교체(B1, 2026-12-10): 층 PNG 목록이 바뀌어도 가져오기가 빠지거나 남지 않는다.
describe('muscleMapAssets — scripts/blender/muscle_map.py가 구운 층과 맞물림', () => {
  const source = readFileSync('src/home/muscleMapAssets.ts', 'utf8')
  it('assets/muscle-map의 PNG를 빠짐없이, 없는 파일 없이 가져온다', () => {
    const imported = [...source.matchAll(/assets\/muscle-map\/([\w-]+\.png)'/g)].map(([, file]) => file).sort()
    expect(imported).toEqual(readdirSync('assets/muscle-map').filter((file) => file.endsWith('.png')).sort())
  })
  it('윗가슴·어깨 층은 가슴·삼각근 층 뒤에 그려 그 위쪽·바깥쪽을 덮는다', () => {
    const after = (top: string, under: string) => {
      expect(source.indexOf(under)).toBeGreaterThan(-1)
      expect(source.indexOf(top)).toBeGreaterThan(source.indexOf(under))
    }
    after('upperChest: frontUpperChest', 'chest: frontChest')
    after('shoulders: frontShoulders', 'frontShoulders: frontFrontShoulders')
    after('shoulders: backShoulders', 'rearShoulders: backRearShoulders')
    // 번짐 층(glow)도 같은 순서 — drawOrder는 같은 키에서 이 순서를 지킨다
    after('upperChest: frontUpperChestGlow', 'chest: frontChestGlow')
    after('shoulders: frontShouldersGlow', 'frontShoulders: frontFrontShouldersGlow')
    after('shoulders: backShouldersGlow', 'rearShoulders: backRearShouldersGlow')
  })
})

describe('drawOrder — 지도 번짐 층 그리는 순서 (#141 MM2, 리뷰 반영)', () => {
  const front = ['adductors', 'biceps', 'calves', 'chest', 'core', 'forearms', 'frontShoulders', 'quads', 'shoulders', 'triceps', 'upperBack', 'upperChest'] as const
  const back = ['lats', 'rearShoulders', 'shoulders', 'upperBack'] as const
  const of = (items: { muscle: string; level: number }[]) => regionLevels(items)
  it('가슴 방금 + 상부가슴 회복 중: 상부가슴 층이 가슴 층 뒤에 온다(지도와 칩이 같은 단계)', () => {
    const order = drawOrder(front, of([{ muscle: '가슴', level: 3 }, { muscle: '상부가슴', level: 2 }]))
    expect(order.indexOf('upperChest')).toBeGreaterThan(order.indexOf('chest'))
  })
  it('전면·후면 어깨 방금 + 어깨 회복 중: 옆 어깨 층이 부모 뒤에 온다', () => {
    const level = of([{ muscle: '전면어깨', level: 3 }, { muscle: '후면어깨', level: 3 }, { muscle: '어깨', level: 2 }])
    const f = drawOrder(front, level)
    const b = drawOrder(back, level)
    expect(f.indexOf('shoulders')).toBeGreaterThan(f.indexOf('frontShoulders'))
    expect(b.indexOf('shoulders')).toBeGreaterThan(b.indexOf('rearShoulders'))
  })
  it('그 밖에는 단계가 낮은 것부터(덜 회복된 쪽이 위), 칠하지 않는 층(0)은 빠진다', () => {
    expect(drawOrder(front, of([{ muscle: '이두', level: 3 }, { muscle: '가슴', level: 2 }]))).toEqual(['chest', 'biceps']) // 상부가슴은 가슴을 물려받지 않는다(가슴 번짐 층이 덮는다)
    expect(drawOrder(back, of([{ muscle: '광배', level: 2 }, { muscle: '등 상부', level: 3 }]))).toEqual(['lats', 'upperBack'])
  })
  it('속성: 칠하는 층만 나오고, 하위 층은 부모가 그려지면 늘 부모 뒤다', () => {
    const lv = fc.constantFrom(0, 2, 3)
    fc.assert(fc.property(fc.tuple(lv, lv, lv, lv), ([chest, upper, delt, side]) => {
      const level = of([{ muscle: '가슴', level: chest }, { muscle: '상부가슴', level: upper }, { muscle: '전면어깨', level: delt }, { muscle: '어깨', level: side }])
      const order = drawOrder(front, level)
      expect(order.every((r) => level(r) > 0)).toBe(true)
      expect(order.length).toBe(front.filter((r) => level(r) > 0).length)
      for (const [child, parent] of [['upperChest', 'chest'], ['shoulders', 'frontShoulders']] as const) {
        if (order.includes(child) && order.includes(parent)) expect(order.indexOf(child)).toBeGreaterThan(order.indexOf(parent))
      }
    }))
  })
})
