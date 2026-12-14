import { describe, expect, it } from 'vitest'
import { DEFAULT_ROUTINE_RULES, NO_GUARD_GAP_DAYS, blankRoutine, finalizeRoutine, nextDayId } from './routineEdit'
import { stripComments } from './sourceScan'

/**
 * v2.7 PD4·PD5 — 번들 루틴·식단 시드를 지운다. 앱 화면이 규칙 기본값을 어디서 읽는지 소스로 잠근다(RTL이 없다).
 * 소스는 import.meta.glob(?raw)로 읽는다(`node:fs`는 DEV-RECORD 제약 13).
 */
const SOURCES = import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const src = (path: string) => stripComments(SOURCES['/' + path] ?? '')
const appFiles = Object.keys(SOURCES).filter((path) => !/\.test\.tsx?$/.test(path) && !/Fixtures\.ts$/.test(path))

describe('PD4 새 루틴의 규칙은 DEFAULT_ROUTINE_RULES다', () => {
  it('플랜 만들기·텍스트 가져오기·편집의 새 루틴이 DEFAULT_ROUTINE_RULES로 blankRoutine·planToRoutine을 만든다', () => {
    expect(src('src/app/plans.tsx')).toMatch(/blankRoutine\(id, now, DEFAULT_ROUTINE_RULES\)/)
    expect(src('src/app/plans.tsx')).toMatch(/planToRoutine\(plan, id, now, taken, DEFAULT_ROUTINE_RULES\)/)
    expect(src('src/app/routine-import.tsx')).toMatch(/blankRoutine\(id, now, DEFAULT_ROUTINE_RULES\)/)
    expect(src('src/routine/RoutineEditor.tsx')).toMatch(/blankRoutine\(id, now, DEFAULT_ROUTINE_RULES\)/)
  })

  it('편집은 저장본을 그대로 초안으로 쓴다 — 복사본("(수정)")을 만들지 않는다', () => {
    expect(src('src/routine/RoutineEditor.tsx')).toMatch(/saved \? toDraft\(saved\)/)
    expect(appFiles.filter((path) => src(path.slice(1)).includes('(수정)'))).toEqual([])
  })

  it('앱 코드에 번들 루틴·식단 이름이 없다', () => {
    const names = /\b(BUNDLED_ROUTINE|BUNDLED_DIET_PLANS|BUNDLED_DIET_REVISION|forkRoutine|shouldForkOnEdit|shouldResetActiveRoutine|needsDietSeed|installDietSeed)\b/
    expect(appFiles.filter((path) => names.test(src(path.slice(1))))).toEqual([])
  })
})

describe('PD5 첫 실행 카드', () => {
  // v2.9 PR ②: outline 변형을 지웠다(테두리 버튼이 표 느낌의 큰 원인 — PLAN v2.9 DS1). 루틴 직접 만들기는 secondary
  it('버튼은 플랜 찾기(primary)·루틴 직접 만들기(secondary)·텍스트로 가져오기(plain) 셋이고 기본 루틴 버튼이 없다', () => {
    const card = src('src/onboarding/GettingStarted.tsx')
    expect(card).toMatch(/<Button title="나에게 맞는 플랜 찾기" icon="play" onPress=\{findPlan\} \/>/)
    expect(card).toMatch(/<Button title="루틴 직접 만들기" icon="add" variant="secondary" onPress=\{createRoutine\} \/>/)
    expect(card).toMatch(/<Button title="텍스트로 가져오기" icon="paste" variant="plain" onPress=\{importText\} \/>/)
    expect(card).not.toMatch(/기본 루틴으로 시작|루틴 골라서 시작/)
  })

  it('세 버튼 모두 startFresh(종목 카탈로그만) 뒤 /plans·/routine-editor·/routine-import로 간다', () => {
    const today = src('src/app/(tabs)/index.tsx')
    expect(today).toMatch(/findPlan=\{\(\) => setup\('\/plans'\)\} createRoutine=\{\(\) => setup\('\/routine-editor'\)\} importText=\{\(\) => setup\('\/routine-import'\)\}/)
    expect(today).toMatch(/startFresh\(\)\s+router\.push\(next\)/)
  })
})

describe('PD5 리뷰: 새 설치에서 직접 만든 루틴', () => {
  it('Day가 d1·d2·d3여도(다른 루틴이 없는 새 설치) 저장한 루틴에 하체 가드가 걸리지 않는다', () => {
    const taken = new Set<string>()
    const draft = blankRoutine('user-new', '2026-12-10T00:00:00Z', DEFAULT_ROUTINE_RULES)
    for (const name of ['가슴', '등', '팔']) {
      const id = nextDayId(taken)
      taken.add(id)
      draft.days.push({ id, name, subtitle: '', exercises: [{ exerciseId: 'flat-chest-press', muscle: '가슴', group: 'A', sets: 3, repMin: 8, repMax: 12, restSec: 90, plannedOrder: 1, optional: false, note: '' }] } as never)
    }
    const saved = finalizeRoutine(draft, undefined, { dayIds: new Set(), recordKeys: new Set() })
    expect(saved.days.map((d) => d.id)).toEqual(['d1', 'd2', 'd3'])
    expect(saved.rules.lowerBodyMaxGapDays).toBe(NO_GUARD_GAP_DAYS)
  })
})
