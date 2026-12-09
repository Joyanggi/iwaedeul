import { describe, expect, it } from 'vitest'
import type { BackupTables } from '../core/backup'
import { GYMBOX_CATALOG, GYMBOX_ROUTINE } from '../core/gymbox'
import { BUNDLED_DIET_PLANS, BUNDLED_EXERCISES } from '../core/seed'
import { ROUTINE } from '../core/testFixtures'
import type { Exercise, RoutineTemplate } from '../core/types'
import golden from '../core/v26.golden.json'
import { GOLDEN_TODAY, goldenHistory, planRoutine } from '../core/v26Fixtures'
import { homeModel } from './homeModel'

/** v2.6 WK0 — 홈 조립(card·week·scores·queue) 골든. 코어는 홈을 import할 수 없어 이 파일에 둔다. 골든 값은 v26.golden.json의 `home` 칸 */

export function goldenHome(routine: RoutineTemplate, exercises: Exercise[]): string {
  const tables: BackupTables = {
    routines: [routine], exercises, sessions: goldenHistory(routine), exerciseNotes: [], dietPlans: BUNDLED_DIET_PLANS, dietDays: [],
    settings: [{ key: 'activeRoutineId', value: routine.id }],
  }
  const home = homeModel({ tables, today: GOLDEN_TODAY, now: new Date(`${GOLDEN_TODAY}T12:00:00.000Z`), applyReturn: true, dismissed: {} })
  if (home.empty) throw new Error('empty')
  return JSON.stringify({ card: home.card, week: home.week, scores: home.scores, queue: home.queue })
}

const want = (golden as unknown as { home: Record<string, string> }).home

describe('WK0 홈 조립 골든 (WK1 이후에도 일반 루틴은 그대로)', () => {
  it('피지크 픽스처 루틴의 홈 카드·주·점수·큐가 고정돼 있다', () => {
    expect(goldenHome(ROUTINE, BUNDLED_EXERCISES)).toBe(want.physique)
  })
  it('기본 답의 planToRoutine 결과의 홈이 고정돼 있다', () => {
    expect(goldenHome(planRoutine(), BUNDLED_EXERCISES)).toBe(want.plan)
  })
})

// #102가 짐박스 코드를 지울 때 이 블록과 golden의 home.gymbox 항목을 같이 지운다
describe('WK0 짐박스 홈 골든', () => {
  it('짐박스 루틴의 홈 카드·주·점수·큐가 고정돼 있다', () => {
    expect(goldenHome(GYMBOX_ROUTINE, [...BUNDLED_EXERCISES, ...GYMBOX_CATALOG])).toBe(want.gymbox)
  })
})
