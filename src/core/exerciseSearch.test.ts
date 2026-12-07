import { describe, expect, it } from 'vitest'
import { exerciseCatalogEquipment, exerciseCatalogName, exerciseSearchRank, exerciseSearchTerms } from './exerciseSearch'
import { BUNDLED_EXERCISES } from './seed'

const exercise = (id: string) => BUNDLED_EXERCISES.find((item) => item.id === id)!

describe('운동 카탈로그 검색', () => {
  it('기존 종목을 한국어로 표시하고 원본 이름과 현장 용어로 찾는다', () => {
    const abductor = exercise('library-thigh-abductor')
    expect(abductor.shortName).toBe('Thigh Abductor')
    expect(exerciseCatalogName(abductor)).toBe('힙 어브덕션 머신')
    for (const term of ['힙 아웃', 'Thigh Abductor', '고관절 외전']) {
      expect(exerciseSearchRank(abductor, exerciseSearchTerms(term))).toBe(0)
    }
  })

  it('초성만 쳐도 찾는다(ㅇㅂㄷㅅ → 어브덕션, ㅅㄹㄹ → 사레레)', () => {
    const abductor = exercise('library-thigh-abductor')
    expect(exerciseSearchRank(abductor, exerciseSearchTerms('ㅎㅇㅂ'))).toBe(1)
    expect(exerciseSearchRank(abductor, exerciseSearchTerms('ㅇㅂㄷㅅ'))).toBe(2)
    expect(exerciseSearchRank(abductor, exerciseSearchTerms('ㅅㅋㅌ'))).toBe(Infinity)
    expect(exerciseSearchRank(exercise('library-side-lateral-raise'), exerciseSearchTerms('ㅅㄹㄹ'))).toBe(1)
  })

  it('기구와 주 부위를 검색할 때 순서와 무관하게 모두 확인한다', () => {
    const smith = exercise('library-smith-machine-overhead-shoulder-press')
    expect(exerciseCatalogEquipment(smith)).toEqual(['머신', '스미스 머신'])
    expect(exerciseSearchRank(smith, exerciseSearchTerms('어깨 스미스'))).toBeLessThan(Infinity)
    expect(exerciseSearchRank(smith, exerciseSearchTerms('케이블 스쿼트'))).toBe(Infinity)
  })

  it('추가된 종목마다 독립적인 ID가 있고 보조 딥스는 보조 중량으로 기록한다', () => {
    expect(new Set(BUNDLED_EXERCISES.map(({ id }) => id)).size).toBe(BUNDLED_EXERCISES.length)
    const dip = exercise('iwaedeul-assisted-dip')
    expect(dip.inverseWeight).toBe(true)
    expect(exerciseSearchRank(dip, exerciseSearchTerms('보조 딥스'))).toBe(0)
    expect(exerciseSearchRank(exercise('iwaedeul-v-squat'), exerciseSearchTerms('V 스쿼트'))).toBe(0)
  })
})
