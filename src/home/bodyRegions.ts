import { doneSets, routineExerciseOfEntry } from '../core/derive'
import type { MuscleKey, RoutineTemplate, Session } from '../core/types'
import { colors } from '../ui/tokens'
import type { PartKey } from '../ui/tones'

export type Region = 'chest' | 'upperChest' | 'shoulders' | 'frontShoulders' | 'rearShoulders' | 'biceps' | 'triceps' | 'arms' |
  'forearms' | 'core' | 'upperBack' | 'lats' | 'lowerBack' | 'hips' | 'quads' | 'hamstrings' | 'adductors' | 'calves' | 'legs'

function bodyRegion(name: string): Region | undefined {
  const key = name.toLowerCase().replace(/[\s_-]/g, '')
  if (/상부가슴|윗가슴|upperchest/.test(key)) return 'upperChest'
  if (/가슴|흉근|chest|pec/.test(key)) return 'chest'
  if (/후면어깨|후면삼각근|reardelt/.test(key)) return 'rearShoulders'
  if (/전면어깨|전면삼각근|frontdelt/.test(key)) return 'frontShoulders'
  if (/어깨|삼각근|delt|shoulder/.test(key)) return 'shoulders'
  if (/전완|forearm/.test(key)) return 'forearms'
  if (/이두|biceps/.test(key)) return 'biceps'
  if (/삼두|triceps/.test(key)) return 'triceps'
  if (/팔|^arms?$/.test(key)) return 'arms'
  if (/코어|복근|복부|core|abs/.test(key)) return 'core'
  if (/허리|척추기립근|lowerback|erector/.test(key)) return 'lowerBack'
  if (/등상부|상부등|등두께|승모|upperback|traps/.test(key)) return 'upperBack'
  if (/광배|^등$|^back$|lats/.test(key)) return 'lats'
  if (/엉덩이|둔근|glute|^hips?$/.test(key)) return 'hips'
  if (/내전근|adductor/.test(key)) return 'adductors'
  if (/햄스트링|대퇴이두|hamstring/.test(key)) return 'hamstrings'
  if (/대퇴사두|허벅지앞|quad/.test(key)) return 'quads'
  if (/종아리|비복근|가자미근|calf|calves/.test(key)) return 'calves'
  if (/하체|^다리$|^legs?$/.test(key)) return 'legs'
}

/**
 * 부위 이름별 단계를 몸 그림 영역별 단계로 — 볼륨·회복 보기가 같이 쓴다(PLAN v2.8 GR2).
 * 한 영역에 여러 부위면 큰 단계(회복 단계는 클수록 덜 회복이라 "가장 덜 회복된" 쪽), 영역이 없는 부위("전신")는 칠하지 않는다.
 * 자기 영역 값이 넓은 영역(어깨·팔·다리)보다 먼저다.
 */
/** 하위 층(부모 층 안을 잘라 낸 것) → 부모 층 */
const PARENT: Partial<Record<Region, Region[]>> = { upperChest: ['chest'], shoulders: ['frontShoulders', 'rearShoulders'] }
/**
 * 지도 번짐 층을 그리는 순서(#141 MM2): 단계가 낮은 것부터 — 번짐이 겹치면 덜 회복된 쪽이 위에 온다. 단 하위 층(윗가슴·옆 어깨)은
 * 단계와 상관없이 늘 부모 층 뒤에 그린다 — 부모가 덮으면 지도와 칩이 다른 단계를 말한다(리뷰 반영, 지휘자 결정 2026-12-15).
 * 칠하지 않는 층(0)은 뺀다. 같은 키는 들어온 순서(부모가 하위보다 앞 — muscleMapAssets 키 순서)를 지킨다.
 */
export function drawOrder<T extends Region>(regions: readonly T[], level: (region: Region) => number): T[] {
  const key = (region: Region) => Math.max(level(region), ...(PARENT[region] ?? []).filter((p) => regions.includes(p as T)).map(level))
  return regions.filter((region) => level(region) > 0).sort((a, b) => key(a) - key(b))
}

export function regionLevels(items: { muscle: string; level: number }[]): (region: Region) => number {
  const regions = new Map<Region, number>()
  for (const { muscle, level } of items) {
    const region = bodyRegion(muscle)
    if (region) regions.set(region, Math.max(regions.get(region) ?? 0, level))
  }
  return (region) => {
    const fallback = region === 'biceps' || region === 'triceps' ? 'arms'
      : region === 'quads' || region === 'hamstrings' ? 'legs' : undefined
    const broad = region === 'rearShoulders' || region === 'frontShoulders' ? regions.get('shoulders') : undefined
    return regions.get(region) ?? broad ?? (fallback ? regions.get(fallback) : undefined) ?? 0
  }
}

const REGION_PART: Record<Region, Exclude<PartKey, 'cardio'>> = {
  chest: 'chest', upperChest: 'chest',
  shoulders: 'shoulders', frontShoulders: 'shoulders', rearShoulders: 'shoulders',
  biceps: 'arms', triceps: 'arms', arms: 'arms', forearms: 'arms',
  core: 'core',
  upperBack: 'back', lats: 'back', lowerBack: 'back',
  hips: 'legs', quads: 'legs', hamstrings: 'legs', adductors: 'legs', calves: 'legs', legs: 'legs',
}
const PART_ORDER = Object.keys(colors.light.chartPart) as PartKey[]
/** 부위 칩·점의 이름(PLAN v2.9 3.1 부위 색 표) — 색만으로 말하지 않는다 */
export const PART_LABEL: Record<PartKey, string> = { chest: '가슴', back: '등', shoulders: '어깨', arms: '팔', legs: '하체', core: '코어', cardio: '유산소' }

/** 부위 이름 → 부위 색 키(PLAN v2.9 DS3). 근육 지도와 같은 판정(bodyRegion)이고, 영역이 없는 이름("전신"·자유 입력)은 undefined — 칩을 그리지 않는다 */
export function partOf(muscle: MuscleKey): PartKey | undefined {
  const region = bodyRegion(muscle)
  return region && REGION_PART[region]
}

/**
 * 그날 세션들의 부위 점(PLAN v2.9 DS6): 끝낸 세트를 종목의 **주 부위**(대체 수행은 원 종목 — T8)로만 세어 많은 순 최대 3개.
 * 보조 부위 0.5세트(⓪d)는 넣지 않는다. 같은 세트 수면 부위 색 순서(가슴·등·어깨·팔·하체·코어)
 */
export function dayParts(sessions: Session[], routineOf: (id: string) => RoutineTemplate | undefined): PartKey[] {
  const sets = new Map<PartKey, number>()
  for (const session of sessions) {
    const routine = routineOf(session.routineId)
    if (!routine) continue
    for (const entry of session.entries) {
      const n = doneSets(entry).length
      const planned = n ? routineExerciseOfEntry(routine, entry, session.dayId) : undefined
      const part = planned && !planned.cardio ? partOf(planned.muscle) : undefined
      if (part) sets.set(part, (sets.get(part) ?? 0) + n)
    }
  }
  return [...sets].sort(([a, x], [b, y]) => y - x || PART_ORDER.indexOf(a) - PART_ORDER.indexOf(b)).slice(0, 3).map(([part]) => part)
}
