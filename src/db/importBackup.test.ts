// VV5 — 가져오기 엔진: better-sqlite3 메모리 DB에 앱과 같은 마이그레이션(drizzle/)을 올려 돌린다.
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { APP_ID, SCHEMA_VERSION, contentDigest, makeBackup, parseBackup, toTables, type BackupFile, type BackupTables } from '../core/backup'
import { e1rm, weeklyVolume } from '../core/derive'
import { phaseReadiness } from '../core/phaseReadiness'
import { progressionSuggestions } from '../core/progression'
import { BUNDLED_EXERCISES, BUNDLED_ROUTINE } from '../core/seed'
import { buildSession } from '../core/sessionFactory'
import { applyPatchSet, applyToggleDone } from '../core/sessionOps'
import { suggestNextDay } from '../core/suggestNextDay'
import { completedSession } from '../core/testFixtures'
import { legacyTables } from '../core/v27Fixtures'
import type { DietDay, Session, SettingRow } from '../core/types'
import { importBackup, type AppDb } from './importBackup'
import { deleteRoutine, insertSession, installDietSeed, installExerciseLibrary, needsDietSeed, seedNewInstall, updateSession, writeDietDay, writeSetting } from './records'
import { readAllTables } from './readAll'
import * as schema from './schema'

const NOW = new Date('2026-11-27T09:00:00.000Z')

function freshDb() {
  const sqlite = new Database(':memory:')
  const db = drizzle(sqlite, { schema })
  migrate(db, { migrationsFolder: 'drizzle' })
  return { sqlite, db: db as unknown as AppDb }
}

const dietDay = (date: string, text = '샐러드 🥗'): DietDay => ({
  date,
  planId: 'cut-1800',
  isTrainingDay: false,
  slots: { lunch: { checkedItemIds: ['a'], substitution: { text, quality: 'ok' } } as never },
})

/** 끝난 2 + 진행 중 1, 워밍업(weight 0 세트)·소수 무게 포함 */
function sessions3(): Session[] {
  const a = completedSession({ dayId: 'd1', date: '2026-11-10', weight: 2.5 })
  const b = completedSession({ dayId: 'd2', date: '2026-11-13', weight: 1.25, fullReps: true })
  b.entries[0].sets.unshift({ weight: 20, reps: 10, done: true, doneAt: b.startedAt, isWarmup: true } as never)
  const c = completedSession({ dayId: 'd3', date: '2026-11-17' })
  delete c.endedAt
  c.sessionNote = '한글 메모 😀'
  return [a, b, c]
}

function backup(over: Partial<BackupFile> = {}): BackupFile {
  return {
    app: APP_ID,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: '2026-11-26T10:00:00.000Z',
    routines: [BUNDLED_ROUTINE],
    exercises: BUNDLED_EXERCISES,
    sessions: sessions3(),
    settings: [{ key: 'legacyEmpty' }, { key: 'currentPhase', value: 1 }, { key: 'lastBackupAt', value: 'x' }] as never,
    exerciseNotes: [{ recordKey: 'lat-pulldown@d2', note: '시트 3칸' }],
    dietPlans: [{ id: 'cut-1800', name: '감량 1,800' } as never],
    dietDays: [dietDay('2026-11-10'), dietDay('2026-11-11')],
    ...over,
  }
}

const withoutImportRow = (t: BackupTables): BackupTables => ({ ...t, settings: t.settings.filter((r) => r.key !== 'nativeImport') })

