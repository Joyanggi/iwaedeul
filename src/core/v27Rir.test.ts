// v2.7 PD3 — 짐박스 분기를 일반 규칙(줄의 목표 RIR + 루틴의 adaptationUntil)으로 옮긴 판정·문구·유산소·동기화 키
import { describe, expect, it } from 'vitest'
import { cardioOptions, CARDIO_TYPES, recentCardioTypes } from './cardio'
import { holdReasonText, judgeProgression, judgesByRir } from './progression'
import { buildImportedRoutine, parseRoutineText } from './routineText'
import { BUNDLED_EXERCISES } from './seed'
import { buildSession } from './sessionFactory'
import { stripComments } from './sourceScan'
import { isSyncedKey, isSyncedRow } from './syncPlan'
import { completedSession, ROUTINE } from './testFixtures'
import type { RoutineExercise, RoutineTemplate, Session } from './types'
import { targetRirText } from './weekly'

const line = (over: Partial<RoutineExercise> = {}): RoutineExercise => ({
  exerciseId: 'x', muscle: '가슴', group: 'B', sets: 3, repMin: 8, repMax: 12, restSec: 90, plannedOrder: 1, optional: false, note: '',
  targetRir: { min: 1, max: 2 }, ...over,
})
const general: RoutineTemplate = { ...ROUTINE, id: 'mine', rules: { ...ROUTINE.rules, allowProgressionInPhase0: false } }
const weekly: RoutineTemplate = { ...general, days: general.days.map((d) => ({ ...d, week: 1 })) }
const sets = (rir: (number | undefined)[], weight: number | number[] = 50) =>
  rir.map((r, i) => ({ weight: Array.isArray(weight) ? weight[i] : weight, reps: 12, ...(r === undefined ? {} : { rir: r }) }))
const judge = (over: Partial<Parameters<typeof judgeProgression>[0]> = {}) =>
  judgeProgression({ routine: general, routineExercise: line(), phase: 0, sets: sets([2, 2, 1]), date: '2027-01-05', ...over })

describe('PD3 judgesByRir', () => {
  it('일반 루틴 + targetRir 줄 → 참, core여도 targetRir이 있으면 참, 주차형 → 거짓, targetRir 없음 → 거짓', () => {
    expect(judgesByRir(general, line())).toBe(true)
    expect(judgesByRir(general, line({ group: 'core' }))).toBe(true)
    expect(judgesByRir(weekly, line())).toBe(false)
    expect(judgesByRir(general, line({ targetRir: undefined }))).toBe(false)
  })
})

describe('PD3 일반 루틴의 RIR 줄 판정', () => {
  it('B그룹도 판정하고 Phase 0 보류가 없다 — 조건을 채우면 증량', () => {
    expect(judge()).toMatchObject({ kind: 'up', from: 50 })
    // 같은 줄에 목표 RIR이 없으면 지금 규칙: B그룹은 판정 대상이 아니다
    expect(judge({ routineExercise: line({ targetRir: undefined }) })).toBeUndefined()
  })

  it('core 줄은 targetRir이 있어도 판정하지 않는다(그룹 조건은 판정 함수가 본다)', () => {
    expect(judge({ routineExercise: line({ group: 'core' }) })).toBeUndefined()
  })

  it('RIR이 범위 밖이거나 없으면 보류 rir — 문구 "RIR 1~2"', () => {
    const out = judge({ sets: sets([2, 3, 2]) })
    expect(out).toMatchObject({ kind: 'hold', reason: { kind: 'rir', minimum: 1, maximum: 2 } })
    expect(out?.kind === 'hold' && holdReasonText(out.reason)).toBe('모든 작업 세트에 RIR 1~2 기록 필요')
    expect(judge({ sets: sets([2, undefined, 2]) })).toMatchObject({ kind: 'hold', reason: { kind: 'rir' } })
  })

  it('{3,10}은 상한 없음 — 문구 "RIR 3 이상 기록 필요", RIR 9면 증량', () => {
    const rir = line({ muscle: '대퇴사두근', group: 'A', targetRir: { min: 3, max: 10 } })
    const out = judge({ routineExercise: rir, sets: sets([2, 3, 3]) })
    expect(out?.kind === 'hold' && holdReasonText(out.reason)).toBe('모든 작업 세트에 RIR 3 이상 기록 필요')
    expect(judge({ routineExercise: rir, sets: sets([9, 3, 4]) })).toMatchObject({ kind: 'up' })
  })

  it('세트 무게가 섞이면 보류', () => {
    expect(judge({ sets: sets([2, 2, 2], [50, 50, 45]) })).toMatchObject({ kind: 'hold', reason: { kind: 'mixed-weight' } })
  })

  it('adaptationUntil 이전·당일·날짜 없음 → 보류 adaptation(문구 그대로), 다음 날부터 판정. 디로드·복귀도 보류', () => {
    const adapting = { ...general, adaptationUntil: '2026-12-20' }
    for (const date of ['2026-12-19', '2026-12-20', undefined]) {
      expect(judge({ routine: adapting, date }), String(date)).toMatchObject({ kind: 'hold', reason: { kind: 'adaptation' } })
    }
    expect(holdReasonText({ kind: 'adaptation' })).toBe('정규 루틴에서 증량 검토')
    expect(judge({ routine: adapting, date: '2026-12-21' })).toMatchObject({ kind: 'up' })
    expect(judge({ date: undefined })).toMatchObject({ kind: 'up' })
    expect(judge({ mode: 'deload' })).toMatchObject({ kind: 'hold', reason: { kind: 'adaptation' } })
    expect(judge({ mode: 'return' })).toMatchObject({ kind: 'hold', reason: { kind: 'adaptation' } })
  })

  it('프리필은 판정이 up이어도 RIR 줄의 무게를 올리지 않는다(startWorkout과 같은 인자), 목표 RIR 없는 A줄은 올린다', () => {
    const day = general.days[0]
    const routine: RoutineTemplate = { ...general, days: [{ ...day, exercises: day.exercises.map((e, i) => (i === 0 ? { ...e, targetRir: { min: 0, max: 4 } } : e)) }, ...general.days.slice(1)] }
    const last: Session = completedSession({ dayId: day.id, date: '2027-01-04', fullReps: true, weight: 40 })
    last.entries = last.entries.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, rir: 2 })) }))
    const next = (prevent: boolean) => buildSession({
      routine, day: routine.days[0], mode: 'normal', phase: 2, today: '2027-01-06', sessions: [last], sessionId: 'n',
      preventPrefillIncrease: prevent ? (l) => judgesByRir(routine, l) : undefined,
    })
    const rirKey = next(true).session.entries[0].recordKey
    expect(next(false).prefills.get(rirKey)?.progression).toBeDefined()
    expect(next(true).session.entries[0].sets[0].weight).toBe(40)
    expect(next(false).session.entries[0].sets[0].weight).toBeGreaterThan(40)
    const plainA = routine.days[0].exercises.findIndex((e, i) => i > 0 && e.group === 'A' && !e.cardio)
    expect(next(true).session.entries[plainA].sets[0].weight).toBeGreaterThan(40)
    const source = import.meta.glob('/src/session/startWorkout.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
    expect(stripComments(source['/src/session/startWorkout.ts'])).toContain('preventPrefillIncrease: (line) => judgesByRir(routine, line)')
  })
})

