import Database from 'better-sqlite3'
import { afterAll, describe, expect, it } from 'vitest'
import { publicFoodPortion, publicFoodQuery, type PublicFood } from '../core/publicFood'

const db = new Database('assets/public-foods-2026-12.db', { readonly: true })
afterAll(() => db.close())

function search(text: string) {
  const query = publicFoodQuery(text)
  return query ? db.prepare<string[], PublicFood>(query.sql).all(...query.params) : []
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
})
