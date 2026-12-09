import { describe, expect, it } from 'vitest'
import { exerciseCatalogEquipment, exerciseCatalogName, exerciseSearchRank, exerciseSearchTerms, localizeExercise } from './exerciseSearch'
import { BUNDLED_EXERCISES } from './seed'
import type { Exercise } from './types'

const exercise = (id: string) => BUNDLED_EXERCISES.find((item) => item.id === id)!

describe('운동 카탈로그 검색', () => {
  it('기존 종목을 한국어로 표시하고 원본 이름과 현장 용어로 찾는다', () => {
    const abductor = exercise('library-thigh-abductor')
    expect(abductor.shortName).toBe('힙 어브덕션 머신') // 시드부터 한국어 — 영어 원래 이름은 별칭으로 남는다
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

/** v2.6 실기기 버그 1 — 라이브러리 종목이 영어로 보였다(GM369 가져오기 미리보기·운동 중 화면) */
describe('localizeExercise (한국어 표시 이름)', () => {
  const FIVE: Record<string, [string, string]> = {
    'library-thigh-abductor': ['Thigh Abductor', '힙 어브덕션 머신'],
    'library-underhand-cable-pulldowns': ['Underhand Cable Pulldowns', '언더그립 랫풀다운'],
    'library-lying-triceps-press': ['Lying Triceps Press', '라잉 트라이셉스 익스텐션'],
    'library-straight-arm-pulldown': ['Straight-Arm Pulldown', '스트레이트 암 풀다운'],
    'library-tricep-dumbbell-kickback': ['Tricep Dumbbell Kickback', '덤벨 킥백'],
  }
  /** 옛 기기에 저장된 모양: 영어 이름 그대로 */
  const stored = (id: string, english: string): Exercise => ({
    id, name: english, shortName: english, cueTip: '', compensationSigns: [], catalog: { primary: ['등'], aliases: [] },
  })

  for (const [id, [english, korean]] of Object.entries(FIVE)) {
    it(`${id}: 저장된 영어 이름 "${english}"을 읽을 때 "${korean}"로 보여 주고, 영어로도 찾는다`, () => {
      const shown = localizeExercise(stored(id, english))
      expect(shown.name).toBe(korean)
      expect(shown.shortName).toBe(korean)
      expect(exerciseSearchRank(shown, exerciseSearchTerms(english))).toBe(0)
      expect(exerciseSearchRank(shown, exerciseSearchTerms(korean))).toBe(0)
    })
    it(`${id}: 번들 시드도 처음부터 한국어이고 영어 이름이 별칭에 남는다`, () => {
      const seeded = exercise(id)
      expect(seeded.shortName).toBe(korean)
      expect(seeded.catalog?.aliases).toContain(english)
    })
  }

  it('두 번 불러도 같다 — 별칭이 늘지 않는다', () => {
    const once = localizeExercise(stored('library-thigh-abductor', 'Thigh Abductor'))
    expect(localizeExercise(once)).toBe(once)
    expect(once.catalog?.aliases?.filter((a) => a === 'Thigh Abductor')).toHaveLength(1)
  })

  it('내 종목은 같은 id여도 건드리지 않는다', () => {
    const mine = { ...stored('library-thigh-abductor', 'Thigh Abductor'), custom: true as const }
    expect(localizeExercise(mine)).toBe(mine)
  })

  it('한국어 이름 표에 없는 종목은 그대로다', () => {
    const plain = stored('library-no-such', 'No Such Machine')
    expect(localizeExercise(plain)).toBe(plain)
  })

  it('표에 있는 종목은 모두 번들에 있고 한국어 이름으로 보인다', () => {
    for (const id of ['library-leverage-chest-press', 'library-v-bar-pulldown', 'library-reverse-hyperextension']) {
      expect(exercise(id).shortName).toBe(exerciseCatalogName(exercise(id)))
    }
  })
})

describe('힙 어덕션 — 같은 이름이 두 번 보이지 않는다', () => {
  it('라이브러리 쪽(library-thigh-adductor)은 숨기고, 이너 타이·고관절 내전 별칭은 번들 hip-adduction에만 있다', () => {
    expect(exercise('library-thigh-adductor').catalogHidden).toBe(true)
    expect(exercise('hip-adduction').catalogHidden).toBeUndefined()
    const visible = BUNDLED_EXERCISES.filter((e) => !e.catalogHidden && exerciseSearchRank(e, exerciseSearchTerms('힙 어덕션 머신')) === 0)
    expect(visible.map((e) => e.id)).toEqual(['hip-adduction'])
    for (const term of ['이너 타이', '고관절 내전', '어덕터', 'Thigh Adductor']) {
      expect(BUNDLED_EXERCISES.filter((e) => !e.catalogHidden && exerciseSearchRank(e, exerciseSearchTerms(term)) === 0).map((e) => e.id)).toEqual(['hip-adduction'])
    }
  })
})
