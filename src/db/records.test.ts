import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { afterEach, describe, expect, it } from 'vitest'
import { localizeExercise } from '../core/exerciseSearch'
import { BUNDLED_EXERCISES } from '../core/seed'
import { buildSession } from '../core/sessionFactory'
import { applyPatchSet, applyToggleDone } from '../core/sessionOps'
import { ROUTINE, completedSession } from '../core/testFixtures'
import type { DietDay, Exercise, RoutineTemplate, Session } from '../core/types'
import type { AppDb } from './appDb'
import { applyExerciseCatalogChanges, mergeExerciseCatalog } from './managedExercises'
import { readAllTables } from './readAll'
import { deleteRoutine, insertSession, installExerciseLibrary, seedNewInstall, updateSession, writeDietDay, writeSetting } from './records'
import { dietDayRow, exerciseRow, routineRow, sessionRow } from './rows'
import * as t from './schema'

/*
 * v2.9 ⓪b: 백업 파일 복원(importBackup)을 지우면서 그 테스트 파일에 같이 있던 기기 DB 보호 테스트를 여기로 옮겼다.
 * 기록을 넣는 길만 importBackup에서 행 직접 쓰기로 바꿨고, 단정은 그대로다.
 */

const NOW = new Date('2026-11-27T09:00:00.000Z')
const connections: Database.Database[] = []

afterEach(() => {
  for (const sqlite of connections.splice(0)) sqlite.close()
})

function freshDb() {
  const sqlite = new Database(':memory:')
  connections.push(sqlite)
  const db = drizzle(sqlite, { schema: t })
  migrate(db, { migrationsFolder: 'drizzle' })
  return { sqlite, db: db as unknown as AppDb }
}

const dietDay = (date: string): DietDay => ({ date, planId: 'cut-1800', isTrainingDay: false, slots: {} })

function seed(db: AppDb, rows: { routines?: RoutineTemplate[]; exercises?: Exercise[]; sessions?: Session[]; dietDays?: DietDay[] }) {
  for (const r of rows.routines ?? [ROUTINE]) db.insert(t.routines).values(routineRow(r)).run()
  for (const e of rows.exercises ?? BUNDLED_EXERCISES) db.insert(t.exercises).values(exerciseRow(e)).run()
  for (const s of rows.sessions ?? []) db.insert(t.sessions).values(sessionRow(s)).run()
  for (const d of rows.dietDays ?? []) db.insert(t.dietDays).values(dietDayRow(d)).run()
}

describe('기기 DB 스키마', () => {
  it('모든 sessions 행에서 승격 열 6개가 body의 같은 필드와 같다 (ended_at은 진행 중이면 NULL)', () => {
    const { sqlite, db } = freshDb()
    const open = completedSession({ dayId: 'd3', date: '2026-11-17' })
    delete open.endedAt
    seed(db, { sessions: [completedSession({ dayId: 'd1', date: '2026-11-10' }), { ...open, id: 'open' }] })
    const rows = sqlite.prepare('select * from sessions').all() as Record<string, string | null>[]
    expect(rows).toHaveLength(2)
    for (const row of rows) {
      const b = JSON.parse(row.body as string) as Session
      expect([row.date, row.day_id, row.routine_id, row.mode, row.started_at, row.ended_at]).toEqual([
        b.date, b.dayId, b.routineId, b.mode, b.startedAt, b.endedAt ?? null,
      ])
    }
    expect(rows.filter((r) => r.ended_at === null)).toHaveLength(1)
  })

  it('PRAGMA index_list(sessions)에 sessions_date·sessions_day_date', () => {
    const { sqlite } = freshDb()
    const names = (sqlite.prepare("PRAGMA index_list('sessions')").all() as { name: string }[]).map((i) => i.name)
    expect(names).toEqual(expect.arrayContaining(['sessions_date', 'sessions_day_date']))
  })
})

