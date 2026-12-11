import { equipmentTags } from './exerciseFilters'
import { initialsOf, isInitialsQuery, normalizeCatalogSearch as compact } from './catalogSearch'
import type { Exercise } from './types'

// Display and search names live outside the user's saved exercises.
const names: Record<string, readonly [string, ...string[]]> = {
  'library-thigh-abductor': ['힙 어브덕션 머신', '힙 아웃', '고관절 외전', '어브덕터', '힙 어브덕션', '아웃 타이'],
  'library-thigh-adductor': ['힙 어덕션 머신'],
  'library-leverage-chest-press': ['레버 체스트 프레스', '해머 체스트 프레스', '플레이트 로드'],
  'library-leverage-incline-chest-press': ['레버 인클라인 체스트 프레스', '해머 인클라인 체스트 프레스'],
  'library-leverage-decline-chest-press': ['레버 디클라인 체스트 프레스', '해머 디클라인 체스트 프레스'],
  'library-cable-chest-press': ['케이블 체스트 프레스'],
  'library-straight-arm-pulldown': ['스트레이트 암 풀다운', '케이블 풀오버', '암풀다운', '케이블 암 풀다운'],
  'library-rope-straight-arm-pulldown': ['로프 스트레이트 암 풀다운', '로프 풀오버'],
  'library-v-bar-pulldown': ['브이바 랫풀다운', 'V바 풀다운', '뉴트럴 그립 풀다운'],
  'library-one-arm-lat-pulldown': ['원암 랫풀다운', '한팔 랫풀다운', '싱글암 랫풀다운'],
  'library-band-assisted-pull-up': ['밴드 보조 풀업', '밴드 턱걸이'],
  'library-reverse-flyes': ['덤벨 리버스 플라이', '덤벨 리어 델트 플라이'],
  'library-seated-side-lateral-raise': ['시티드 덤벨 레터럴 레이즈', '시티드 사레레'],
  'library-cable-seated-lateral-raise': ['시티드 케이블 레터럴 레이즈', '케이블 사레레'],
  'library-glute-kickback': ['맨몸 글루트 킥백', '힙 킥백'],
  'library-single-leg-glute-bridge': ['싱글 레그 글루트 브리지', '원레그 힙 브릿지'],
  'library-barbell-glute-bridge': ['바벨 글루트 브리지', '바벨 힙 브릿지'],
  'library-calf-press-on-the-leg-press-machine': ['레그프레스 카프 레이즈', '카프 프레스'],
  'library-reverse-hyperextension': ['리버스 하이퍼익스텐션', '리버스 백 익스텐션'],
  'library-smith-machine-bent-over-row': ['스미스 머신 벤트오버 로우', '스미스 바벨 로우'],
  'library-smith-machine-overhead-shoulder-press': ['스미스 머신 숄더 프레스', '스미스 오버헤드 프레스'],
  'library-smith-machine-calf-raise': ['스미스 머신 카프 레이즈'],
  // 표시 이름이 영어인 라이브러리 항목의 한국어 이름 (v2.6 WK4)
  'library-underhand-cable-pulldowns': ['언더그립 랫풀다운', '리버스 그립 랫풀다운'],
  'library-lying-triceps-press': ['라잉 트라이셉스 익스텐션', '스컬 크러셔'],
  'library-tricep-dumbbell-kickback': ['덤벨 킥백', '트라이셉스 킥백'],
}

const otherNames: Record<string, string[]> = {
  'library-hack-squat': ['핵스쿼트 머신', '해크 스쿼트', 'hack squat'],
  'library-side-lateral-raise': ['사레레', '덤벨 레터럴 레이즈'],
  'library-barbell-hip-thrust': ['힙스러스트', '힙트러스트'],
  'library-wide-grip-lat-pulldown': ['와이드 그립 렛풀다운', '넓게 랫풀다운'],
  'lat-pulldown': ['랫풀다운', '렛풀다운', 'lat pulldown'],
  'assisted-pullup': ['어시스트 풀업', '보조 턱걸이', 'assisted pull up'],
  'pec-deck-fly': ['팩덱', '펙플라이', '머신 플라이', 'pec deck fly'],
  /*
   * v2.6 WK4 — 텍스트로 가져온 이름이 정확히 맞게 한다. 같은 동작·같은 장비의 다른 이름만 넣는다.
   * 맨이름(벤치 프레스·스쿼트·데드리프트·오버헤드 프레스·바벨 로우)은 헬스장에서 바벨 기본형을 가리킨다.
   * 딥스·중량 딥스는 평행봉 딥스 한 종목이다(맨몸 종목의 무게 칸에 더한 무게를 적는다). 그립·장비가 다르면 다른 운동이다.
   * 띄어쓰기만 다른 이름은 compact가 지우므로 넣지 않는다.
   */
  'library-barbell-bench-press-medium-grip': ['벤치 프레스'],
  'db-incline-press': ['덤벨 인클라인 벤치 프레스'],
  'library-dips-triceps-version': ['딥스', '평행봉 딥스', '중량 딥스', '웨이티드 딥스'],
  'library-barbell-squat': ['스쿼트'],
  'library-bent-over-barbell-row': ['바벨 로우'],
  'library-triceps-pushdown-rope-attachment': ['케이블 로프 푸쉬다운', '로프 푸쉬다운', '로프 푸시다운'],
  'library-standing-military-press': ['오버헤드 프레스', 'OHP'],
  'rear-delt-fly': ['리버스 펙덱 플라이'],
  // 같은 머신인 라이브러리 항목(library-thigh-adductor)은 숨기고 별칭은 이 종목에만 둔다 — 힙 어브덕션 (아웃 타이)와 같은 규칙
  'hip-adduction': ['힙 인', '고관절 내전', '어덕터', '이너 타이', 'Thigh Adductor'],
  'library-barbell-deadlift': ['데드리프트', '컨벤셔널 데드리프트'],
}

