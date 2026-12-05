import type { PublicFood } from './publicFood'
import { normalizeCatalogSearch as compact } from './catalogSearch'

const bbq = 'https://dt.bbq.co.kr/menu/menuView.asp?midx='
const domino = 'https://web.dominos.co.kr/contents/deliveryIngredient'
const menus = [
  ['bbq-2247', 'BBQ', '황금올리브치킨', 100, 253.72, 18.77, bbq + '2247'],
  ['bbq-2248', 'BBQ', '황금올리브치킨 닭다리', 100, 243.78, 20.78, bbq + '2248'],
  ['bbq-2259', 'BBQ', '황금올리브치킨 순살', 100, 311.14, 21.39, bbq + '2259'],
  ['bbq-2284', 'BBQ', '황금올리브치킨 콤보', 100, 288.34, 20.94, bbq + '2284'],
  ['bbq-2253', 'BBQ', '자메이카 통다리구이', 100, 201.48, 20.6, bbq + '2253'],
  ['bbq-30358', 'BBQ', '뿜치킹', 100, 302.04, 22.33, bbq + '30358'],
  ['bbq-2397', 'BBQ', '황금올리브치킨 블랙페퍼 콤보', 100, 349.15, 18.69, bbq + '2397'],
  ['kyochon-30164', '교촌치킨', '허니콤보', 100, 320, 19, 'https://www.kyochon.com/menu/view.asp?id=30164'],
  ['domino-super-supreme-l', '도미노피자', '슈퍼슈프림 피자 오리지널 L', 150, 335, 16, domino],
] as const

export function searchDeliveryFoods(query: string): PublicFood[] {
  const term = compact(query)
  const words = query.trim().split(/\s+/).map(compact).filter(Boolean)
  return menus.filter(([, brand, name]) => {
    const search = compact(brand + name + (brand === 'BBQ' ? '비비큐 치킨' : ''))
    return !term || search.includes(term) || words.every((word) => search.includes(word))
  }).map(([id, brand, name, basis, kcal, proteinG, sourceUrl]) => ({
    id, name, brand, basis, kcal, proteinG, carbsG: null, fatG: null, unit: 'g',
    source: `공식 영양정보 · ${brand}`, sourceUrl, packaged: 0, packageSize: null, serving: null,
  }))
}
