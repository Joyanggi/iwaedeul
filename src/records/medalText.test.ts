// PLAN v2.8 GR4 — 메달 글자·진열장·완료 보고 규칙(화면은 RTL이 없어 순수 함수와 소스 스캔으로 잠근다)
import { readFileSync } from 'node:fs'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { achievements } from '../core/achievements'
import { addDays } from '../core/dates'
import exercisesJson from '../data/exercises.json'
import { completedSession } from '../core/testFixtures'
import type { Exercise } from '../core/types'
import { finishCaption, finishCheer, finishFigure, finishMedals, medalCaption, medalLabel, nextText, shelfRest } from './medalText'

const never = () => false
const CATALOG = new Map((exercisesJson as unknown as Exercise[]).map((e) => [e.id, e]))
const incline = (date: string) => completedSession({ dayId: 'd1', date, weight: 40, onlyExercises: ['incline-chest-press'] })

describe('메달 글자 (v2.8 GR4, 10.1)', () => {
  it('보이스오버: 받은 메달 "10번째 운동, 동메달, 받음, {날짜}", 잠금 "30번째 운동, 아직 못 받음, 12번 남음"', () => {
    expect(medalLabel({ kind: 'workouts', value: 18 }, 10, '2026-12-07')).toBe('10번째 운동, 동메달, 받음, 12월 7일 (월)')
    expect(medalLabel({ kind: 'workouts', value: 18 }, 30, null)).toBe('30번째 운동, 아직 못 받음, 12번 남음')
  })

  it('메달 아래: 받음 "{n}{단위} · 동/은/금"(등급은 단계 위치 — 100번은 은), 잠금은 "{n}{단위}"만', () => {
    expect(medalCaption('workouts', 100, true)).toBe('100번 · 은')
    expect(medalCaption('workouts', 1000, true)).toBe('1,000번 · 금')
    expect(medalCaption('streak', 4, false)).toBe('4주')
  })
})

describe('진열장 (v2.8 GR4)', () => {
  it('운동 0번이면 각 종류에 잠금 메달 하나(다음 = 첫 단계) + 진행 0, 나머지는 "+n개"', () => {
    for (const a of achievements([], CATALOG, '2026-12-09', never)) {
      expect(a.earned).toEqual([])
      expect(a.next).not.toBeNull()
      expect(a.value / a.next!).toBe(0)
      expect(shelfRest(a)).toBe(a.kind === 'streak' ? 5 : 8)
    }
  })

  it('1000번 이상이면 다음 메달 없이 "모든 단계를 받았어요", "+n개"도 없다', () => {
    const sessions = Array.from({ length: 1000 }, (_, i) => completedSession({ dayId: 'd1', date: addDays('2024-01-01', i), onlyExercises: ['incline-chest-press'] }))
    const a = achievements(sessions, CATALOG, addDays('2024-01-01', 999), never).find((x) => x.kind === 'workouts')!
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
    expect(finishCaption({ kind: 'workouts', tier: 10 }, true)).toBe('10번째 운동 · 동메달')
    expect(finishCaption({ kind: 'streak', tier: 4 }, false)).toBe('4주 연속 · 동메달')
  })

  it('기록 탭의 지난 운동(onDone 없음)에는 메달 줄이 없다', () => {
    const s = incline('2026-12-09')
    expect(finishMedals([s], s, CATALOG, false)).toEqual([])
  })

  // v2.9 DS5: cheer 식을 finishCheer로 꺼냈다(판정은 같다 — 메달은 조건에 더해질 뿐)
  it('진동(celebrate)은 한 곳에서 한 번 — 메달은 cheer 조건에 더해질 뿐 따로 부르지 않는다', () => {
    const src = readFileSync('src/session/FinishReport.tsx', 'utf8')
    expect(src.match(/celebrate\(\)/g)).toHaveLength(1)
    expect(src).toMatch(/const cheer = finishCheer\(\{ hasPr, milestone, weekDone, medals \}\)/)
  })
})

describe('완료 화면 맨 위 그림 finishFigure (v2.9 DS5, 사람 결정 Q1 A·B)', () => {
  it('연속 주 2 이상이면 불꽃(마스코트가 사라지고 불꽃 + 숫자 배지), 2 미만이면 마스코트가 남는다', () => {
    expect(finishFigure({ streak: 2 })).toBe('flame')
    expect(finishFigure({ streak: 12 })).toBe('flame')
    expect(finishFigure({ streak: 1 })).toBe('mascot')
    expect(finishFigure({ streak: 0 })).toBe('mascot')
  })
  it('레벨이 오른 날은 연속 주와 상관없이 마스코트가 남는다(⑪이 levelUp을 넘긴다)', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 520 }), fc.boolean(), (streak, levelUp) => {
      expect(finishFigure({ streak, levelUp })).toBe(streak >= 2 && !levelUp ? 'flame' : 'mascot')
    }))
  })
})

describe('색종이·성공 진동 판정 finishCheer (v2.9 DS5, 9.1)', () => {
  const plain = { hasPr: false, milestone: false, weekDone: false, medals: [] }
  it('연속 3주인 평범한 날(새 기록·이정표·주 목표·새 메달·레벨 오름 없음)은 false — 입력에 연속 주가 없다', () => {
    expect(finishCheer(plain)).toBe(false)
    expect(finishCheer({ ...plain, levelUp: false })).toBe(false)
    expect(readFileSync('src/records/medalText.ts', 'utf8')).not.toMatch(/finishCheer = \(\{[^}]*streak/)
  })
  it('새 기록·이정표·주 목표·새 메달 중 하나라도 있으면 true, 레벨 오름만 있어도 true', () => {
    expect(finishCheer({ ...plain, hasPr: true })).toBe(true)
    expect(finishCheer({ ...plain, milestone: true })).toBe(true)
    expect(finishCheer({ ...plain, weekDone: true })).toBe(true)
    expect(finishCheer({ ...plain, medals: [{ kind: 'streak', tier: 4 }] })).toBe(true)
    expect(finishCheer({ ...plain, levelUp: true })).toBe(true)
  })
  it('속성: 다섯 가지 중 하나라도 참일 때만 true', () => {
    fc.assert(fc.property(fc.boolean(), fc.boolean(), fc.boolean(), fc.boolean(), fc.boolean(), (hasPr, milestone, weekDone, medal, levelUp) => {
      const medals = medal ? [{ kind: 'workouts' as const, tier: 10 }] : []
      expect(finishCheer({ hasPr, milestone, weekDone, medals, levelUp })).toBe(hasPr || milestone || weekDone || medal || levelUp)
    }))
  })
})
