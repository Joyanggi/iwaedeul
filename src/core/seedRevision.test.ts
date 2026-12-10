import { describe, expect, it } from 'vitest'
import exercisesJson from '../data/exercises.json'

/**
 * 번들 시드 고정 (R2). v2.7 PD4부터 번들은 종목 카탈로그(`src/data/exercises.json`·운동 라이브러리)뿐이다.
 * 피지크 루틴·감량 식단은 사용자 데이터가 됐고 JSON은 테스트 픽스처(`src/core/fixtures/`)로 옮겼다 — 앱 번들에 들어가지 않는다.
 *
 * 옛 규칙의 기록: 루틴·식단 시드는 내용 해시와 `seedRevision`을 쌍으로 고정했다. `recordDayId`를 마일스톤 2에 더하면서
 * version을 그대로 둬 옛 설치본이 낡은 루틴을 영구히 들고 있던 사고 때문이다. 루틴·식단 시드가 없어져 그 강제도 없어졌다.
 * 파일 목록은 import.meta.glob 키로 본다(`node:fs`는 DEV-RECORD 제약 13).
 */
const DATA_FILES = Object.keys(import.meta.glob('/src/data/*')).map((path) => path.slice('/src/data/'.length)).sort()

describe('번들 시드', () => {
  it('종목 카탈로그 수가 고정돼 있다', () => {
    expect((exercisesJson as unknown[]).length).toBe(29)
  })

  it('PD4 src/data에는 종목 카탈로그만 있다 (루틴·식단 시드 없음)', () => {
    expect(DATA_FILES).toEqual(['exercise-library-additions.json', 'exercise-library.json', 'exercise-library.sources.md', 'exercises.json'])
  })
})
