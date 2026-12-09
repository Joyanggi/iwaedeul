import { describe, expect, it } from 'vitest'
import { exerciseCatalogName, exerciseSearchRank, exerciseSearchTerms } from './exerciseSearch'
import { BUNDLED_EXERCISES } from './seed'
import { validateExercise } from './routineEdit'
import { isSyncedKey } from './syncPlan'

/** v2.6 WK4 — 종목 이름 별칭(7.2 표의 "표에 더하는 이름")과 새 번들 종목. 프로그램 글·순서·숫자는 쓰지 않는다 */
const ALIASES: Record<string, string[]> = {
  'library-barbell-bench-press-medium-grip': ['벤치 프레스'],
  'db-incline-press': ['덤벨 인클라인 벤치 프레스'],
  'library-dips-triceps-version': ['딥스', '평행봉 딥스', '중량 딥스', '웨이티드 딥스'],
  'library-thigh-abductor': ['힙 어브덕션', '아웃 타이'],
  'library-barbell-squat': ['스쿼트'],
  'library-bent-over-barbell-row': ['바벨 로우'],
  'library-underhand-cable-pulldowns': ['언더그립 랫풀다운', '리버스 그립 랫풀다운'],
  'library-lying-triceps-press': ['라잉 트라이셉스 익스텐션', '스컬 크러셔'],
  'library-triceps-pushdown-rope-attachment': ['케이블 로프 푸쉬다운', '로프 푸쉬다운', '로프 푸시다운'],
  'library-standing-military-press': ['오버헤드 프레스', 'OHP'],
  'rear-delt-fly': ['리버스 펙덱 플라이'],
  'library-barbell-deadlift': ['데드리프트', '컨벤셔널 데드리프트'],
  'library-straight-arm-pulldown': ['케이블 암 풀다운'],
  'library-tricep-dumbbell-kickback': ['덤벨 킥백', '트라이셉스 킥백'],
  'iwaedeul-bulgarian-split-squat': ['불가리안 스플릿 스쿼트', 'Bulgarian Split Squat'],
  'iwaedeul-underhand-seated-row': ['언더그립 시티드 케이블 로우', '언더그립 시티드 로우', '리버스 그립 시티드 로우'],
}

/** 가져오기 이름 연결의 후보 정의(5.3): 숨김이 아니고 부위가 있는 종목 */
const candidates = BUNDLED_EXERCISES.filter((e) => !e.catalogHidden && (e.catalog?.primary?.length ?? 0) > 0)
const exactIds = (name: string) => candidates.filter((e) => exerciseSearchRank(e, exerciseSearchTerms(name)) === 0).map((e) => e.id)

describe('WK4 종목 별칭', () => {
  for (const [id, names] of Object.entries(ALIASES)) {
    for (const name of names) {
      it(`"${name}"은 ${id}와 정확히 맞는다 — 후보 중 rank 0이 그 종목 하나뿐이다(충돌 없음)`, () => {
        expect(exactIds(name)).toEqual([id])
      })
    }
  }

  it('그립·장비가 다른 운동은 잇지 않는다 — 언더 그립 시티드 로우는 시티드 케이블 로우가 아니라 새 번들 종목이다', () => {
    expect(exactIds('시티드 케이블 로우')).not.toContain('iwaedeul-underhand-seated-row')
    expect(exactIds('벤치 프레스')).not.toContain('db-bench-press')
  })

  it('표시 이름이 영어인 라이브러리 항목은 한국어 이름이 맨 앞이다', () => {
    const byId = (id: string) => BUNDLED_EXERCISES.find((e) => e.id === id)!
    expect(exerciseCatalogName(byId('library-underhand-cable-pulldowns'))).toBe('언더그립 랫풀다운')
    expect(exerciseCatalogName(byId('library-tricep-dumbbell-kickback'))).toBe('덤벨 킥백')
    expect(exerciseCatalogName(byId('library-lying-triceps-press'))).toBe('라잉 트라이셉스 익스텐션')
  })
})

describe('WK4 새 번들 종목 두 개', () => {
  const ids = ['iwaedeul-bulgarian-split-squat', 'iwaedeul-underhand-seated-row']
  const found = ids.map((id) => BUNDLED_EXERCISES.find((e) => e.id === id))

  it('BUNDLED_EXERCISES에 있고 validateExercise를 통과한다 — 팁·보상작용 문구는 비어 있다', () => {
    for (const exercise of found) {
      expect(exercise).toBeDefined()
      const others = BUNDLED_EXERCISES.filter((e) => e.id !== exercise!.id)
      expect(validateExercise({ name: exercise!.name, shortName: exercise!.shortName }, others)).toEqual([])
      expect(exercise!.cueTip).toBe('')
      expect(exercise!.compensationSigns).toEqual([])
      expect(exercise!.custom).toBeUndefined()
    }
  })

  it('번들 종목이라 동기화하지 않는다', () => {
    expect(isSyncedKey('exercises', 'iwaedeul-bulgarian-split-squat')).toBe(false)
    expect(isSyncedKey('exercises', 'iwaedeul-underhand-seated-row')).toBe(false)
  })
})