describe('VV5 가져오기 엔진', () => {
  it('가져오면 ok: true이고 before = after, legacyEmpty 행이 value 키 없이 남는다', () => {
    const { db } = freshDb()
    const r = importBackup(db, backup(), NOW)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.after).toEqual(r.before)
    expect(r.before.sessions).toBe(3)
    const legacy = readAllTables(db).settings.find((s) => s.key === 'legacyEmpty')
    expect(legacy).toEqual({ key: 'legacyEmpty' })
    expect('value' in legacy!).toBe(false)
  })

  it('전체 교체: 일곱 테이블을 채운 A 위에 빈 B를 가져오면 A의 행이 하나도 남지 않는다 (nativeImport만)', () => {
    const { db } = freshDb()
    importBackup(db, backup(), NOW)
    const empty = backup({ routines: [], exercises: [], sessions: [], settings: [], exerciseNotes: [], dietPlans: [], dietDays: [] })
    expect(importBackup(db, empty, NOW).ok).toBe(true)
    const t = readAllTables(db)
    expect(t.settings.map((x) => x.key)).toEqual(['nativeImport'])
    expect(Object.values({ ...t, settings: [] }).flat()).toEqual([])
  })

  it('합계: before가 세션 수·세트 수·볼륨을 실제 값으로 센다 (워밍업·진행 중 포함)', () => {
    const { db } = freshDb()
    const f = backup()
    const r = importBackup(db, f, NOW)
    if (!r.ok) throw new Error('ok여야 한다')
    expect(r.before.dietPlans).toBe(1)
    expect(r.before.sets).toBeGreaterThan(30)
    expect(r.before.volumeKg).toBeGreaterThan(0)
  })

  it('가져오면 nativeImport 행에 exportedAt·importedAt이 남는다', () => {
    const { db } = freshDb()
    importBackup(db, backup(), NOW)
    expect(readAllTables(db).settings.find((s) => s.key === 'nativeImport')?.value).toEqual({
      exportedAt: '2026-11-26T10:00:00.000Z',
      importedAt: NOW.toISOString(),
    })
  })

  it('백업에 이미 nativeImport 행이 있어도 가져오기가 성공하고 행은 이번 값으로 덮인다', () => {
    const { db } = freshDb()
    const old = { key: 'nativeImport', value: { exportedAt: 'old', importedAt: 'old' } }
    const f = backup({ settings: [...backup().settings, old] as never })
    const r = importBackup(db, f, NOW)
    expect(r).toMatchObject({ ok: true })
    const rows = readAllTables(db).settings.filter((s) => s.key === 'nativeImport')
    expect(rows).toEqual([{ key: 'nativeImport', value: { exportedAt: f.exportedAt, importedAt: NOW.toISOString() } }])
  })

  it('v1 백업(세 테이블 없음) → ok: true, 세 테이블이 비어 있다', () => {
    const { db } = freshDb()
    const v1 = backup({ exerciseNotes: undefined, dietPlans: undefined, dietDays: undefined })
    expect(importBackup(db, v1, NOW).ok).toBe(true)
    const t = readAllTables(db)
    expect([t.exerciseNotes, t.dietPlans, t.dietDays]).toEqual([[], [], []])
  })

  it('두 번 가져와도 readAllTables가 같다 (nativeImport 행 빼고)', () => {
    const { db } = freshDb()
    const f = backup()
    importBackup(db, f, NOW)
    const first = withoutImportRow(readAllTables(db))
    expect(importBackup(db, f, new Date('2026-11-28T00:00:00Z')).ok).toBe(true)
    expect(withoutImportRow(readAllTables(db))).toEqual(first)
  })

  it('모든 sessions 행에서 승격 열 6개가 body의 같은 필드와 같다 (ended_at은 진행 중이면 NULL)', () => {
    const { sqlite, db } = freshDb()
    importBackup(db, backup(), NOW)
    const rows = sqlite.prepare('select * from sessions').all() as Record<string, string | null>[]
    expect(rows).toHaveLength(3)
    for (const row of rows) {
      const b = JSON.parse(row.body as string) as Session
      expect([row.date, row.day_id, row.routine_id, row.mode, row.started_at, row.ended_at]).toEqual([
        b.date,
        b.dayId,
        b.routineId,
        b.mode,
        b.startedAt,
        b.endedAt ?? null,
      ])
    }
    expect(rows.filter((r) => r.ended_at === null)).toHaveLength(1)
  })

  it('gistToken 행이 든 파일 → 들어가지 않는다, ok: true', () => {
    const { db } = freshDb()
    const f = backup({ settings: [{ key: 'gistToken', value: 'ghp_secret' }, { key: 'currentPhase', value: 1 }] })
    expect(importBackup(db, f, NOW).ok).toBe(true)
    expect(readAllTables(db).settings.map((s) => s.key)).not.toContain('gistToken')
  })

  it('되돌리기: A를 넣고 무게 NaN인 B를 가져오면 mismatch, before.volumeKg는 NaN·after는 수, A 그대로', () => {
    const { db } = freshDb()
    importBackup(db, backup(), NOW)
    const a = readAllTables(db)
    const bad = backup({ sessions: sessions3() })
    bad.sessions[0].entries[0].sets[0].weight = NaN
    // JSON 왕복에서 NaN은 null이 된다 — 기기에서 다시 읽으면 합이 수가 된다
    const r = importBackup(db, bad, NOW)
    expect(r.ok).toBe(false)
    if (r.ok || r.reason !== 'mismatch') throw new Error('mismatch여야 한다')
    expect(r.before.volumeKg).toBeNaN()
    expect(Number.isNaN(r.after.volumeKg)).toBe(false)
    expect(readAllTables(db)).toEqual(a)
  })

  it.each([
    ['같은 id 세션 둘', (f: BackupFile) => { f.sessions = [f.sessions[0], { ...f.sessions[0] }] }],
    ['startedAt 없는 세션', (f: BackupFile) => { delete (f.sessions[0] as Partial<Session>).startedAt }],
  ])('예외: %s → reason error, 밖으로 안 나오고 A 그대로', (_n, mutate) => {
    const { db } = freshDb()
    importBackup(db, backup(), NOW)
    const a = readAllTables(db)
    const bad = backup()
    mutate(bad)
    const r = importBackup(db, bad, NOW)
    expect(r).toMatchObject({ ok: false, reason: 'error' })
    expect((r as { message: string }).message.length).toBeGreaterThan(0)
    expect(readAllTables(db)).toEqual(a)
  })

  it('PRAGMA index_list(sessions)에 sessions_date·sessions_day_date', () => {
    const { sqlite } = freshDb()
    const names = (sqlite.prepare("PRAGMA index_list('sessions')").all() as { name: string }[]).map((i) => i.name)
    expect(names).toEqual(expect.arrayContaining(['sessions_date', 'sessions_day_date']))
  })

  it('차등: 가져와 다시 읽은 표와 원래 표에서 판정 함수 답이 같다', () => {
    const { db } = freshDb()
    const f = backup()
    importBackup(db, f, NOW)
    const back = readAllTables(db)
    const orig = toTables(f)
    const today = '2026-11-20'
    const ended = (t: BackupTables) => t.sessions.filter((s) => s.endedAt).at(-1)!
    expect(suggestNextDay({ sessions: back.sessions, routine: BUNDLED_ROUTINE, today, now: NOW })).toEqual(
      suggestNextDay({ sessions: orig.sessions, routine: BUNDLED_ROUTINE, today, now: NOW }),
    )
    expect(progressionSuggestions(ended(back), BUNDLED_ROUTINE, 1)).toEqual(progressionSuggestions(ended(orig), BUNDLED_ROUTINE, 1))
    expect(weeklyVolume(back.sessions, BUNDLED_ROUTINE, '2026-11-10')).toEqual(weeklyVolume(orig.sessions, BUNDLED_ROUTINE, '2026-11-10'))
    const maxE1 = (t: BackupTables) => Math.max(...t.sessions.flatMap((s) => s.entries.flatMap((e) => e.sets.map((x) => e1rm(x.weight, x.reps)))))
    expect(maxE1(back)).toBe(maxE1(orig))
    expect(phaseReadiness(back.sessions, BUNDLED_ROUTINE, 1, today)).toEqual(phaseReadiness(orig.sessions, BUNDLED_ROUTINE, 1, today))
  })

  it('속성: 임의의 BackupTables를 가져와 다시 읽으면 contentDigest가 같다', () => {
    const weight = fc.integer({ min: 0, max: 400 }).map((n) => n / 4)
    const setting = fc.tuple(
      fc.string({ minLength: 1, maxLength: 6 }).filter((k) => k !== 'gistToken' && k !== 'nativeImport'),
      fc.oneof(fc.constant(undefined), fc.constant(null), fc.integer(), fc.string(), fc.record({ a: fc.integer(), b: fc.array(fc.string(), { maxLength: 2 }) })),
    )
    const tables = fc.tuple(fc.array(fc.tuple(weight, fc.integer({ min: 1, max: 15 })), { maxLength: 20 }), fc.array(setting, { maxLength: 5 }))
    fc.assert(
      fc.property(tables, ([sess, sets]) => {
        const { db } = freshDb()
        const t: BackupTables = {
          routines: [],
          exercises: [],
          sessions: sess.map(([w, reps], i) => {
            const s = completedSession({ dayId: 'd1', date: '2026-11-10', weight: w })
            s.id = `s${i}`
            s.entries[0].sets[0].reps = reps
            return s
          }),
          settings: [...new Map(sets.map(([k, v]) => [k, v === undefined ? { key: k } : { key: k, value: v }])).values()] as SettingRow[],
          exerciseNotes: [],
          dietPlans: [],
          dietDays: [],
        }
        const r = importBackup(db, { app: APP_ID, schemaVersion: SCHEMA_VERSION, exportedAt: 'e', ...t }, NOW)
        expect(r.ok).toBe(true)
        expect(contentDigest(readAllTables(db))).toBe(contentDigest(t))
      }),
      { numRuns: 40 },
    )
  })
})

