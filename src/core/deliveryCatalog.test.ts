import { describe, expect, it } from 'vitest'
import { searchDeliveryFoods } from './deliveryCatalog'
import { publicFoodPortion } from './publicFood'

describe('배달 메뉴 영양값', () => {
  it('브랜드, 별칭과 메뉴를 찾고 원본 중량으로 계산한다', () => {
    const [food] = searchDeliveryFoods('비비큐 황금올리브 닭다리')
    expect(food).toMatchObject({ name: '황금올리브치킨 닭다리', basis: 100, kcal: 243.78, proteinG: 20.78 })
    expect(publicFoodPortion(food, '50')).toEqual({
      name: '황금올리브치킨 닭다리 (BBQ)', count: 1, qty: '50g', kcal: 121.89, proteinG: 10.39,
    })
    expect(searchDeliveryFoods('도미노 슈퍼슈프림')[0].basis).toBe(150)
    expect(searchDeliveryFoods('교촌 허니콤보')[0].sourceUrl).toContain('kyochon.com')
    expect(searchDeliveryFoods('없는 배달')).toEqual([])
  })
})
