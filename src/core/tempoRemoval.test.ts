import { describe, expect, it } from 'vitest'
import { APP_ID, SCHEMA_VERSION, parseBackup } from './backup'
import { BUNDLED_EXERCISES } from './seed'

/**
 * v2.9 PR ⓪ — 템포 가이드를 지웠지만, 템포 값이 든 예전 백업·동기화 데이터는 그대로 읽혀야 한다.
 * 설정 키(`tempoGuide`·`tempoCountInSec`·`aEccentricSec`)와 종목의 `tempo` 필드는 무시만 한다.
 */
describe('템포 삭제 후 예전 데이터 호환', () => {
  it('설정에 템포 키가, 종목에 tempo 필드가 있는 옛 백업을 읽는다', () => {
    const legCurl = { ...BUNDLED_EXERCISES.find((e) => e.id === 'leg-curl')!, tempo: [{ kind: 'concentric', seconds: 1 }, { kind: 'eccentric', seconds: 2 }] }
    const text = JSON.stringify({
      app: APP_ID, schemaVersion: SCHEMA_VERSION, exportedAt: '2026-12-01T00:00:00.000Z',
      routines: [], exercises: [legCurl], sessions: [],
      settings: [{ key: 'tempoGuide', value: true }, { key: 'tempoCountInSec', value: 5 }, { key: 'aEccentricSec', value: 1.5 }, { key: 'soundVolume', value: 'loud' }],
    })
    const parsed = parseBackup(text)
    if (!('file' in parsed)) throw new Error(parsed.problems.join('; '))
    expect(parsed.file.exercises[0]).toMatchObject({ id: 'leg-curl', tempo: legCurl.tempo })
    expect(parsed.file.settings.map((s) => s.key)).toEqual(['tempoGuide', 'tempoCountInSec', 'aEccentricSec', 'soundVolume'])
  })
})