describe('기록 쓰기', () => {
  it('PD4 빈 DB에 seedNewInstall → 루틴 0·식단 플랜 0·종목 = 번들 카탈로그·activeRoutineId 없음, 다시 불러도 같다', () => {
    const { db } = freshDb()
    seedNewInstall(db)
    const tables = readAllTables(db)
    expect(tables.routines).toEqual([])
    expect(tables.dietPlans).toEqual([])
    expect(tables.exercises).toHaveLength(BUNDLED_EXERCISES.length)
    expect(tables.settings.find((row) => row.key === 'activeRoutineId')).toBeUndefined()
    seedNewInstall(db)
    expect(readAllTables(db)).toEqual(tables)
  })

  it('마지막 루틴은 지울 수 없다', () => {
    const { db } = freshDb()
    seed(db, {})
    expect(readAllTables(db).routines.map((r) => r.id)).toEqual([ROUTINE.id])
    expect(() => deleteRoutine(db, ROUTINE.id)).toThrow()
  })

  it('GR1 화면 판단을 건너 기록 있는 루틴의 deleteRoutine이 불리면 연결된 운동 기록 오류가 난다 — 기록 없는 루틴은 지워진다', () => {
    const { db } = freshDb()
    const other = { ...ROUTINE, id: 'other-routine', name: '다른 루틴' }
    const recorded = { ...ROUTINE, id: 'recorded-routine', name: '기록 있는 루틴' }
    const session = { ...completedSession({ dayId: 'd1', date: '2026-11-10' }), routineId: recorded.id }
    seed(db, { routines: [ROUTINE, other, recorded], sessions: [session] })
    expect(() => deleteRoutine(db, recorded.id)).toThrow('이 루틴에 연결된 운동 기록이 있습니다.')
    deleteRoutine(db, other.id)
    expect(readAllTables(db).routines.map((r) => r.id).sort()).toEqual([recorded.id, ROUTINE.id].sort())
  })

  it('이전 DB에 새 카탈로그를 한 번만 더하고 사용자 종목·세션·식단을 보존한다', () => {
    const { db } = freshDb()
    const original = BUNDLED_EXERCISES.find(({ id }) => id === 'db-bench-press')!
    const legacy = { ...original }
    delete legacy.catalog
    const custom = { ...legacy, id: 'custom-bench', name: '내 벤치프레스', custom: true as const }
    seed(db, { exercises: [legacy, custom], sessions: [completedSession({ dayId: 'd1', date: '2026-11-10' })], dietDays: [dietDay('2026-11-10')] })
    const before = readAllTables(db)
    expect(installExerciseLibrary(db, before.exercises)).toBe(true)
    const after = readAllTables(db)
    expect(after.exercises.find(({ id }) => id === legacy.id)).toEqual(original)
    expect(after.exercises.find(({ id }) => id === custom.id)).toEqual(custom)
    expect(after.exercises.find(({ id }) => id === 'library-barbell-bench-press-medium-grip')?.catalog?.primary).toEqual(['가슴'])
    expect(after.sessions).toEqual(before.sessions)
    expect(after.dietDays).toEqual(before.dietDays)
    expect(installExerciseLibrary(db, after.exercises)).toBe(false)
  })

  it('세트 쓰기를 영속화하고 진행 중 세션을 한 번만 만든다', () => {
    const { db } = freshDb()
    seedNewInstall(db)
    const { session } = buildSession({ routine: ROUTINE, day: ROUTINE.days[0], mode: 'normal', phase: 0, today: '2026-12-21', now: NOW, sessions: [], sessionId: 'native-workout' })
    expect(insertSession(db, session)).toBe(true)
    expect(insertSession(db, { ...session, id: 'another' })).toBe(false)
    const key = session.entries[0].recordKey
    updateSession(db, session.id, (current) => applyPatchSet(current, key, 0, { weight: 17.5, reps: 10, rir: 2 }))
    updateSession(db, session.id, (current) => ({ ...applyToggleDone(current, key, 0, NOW), endedAt: NOW.toISOString() }))
    writeDietDay(db, '2026-12-21', () => dietDay('2026-12-21'))
    expect(() => writeSetting(db, 'gistToken', 'sample-non-secret')).toThrow()
    const rows = readAllTables(db)
    expect(rows.sessions).toHaveLength(1)
    expect(rows.sessions[0].entries[0].sets[0]).toMatchObject({ weight: 17.5, reps: 10, rir: 2, done: true })
    expect(rows.dietDays).toEqual([dietDay('2026-12-21')])
  })
})

describe('v2.6 WK4 새 번들 종목', () => {
  it('두 종목이 없는 기기 DB에서 installExerciseLibrary가 넣고, 다시 돌리면 그대로다', () => {
    const { db } = freshDb()
    seed(db, { exercises: BUNDLED_EXERCISES.filter(({ id }) => !id.startsWith('iwaedeul-bulgarian') && id !== 'iwaedeul-underhand-seated-row') })
    const before = readAllTables(db)
    expect(before.exercises.some(({ id }) => id === 'iwaedeul-bulgarian-split-squat')).toBe(false)
    expect(installExerciseLibrary(db, before.exercises)).toBe(true)
    const after = readAllTables(db)
    expect(after.exercises.map(({ id }) => id)).toEqual(expect.arrayContaining(['iwaedeul-bulgarian-split-squat', 'iwaedeul-underhand-seated-row']))
    expect(installExerciseLibrary(db, after.exercises)).toBe(false)
  })
})

