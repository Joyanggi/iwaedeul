import { describe, expect, it } from 'vitest'
import type { BackupTables } from './backup'
import { GYMBOX_CATALOG, GYMBOX_ROUTINE } from './gymbox'
import { upgradeLegacyData } from './legacyData'
import { NO_GUARD_GAP_DAYS } from './routineEdit'
import { BUNDLED_EXERCISES } from './seed'
import { ROUTINE } from './testFixtures'
import type { Exercise, RoutineDay, RoutineTemplate } from './types'
import { LEGACY, LEGACY_EXERCISES, LEGACY_SESSIONS, legacyTables } from './v27Fixtures'
import { validateRoutine } from './validateRoutine'

/** v2.7 PD1 — 옛 데이터 변환(`upgradeLegacyData`). 기대값은 PLAN 5.2 표에서 왔다 */

const withSettings = (settings: BackupTables['settings']): BackupTables => ({ ...legacyTables(), settings: [{ key: 'activeRoutineId', value: LEGACY.id }, ...settings] })
const convert = (tables: BackupTables = legacyTables()) => {
  const out = upgradeLegacyData(tables)
  return { ...out, routine: out.tables.routines.find((r) => r.id === LEGACY.id)! }
}
const ids = (days: RoutineDay[]) => days.map((d) => d.id)
const lineOf = (routine: RoutineTemplate, dayId: string, exerciseId: string) =>
  [...routine.days, ...(routine.retiredDays ?? [])].find((d) => d.id === dayId)?.exercises.find((e) => e.exerciseId === `gymbox-test-${exerciseId}`)