describe('네이티브 기록과 옛 짐박스 백업', () => {
  it('PD3 옛 짐박스 모양 백업 → 파싱이 변환 → 복원 → 내용 지문 일치, 복원 뒤 루틴에 program 없음', () => {
    const { sqlite, db } = freshDb()
    try {
      const legacy = { ...backup({ settings: [{ key: 'gymboxFrequency', value: 3 }] as SettingRow[] }), ...legacyTables(), settings: [{ key: 'gymboxFrequency', value: 3 }] } as BackupFile
      const parsed = parseBackup(JSON.stringify(legacy))
      if ('problems' in parsed) throw new Error(parsed.problems.join('\n'))
      const routine = parsed.file.routines[0]
      expect('program' in routine).toBe(false)
      expect(routine.days.map((d) => d.id)).toEqual(['gymbox-upper-a', 'gymbox-lower', 'gymbox-upper'])
      expect(parsed.file.exercises.every((e) => e.custom === true)).toBe(true)
      expect(parsed.file.sessions).toEqual(legacy.sessions)
      expect(importBackup(db, parsed.file, NOW).ok).toBe(true)
      const after = readAllTables(db)
      expect(contentDigest(after)).toBe(contentDigest(toTables(parsed.file)))
      expect(after.routines.some((r) => 'program' in r)).toBe(false)
    } finally {
      sqlite.close()
    }
  })

  it('새 설치는 번들 루틴 하나를 활성으로 두고, 마지막 루틴은 지울 수 없다', () => {
    const { sqlite, db } = freshDb()
    try {
      seedNewInstall(db)
      const tables = readAllTables(db)
      expect(tables.routines.map((r) => r.id)).toEqual([BUNDLED_ROUTINE.id])
      expect(tables.settings.find((row) => row.key === 'activeRoutineId')?.value).toBe(BUNDLED_ROUTINE.id)
      expect(() => deleteRoutine(db, BUNDLED_ROUTINE.id)).toThrow()
    } finally {
      sqlite.close()
    }
  })

  it('식단 플랜이 없는 예전 웹 백업에는 번들 식단을 한 번만 채우고 기록은 그대로다', () => {
    const { sqlite, db } = freshDb()
    try {
      expect(importBackup(db, backup({ dietPlans: [], dietDays: [] }), NOW).ok).toBe(true)
      const before = readAllTables(db)
      expect(needsDietSeed(db)).toBe(true)
      installDietSeed(db)
      expect(needsDietSeed(db)).toBe(false)
      const after = readAllTables(db)
      expect(after.dietPlans.length).toBeGreaterThan(0)
      expect(after.sessions).toEqual(before.sessions)
      expect(after.routines).toEqual(before.routines)
      installDietSeed(db)
      expect(readAllTables(db).dietPlans).toEqual(after.dietPlans)
    } finally {
      sqlite.close()
    }
  })

  it('이전 DB에 새 카탈로그를 한 번만 더하고 사용자 종목·세션·식단을 보존한다', () => {
    const { db, sqlite } = freshDb()
    try {
      const original = BUNDLED_EXERCISES.find(({ id }) => id === 'db-bench-press')!
      const legacy = { ...original }
      delete legacy.catalog
      const custom = { ...legacy, id: 'custom-bench', name: '내 벤치프레스', custom: true as const }
      expect(importBackup(db, backup({ exercises: [legacy, custom] }), NOW).ok).toBe(true)
      const before = readAllTables(db)
      expect(installExerciseLibrary(db, before.exercises)).toBe(true)
      const after = readAllTables(db)
      expect(after.exercises.find(({ id }) => id === legacy.id)).toEqual(original)
      expect(after.exercises.find(({ id }) => id === custom.id)).toEqual(custom)
      expect(after.exercises.find(({ id }) => id === 'library-barbell-bench-press-medium-grip')?.catalog?.primary).toEqual(['가슴'])
      expect(after.sessions).toEqual(before.sessions)
      expect(after.dietDays).toEqual(before.dietDays)
      expect(installExerciseLibrary(db, after.exercises)).toBe(false)
    } finally {
      sqlite.close()
    }
  })

  it('세트 쓰기를 영속화하고 진행 중 세션을 한 번만 만들며 복원 결과를 대조한다', () => {
    const { sqlite, db } = freshDb()
    const other = freshDb()
    try {
      seedNewInstall(db)
      const { session } = buildSession({ routine: BUNDLED_ROUTINE, day: BUNDLED_ROUTINE.days[0], mode: 'normal', phase: 0, today: '2026-12-21', now: NOW, sessions: [], sessionId: 'native-workout' })
      expect(insertSession(db, session)).toBe(true)
      expect(insertSession(db, { ...session, id: 'another' })).toBe(false)
      const key = session.entries[0].recordKey
      updateSession(db, session.id, (current) => applyPatchSet(current, key, 0, { weight: 17.5, reps: 10, rir: 2 }))
      updateSession(db, session.id, (current) => ({ ...applyToggleDone(current, key, 0, NOW), endedAt: NOW.toISOString() }))
      writeDietDay(db, '2026-12-21', () => dietDay('2026-12-21'))
      expect(() => writeSetting(db, 'gistToken', 'sample-non-secret')).toThrow()
      const rows = readAllTables(db)
      const { sessions } = rows
      expect(sessions[0].entries[0].sets[0]).toMatchObject({ weight: 17.5, reps: 10, rir: 2, done: true })
      const parsed = parseBackup(JSON.stringify(makeBackup(rows)))
      if ('problems' in parsed) throw new Error(parsed.problems.join('\n'))
      const outcome = importBackup(other.db, parsed.file, NOW)
      if (!outcome.ok) throw new Error(`복원 실패: ${outcome.reason}`)
      expect(outcome.before).toMatchObject({ sessions: 1, sets: 1, volumeKg: 175, dietDays: 1 })
      expect(outcome.after).toEqual(outcome.before)
      expect(contentDigest(readAllTables(other.db))).toBe(contentDigest(rows))
    } finally {
      sqlite.close()
      other.sqlite.close()
    }
  })
})

describe('v2.6 WK4 새 번들 종목', () => {
  it('두 종목이 없는 기기 DB에서 installExerciseLibrary가 넣고, 다시 돌리면 그대로다', () => {
    const { db, sqlite } = freshDb()
    try {
      const without = BUNDLED_EXERCISES.filter(({ id }) => !id.startsWith('iwaedeul-bulgarian') && id !== 'iwaedeul-underhand-seated-row')
      expect(importBackup(db, backup({ exercises: without }), NOW).ok).toBe(true)
      const before = readAllTables(db)
      expect(before.exercises.some(({ id }) => id === 'iwaedeul-bulgarian-split-squat')).toBe(false)
      expect(installExerciseLibrary(db, before.exercises)).toBe(true)
      const after = readAllTables(db)
      expect(after.exercises.map(({ id }) => id)).toEqual(expect.arrayContaining(['iwaedeul-bulgarian-split-squat', 'iwaedeul-underhand-seated-row']))
      expect(installExerciseLibrary(db, after.exercises)).toBe(false)
    } finally {
      sqlite.close()
    }
  })
})
