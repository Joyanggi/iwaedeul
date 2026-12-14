import { describe, expect, it } from 'vitest'
import {
  strengthRecordKeys,
  strengthTrend,
  weeklyBars,
  weeklyWorkload,
} from './analysis'
import { addDays } from './dates'
import { e1rm } from './derive'
import { ROUTINE, completedSession } from './testFixtures'
import type { Session } from './types'

const MON = '2026-08-03'
const week = (n: number) => addDays(MON, n * 7)
const LAT = 'lat-pulldown@d2'

/** 특정 recordKey의 세트를 직접 지정한 완료 세션 */
function withSets(date: string, recordKey: string, sets: { weight: number; reps: number }[], dayId = 'd2'): Session {
  const base = completedSession({ dayId, date })
  return {
    ...base,
    entries: base.entries.map((e) =>
      e.recordKey === recordKey
        ? { ...e, sets: sets.map((s) => ({ ...s, done: true, doneAt: base.startedAt })) }
        : e,
    ),
  }
}

describe('A그룹 추이 (§5.4)', () => {
  it('오래된 것부터 시간순으로 낸다 (차트 x축)', () => {
    const sessions = [
      withSets('2026-08-10', LAT, [{ weight: 45, reps: 8 }]),
      withSets('2026-08-03', LAT, [{ weight: 40, reps: 10 }]),
    ]
    expect(strengthTrend(sessions, LAT).map((p) => p.date)).toEqual(['2026-08-03', '2026-08-10'])
  })

  it('"최고 세트"는 무게가 아니라 e1RM 기준이다', () => {
    // 무게만 보면 45×3이 40×12를 항상 이겨서 반복수 진전이 안 보인다.
    // e1RM: 45×3 = 49.5, 40×12 = 56 → 40×12가 최고 세트
    const s = withSets('2026-08-03', LAT, [
      { weight: 45, reps: 3 },
      { weight: 40, reps: 12 },
    ])
    const p = strengthTrend([s], LAT)[0]
    expect(p.topWeight).toBe(40)
    expect(p.maxReps).toBe(12)
    expect(p.e1rm).toBeCloseTo(Math.round(e1rm(40, 12) * 10) / 10, 5)
  })

  it('topLoad · volume · e1RM을 함께 낸다 (§7 진전 지표)', () => {
    // 감량기에는 증량 조건이 거의 충족되지 않으므로 보조 지표가 필수다
    const s = withSets('2026-08-03', LAT, [
      { weight: 40, reps: 10 },
      { weight: 40, reps: 9 },
      { weight: 40, reps: 8 },
    ])
    const p = strengthTrend([s], LAT)[0]
    expect(p.topLoad).toBe(400) // 40 × 10
    expect(p.volume).toBe(40 * (10 + 9 + 8))
  })

  it('체크된 세트가 없는 세션은 점을 만들지 않는다', () => {
    const s = completedSession({ dayId: 'd2', date: MON })
    const unchecked: Session = {
      ...s,
      entries: s.entries.map((e) => ({ ...e, sets: e.sets.map((x) => ({ ...x, done: false })) })),
    }
    expect(strengthTrend([unchecked], LAT)).toEqual([])
  })

  it('디로드/복귀 세션도 포함하되 mode를 표시한다', () => {
    // 제외하면 "왜 그 주가 비었나"를 알 수 없고, 표시하지 않으면 하락으로 오독한다
    const sessions = [
      completedSession({ dayId: 'd2', date: MON }),
      completedSession({ dayId: 'd2', date: '2026-08-05', mode: 'deload' }),
    ]
    expect(strengthTrend(sessions, LAT).map((p) => p.mode)).toEqual(['normal', 'deload'])
  })

  it('A그룹만 목록에 넣고 루틴 순서로 정렬한다', () => {
    const sessions = [completedSession({ dayId: 'd1', date: MON }), completedSession({ dayId: 'd2', date: '2026-08-05' })]
    const keys = strengthRecordKeys(sessions, ROUTINE).map((k) => k.recordKey)
    // D1의 A그룹: 인클라인(1), 플랫(3), 숄더(4) / D2의 A그룹: 랫풀(2), 로우(3)
    expect(keys).toEqual([
      'incline-chest-press@d1',
      'flat-chest-press@d1',
      'shoulder-press@d1',
      'lat-pulldown@d2',
      'seated-cable-row@d2',
    ])
    // B그룹(레터럴·펙덱 등)은 없다
    expect(keys.some((k) => k.startsWith('lateral-raise'))).toBe(false)
  })
})

describe('주간 수행 횟수 바 (§5.4)', () => {
  it('요청한 주 수만큼, 기록 없는 주도 0으로 채운다', () => {
    const bars = weeklyBars([completedSession({ dayId: 'd1', date: week(0) })], week(3), 4, 3)
    expect(bars).toHaveLength(4)
    expect(bars.map((b) => b.count)).toEqual([1, 0, 0, 0])
  })

  it('날짜 눈금은 그 주 월요일을 앞 0 없이 "월/일"로(#145 시안 "11/9")', () => {
    expect(weeklyBars([], '2026-11-12', 2, 3).map((b) => b.label)).toEqual(['11/2', '11/9'])
    expect(weeklyBars([], '2026-12-16', 1, 3)[0].label).toBe('12/14')
  })

  it('목표 도달 주를 표시한다', () => {
    const sessions = ['d1', 'd2', 'd4'].map((dayId, i) =>
      completedSession({ dayId, date: addDays(week(0), i * 2) }),
    )
    const bars = weeklyBars(sessions, week(0), 1, 3)
    expect(bars[0]).toMatchObject({ count: 3, met: true })
    expect(weeklyBars(sessions.slice(0, 2), week(0), 1, 3)[0]).toMatchObject({ count: 2, met: false })
  })

  it('fallback 세션도 카운트한다', () => {
    const sessions = [
      completedSession({ dayId: 'd1', date: week(0) }),
      completedSession({ dayId: 'fallback-pull', date: addDays(week(0), 2) }),
      completedSession({ dayId: 'd3', date: addDays(week(0), 4) }),
    ]
    expect(weeklyBars(sessions, week(0), 1, 3)[0]).toMatchObject({ count: 3, met: true })
  })
})

it('주간 운동량은 종료된 본세트만 집계하며 보조 무게는 운동량에서 제외한다', () => {
  const session = withSets(MON, LAT, [{ weight: 40, reps: 10 }, { weight: 10, reps: 5 }])
  const entry = session.entries.find(({ recordKey }) => recordKey === LAT)!
  entry.sets[1].warmup = true
  const single = { ...session, entries: [entry] }
  const open = { ...single, endedAt: undefined, id: 'open' }
  const rows = weeklyWorkload([single, open], week(1), 2, 3, () => false)
  expect(rows.map(({ count, sets, volume }) => ({ count, sets, volume }))).toEqual([
    { count: 1, sets: 1, volume: 400 }, { count: 0, sets: 0, volume: 0 },
  ])
  expect(weeklyWorkload([single], week(0), 1, 3, (key) => key === LAT)[0]).toMatchObject({ count: 1, sets: 1, volume: 0 })
})
