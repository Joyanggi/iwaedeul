import { describe, expect, it } from 'vitest'
import { exerciseSearchNames, exerciseSearchRank, exerciseSearchTerms } from './exerciseSearch'
import { managedExercise } from './managedCatalog'
import { BUNDLED_EXERCISES } from './seed'

/** v2.9 운동 목록 보강 — 번들 카탈로그 데이터 검사. 근거·출처는 src/data/exercise-library.sources.md */
const strength = BUNDLED_EXERCISES.filter((e) => !e.cardioType)
const byId = (id: string) => BUNDLED_EXERCISES.find((e) => e.id === id)!
/** 앱이 쓰는 부위 이름(몸 그림·부위 칩·볼륨이 같은 이름으로 묶는다) */
const MUSCLES = new Set(['가슴', '상부가슴', '어깨', '측면어깨', '전면어깨', '후면어깨', '광배', '등', '등 두께', '승모근', '허리',
  '이두', '삼두', '전완', '코어', '대퇴사두', '햄스트링', '둔근', '내전근', '외전근', '종아리', '목', '유산소'])

describe('번들 카탈로그 데이터', () => {
  it('id가 겹치지 않고, 보이는 종목의 이름·짧은 이름도 서로 겹치지 않는다(validateExercise 규칙)', () => {
    expect(new Set(BUNDLED_EXERCISES.map((e) => e.id)).size).toBe(BUNDLED_EXERCISES.length)
    const owners = new Map<string, string>()
    // 숨긴 중복 항목(library-thigh-adductor)은 같은 머신의 번들 종목과 이름이 같다 — exerciseSearch duplicateOfBundled
    for (const e of BUNDLED_EXERCISES.filter((row) => !row.catalogHidden)) {
      for (const label of new Set([e.name, e.shortName])) {
        expect(owners.get(label), `${e.id} "${label}"`).toBeUndefined()
        owners.set(label, e.id)
      }
    }
  })

  it('모든 종목에 주동근이 있고, 부위 이름은 앱 부위 목록 안이며, 보조근에 주동근을 겹쳐 두지 않는다', () => {
    for (const { id, catalog } of BUNDLED_EXERCISES) {
      expect(catalog?.primary.length, id).toBeGreaterThan(0)
      for (const muscle of [...catalog!.primary, ...(catalog!.secondary ?? [])]) expect(MUSCLES.has(muscle), `${id} ${muscle}`).toBe(true)
      expect(catalog!.secondary?.filter((m) => catalog!.primary.includes(m)) ?? [], id).toEqual([])
    }
  })

  it('mechanic은 compound·isolation 둘뿐이고, 비워 둔 것은 관절 동작으로 정할 수 없는 두 종목뿐이다', () => {
    for (const { id, catalog } of strength) expect([undefined, 'compound', 'isolation'], id).toContain(catalog?.mechanic)
    expect(strength.filter((e) => !e.catalog?.mechanic).map((e) => e.id).sort()).toEqual(['library-kneeling-arm-drill', 'library-side-bridge'])
  })

  it('모든 근력 종목은 한국어 대표 이름과 영어 대표 이름(aliases 첫 항목)을 함께 가진다', () => {
    for (const { id, name, catalog } of strength) {
      expect(name, id).toMatch(/[가-힣]/)
      expect(catalog?.aliases?.[0], id).toMatch(/^[A-Za-z0-9][\x20-\x7e]*$/)
    }
  })

  it('회사별 머신은 일반 종목과 다른 id의 머신 종목이고, 영어 대표 이름이 공식 제품 이름이다', () => {
    const brands = strength.filter((e) => /^iwaedeul-(hs|panatta|tg|gym80|nautilus|precor|matrix)-/.test(e.id))
    expect(brands).toHaveLength(34)
    const maker = /^(Hammer Strength|Panatta|Technogym|gym80|Nautilus|Precor|Matrix) /
    for (const { id, catalog } of brands) {
      expect(catalog?.equipment, id).toBe('머신')
      expect(catalog?.aliases?.[0], id).toMatch(maker)
    }
  })
})