describe('PD1 upgradeLegacyData — 짐박스 모양 루틴', () => {
  it('LEGACY는 검증을 통과하고 program이 없고 fallbackDays가 비고 adaptationUntil·weeklySessions가 정해진다', () => {
    const { routine, changed } = convert()
    expect(validateRoutine(routine, LEGACY_EXERCISES)).toEqual([])
    expect('program' in routine).toBe(false)
    expect(routine.fallbackDays).toEqual([])
    expect(routine.adaptationUntil).toBe('2026-12-20')
    expect(routine.weeklySessions).toBe(4)
    expect(changed.routines).toEqual([LEGACY.id])
  })

  it.each([
    [4, ['gymbox-push', 'gymbox-pull', 'gymbox-lower', 'gymbox-upper']],
    [3, ['gymbox-upper-a', 'gymbox-lower', 'gymbox-upper']],
    [2, ['gymbox-full-a', 'gymbox-full-b']],
    [undefined, ['gymbox-push', 'gymbox-pull', 'gymbox-lower', 'gymbox-upper']],
    [5, ['gymbox-push', 'gymbox-pull', 'gymbox-lower', 'gymbox-upper']],
  ])('주 횟수 %s → 정규 Day가 표대로이고 weeklySessions가 Day 수다', (frequency, want) => {
    const { routine } = convert(withSettings(frequency === undefined ? [] : [{ key: 'gymboxFrequency', value: frequency }]))
    expect(ids(routine.days)).toEqual(want)
    expect(routine.weeklySessions).toBe(want.length)
  })

  it('주 2회는 정규 Day에 하체 Day가 없어 하체 가드를 끈다. 주 3·4회는 그대로다', () => {
    const two = convert(withSettings([{ key: 'gymboxFrequency', value: 2 }])).routine
    expect(two.rules.lowerBodyDayId).toBe('gymbox-full-a')
    expect(two.rules.lowerBodyMaxGapDays).toBe(NO_GUARD_GAP_DAYS)
    for (const frequency of [3, 4]) {
      const rules = convert(withSettings([{ key: 'gymboxFrequency', value: frequency }])).routine.rules
      expect(rules.lowerBodyDayId).toBe(LEGACY.rules.lowerBodyDayId)
      expect(rules.lowerBodyMaxGapDays).toBe(LEGACY.rules.lowerBodyMaxGapDays)
    }
  })

  it('원래 Day id 7개가 모두 days ∪ retiredDays에 있다 — 기록 없는 Day도 보관한다', () => {
    for (const frequency of [2, 3, 4]) {
      const { routine } = convert(withSettings([{ key: 'gymboxFrequency', value: frequency }]))
      const all = [...ids(routine.days), ...ids(routine.retiredDays ?? [])]
      expect(all.sort()).toEqual([...ids(LEGACY.days), ...ids(LEGACY.fallbackDays)].sort())
    }
    // 기록이 하나도 없는 이력에서도 같다
    const { routine } = convert({ ...legacyTables(), sessions: [] })
    expect(ids(routine.retiredDays ?? [])).toEqual(['gymbox-upper-a', 'gymbox-full-a', 'gymbox-full-b'])
  })

  it('기존 retiredDays는 앞에 그대로 두고 뒤에 이어 붙인다', () => {
    const old = { ...LEGACY.days[0], id: 'old-day' }
    const { routine } = convert({ ...legacyTables({ ...LEGACY, retiredDays: [old] }) })
    expect(ids(routine.retiredDays ?? [])[0]).toBe('old-day')
  })

  it('일정 표의 Day가 하나도 없으면 지금 days를 그대로 정규로 두고 fallbackDays는 보관한다 (옛 gymboxSchedule과 같다)', () => {
    const renamed = LEGACY.days.slice(0, 2).map((d, i) => ({ ...d, id: `x${i}` }))
    const odd: RoutineTemplate = { ...LEGACY, days: renamed, fallbackDays: [{ ...LEGACY.fallbackDays[0], id: 'gymbox-foo' }], rules: { ...LEGACY.rules, lowerBodyDayId: 'x0' } }
    const { routine } = convert(legacyTables(odd, []))
    expect(ids(routine.days)).toEqual(['x0', 'x1'])
    expect(ids(routine.retiredDays ?? [])).toEqual(['gymbox-foo'])
    expect(routine.weeklySessions).toBe(2)
  })

  it('목표 RIR: 상체 A·B {1,2}, 하체 A {3,10}, 하체 B {2,3}, core 없음. 이미 있는 값은 그대로다', () => {
    const { routine } = convert()
    expect(lineOf(routine, 'gymbox-push', 'press')?.targetRir).toEqual({ min: 1, max: 2 })
    expect(lineOf(routine, 'gymbox-push', 'fly')?.targetRir).toEqual({ min: 1, max: 2 })
    expect(lineOf(routine, 'gymbox-lower', 'legpress')?.targetRir).toEqual({ min: 3, max: 10 })
    expect(lineOf(routine, 'gymbox-lower', 'legcurl')?.targetRir).toEqual({ min: 2, max: 3 })
    expect(lineOf(routine, 'gymbox-lower', 'deadbug')?.targetRir).toBeUndefined()
    // 보관 Day의 줄도 같다 — 그 Day의 옛 세션도 같은 판정을 받는다
    expect(lineOf(routine, 'gymbox-upper-a', 'press')?.targetRir).toEqual({ min: 1, max: 2 })
    expect(lineOf(routine, 'gymbox-full-a', 'legpress')?.targetRir).toEqual({ min: 3, max: 10 })

    const preset = { ...LEGACY, days: LEGACY.days.map((d) => ({ ...d, exercises: d.exercises.map((e) => e.exerciseId === 'gymbox-test-press' ? { ...e, targetRir: { min: 0, max: 1 } } : e) })) }
    expect(lineOf(convert(legacyTables(preset)).routine, 'gymbox-push', 'press')?.targetRir).toEqual({ min: 0, max: 1 })
  })

  it('유산소 줄에는 목표 RIR을 만들지 않는다', () => {
    const cardio = { ...LEGACY.days[0].exercises[0], exerciseId: 'gymbox-test-press', cardio: { type: '사이클', minutes: 20 } }
    const routine = { ...LEGACY, days: [{ ...LEGACY.days[0], exercises: [cardio], muscleSets: {} }, ...LEGACY.days.slice(1)] }
    expect(convert(legacyTables(routine)).routine.days[0].exercises[0].targetRir).toBeUndefined()
  })

  it('선택 줄: 힙 쓰러스트 설정이 참이면 남고, 아니면 빠지며 기록이 있으면 retiredExercises에 있다. muscleSets가 맞는다', () => {
    const kept = convert(withSettings([{ key: 'gymboxHipThrust', value: true }])).routine
    expect(kept.days.find((d) => d.id === 'gymbox-lower')?.exercises.map((e) => e.exerciseId)).toContain('gymbox-hip-thrust')

    const dropped = convert().routine
    const lower = dropped.days.find((d) => d.id === 'gymbox-lower')!
    expect(lower.exercises.map((e) => e.exerciseId)).not.toContain('gymbox-hip-thrust')
    expect(lower.muscleSets).toEqual({ 대퇴사두근: 3, 대둔근: 3, 햄스트링: 3, '복근·코어': 2 }) // 레그프레스의 보조 대둔근 3, 힙 쓰러스트 2는 빠짐
    expect(validateRoutine(dropped, LEGACY_EXERCISES)).toEqual([])
    // 이력에 힙 쓰러스트 기록이 없으면 보관하지 않는다. 있으면 보관하고 목표 RIR도 같이 있다
    expect(lower.retiredExercises).toBeUndefined()
    const hipSession = { ...LEGACY_SESSIONS[0], id: 'hip', dayId: 'gymbox-lower', entries: [{ ...LEGACY_SESSIONS[0].entries[0], recordKey: 'gymbox-hip-thrust@gymbox-lower' }] }
    const withRecord = convert(legacyTables(LEGACY, [hipSession])).routine.days.find((d) => d.id === 'gymbox-lower')!
    expect(withRecord.retiredExercises?.map((e) => [e.exerciseId, e.targetRir])).toEqual([['gymbox-hip-thrust', { min: 3, max: 10 }]])
  })

  it('user- id에 program이 남은 포크도 바뀐다 (옛 버전 기기가 올린 복사본)', () => {
    const fork = { ...LEGACY, id: 'user-fork-1', name: `${LEGACY.name} (수정)` }
    const out = upgradeLegacyData({ ...legacyTables(), routines: [LEGACY, fork] })
    expect(out.changed.routines).toEqual([LEGACY.id, 'user-fork-1'])
    expect(out.tables.routines.every((r) => !('program' in r))).toBe(true)
  })
})

