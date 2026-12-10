import { describe, expect, it } from 'vitest'
import { upgradeLegacyData } from '../core/legacyData'
import { legacyTables } from '../core/v27Fixtures'
import golden from '../core/v27.golden.json'
import type { RoutineTemplate, Session } from '../core/types'
import { homeModel } from './homeModel'

/** v2.7 PD0 — 짐박스 경로의 홈 증량 배너 문구 골든. 코어는 홈을 가져올 수 없어 이 파일에 둔다. 값은 `v27.golden.json`의 `home` 칸 */

/** PR②(PD3)부터 입력은 변환된 루틴이다 — 같은 기대값 */
const LEGACY = upgradeLegacyData(legacyTables()).tables.routines[0]

/** 마지막 세션이 `cut`인 이력에서 홈의 증량 배너(제목·톤·문구). 홈 제안·점수·주 목표는 PD3이 지우는 기능이라 넣지 않는다 */
export function legacyBanner(routine: RoutineTemplate, sessions: Session[], cut: string): string {
  const tables = legacyTables(routine, sessions.filter((s) => s.date <= cut))
  const today = '2026-12-31' > cut ? '2026-12-31' : cut
  const home = homeModel({ tables, today, now: new Date(`${today}T12:00:00.000Z`), applyReturn: true, dismissed: {} })
  if (home.empty) throw new Error('empty')
  const banner = home.banners.find((b) => b.id === 'progression')
  return JSON.stringify(banner ?? null)
}

describe('PD0 짐박스 홈 증량 배너 골든', () => {
  it('B그룹을 포함해 증량 조건을 채운 세션 뒤의 배너 문구(무게에서 최소 단위 검토)가 고정돼 있다', () => {
    expect(legacyBanner(LEGACY, legacyTables().sessions, '2026-12-26')).toBe(golden.home['2026-12-26'])
  })
  it('대체 수행(원 종목 B그룹) 세션 뒤의 배너 문구가 고정돼 있다', () => {
    expect(legacyBanner(LEGACY, legacyTables().sessions, '2026-12-27')).toBe(golden.home['2026-12-27'])
  })
  it('증량 보류만 있는 세션(복귀) 뒤에는 증량 배너가 없다', () => {
    expect(legacyBanner(LEGACY, legacyTables().sessions, '2027-01-20')).toBe(golden.home['2027-01-20'])
  })
})