describe('v2.9 운동 목록 보강 — 기존 기기 갱신', () => {
  const bundled = (id: string) => BUNDLED_EXERCISES.find((e) => e.id === id)!

  it('옛 판(영어 이름·옛 부위·mechanic 없음) 번들 행을 새 판 이름·카탈로그로 맞추고, 다시 돌리면 그대로다', () => {
    const { db } = freshDb()
    const squat = bundled('library-barbell-squat')
    const oldSquat: Exercise = { ...squat, name: 'Barbell Squat', shortName: 'Barbell Squat',
      catalog: { primary: ['대퇴사두'], secondary: ['종아리', '둔근', '햄스트링', '허리'], equipment: '바벨', aliases: ['Barbell Squat'] } }
    seed(db, { exercises: [oldSquat, ...BUNDLED_EXERCISES.filter((e) => e.id !== squat.id)] })
    expect(installExerciseLibrary(db, readAllTables(db).exercises)).toBe(true)
    const after = readAllTables(db).exercises.find((e) => e.id === squat.id)!
    expect(after.name).toBe('바벨 백 스쿼트')
    expect(after.catalog).toEqual(squat.catalog)
    expect(after.catalog?.mechanic).toBe('compound')
    expect(after.catalog?.secondary).not.toContain('햄스트링')
    expect(installExerciseLibrary(db, readAllTables(db).exercises)).toBe(false)
  })

  it('번들 id를 가진 내 종목(custom)은 이름·카탈로그를 덮어쓰지 않는다', () => {
    const { db } = freshDb()
    const mine: Exercise = { ...bundled('library-leg-press'), name: '우리 헬스장 레그프레스', shortName: '레프', custom: true,
      catalog: { primary: ['둔근'] } }
    seed(db, { exercises: [mine, ...BUNDLED_EXERCISES.filter((e) => e.id !== mine.id)] })
    installExerciseLibrary(db, readAllTables(db).exercises)
    expect(readAllTables(db).exercises.find((e) => e.id === mine.id)).toEqual(mine)
  })

  it('새 종목(회사별 머신 포함)이 없는 기기에 들어간다', () => {
    const { db } = freshDb()
    seed(db, { exercises: BUNDLED_EXERCISES.filter((e) => !e.id.startsWith('iwaedeul-hs-')) })
    expect(installExerciseLibrary(db, readAllTables(db).exercises)).toBe(true)
    expect(readAllTables(db).exercises.find((e) => e.id === 'iwaedeul-hs-iso-lateral-row')?.name).toBe('해머스트렝스 아이소 래터럴 로우')
  })
})

describe('v2.9 같은 운동 중복 합치기 — 숨긴 종목을 쓰는 기존 루틴·기록', () => {
  // 옛 기기: 루틴·세션이 library-butterfly(버터플라이 머신)를 가리킨다. 지금은 pec-deck-fly로 합쳐 숨긴다
  const hiddenRoutine: RoutineTemplate = JSON.parse(JSON.stringify(ROUTINE).replaceAll('pec-deck-fly', 'library-butterfly'))
  const hiddenSession: Session = JSON.parse(JSON.stringify(completedSession({ dayId: 'd1', date: '2026-11-10' })).replaceAll('pec-deck-fly', 'library-butterfly'))
  /** store.refreshRecords가 화면에 주는 목록과 같은 길 */
  const shown = (db: AppDb) => mergeExerciseCatalog(db, readAllTables(db).exercises).map(localizeExercise)

  it('숨긴 종목은 고르기 목록에서 빠지지만, 그 종목을 쓰는 루틴·세션 행은 그대로이고 이름이 보인다', () => {
    const { db } = freshDb()
    seed(db, { routines: [hiddenRoutine], sessions: [hiddenSession] })
    installExerciseLibrary(db, readAllTables(db).exercises)
    const tables = readAllTables(db)
    const list = shown(db)
    const butterfly = list.find((e) => e.id === 'library-butterfly')!
    expect(butterfly.name).toBe('버터플라이 머신')
    expect(butterfly.catalogHidden).toBe(true)
    const pickable = list.filter((e) => !e.catalogHidden).map((e) => e.id)
    expect(pickable).not.toContain('library-butterfly')
    expect(pickable).toContain('pec-deck-fly')
    expect(JSON.stringify(tables.routines)).toContain('library-butterfly')
    expect(tables.sessions).toEqual([hiddenSession])
  })

  it('서버 관리 카탈로그가 숨긴 종목을 active=true로 보내도 숨김은 유지된다', () => {
    const { db } = freshDb()
    seed(db, { routines: [hiddenRoutine] })
    const row = BUNDLED_EXERCISES.find((e) => e.id === 'library-butterfly')!
    applyExerciseCatalogChanges(db, [{ id: row.id, active: true, revision: 1, data: row }])
    const butterfly = shown(db).find((e) => e.id === row.id)!
    expect(butterfly.catalogHidden).toBe(true)
    expect(butterfly.name).toBe('버터플라이 머신')
  })
})