describe('PD1 upgradeLegacyData — 종목과 나머지 표', () => {
  it('gymbox- 종목은 custom: true만 더하고 나머지 필드는 같다. 그 밖의 종목과 이미 custom인 종목은 같은 객체다', () => {
    const own: Exercise = { id: 'gymbox-test-own', name: '내 종목', shortName: '내 종목', cueTip: '', compensationSigns: [], custom: true }
    const other = BUNDLED_EXERCISES[0]
    const tables = { ...legacyTables(), exercises: [...LEGACY_EXERCISES, own, other] }
    const { tables: out, changed } = upgradeLegacyData(tables)
    expect(changed.exercises).toEqual(LEGACY_EXERCISES.map((e) => e.id))
    LEGACY_EXERCISES.forEach((before, i) => expect(out.exercises[i]).toEqual({ ...before, custom: true }))
    expect(out.exercises[LEGACY_EXERCISES.length]).toBe(own)
    expect(out.exercises[LEGACY_EXERCISES.length + 1]).toBe(other)
  })

  it('세션·기구 메모·식단·설정은 입력과 같은 객체다', () => {
    const tables = { ...legacyTables(), exerciseNotes: [{ recordKey: 'gymbox-test-press@gymbox-push', weightStepKg: 5 }] as BackupTables['exerciseNotes'] }
    const { tables: out } = upgradeLegacyData(tables)
    expect(out.sessions).toBe(tables.sessions)
    expect(out.exerciseNotes).toBe(tables.exerciseNotes)
    expect(out.dietPlans).toBe(tables.dietPlans)
    expect(out.dietDays).toBe(tables.dietDays)
    expect(out.settings).toBe(tables.settings)
  })

  it('program이 없는 루틴과 gymbox-가 아닌 종목만 있으면 표를 그대로(같은 객체) 돌려준다', () => {
    const tables: BackupTables = { routines: [ROUTINE], exercises: BUNDLED_EXERCISES, sessions: [], exerciseNotes: [], dietPlans: [], dietDays: [], settings: [] }
    const out = upgradeLegacyData(tables)
    expect(out.tables).toBe(tables)
    expect(out.changed).toEqual({ routines: [], exercises: [] })
  })

  it('변환 결과가 검증에 걸리면 그 루틴은 원래대로 두고 changed에 넣지 않는다 (카탈로그에 없는 종목)', () => {
    const tables = { ...legacyTables(), exercises: LEGACY_EXERCISES.filter((e) => e.id !== 'gymbox-test-press') }
    const out = upgradeLegacyData(tables)
    expect(out.tables.routines[0]).toBe(LEGACY)
    expect(out.changed.routines).toEqual([])
  })

  it('형태가 깨진 루틴에서도 던지지 않는다', () => {
    const broken = { id: 'x', name: 'x', program: 'gymbox-v3' } as unknown as RoutineTemplate
    const tables = { ...legacyTables(), routines: [broken, null as unknown as RoutineTemplate] }
    expect(() => upgradeLegacyData(tables)).not.toThrow()
    expect(upgradeLegacyData(tables).tables.routines[0]).toBe(broken)
    // 종목 표도 같다 — 깨진 옛 백업은 던지지 않고 검증이 문제로 알려 준다
    const badExercises = { ...legacyTables(), exercises: [null, { id: 5 }, ...LEGACY_EXERCISES] as unknown as Exercise[] }
    expect(() => upgradeLegacyData(badExercises)).not.toThrow()
    expect(upgradeLegacyData(badExercises).changed.exercises).toEqual(LEGACY_EXERCISES.map((e) => e.id))
  })
})