describe('PD3 7.1 밖(지휘자 승인): 텍스트로 가져온 일반 루틴의 목표 RIR 줄', () => {
  it('주차가 없는 글의 RIR 줄은 일반 루틴이어도 RIR로 판정한다(과거 세션 포함) — Phase 0 보류 없음, RIR 범위 보류', () => {
    const bench = BUNDLED_EXERCISES.find((e) => !e.cardioType)!
    const parsed = parseRoutineText(`## 상체\n${bench.name} | 3 | 8-10 | RIR 2\n`)
    expect(parsed.problems).toEqual([])
    const routine = buildImportedRoutine(parsed.program, new Map([[bench.name, bench.id]]), { id: 'user-import', now: '2026-12-01T00:00:00.000Z', taken: new Set(), catalog: BUNDLED_EXERCISES })
    const imported = routine.days[0].exercises[0]
    expect(routine.days.some((d) => d.week !== undefined)).toBe(false)
    expect(imported.targetRir).toEqual({ min: 2, max: 2 })
    expect(judgesByRir(routine, imported)).toBe(true)
    const past = (rir: number) => judgeProgression({ routine, routineExercise: imported, phase: 0, sets: [10, 10, 10].map((reps) => ({ weight: 60, reps, rir })), date: '2026-12-05' })
    expect(past(2)).toMatchObject({ kind: 'up' })
    expect(past(1)).toMatchObject({ kind: 'hold', reason: { kind: 'rir', minimum: 2, maximum: 2 } })
  })
})

describe('PD3 RIR 배지 문구', () => {
  it('{1,2} → RIR 1~2, {2,2} → RIR 2, {3,10} → RIR 3 이상', () => {
    expect(targetRirText({ min: 1, max: 2 })).toBe('RIR 1~2')
    expect(targetRirText({ min: 2, max: 2 })).toBe('RIR 2')
    expect(targetRirText({ min: 3, max: 10 })).toBe('RIR 3 이상')
  })
})

describe('PD3 recentCardioTypes', () => {
  const s = (id: string, date: string, cardio?: string, entryCardio?: string): Session => ({
    id, date, dayId: 'd1', routineId: 'r', mode: 'normal', startedAt: `${date}T10:00:00.000Z`, entries: entryCardio
      ? [{ recordKey: 'c@d1', plannedOrder: 1, performedOrder: null, sets: [], compensation: '없음', skipped: false, cardio: { type: entryCardio, minutes: 10, done: true } }]
      : [],
    ...(cardio ? { cardio: { type: cardio, minutes: 20 } } : {}),
  })

  it('최신순·중복 없음·3개, 유산소 없는 세션은 무시하고 세션·종목 유산소를 같이 본다', () => {
    const sessions = [s('a', '2027-01-01', '좌식 사이클'), s('b', '2027-01-03', '스텝밀'), s('c', '2027-01-04'), s('d', '2027-01-02', '스텝밀', '로잉'), s('e', '2026-12-30', '트레드밀')]
    expect(recentCardioTypes(sessions)).toEqual(['스텝밀', '로잉', '좌식 사이클'])
    expect(recentCardioTypes([])).toEqual([])
  })

  it('버튼 줄은 최근 종류 뒤에 CARDIO_TYPES의 나머지', () => {
    const options = cardioOptions([s('a', '2027-01-01', '트레드밀'), s('b', '2027-01-02', '좌식 사이클')])
    expect(options).toEqual(['좌식 사이클', '트레드밀', ...CARDIO_TYPES.map((x) => x.name).filter((n) => n !== '트레드밀')])
  })
})

describe('PD3 소유 전환: 짐박스 id는 사용자 행이다', () => {
  it('옛 짐박스 루틴·기구 id는 동기화되고, 옛 기기 키 gymboxInstalled는 올라가지 않는다', () => {
    expect(isSyncedKey('routines', 'gymboxx-jeongja-v3')).toBe(true)
    expect(isSyncedRow('exercises', { id: 'gymbox-x', custom: true })).toBe(true)
    expect(isSyncedKey('settings', 'gymboxInstalled')).toBe(false)
  })
})
