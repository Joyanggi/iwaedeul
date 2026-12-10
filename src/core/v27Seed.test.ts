import { describe, expect, it } from 'vitest'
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
