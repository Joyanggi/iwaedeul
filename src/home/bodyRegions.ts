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
