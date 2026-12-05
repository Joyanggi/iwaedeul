import Database from 'better-sqlite3'
import { afterAll, describe, expect, it } from 'vitest'
import { defaultPublicFoodAmount, publicFoodPortion, publicFoodQuery, type PublicFood } from '../core/publicFood'

const db = new Database('assets/public-foods-2026-12-packaged.db', { readonly: true })
afterAll(() => db.close())

function search(text: string, packagedOnly = false) {
  const query = publicFoodQuery(text, packagedOnly)
  return query ? db.prepare<Array<string | number>, PublicFood>(query.sql).all(...query.params) : []
}

describe('번들 공용 음식 DB', () => {
  it('원재료와 조리 음식을 검색하고 공식 기준량과 출처를 유지한다', () => {
    const apple = search('  사과 생것 ')[0]
    expect(apple).toMatchObject({ name: '사과 · 생것', basis: 100, unit: 'g', kcal: 57, source: '농촌진흥청' })
    expect(search('김치찌개')[0]).toMatchObject({ name: '김치찌개', basis: 100, unit: 'g', kcal: 61 })
    expect(search('닭 가슴살').some(({ name }) => name.startsWith('닭고기 · 가슴'))).toBe(true)
    expect(search('삶은 계란').some(({ name }) => name.includes('달걀 · 삶은것'))).toBe(true)
  })

  it('숫자만 사용하여 환산하고 조회된 영양만 기록으로 가져온다', () => {
    const apple = search('사과 생것')[0]
    expect(publicFoodPortion(apple, '150')).toEqual({
      name: '사과 · 생것', qty: '150g', count: 1, kcal: 85.5, proteinG: 0.3, carbsG: 21.17, fatG: 0.99,
    })
    const stewByVolume = search('김치찌개').find(({ unit }) => unit === 'mL')!
    expect(publicFoodPortion({ ...stewByVolume, carbsG: null, fatG: 0 }, '50')).toMatchObject({ qty: '50mL', kcal: 9.5, fatG: 0 })
    expect(publicFoodPortion({ ...stewByVolume, carbsG: null }, '50')).not.toHaveProperty('carbsG')
    expect(publicFoodPortion(apple, '0')).toBeNull()
    expect(publicFoodPortion(apple, '100mL')).toBeNull()
  })

  it('검색은 빈 입력을 건너뛰고 결과 수를 제한한다', () => {
    expect(search('%_')).toEqual([])
    const rows = search('밥')
    expect(rows).toHaveLength(40)
    expect(new Set(rows.map(({ id }) => id)).size).toBe(40)
  })

  it('제품명과 브랜드 별칭, 용량으로 제조사 표시값을 찾는다', () => {
    const rice = search('CJ 햇반210g', true)[0]
    expect(rice).toMatchObject({
      name: '햇반', brand: 'CJ제일제당', packageSize: 210, basis: 210, kcal: 315, proteinG: 5,
      source: '제품 표시사항 · CJ제일제당',
    })
    expect(search('햇반', true).filter((food) => food.name === '햇반' && food.packageSize === 210)).toHaveLength(1)
    expect(search('햇반210g', true).every((food) => food.packageSize === 210 || food.packageSize === null)).toBe(true)
    expect(search('햇반 210 g', true).map(({ id }) => id)).toEqual(search('햇반210g', true).map(({ id }) => id))
    expect(search('닥터유 40g', true).some((food) => food.packageSize === 350 && food.name.includes('40 g'))).toBe(true)
    const coconut = search('셀렉스 코코넛 330mL', true).find((food) => food.sourceUrl)
    expect(coconut).toMatchObject({ packageSize: 330, basis: 330, kcal: 90, proteinG: 20, carbsG: 4.5 })
    expect(publicFoodPortion(coconut!, '165')).toMatchObject({ qty: '165mL', kcal: 45, proteinG: 10, carbsG: 2.25, fatG: 0 })
  })

  it('단백질 음료 용량을 먼저 쓰고 큰 제품은 포장과 참고량을 구분한다', () => {
    const drink = search('더:단백 초코 250ml', true).find((food) => food.name === '더단백드링크 초코')!
    expect(drink).toMatchObject({ basis: 250, serving: 200, packageSize: 250, source: '제품 표시사항 · 빙그레' })
    expect(defaultPublicFoodAmount(drink)).toBe(250)
    expect(publicFoodPortion(drink, '250')).toMatchObject({ qty: '250mL', proteinG: 20 })
    expect(defaultPublicFoodAmount({ ...drink, packageSize: 4500 })).toBe(200)
    expect(defaultPublicFoodAmount({ ...drink, packageSize: 400 })).toBe(200)
    expect(defaultPublicFoodAmount({ ...drink, basis: 100, packageSize: 4500, serving: null })).toBe(100)
    const double = search('더단백 더블초코 350ml', true)[0]
    expect(publicFoodPortion(double, '350')).toMatchObject({ kcal: 182, proteinG: 40 })
    expect(publicFoodPortion(double, '350')).not.toHaveProperty('carbsG')
    const appleQuery = search('사과 생것', true)
    expect(appleQuery.every((food) => food.packaged === 1)).toBe(true)
    expect(appleQuery.some((food) => food.name === '사과 · 생것')).toBe(false)
  })
})
