import { describe, expect, it } from 'vitest'
import { upgradeLegacyData } from './legacyData'
import { legacySnapshot, legacyTables } from './v27Fixtures'
import golden from './v27.golden.json'

/**
 * v2.7 PD0 — 짐박스 경로 골든 (PD1~PD3보다 먼저 커밋).
 *
 * PD3이 `progression`·`prefill`·`exportMarkdown`·세션 생성의 짐박스 분기(`program === 'gymbox-v3'`)를 데이터 조건(줄의 `targetRir`)으로
 * 바꿔도 **옛 짐박스 세션의 판정·내보내기·B그룹 차트·다음 세션 프리필은 그대로**임을 고정한다(REVIEW §1.5-2, RELIABILITY R18).
 * 입력은 지어낸 옛 모양 루틴 `LEGACY`다(앱 주인의 실제 루틴이 아니다, `v27Fixtures.ts`).
 *
 * `v27.golden.json`은 짐박스 분기가 있는 코드(PR①)로 만든 표이고 이후 커밋에서 고치지 않는다(리뷰어가 diff로 본다).
 * PR②(PD3)부터 입력은 `upgradeLegacyData(LEGACY)`다 — 짐박스 분기가 사라진 일반 코드가 같은 값을 낸다.
 * 예외 하나(PR②, 지휘자 승인): 보류 사유 kind 이름 `gymbox-adaptation` → `adaptation`(PLAN 5.3). 문구·판정은 같고, kind는 저장되지 않는다.
 * 홈 증량 배너 문구는 `src/home/v27Home.test.ts`(코어는 홈을 가져올 수 없다).
 * 범위 제외: 홈 제안·요일 계획·주 목표(PD3이 지우는 기능).
 */

const upgraded = upgradeLegacyData(legacyTables()).tables
const LEGACY = upgraded.routines[0]
const LEGACY_EXERCISES = upgraded.exercises

function check(actual: Record<string, string>) {
  const want = golden.core as Record<string, string>
  expect(Object.keys(actual)).toEqual(Object.keys(want))
  for (const key of Object.keys(want)) expect(actual[key], `core/${key}`).toBe(want[key])
}

describe('PD0 짐박스 경로 골든', () => {
  it('세션별 증량 판정(적응 전·1·2주차·정규·디로드·복귀·B그룹·대체·주 3회 Day)과 보류 문구가 고정돼 있다', () => {
    expect(legacySnapshot(LEGACY, LEGACY_EXERCISES).progressionVerdicts).toBe(golden.core.progressionVerdicts)
  })

  it('내보내기 전문(RIR 줄·B그룹 다음 줄·보류 사유)이 고정돼 있다', () => {
    expect(legacySnapshot(LEGACY, LEGACY_EXERCISES).exportMarkdown).toBe(golden.core.exportMarkdown)
  })

  it('B그룹을 포함한 분석 차트 키(strengthRecordKeys includeB)가 고정돼 있다', () => {
    expect(legacySnapshot(LEGACY, LEGACY_EXERCISES).strengthRecordKeys).toBe(golden.core.strengthRecordKeys)
  })

  it('다음 세션의 entry(종목·세트 수·무게·반복)가 고정돼 있다 — 프리필은 무게를 올리지 않는다', () => {
    const snap = legacySnapshot(LEGACY, LEGACY_EXERCISES)
    expect(snap['next@2026-12-28']).toBe(golden.core['next@2026-12-28'])
    expect(snap['next@2027-01-21']).toBe(golden.core['next@2027-01-21'])
  })

  it('골든의 키 목록이 모자라거나 남지 않는다', () => {
    check(legacySnapshot(LEGACY, LEGACY_EXERCISES))
  })
})
