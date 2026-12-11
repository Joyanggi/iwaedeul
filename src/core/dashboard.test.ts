import { describe, expect, it } from 'vitest'
import {
  expectedExposures,
  keyARecordKeys,
  muscleBars,
  weekCounts,
  weekDots,
} from './dashboard'
import { addDays } from './dates'
import { progressionSuggestions } from './progression'
import { completedSession, maturedHistory, ROUTINE } from './testFixtures'
import type { Session } from './types'

/** 2026-08-03 = 월요일 */
const MON = '2026-08-03'
const week = (n: number) => addDays(MON, n * 7)

/** 한 주에 지정한 Day들을 수행한 세션들 */
function weekOf(weekIndex: number, dayIds: string[], opts: { mode?: 'normal' | 'deload' } = {}) {
  return dayIds.map((dayId, i) =>
    completedSession({
      dayId,
      date: addDays(week(weekIndex), i * 2 <= 6 ? i * 2 : 6),
      ...(opts.mode === 'deload' ? { mode: 'deload' as const } : {}),
    }),
  )
}

describe('주간 수행 횟수 (§7)', () => {
  it('기록이 없는 주도 count 0으로 채운다 (연속성 판정용)', () => {
    const sessions = [...weekOf(0, ['d1']), ...weekOf(2, ['d1'])]
    const counts = weekCounts(sessions, week(2))
    expect(counts.map((c) => c.count)).toEqual([1, 0, 1])
  })

  it('fallback 세션도 카운트한다', () => {
    const sessions = weekOf(0, ['d1', 'fallback-pull', 'd3'])
    expect(weekCounts(sessions, week(0))[0].count).toBe(3)
  })

  it('같은 날 두 세션도 각각 센다 (§4에서 허용)', () => {
    const sessions = [
      completedSession({ dayId: 'd1', date: MON }),
      completedSession({ dayId: 'd2', date: MON }),
    ]
    expect(weekCounts(sessions, MON)[0].count).toBe(2)
    const dots = weekDots(sessions, MON)
    expect(dots[0].count).toBe(2)
  })
})

describe('주간 도트 (§5.1)', () => {
  it('월~일 7개, 오늘 표시, 미래 표시', () => {
    const wed = addDays(MON, 2)
    const dots = weekDots([completedSession({ dayId: 'd1', date: MON })], wed)
    expect(dots).toHaveLength(7)
    expect(dots[0]).toMatchObject({ date: MON, count: 1, isToday: false, isFuture: false })
    expect(dots[2]).toMatchObject({ date: wed, isToday: true, isFuture: false })
    expect(dots[3].isFuture).toBe(true)
  })
})

