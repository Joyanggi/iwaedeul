import { describe, expect, it } from 'vitest'
import type { BackupTables } from '../core/backup'
import { BUNDLED_EXERCISES } from '../core/seed'
import { DIET_PLANS, ROUTINE_BEFORE_V29D } from '../core/testFixtures'
import type { Exercise, RoutineTemplate } from '../core/types'
import golden from '../core/v26.golden.json'
import golden29d from '../core/v29d-v26.golden.json'
import { GOLDEN_TODAY, goldenHistory, planRoutine } from '../core/v26Fixtures'
import { homeModel } from './homeModel'

/** v2.6 WK0 — 홈 조립(card·week·scores·queue) 골든. 코어는 홈을 import할 수 없어 이 파일에 둔다. 골든 값은 v26.golden.json의 `home` 칸 */

export function goldenHome(routine: RoutineTemplate, exercises: Exercise[]): string {
  const tables: BackupTables = {
    routines: [routine], exercises, sessions: goldenHistory(routine), exerciseNotes: [], dietPlans: DIET_PLANS, dietDays: [],
    settings: [{ key: 'activeRoutineId', value: routine.id }],
  }
  const home = homeModel({ tables, today: GOLDEN_TODAY, now: new Date(`${GOLDEN_TODAY}T12:00:00.000Z`), applyReturn: true, dismissed: {} })
  if (home.empty) throw new Error('empty')
  // #162 5차: 요일 볼륨(volume)은 골든 뒤에 더한 칸이라 빼고 비교한다 — 골든 파일은 고치지 않는다
  const dots = home.week.dots.map(({ date, count, isToday, isFuture }) => ({ date, count, isToday, isFuture }))
  return JSON.stringify({ card: home.card, week: { ...home.week, dots }, scores: home.scores, queue: home.queue })
}

const want = (golden as unknown as { home: Record<string, string> }).home
/** v2.9 ⓪c: 디로드 권장 배너를 지워(사람 결정 2026-12-11) 큐에서 'deload'만 빠진다. 골든 파일은 고치지 않는다 */
const withoutDeload = (home: string) => home.replace(/"deload",?/g, '').replace(',]', ']')

describe('WK0 홈 조립 골든 (WK1 이후에도 일반 루틴은 그대로)', () => {
  it('피지크 픽스처 루틴의 홈 카드·주·점수·큐가 고정돼 있다', () => {
    expect(goldenHome(ROUTINE_BEFORE_V29D, BUNDLED_EXERCISES)).toBe(withoutDeload(want.physique)) // 펙덱 = 상부가슴이던 입력(v2.9 ⓪d)
  })
  it('기본 답의 planToRoutine 결과의 홈이 고정돼 있다', () => {
    // v2.9 ⓪d: 공급량을 종목에서 센다 — finalize 전 골든 입력(muscleSets {})의 '목표 충족'이 실제 제안으로 바뀐다. 전신 B에 RDL도 들어갔다(v26.test.ts check 주석)
    expect(goldenHome(planRoutine(), BUNDLED_EXERCISES)).toBe(golden29d.home.plan)
  })
})
