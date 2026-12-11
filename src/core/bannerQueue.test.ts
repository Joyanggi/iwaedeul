import { describe, expect, it } from 'vitest'
import { BANNER_ORDER, bannerQueue, type BannerConditions } from './bannerQueue'
import { BANNER_BACKUP } from './bannerQueue'

/**
 * 배너 큐 (BB4).
 *
 * 이 테스트의 목적은 두 가지다: ① 우선순위·배제가 **현행 그대로** 옮겨졌는지
 * (이 라운드는 마감이므로 동작이 바뀌면 실패다), ② 동시에 뜨는 개수가 계산되는지.
 */
const NONE: BannerConditions = {
  hasReturn: false,
  backupStale: false,
  hasProgressions: false,
}

const q = (c: Partial<BannerConditions>, dismissed: Record<string, boolean> = {}) =>
  bannerQueue({ ...NONE, ...c }, dismissed)

describe('우선순위', () => {
  it('아무 조건도 없으면 빈 큐다', () => {
    expect(q({})).toEqual([])
  })

  it('선언된 순서대로 나온다', () => {
    // 배제가 없는 조합으로 순서만 확인한다 (백업은 아무것도 가리지 않는다)
    expect(q({ backupStale: true, hasProgressions: true })).toEqual(['backup', 'progression'])
  })

  it('BANNER_ORDER가 계획서의 우선순위와 같다', () => {
    expect(BANNER_ORDER).toEqual([
      'return',
      'backup',
      'progression',
    ])
  })
})

describe('상호 배제 — 현행 규칙 그대로', () => {
  it('복귀는 증량을 가린다 (디로드 권장 배너는 v2.9 ⓪c에서 지웠다)', () => {
    // 복귀는 이미 볼륨을 줄인 상태 — 증량은 모순이다
    const all: BannerConditions = {
      hasReturn: true,
      backupStale: true,
      hasProgressions: true,
    }
    expect(bannerQueue(all, {})).toEqual(['return', 'backup'])
  })

  it('백업은 아무것도 가리지 않고 아무것에도 가려지지 않는다', () => {
    expect(q({ backupStale: true, hasReturn: true })).toContain('backup')
    expect(q({ backupStale: true, hasProgressions: true })).toEqual(['backup', 'progression'])
  })
})

describe('dismiss', () => {
  it('닫은 배너는 큐에서 빠진다', () => {
    expect(q({ backupStale: true }, { [BANNER_BACKUP]: true })).toEqual([])
  })

  it('옛 디로드 닫기 키가 남아 있어도 큐에 영향이 없다 (v2.9 ⓪c — 디로드 권장 배너와 닫기 키를 지웠다)', () => {
    expect(q({ hasProgressions: true }, { deload: true })).toEqual(['progression'])
  })

  it('복귀는 dismiss 대상이 아니다 — 모드 판정이지 알림이 아니다', () => {
    const dismissAll = {
      [BANNER_BACKUP]: true,
    }
    expect(q({ hasReturn: true }, dismissAll)).toEqual(['return'])
  })
})

describe('접기 판단의 근거 — 실제로 쌓이는 조합', () => {
  // v2.9 ⓪b: 보상작용 배너를 지워 BB4가 지목한 '백업 + 증량 + 보상작용' 3개는 이제 2개다
  it('백업 + 증량이 동시에 2개다', () => {
    const stacked = q({ backupStale: true, hasProgressions: true })
    expect(stacked).toHaveLength(2)
    // 첫 번째만 펼치고 1개가 접힌다
    expect(stacked[0]).toBe('backup')
  })
})

/**
 * 백업 배너를 `configured`로 가른다 (v1.7 후속 2).
 *
 * 미설정은 **백업이 아예 없는 상태**라 데이터 유실 축이고 접히면 안 된다.
 * 설정됨+오래됨은 세션 종료마다 자동 백업이 도는 상태의 보조 신호이므로 큐에 남긴다.
 */
describe('백업 미설정은 큐 밖 (후속 2)', () => {
  it('미설정 상태는 큐에 들어가지 않는다 (조건 함수 수준)', () => {
    // configured=false인 상황을 큐에 넣으면 접힐 수 있다 — backupStale이 false여야 한다
    expect(q({ backupStale: false, hasProgressions: true })).toEqual(['progression'])
  })
})