describe('부위 수정 (근거: sources.md 부위 수정 표)', () => {
  it('스쿼트·레그프레스 계열에 햄스트링 보조를 두지 않고, 바벨 스쿼트는 내전근 보조를 둔다 — Kubo 2019', () => {
    for (const id of ['library-barbell-squat', 'library-front-barbell-squat', 'library-leg-press', 'library-hack-squat', 'library-smith-machine-squat']) {
      expect(byId(id).catalog?.secondary, id).not.toContain('햄스트링')
    }
    expect(byId('library-barbell-squat').catalog?.secondary).toContain('내전근')
  })

  it('힙 쓰러스트·글루트 브리지·RDL에는 발목 동작이 없어 종아리 보조를 두지 않는다', () => {
    for (const id of ['library-barbell-hip-thrust', 'library-barbell-glute-bridge', 'library-romanian-deadlift']) {
      expect(byId(id).catalog?.secondary, id).not.toContain('종아리')
    }
  })

  it('데드리프트 주동근에 엉덩관절 신전근(둔근·햄스트링)을 더하고, 첫 칸 허리는 지킨다 — 부위 메달이 primary[0]으로 지난 세트를 센다(achievements.ts)', () => {
    expect(byId('library-barbell-deadlift').catalog?.primary).toEqual(['허리', '둔근', '햄스트링'])
  })
})

