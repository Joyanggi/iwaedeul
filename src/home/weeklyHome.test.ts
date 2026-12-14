import { describe, expect, it } from 'vitest'
import type { BackupTables } from '../core/backup'
import { BUNDLED_EXERCISES } from '../core/seed'
import { DIET_PLANS, maturedHistory } from '../core/testFixtures'
import type { RoutineTemplate, Session } from '../core/types'
import { sess } from '../core/v26Fixtures'
import { weeklyRoutine } from '../core/weeklyFixtures'
import { homeModel } from './homeModel'

const r = weeklyRoutine()
const tables = (routine: RoutineTemplate, sessions: Session[]): BackupTables => ({
  routines: [routine], exercises: BUNDLED_EXERCISES, sessions, exerciseNotes: [], dietPlans: DIET_PLANS, dietDays: [],
  settings: [{ key: 'activeRoutineId', value: routine.id }],
})
/** n번째까지의 완료 세션(상한 반복 완주 — 일반 루틴이면 증량 제안이 뜨는 모양) */
const through = (n: number, routine = r) =>
  routine.days.slice(0, n).map((d, i) => sess(routine, d, `2026-10-${String(1 + i).padStart(2, '0')}`, { id: `h${i}`, full: true }))
const home = (t: BackupTables, today: string) => {
  const m = homeModel({ tables: t, today, now: new Date(`${today}T12:00:00.000Z`), applyReturn: true, dismissed: {} })
  if (m.empty) throw new Error('empty')
  return m
}

describe('WK1 홈 조립(주차형)', () => {
  it('week.target은 주차별 Day 수, staleLine은 없고 큐에 증량 제안이 없고 카드 제목에 주차가 붙는다', () => {
    const m = home(tables(r, through(7)), '2026-10-08') // W3D1까지 마침 → 다음은 W3D2
    expect(m.week.target).toBe(3)
    expect(m.card.staleLine).toBeUndefined()
    expect(m.queue).not.toContain('progression')
    expect(m.bubbles).toEqual([]) // v2.9 DS3: 주차형은 증량 말풍선도 없다
    expect(m.card.dayName).toBe('3주차 · Day 2')
    expect(m.card.programDone).toBeUndefined()
  })
  it('일반 루틴은 같은 이력에서 증량 제안이 뜬다 — 주차형만 숨긴다', () => {
    // v2.9 ⓪c: 기록 1~2회째는 무게 찾기다 → 기록을 쌓는다(8~8회 고정 반복도 일반 규칙)
    const plain: RoutineTemplate = { ...r, days: r.days.slice(0, 3).map((d) => ({ ...d, week: undefined, recordDayId: undefined })) }
    const [first, second, last] = through(3, plain)
    expect(home(tables(plain, [first, second, ...maturedHistory(last)]), '2026-10-08').queue).toContain('progression')
  })
  // v2.9 DS3 B2: Day 이름 자리 "프로그램을 끝까지 마쳤어요" → "루틴을 끝까지 했어요"(hero 셋째 상태). 계획 줄은 없다
  it('끝 Day를 마치면 완료 카드다: dayName "루틴을 끝까지 했어요", 부제 "다시 시작하면 1주차 · Day 1부터 해요", cta 다시 시작', () => {
    const m = home(tables(r, through(9)), '2026-10-12')
    expect(m.plan).toBeUndefined()
    expect(m.card).toMatchObject({
      dayName: '루틴을 끝까지 했어요', subtitle: '다시 시작하면 1주차 · Day 1부터 해요', cta: '다시 시작', programDone: true, resuming: false,
    })
    expect(m.card.gapNotice).toBeUndefined()
  })
  it('다시 시작하면 1주차 · Day 1 카드로 돌아온다', () => {
    const m = home(tables({ ...r, restartedAt: '2026-10-11T00:00:00.000Z' }, through(9)), '2026-10-12')
    expect(m.card).toMatchObject({ dayName: '1주차 · Day 1', reason: '1주차 · Day 1부터 시작해요' })
    expect(m.card.programDone).toBeUndefined()
  })
})
