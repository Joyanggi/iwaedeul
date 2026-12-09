/**
 * 원판 계산 (PLAN v2.5 §7). 바벨 세트의 총무게를 한쪽에 끼울 원판으로 나눈다.
 * 만들 수 없는 무게면 가장 가까운 아래 값으로 끼우고 모자란 총무게를 돌려준다.
 */
export const PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25]
export const BAR_KG = 20
/** 설정에서 고르는 봉(올림픽 20 · 여성용 15 · 짧은 봉 10) */
export const BAR_OPTIONS_KG = [20, 15, 10]
export const PLATE_BAR_KEY = 'plateBarKg'
export const PLATE_KINDS_KEY = 'plateKinds'

export type PlateSetup = { bar: number; plates: number[] }

/** 설정 값(동기화로 들어온 이상한 값 포함)을 믿을 만한 봉·원판으로. 원판이 하나도 안 남으면 기본 전부 */
export function readPlateSetup(barValue: unknown, kindsValue: unknown): PlateSetup {
  const bar = BAR_OPTIONS_KG.includes(barValue as number) ? barValue as number : BAR_KG
  const plates = Array.isArray(kindsValue) ? PLATES_KG.filter((p) => kindsValue.includes(p)) : []
  return { bar, plates: plates.length ? plates : PLATES_KG }
}

const round = (kg: number) => Math.round(kg * 100) / 100

/**
 * 봉보다 가벼우면 null. 큰 원판부터 끼우면 원판을 일부만 고른 경우 틀린다(25·20·10만 있고 한쪽 40 → 25+10 대신 20+20)
 * — 한쪽 무게 이하에서 가장 가까운 값을, 같으면 원판이 가장 적은 조합으로 찾는다.
 */
export function platesPerSide(total: number, { bar, plates: kinds }: PlateSetup = { bar: BAR_KG, plates: PLATES_KG }): { plates: number[]; shortKg: number } | null {
  if (!(total >= bar)) return null
  // 모든 원판이 0.25 kg의 배수라 그 단위의 정수로 센다
  const units = (kg: number) => Math.round(kg * 4)
  const target = Math.floor(round((total - bar) / 2) * 4 + 1e-9)
  const fewest: (number | undefined)[] = [0]
  const lastPlate: number[] = []
  for (let sum = 1; sum <= target; sum++) {
    for (const plate of kinds) {
      const before = fewest[sum - units(plate)]
      if (before !== undefined && (fewest[sum] === undefined || before + 1 < fewest[sum]!)) {
        fewest[sum] = before + 1
        lastPlate[sum] = plate
      }
    }
  }
  let reached = target
  while (fewest[reached] === undefined) reached--
  const plates: number[] = []
  for (let sum = reached; sum > 0; sum -= units(lastPlate[sum])) plates.push(lastPlate[sum])
  return { plates: plates.sort((a, b) => b - a), shortKg: round((total - bar) - reached / 2) }
}

/** "한쪽 20 + 5 + 2.5 kg (봉 20)" · 봉만이면 "원판 없이 봉만 (20 kg)" */
export function plateText(total: number, setup: PlateSetup = { bar: BAR_KG, plates: PLATES_KG }): string | null {
  const bar = setup.bar
  const result = platesPerSide(total, setup)
  if (!result) return null
  const base = result.plates.length ? `한쪽 ${result.plates.join(' + ')} kg (봉 ${bar})` : `원판 없이 봉만 (${bar} kg)`
  return result.shortKg > 0 ? `${base} · 한쪽 ${result.shortKg / 2} kg 모자라요` : base
}
