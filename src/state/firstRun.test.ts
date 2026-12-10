// v2.7 PD5 — 새 설치는 시드 없이 시작한다. 앱과 같은 store를 better-sqlite3 메모리 DB에 올려 돌린다.
import { afterAll, describe, expect, it, vi } from 'vitest'

const sqlite = vi.hoisted(() => ({ close: () => {} }))

vi.mock('../db/client', async () => {
  const Database = (await import('better-sqlite3')).default
  const { drizzle } = await import('drizzle-orm/better-sqlite3')
  const { migrate } = await import('drizzle-orm/better-sqlite3/migrator')
  const schema = await import('../db/schema')
  const connection = new Database(':memory:')
  sqlite.close = () => connection.close()
  const db = drizzle(connection, { schema })
  migrate(db, { migrationsFolder: 'drizzle' })
  return { db, dbReady: Promise.resolve() }
})
vi.mock('../platform/workoutDevice', () => ({ healthWorkoutStatus: () => 'unsupported', setHealthWorkoutSync: vi.fn(), writeHealthWorkout: vi.fn() }))

import { eq } from 'drizzle-orm'
import { db } from '../db/client'
import { exercises, managedExercises } from '../db/schema'
import { BUNDLED_EXERCISES } from '../core/seed'
import { DEFAULT_PLAN_ANSWERS, buildPlan, planToRoutine } from '../core/plans'
import { DEFAULT_ROUTINE_RULES } from '../core/routineEdit'
import { homeModel } from '../home/homeModel'
import { currentRecords, refreshRecords, saveRoutine, startFresh } from './store'

afterAll(() => sqlite.close())

const home = () => homeModel({ tables: currentRecords()!, today: '2026-12-10', now: new Date('2026-12-10T09:00:00Z'), applyReturn: true, dismissed: {} })

// 한 DB를 순서대로 쓴다: 빈 설치 → startFresh → 카탈로그만 있는 기기의 갱신 → 플랜으로 루틴 만들기
describe('PD5 새 설치는 시드 없이 시작한다', () => {
  it('빈 DB → 첫 실행(빈 상태), 종목도 없다', () => {
    refreshRecords()
    expect(home()).toEqual({ empty: true })
    expect(currentRecords()!.exercises).toEqual([])
  })

  it('startFresh 뒤에도 빈 상태다 — 루틴·식단 플랜 0, 종목 카탈로그만 있다', () => {
    startFresh()
    const tables = currentRecords()!
    expect(home()).toEqual({ empty: true })
    expect(tables.routines).toEqual([])
    expect(tables.dietPlans).toEqual([])
    expect(tables.exercises).toHaveLength(BUNDLED_EXERCISES.length)
  })

  it('카탈로그만 있는(루틴 없는) 기기도 refreshRecords가 빠진 번들 종목을 채우고 서버 카탈로그를 합친다', () => {
    const [first] = BUNDLED_EXERCISES
    db.delete(exercises).where(eq(exercises.id, first.id)).run()
    db.insert(managedExercises).values({ id: 'managed-row', body: { ...first, id: 'managed-row', name: 'Managed Row', shortName: 'Managed Row' } }).run()
    refreshRecords()
    const ids = currentRecords()!.exercises.map((e) => e.id)
    expect(ids).toContain(first.id)
    expect(ids).toContain('managed-row')
  })

  it('플랜으로 루틴을 만들면 빈 상태가 아니다', () => {
    const plan = buildPlan(DEFAULT_PLAN_ANSWERS)
    saveRoutine(planToRoutine(plan, 'user-first', '2026-12-10T09:00:00Z', new Set(), DEFAULT_ROUTINE_RULES))
    expect(home()).not.toEqual({ empty: true })
  })
})
