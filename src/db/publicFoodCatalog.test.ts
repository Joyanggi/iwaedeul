import Database from 'better-sqlite3'
import { afterAll, describe, expect, it } from 'vitest'
import { defaultPublicFoodAmount, publicFoodPortion, publicFoodQuery, type PublicFood } from '../core/publicFood'

const db = new Database('assets/public-foods-2026-12-brands.db', { readonly: true })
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

  it('마이프로틴 코리아 공식 영양표를 맛별로 찾고 100g 기준에 1회 제공량을 구분한다', () => {
    const isolate = search('마이프로틴 아이솔레이트 흑당', true).find((food) => food.name === '임팩트 웨이 아이솔레이트 흑당 밀크티')!
    expect(isolate).toMatchObject({
      brand: '마이프로틴', basis: 100, unit: 'g', serving: 29, packageSize: null, kcal: 349, proteinG: 78, carbsG: 6.1, fatG: 1.1,
      source: '제품 표시사항 · 마이프로틴 코리아',
    })
    expect(isolate.sourceUrl).toMatch(/^https:\/\/www\.myprotein\.co\.kr\/p\//)
    expect(publicFoodPortion(isolate, String(defaultPublicFoodAmount(isolate)))).toMatchObject({ qty: '29g', proteinG: 22.62 })
    expect(search('myprotein', true).every((food) => food.brand === '마이프로틴')).toBe(true)
  })

  it('써브웨이는 공식 표기와 흔한 표기로 모두 찾고 공개하지 않는 탄수화물·지방은 비운다', () => {
    const viaOldSpelling = search('서브웨이 로티세리 바비큐', true)
    expect(viaOldSpelling.map(({ id }) => id)).toEqual(search('써브웨이 로티세리 바비큐', true).map(({ id }) => id))
    const sandwich = viaOldSpelling.find((food) => food.name === '로티세리 바비큐 치킨 샌드위치')!
    expect(sandwich).toMatchObject({ brand: '써브웨이', basis: 249, unit: 'g', packageSize: 249, kcal: 327, proteinG: 29.1, carbsG: null, fatG: null })
    expect(defaultPublicFoodAmount(sandwich)).toBe(249)
    expect(publicFoodPortion(sandwich, '249')).not.toHaveProperty('carbsG')
    expect(search('서브웨이 머쉬룸 수프', true).map(({ name }) => name).sort()).toEqual(['머쉬룸 수프 (레귤러)', '머쉬룸 수프 (하프)'])
  })

  it('제조사 공식 표시 항목은 id·출처·열량 검산이 모두 맞고 기존 음식 id를 바꾸지 않는다', () => {
    const official = db.prepare<[], PublicFood>("SELECT * FROM catalog_foods WHERE id LIKE 'O-%'").all()
    expect(official.length).toBeGreaterThan(100)
    for (const food of official) {
      expect(food.sourceUrl, food.id).toMatch(/^https:\/\//)
      expect(food.packaged, food.id).toBe(1)
      const { kcal, proteinG, carbsG, fatG } = food
      expect(kcal, food.id).not.toBeNull()
      if (proteinG !== null && carbsG !== null && fatG !== null) {
        const estimate = 4 * proteinG + 4 * carbsG + 9 * fatG
        expect(Math.abs(kcal! - estimate), food.id).toBeLessThanOrEqual(Math.max(0.15 * estimate, 10))
      }
    }
    expect(db.prepare("SELECT COUNT(*) AS n FROM catalog_foods WHERE id = 'P123-201020300-6281'").get()).toEqual({ n: 1 })
    expect(db.prepare("SELECT COUNT(*) AS n FROM catalog_foods WHERE id NOT LIKE 'O-%' AND source LIKE '제품 표시사항%'").get()).toEqual({ n: 5 })
  })

  it('큰 식품사·편의점·마트 제품이 들어 있고 이름이 비거나 음수 영양이 없다', () => {
    expect(search('신라면')[0]).toMatchObject({ name: '신라면', brand: '농심' })
    expect(search('CU 도시락', true).some((food) => food.brand === 'CU(BGF리테일)')).toBe(true)
    expect(search('GS25', true).some((food) => food.brand === 'GS리테일')).toBe(true)
    expect(search('costco', true).some((food) => food.brand === '코스트코')).toBe(true)
    expect(db.prepare("SELECT COUNT(*) AS n FROM catalog_foods WHERE TRIM(name) = '' OR kcal < 0 OR proteinG < 0 OR carbsG < 0 OR fatG < 0 OR basis <= 0").get()).toEqual({ n: 0 })
  })
})
