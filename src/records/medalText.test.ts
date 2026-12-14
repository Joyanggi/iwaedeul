// PLAN v2.8 GR4 — 메달 글자·진열장·완료 보고 규칙(화면은 RTL이 없어 순수 함수와 소스 스캔으로 잠근다)
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { achievements } from '../core/achievements'
import { addDays } from '../core/dates'
import exercisesJson from '../data/exercises.json'
import { completedSession } from '../core/testFixtures'
import type { Exercise } from '../core/types'
import { finishCaption, finishMedals, medalCaption, medalLabel, nextText, shelfRest } from './medalText'
/** 식단 메달 입력 없음 — 운동 메달만 보는 테스트 */
const NO_DIET = { plans: [], days: [] }

const never = () => false
const CATALOG = new Map((exercisesJson as unknown as Exercise[]).map((e) => [e.id, e]))
const incline = (date: string) => completedSession({ dayId: 'd1', date, weight: 40, onlyExercises: ['incline-chest-press'] })

describe('메달 글자 (v2.8 GR4, 10.1)', () => {
  // DS11: 이름 + 조건 두 줄("운동이 일상" / "운동 30번")을 그대로 읽는다
  it('보이스오버: 받은 메달 "열 번 출석, 운동 10번, 동메달, 받음, {날짜}", 잠금 "운동이 일상, 운동 30번, 아직 못 받음, 12번 남음"', () => {
    expect(medalLabel({ kind: 'workouts', value: 18 }, 10, '2026-12-07')).toBe('열 번 출석, 운동 10번, 동메달, 받음, 12월 7일 (월)')
    expect(medalLabel({ kind: 'workouts', value: 18 }, 30, null)).toBe('운동이 일상, 운동 30번, 아직 못 받음, 12번 남음')
  })

  it('메달 아래: 받음 "{n}{단위} · 동/은/금"(등급은 단계 위치 — 100번은 은), 잠금은 "{n}{단위}"만', () => {
    expect(medalCaption('workouts', 100, true)).toBe('100번 · 은')
    expect(medalCaption('workouts', 1000, true)).toBe('1,000번 · 금')
    expect(medalCaption('streak', 4, false)).toBe('4주')
  })
})

describe('진열장 (v2.8 GR4)', () => {
  it('운동 0번이면 각 종류에 잠금 메달 하나(다음 = 첫 단계) + 진행 0, 나머지는 "+n개"', () => {
    for (const a of achievements([], CATALOG, '2026-12-09', never, NO_DIET)) {
      expect(a.earned).toEqual([])
      expect(a.next).not.toBeNull()
      expect(a.value / a.next!).toBe(0)
      // 단계 수 - 1(다음 하나는 잠금으로 보인다). DS11 새 종류: 꾸준한 주 6단계, 다시 시작 3, 누적 무게·유산소·식단 5
      expect(shelfRest(a)).toBe({ workouts: 8, streak: 5, steadyWeeks: 5, comeback: 2, prs: 8, volume: 4, muscle: 2, cardio: 4, diet: 4 }[a.kind])
    }
  })

  it('1000번 이상이면 다음 메달 없이 "모든 단계를 받았어요", "+n개"도 없다', () => {
    const sessions = Array.from({ length: 1000 }, (_, i) => completedSession({ dayId: 'd1', date: addDays('2024-01-01', i), onlyExercises: ['incline-chest-press'] }))
    const a = achievements(sessions, CATALOG, addDays('2024-01-01', 999), never, NO_DIET).find((x) => x.kind === 'workouts')!
    expect(a.earned).toHaveLength(9)
    expect(a.next).toBeNull()
    expect(nextText(a)).toBe('모든 단계를 받았어요')
    expect(shelfRest(a)).toBe(0)
  })
})

describe('완료 보고 새 메달 (v2.8 GR4)', () => {
  it('첫 운동: 운동 횟수 동메달 하나, 헤드라인이 말했으니 메달 아래 글자 없음', () => {
    const s = incline('2026-12-09')
    const medals = finishMedals([s], s, CATALOG, true)
    expect(medals).toEqual([{ kind: 'workouts', tier: 1 }])
    expect(finishCaption(medals[0], false)).toBeNull()
  })

  it('새 기록이 헤드라인을 차지하면 운동 횟수 메달 아래 글자를 보인다', () => {
    expect(finishCaption({ kind: 'workouts', tier: 10 }, true)).toBe('운동 10번 · 동메달')
    expect(finishCaption({ kind: 'streak', tier: 4 }, false)).toBe('4주 연속 · 동메달')
  })

  it('기록 탭의 지난 운동(onDone 없음)에는 메달 줄이 없다', () => {
    const s = incline('2026-12-09')
    expect(finishMedals([s], s, CATALOG, false)).toEqual([])
  })

  it('진동(celebrate)은 한 곳에서 한 번 — 메달은 cheer 조건에 더해질 뿐 따로 부르지 않는다', () => {
    const src = readFileSync('src/session/FinishReport.tsx', 'utf8')
    expect(src.match(/celebrate\(\)/g)).toHaveLength(1)
    expect(src).toMatch(/const cheer = .*medals\.length > 0/)
  })
})
