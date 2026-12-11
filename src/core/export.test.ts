import { describe, expect, it } from 'vitest'
import exercisesJson from '../data/exercises.json'
import { APP_ID, SCHEMA_VERSION, parseBackup, summarizeBackup, type BackupFile } from './backup'
import { objectParticle, withObjectParticle } from './korean'
import { isSecretSettingKey } from './secrets'
import { ROUTINE, completedSession } from './testFixtures'
import type { Exercise } from './types'

describe('JSON 백업 — 비밀값이 새지 않는다', () => {
  it('gistToken은 비밀 키로 분류된다', () => {
    expect(isSecretSettingKey('gistToken')).toBe(true)
    expect(isSecretSettingKey('currentPhase')).toBe(false)
    expect(isSecretSettingKey('gistId')).toBe(false)
  })

  it('parseBackup이 앱/스키마/배열 형태를 검사한다', () => {
    expect(parseBackup('{ not json')).toHaveProperty('problems')

    const wrongApp = parseBackup(JSON.stringify({ app: 'other', schemaVersion: 1 }))
    expect('problems' in wrongApp && wrongApp.problems.some((p) => p.includes('이 앱의 백업이 아닙니다'))).toBe(true)

    const future = parseBackup(
      JSON.stringify({ app: APP_ID, schemaVersion: 99, routines: [], exercises: [], sessions: [], settings: [] }),
    )
    expect('problems' in future && future.problems.some((p) => p.includes('앱을 업데이트'))).toBe(true)

    const notArray = parseBackup(
      JSON.stringify({ app: APP_ID, schemaVersion: 1, routines: {}, exercises: [], sessions: [], settings: [] }),
    )
    expect('problems' in notArray && notArray.problems.some((p) => p.includes('routines'))).toBe(true)
  })

  it('세션 형태가 깨진 백업은 거부한다', () => {
    const bad = parseBackup(
      JSON.stringify({
        app: APP_ID,
        schemaVersion: 1,
        routines: [],
        exercises: [],
        sessions: [{ id: 1, date: null }],
        settings: [],
      }),
    )
    expect('problems' in bad).toBe(true)
  })

  it('정상 백업은 통과하고 요약을 낸다', () => {
    const file: BackupFile = {
      app: APP_ID,
      schemaVersion: SCHEMA_VERSION,
      exportedAt: '2026-08-05T10:00:00.000Z',
      routines: [ROUTINE],
      exercises: exercisesJson as Exercise[],
      sessions: [
        completedSession({ dayId: 'd1', date: '2026-08-03' }),
        completedSession({ dayId: 'd2', date: '2026-08-05' }),
      ],
      settings: [{ key: 'currentPhase', value: 0 }],
      exerciseNotes: [{ recordKey: 'lat-pulldown@d2', note: '시트 3칸' }],
    }
    const parsed = parseBackup(JSON.stringify(file))
    expect('file' in parsed).toBe(true)
    expect(summarizeBackup(file)).toMatchObject({
      routines: 1,
      sessions: 2,
      oldestSession: '2026-08-03',
      newestSession: '2026-08-05',
    })
  })
})

describe('한국어 조사와 순서 이탈 축약', () => {
  it('받침 유무에 따라 을/를을 고른다', () => {
    expect(objectParticle('레터럴')).toBe('을') // ㄹ 받침
    expect(objectParticle('레터럴 레이즈')).toBe('를') // 즈 — 받침 없음
    expect(objectParticle('펙덱 플라이')).toBe('를')
    expect(objectParticle('푸쉬다운')).toBe('을') // ㄴ 받침
    expect(objectParticle('컬')).toBe('을')
    expect(withObjectParticle('시티드 로우')).toBe('시티드 로우를')
  })

  it('한글이 아니면 "를"로 둔다', () => {
    expect(objectParticle('bench press')).toBe('를')
    expect(objectParticle('')).toBe('를')
  })

})

describe('T4 머신 세팅 메모 백업', () => {
  const base = {
    app: APP_ID,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: '2026-08-05T10:00:00.000Z',
    routines: [ROUTINE],
    exercises: exercisesJson as Exercise[],
    sessions: [],
    settings: [],
  }

  it('exerciseNotes가 없는 v1 백업도 받아들인다', () => {
    // 구버전에서 내보낸 파일이 v1.1 앱에서 열려야 한다
    const v1 = { ...base, schemaVersion: 1 }
    expect('file' in parseBackup(JSON.stringify(v1))).toBe(true)
  })

  it('exerciseNotes가 배열이 아니면 거부한다', () => {
    const bad = { ...base, exerciseNotes: { a: 1 } }
    const r = parseBackup(JSON.stringify(bad))
    expect('problems' in r && r.problems.some((p) => p.includes('exerciseNotes'))).toBe(true)
  })

  it('구버전 앱은 v2 파일을 거부한다 (스키마 버전 상향)', () => {
    // 앱 v1(SCHEMA_VERSION=1)에서 v2 파일을 열면 "앱을 업데이트하세요"가 나와야 한다.
    // 여기서는 반대 방향(앱보다 새 파일)을 같은 로직으로 확인한다
    const future = { ...base, schemaVersion: SCHEMA_VERSION + 1 }
    const r = parseBackup(JSON.stringify(future))
    expect('problems' in r && r.problems.some((p) => p.includes('앱을 업데이트'))).toBe(true)
  })

  it('스키마 버전이 3다 (식단 테이블 도입 — 파괴적 변경)', () => {
    expect(SCHEMA_VERSION).toBe(3)
  })
})

// ─── Z3: 세트 간 간격 (파생만, 입력 UI 없음) ─────────────────