/**
 * 같은 동작·같은 기구가 두 종목으로 있어 목록에 같은 운동이 두 번 보이는 것 — 한쪽을 대표로 두고 나머지는 숨긴다(고르기·검색에서만 빠진다).
 * 이미 배포된 id라 행은 남는다: 루틴·기록이 가리켜도 이름이 보인다. 숨긴 쪽 이름은 대표 종목의 별칭(`catalog.aliases`)으로 옮겼다.
 * 서버 관리 카탈로그에서도 같은 종목은 active=false다(scripts/export-catalog-baseline.mjs --update --kind=exercise).
 */
const hiddenDuplicateIds: ReadonlySet<string> = new Set([
  'library-thigh-adductor', // → hip-adduction
  'library-bodyweight-squat', // → iwaedeul-bodyweight-squat
  'library-inverted-row', // → iwaedeul-inverted-row
  'library-cable-rear-delt-fly', // → cable-rear-delt-fly
  'library-straight-arm-pulldown', // → arm-pulldown
  'library-butterfly', // → pec-deck-fly
  'library-smith-machine-decline-press', // → library-decline-smith-press
  'library-triceps-overhead-extension-with-rope', // → library-cable-rope-overhead-triceps-extension
  'library-v-bar-pulldown', // → neutral-lat-pulldown (V바 손잡이 = 뉴트럴 그립)
])

/**
 * 한국어 표시 이름(names[0])이 있는 번들 종목은 앱 어디서나 그 이름으로 보인다. 저장된 행은 영어 이름이라 **읽을 때** 바꾼다
 * (내 종목은 그대로). 영어 원래 이름은 검색용 별칭으로 남긴다. 몇 번 불러도 같은 결과다.
 */
export function localizeExercise(exercise: Exercise): Exercise {
  if (exercise.custom) return exercise
  const korean = names[exercise.id]?.[0]
  const hide = hiddenDuplicateIds.has(exercise.id) && !exercise.catalogHidden
  const rename = korean !== undefined && (exercise.name !== korean || exercise.shortName !== korean)
  if (!rename && !hide) return exercise
  const next: Exercise = { ...exercise }
  if (hide) next.catalogHidden = true
  if (rename) {
    next.name = korean
    next.shortName = korean
    const aliases = exercise.catalog?.aliases ?? []
    const original = [exercise.name, exercise.shortName].filter((n) => n !== korean && !aliases.includes(n))
    if (exercise.catalog && original.length) next.catalog = { ...exercise.catalog, aliases: [...aliases, ...new Set(original)] }
  }
  return next
}

export function exerciseCatalogName(exercise: Exercise) {
  return names[exercise.id]?.[0] ?? exercise.shortName
}

export function exerciseCatalogEquipment(exercise: Exercise) {
  const equipment = equipmentTags(exercise.catalog?.equipment)
  if (!exercise.custom && /(?:^|-)smith(?:-|$)/.test(exercise.id) && !equipment.includes('스미스 머신')) equipment.push('스미스 머신')
  return equipment
}

export function exerciseSearchTerms(query: string) {
  return { full: compact(query), words: query.trim().split(/\s+/).map(compact).filter(Boolean) }
}

/** 정확히 맞으면(rank 0) 찾히는 이름들 — 검색어처럼 정규화했다 */
export function exerciseSearchNames(exercise: Exercise) {
  return [exercise.name, exercise.shortName, ...(names[exercise.id] ?? []),
    ...(otherNames[exercise.id] ?? []), ...(exercise.catalog?.aliases ?? [])].map(compact)
}

export function exerciseSearchRank(exercise: Exercise, terms: ReturnType<typeof exerciseSearchTerms>) {
  if (!terms.full) return 3
  const searchableNames = exerciseSearchNames(exercise)
  if (searchableNames.includes(terms.full)) return 0
  // 초성 검색(짐워크 "ㅅㅋㅌ" → 스쿼트): 이름의 첫소리끼리만 비교한다
  if (isInitialsQuery(terms.full)) {
    const initials = searchableNames.map(initialsOf)
    return initials.some((name) => name.startsWith(terms.full)) ? 1 : initials.some((name) => name.includes(terms.full)) ? 2 : Infinity
  }
  if (searchableNames.some((name) => name.startsWith(terms.full))) return 1
  if (searchableNames.some((name) => name.includes(terms.full))) return 2
  const metadata = [...exerciseCatalogEquipment(exercise), ...(exercise.catalog?.primary ?? []),
    ...(exercise.catalog?.secondary ?? [])].map(compact)
  if (terms.words.every((word) => searchableNames.some((name) => name.includes(word)))) return 2
  const fields = [...searchableNames, ...metadata]
  return terms.words.every((word) => fields.some((field) => field.includes(word))) ? 3 : Infinity
}
