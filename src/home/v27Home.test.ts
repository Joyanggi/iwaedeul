import { describe, expect, it } from 'vitest'
import { upgradeLegacyData } from '../core/legacyData'
import { legacyTables } from '../core/v27Fixtures'
import golden from '../core/v27.golden.json'
import goldenC from '../core/v29c.golden.json'
import { maturedHistory } from '../core/testFixtures'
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

/**
 * v2.9 ⓪c: 짐박스 이력은 종목마다 기록이 1~2회라 새 규칙에서 '무게 찾기' 구간이다 → 세 시점 모두 배너가 없다(`v29c.golden.json`의 `home`).
 * 옛 골든(`v27.golden.json`)은 고치지 않는다. 같은 세션 뒤에 기록이 쌓여 있으면 옛 문구 그대로 나오는지를 따로 본다
 */
describe('PD0 짐박스 홈 증량 배너 골든', () => {
  it('B그룹을 포함해 증량 조건을 채운 세션 뒤 — 무게 찾기 구간이라 배너가 없다', () => {
    expect(legacyBanner(LEGACY, legacyTables().sessions, '2026-12-26')).toBe(goldenC.home['2026-12-26'])
  })
  it('대체 수행(원 종목 B그룹) 세션 뒤 — 무게 찾기 구간이라 배너가 없다', () => {
    expect(legacyBanner(LEGACY, legacyTables().sessions, '2026-12-27')).toBe(goldenC.home['2026-12-27'])
  })
  it('증량 보류만 있는 세션(복귀) 뒤에는 증량 배너가 없다', () => {
    expect(legacyBanner(LEGACY, legacyTables().sessions, '2027-01-20')).toBe(golden.home['2027-01-20'])
    expect(goldenC.home['2027-01-20']).toBe(golden.home['2027-01-20'])
  })
  it('같은 세션 뒤에 기록이 쌓여 있으면 증량 배너가 운동 화면과 같은 목표 무게를 말한다', () => {
    // 같은 세션을 12번 더 했다고 본다(고립 종목 '2회 연속'도 채운다)
    const last = legacyTables().sessions.find((s) => s.date === '2026-12-26')!
    // 옛 문구는 RIR 줄에 "60kg에서 최소 단위 검토"였다 — v2.9 ⓪c에서 카드·요약과 같은 "60 → 62.5kg"로 바꿨다(리뷰 지적: 세 곳이 다른 말을 했다)
    expect(golden.home['2026-12-26']).toContain('테스트 프레스 60kg에서 최소 단위 검토')
    // 컬 15kg은 한 단계(2.5kg)가 지금 무게의 10%를 넘어 '횟수 먼저'라 빠진다
    expect(JSON.parse(legacyBanner(LEGACY, maturedHistory(last), '2026-12-26'))).toEqual({
      id: 'progression', tone: 'accent', title: '증량 제안', message: '테스트 프레스 60 → 62.5kg · 테스트 풀다운 40 → 42.5kg', actions: [],
    })
  })
})