describe('새 종목 검색 — 한국어·영어·줄임말', () => {
  const exact = (query: string) => BUNDLED_EXERCISES.filter((e) => !e.catalogHidden && exerciseSearchRank(e, exerciseSearchTerms(query)) === 0).map((e) => e.id)

  it('보이는 종목의 이름·별칭이 다른 종목과 정확히 맞지 않는다 — 가져오기 이름 연결(matchExerciseName)이 엉뚱한 종목을 고르지 않게', () => {
    const owners = new Map<string, Set<string>>()
    for (const e of BUNDLED_EXERCISES.filter((row) => !row.catalogHidden)) {
      for (const label of exerciseSearchNames(e)) owners.set(label, (owners.get(label) ?? new Set()).add(e.id))
    }
    expect([...owners].filter(([, ids]) => ids.size > 1).map(([label, ids]) => `${label}: ${[...ids].join(' ')}`)).toEqual([])
    expect(exact('Inverted Row')).toEqual(['iwaedeul-inverted-row'])
  })

  // 같은 동작·같은 기구 중복은 대표 하나만 보이고, 숨긴 종목의 이름은 대표의 별칭이다(기구가 다르면 합치지 않는다)
  const MERGED: [hidden: string, keep: string, oldNames: string[]][] = [
    ['library-bodyweight-squat', 'iwaedeul-bodyweight-squat', ['보디웨이트 스쿼트', 'Bodyweight Squat']],
    ['library-inverted-row', 'iwaedeul-inverted-row', ['인버티드 로우 (바벨)', 'Inverted Row']],
    ['library-cable-rear-delt-fly', 'cable-rear-delt-fly', ['케이블 크로스 리어델트 플라이', 'Cable Rear Delt Fly']],
    ['library-straight-arm-pulldown', 'arm-pulldown', ['스트레이트 암 풀다운', 'Straight-Arm Pulldown', '케이블 풀오버', '암풀다운']],
    ['library-butterfly', 'pec-deck-fly', ['버터플라이 머신', '버터플라이', 'Butterfly Machine']],
    ['library-smith-machine-decline-press', 'library-decline-smith-press', ['스미스머신 디클라인 벤치프레스', 'Smith Machine Decline Press']],
    ['library-triceps-overhead-extension-with-rope', 'library-cable-rope-overhead-triceps-extension', ['케이블 로프 오버헤드 익스텐션', 'Overhead Rope Triceps Extension']],
    ['library-v-bar-pulldown', 'neutral-lat-pulldown', ['브이바 랫풀다운', 'V바 풀다운', 'V-Bar Pulldown']],
  ]

  it('중복 종목은 대표만 보이고 숨긴 쪽 행은 남는다 — 숨긴 쪽 이름(옛 표시 이름 포함)으로 찾으면 대표 하나가 나온다', () => {
    for (const [hidden, keep, oldNames] of MERGED) {
      expect(byId(hidden).catalogHidden, hidden).toBe(true)
      expect(byId(keep).catalogHidden, keep).toBeUndefined()
      for (const name of oldNames) expect(exact(name), `${hidden} → ${name}`).toEqual([keep])
    }
    expect(BUNDLED_EXERCISES.filter((e) => e.catalogHidden).map((e) => e.id).sort())
      .toEqual([...MERGED.map(([hidden]) => hidden), 'library-thigh-adductor'].sort())
  })

  it('기구가 다르면 합치지 않는다 — 어시스트 풀업은 머신 종목 하나만, 밴드 보조 풀업은 따로 보인다', () => {
    expect(exact('어시스트 풀업')).toEqual(['assisted-pullup'])
    expect(byId('library-band-assisted-pull-up').catalogHidden).toBeUndefined()
    expect(exact('밴드 보조 풀업')).toEqual(['library-band-assisted-pull-up'])
  })

  it.each([
    ['렛풀다운', 'lat-pulldown'],
    ['광배 풀다운', 'lat-pulldown'],
    ['해머 로우', 'iwaedeul-hs-iso-lateral-row'],
    ['Hammer Strength Plate-Loaded ISO-Lateral Row', 'iwaedeul-hs-iso-lateral-row'],
    ['힙 쓰러스트 머신', 'iwaedeul-hip-thrust-machine'],
    ['Hip Thrust Machine', 'iwaedeul-hip-thrust-machine'],
    ['베이지안 컬', 'iwaedeul-bayesian-cable-curl'],
    ['RDL', 'library-romanian-deadlift'],
    ['밀프', 'library-standing-military-press'],
    ['팔굽혀펴기', 'library-pushups'],
    ['Seated Leg Press', 'iwaedeul-seated-leg-press'],
  ])('"%s"은 %s 하나와 정확히 맞는다', (query, id) => {
    expect(exact(query)).toEqual([id])
  })

  // v2.9 별칭 보강: 헬스장에서 실제로 쓰는 다른 이름·줄임말·흔한 표기 차이·영어 다른 이름. 근거는 sources.md "별칭"
  it.each([
    ['렛풀다운', 'lat-pulldown'],
    ['랫풀', 'lat-pulldown'],
    ['광배 풀다운', 'lat-pulldown'],
    ['Lat Pulldown', 'lat-pulldown'],
    ['Pulldown', 'lat-pulldown'],
    ['숄프', 'shoulder-press'],
    ['벤프', 'library-barbell-bench-press-medium-grip'],
    ['RDL', 'library-romanian-deadlift'],
    ['사레레', 'library-side-lateral-raise'],
    ['사이드 레이즈', 'library-side-lateral-raise'],
    ['래터럴 레이즈', 'lateral-raise'],
    ['프론트 레이즈', 'library-front-dumbbell-raise'],
    ['레그익스', 'leg-extension'],
    ['Overhead Press', 'library-standing-military-press'],
    ['Hex Bar Deadlift', 'library-trap-bar-deadlift'],
    ['Barbell Row', 'library-bent-over-barbell-row'],
    ['와이드 푸쉬업', 'library-push-up-wide'],
    ['디클라인 푸쉬업', 'library-decline-push-up'],
    ['프리쳐 컬', 'library-preacher-curl'],
    ['Skull Crusher', 'library-lying-triceps-press'],
    ['삼두 푸시다운', 'pushdown'],
    ['GHR', 'library-glute-ham-raise'],
    ['파나타 슈퍼 로잉', 'iwaedeul-panatta-super-rowing'],
    ['Hammer Strength ISO-Lateral Row', 'iwaedeul-hs-iso-lateral-row'],
  ])('별칭 "%s"은 %s 하나와 정확히 맞는다', (query, id) => {
    expect(exact(query)).toEqual([id])
  })

  it('별칭은 같은 종목의 이름·짧은 이름·다른 별칭과 검색 정규화 뒤 같지 않다 — 띄어쓰기·대소문자만 다른 중복 금지', () => {
    for (const e of strength) {
      const seen = new Set([e.name, e.shortName].map(exerciseSearchTerms).map((t) => t.full))
      for (const alias of e.catalog?.aliases ?? []) {
        const full = exerciseSearchTerms(alias).full
        expect(seen.has(full), `${e.id} "${alias}"`).toBe(false)
        seen.add(full)
      }
    }
  })

  it('영어 대표 이름 뒤에 다른 이름이 하나 이상 붙은 종목이 200개 이상이다', () => {
    const withOthers = strength.filter((e) => (e.catalog?.aliases?.length ?? 0) >= 2)
    expect(withOthers.length).toBeGreaterThanOrEqual(200)
  })

  it('예전 영어 원문 이름으로도 찾는다', () => {
    expect(exact('Kettlebell Pistol Squat')).toEqual(['library-kettlebell-pistol-squat'])
  })
})

describe('서버 관리 카탈로그 행의 mechanic', () => {
  const change = (catalog: Record<string, unknown>) => ({ id: 'library-barbell-squat', active: true, revision: 1, data: { id: 'library-barbell-squat', name: '스쿼트', catalog } })

  it('서버 행에 없으면 번들 값을 이어받고, 있으면 서버 값을 쓰며, 범위 밖 값은 버린다', () => {
    const fallback = byId('library-barbell-squat')
    expect(managedExercise(change({ primary: ['대퇴사두'] }), fallback)?.catalog?.mechanic).toBe('compound')
    expect(managedExercise(change({ primary: ['대퇴사두'], mechanic: 'isolation' }), fallback)?.catalog?.mechanic).toBe('isolation')
    expect(managedExercise(change({ primary: ['대퇴사두'], mechanic: 'multi' }))?.catalog?.mechanic).toBeUndefined()
  })
})
