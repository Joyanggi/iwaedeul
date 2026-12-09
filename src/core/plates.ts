/**
 * 원판 계산 (PLAN v2.5 §7). 바벨 세트의 총무게를 한쪽에 끼울 원판으로 나눈다.
 * 만들 수 없는 무게면 가장 가까운 아래 값으로 끼우고 모자란 총무게를 돌려준다.
 */
export const PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25]
export const BAR_KG = 20

const round = (kg: number) => Math.round(kg * 100) / 100

/** 봉보다 가벼우면 null */
export function platesPerSide(total: number, bar = BAR_KG): { plates: number[]; shortKg: number } | null {
  if (!(total >= bar)) return null
  let side = round((total - bar) / 2)
  const plates: number[] = []
  for (const plate of PLATES_KG) while (side >= plate) { plates.push(plate); side = round(side - plate) }
  return { plates, shortKg: round(side * 2) }
}

/** "한쪽 20 + 5 + 2.5 kg (봉 20)" · 봉만이면 "원판 없이 봉만 (20 kg)" */
export function plateText(total: number, bar = BAR_KG): string | null {
  const result = platesPerSide(total, bar)
  if (!result) return null
  const base = result.plates.length ? `한쪽 ${result.plates.join(' + ')} kg (봉 ${bar})` : `원판 없이 봉만 (${bar} kg)`
  return result.shortKg > 0 ? `${base} · 한쪽 ${result.shortKg / 2} kg 모자라요` : base
}