describe('부위별 기대 빈도 — 부위 이름을 하드코딩하지 않는다', () => {
  it('루틴이 제공하는 정규 Day 수로 기대 빈도를 정한다 (최대 2)', () => {
    // 측면어깨 d1·d2·d4 → 2, 상부가슴 d1·d4 → 2, 광배 d2·d4 → 2
    expect(expectedExposures(ROUTINE, '측면어깨')).toBe(2)
    expect(expectedExposures(ROUTINE, '상부가슴')).toBe(2)
    expect(expectedExposures(ROUTINE, '광배')).toBe(2)
    // 하체·코어는 d3만, 가슴(플랫)은 d1만 → 1
    expect(expectedExposures(ROUTINE, '하체')).toBe(1)
    expect(expectedExposures(ROUTINE, '코어')).toBe(1)
    expect(expectedExposures(ROUTINE, '가슴')).toBe(1)
  })

  it('바는 가중치(우선순위) 내림차순으로 정렬된다 (§5.1)', () => {
    const { bars } = muscleBars([], ROUTINE, MON)
    /*
      하드코딩 목록을 규칙으로 바꿨다 (CC9). 내전근(0.30)이 신설되며 코어(0.30)와
      **가중치가 같아졌고**, 동률의 순서는 정렬 안정성에 달려 있어 목록을 박으면
      의미 없는 실패가 된다. 검사해야 하는 것은 "내림차순"이라는 규칙이다.
    */
    const weights = bars.map((b) => ROUTINE.muscleTargets[b.muscle].weight)
    for (let i = 1; i < weights.length; i += 1) {
      expect(weights[i], `${bars[i - 1].muscle} → ${bars[i].muscle}`).toBeLessThanOrEqual(
        weights[i - 1],
      )
    }
    // 목표에 있는 부위가 하나도 빠지지 않는다 (부위 이름을 하드코딩하지 않는 것이 이 describe의 취지다)
    expect(bars.map((b) => b.muscle).sort()).toEqual(Object.keys(ROUTINE.muscleTargets).sort())
    // 최상위 셋은 우선순위가 명확하므로 그대로 고정한다
    expect(bars.slice(0, 3).map((b) => b.muscle)).toEqual(['측면어깨', '상부가슴', '광배'])
  })

  it('주 3회 미만인 주에는 빈도 미달을 경고하지 않는다', () => {
    // 월요일에 D1만 한 상태에서 모든 부위가 "0x 주의"로 뜨면 소음이다
    const sessions = weekOf(0, ['d1'])
    const { bars, sessionCount } = muscleBars(sessions, ROUTINE, MON)
    expect(sessionCount).toBe(1)
    expect(bars.every((b) => !b.underFrequency)).toBe(true)
  })

  it('주 3회를 채운 뒤에는 2회 노출 기대 부위의 미달을 경고한다', () => {
    // D1·D2·D3 = 3회. 상부가슴은 D1에서만 노출(1x)인데 기대는 2x
    const sessions = weekOf(0, ['d1', 'd2', 'd3'])
    const { bars } = muscleBars(sessions, ROUTINE, week(0))
    const byMuscle = new Map(bars.map((b) => [b.muscle, b]))
    expect(byMuscle.get('상부가슴')).toMatchObject({ exposures: 1, underFrequency: true })
    // 측면어깨는 D1·D2 둘 다 있으므로 2x — 경고 없음
    expect(byMuscle.get('측면어깨')).toMatchObject({ exposures: 2, underFrequency: false })
    // 하체는 기대가 1x이므로 1회로 충분
    expect(byMuscle.get('하체')).toMatchObject({ exposures: 1, underFrequency: false })
  })

  it('실제 수행 세트만 집계한다 (목표 초과도 그대로 표시)', () => {
    const sessions = weekOf(0, ['d1', 'd2', 'd4'])
    const { bars } = muscleBars(sessions, ROUTINE, week(0))
    const 측면 = bars.find((b) => b.muscle === '측면어깨')!
    // §8 검산표: D1 7 + D2 2 + D4 4 = 13 (목표 11 초과)
    expect(측면).toMatchObject({ performed: 13, target: 11 })
  })
})

describe('주요 3종목 (§7, 옛 조기 디로드 신호는 v2.9 ⓪c에서 지웠다)', () => {
  it('주요 3종목은 A그룹 중 세트 수 최다 3개다', () => {
    expect(keyARecordKeys(ROUTINE)).toEqual([
      'incline-chest-press@d1', // 4세트, 상부가슴 0.90
      'lat-pulldown@d2', // 4세트, 광배 0.85
      'seated-cable-row@d2', // 4세트, 광배 0.85
    ])
  })
})

describe('증량 배지 — 홈과 요약이 같은 함수를 쓴다 (§5.1 · §5.2)', () => {
  const atMax = (dayId: string, date: string): Session =>
    completedSession({ dayId, date, fullReps: true })

  it('A그룹에서 모든 세트 상단 도달이면 제안한다', () => {
    const s = atMax('d2', MON)
    const out = progressionSuggestions(s, ROUTINE, maturedHistory(s))
    expect(out.map((p) => p.exerciseId).sort()).toEqual(['lat-pulldown', 'seated-cable-row'])
    expect(out[0]).toMatchObject({ from: 40, to: 42.5 })
  })

})

describe('리뷰 P0-2 회귀 — 홈 증량 배지도 계획 세트를 요구한다', () => {
  it('부분 수행 세션은 증량 배지를 만들지 않는다', () => {
    // completedSession은 계획 세트를 전부 채우므로, 일부만 남긴 세션을 직접 만든다
    const base = completedSession({ dayId: 'd2', date: MON, fullReps: true })
    const partial = {
      ...base,
      entries: base.entries.map((e) =>
        e.recordKey === 'lat-pulldown@d2' ? { ...e, sets: e.sets.slice(0, 2) } : e,
      ),
    }
    const keys = progressionSuggestions(partial, ROUTINE, maturedHistory(partial)).map((p) => p.recordKey)
    expect(keys).not.toContain('lat-pulldown@d2')
    // 계획대로 다 한 시티드 로우는 여전히 제안된다
    expect(keys).toContain('seated-cable-row@d2')
  })
})