// 이 블록은 PR②에서 gymbox.ts와 같이 지운다 — 앱 주인의 실제 짐박스 루틴으로 변환이 검증을 통과함을 한 번 잠근다
describe('PD1 (PR①에만) 실제 GYMBOX_ROUTINE·GYMBOX_CATALOG 변환', () => {
  const catalog = [...BUNDLED_EXERCISES, ...GYMBOX_CATALOG]
  const real = (settings: BackupTables['settings']): BackupTables => ({ routines: [GYMBOX_ROUTINE], exercises: catalog, sessions: [], exerciseNotes: [], dietPlans: [], dietDays: [], settings })

  it('주 횟수 2·3·4 × 힙 쓰러스트 켬·끔 모두 검증을 통과하고 기구 41개가 모두 custom이 된다', () => {
    expect(GYMBOX_CATALOG).toHaveLength(41)
    for (const frequency of [2, 3, 4]) {
      for (const hip of [true, false]) {
        const out = upgradeLegacyData(real([{ key: 'gymboxFrequency', value: frequency }, { key: 'gymboxHipThrust', value: hip }]))
        expect(out.changed.routines, `주 ${frequency}회 힙 ${hip}`).toEqual([GYMBOX_ROUTINE.id])
        expect(validateRoutine(out.tables.routines[0], out.tables.exercises)).toEqual([])
        expect(out.changed.exercises).toHaveLength(41)
        expect(GYMBOX_CATALOG.every((e) => out.tables.exercises.find((x) => x.id === e.id)?.custom === true)).toBe(true)
      }
    }
  })
})
