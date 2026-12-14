import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { strengthTrend } from './analysis'
import { buildPlan, DEFAULT_PLAN_ANSWERS } from './plans'
import { achievements } from './achievements'
import { muscleBars } from './dashboard'
import { e1rm, weeklyVolume } from './derive'
import { detectPrs, E1RM_PR_RULE_SINCE } from './pr'
import { weightForReps } from './substitute'
import { muscleRecovery } from './recovery'
import { blankRoutine, DEFAULT_ROUTINE_RULES, defaultLineFor, deriveMuscleShares, resolveMuscleTargets } from './routineEdit'
import { BUNDLED_EXERCISES } from './seed'
import { buildSession } from './sessionFactory'
import { validateRoutine } from './validateRoutine'
import { suggestNextDay } from './suggestNextDay'
import { completedSession, maturedHistory, ROUTINE, ROUTINE_BEFORE_V29D } from './testFixtures'
import { findDay } from './derive'
import { isCompound, makeRecordKey, muscleShares, SECONDARY_SET_SHARE, type RoutineExercise, type RoutineTemplate, type Session } from './types'
/** 식단 메달 입력 없음 — 운동 메달만 보는 테스트 */
const NO_DIET = { plans: [], days: [] }

/**
 * v2.9 ⓪d 운동학 보정 (사람 결정 2026-12-11). 근거 표는 DEV-RECORD-v2.9 "PR ⓪d 운동학 보정".
 */

/** 피지크 픽스처의 d1 플랫 프레스(가슴 3세트)에 보조 부위 삼두를 단 루틴. 삼두 목표는 ⓪d 전 방식(보조 1세트)으로 저장된 auto 3 */
function withSecondary(): RoutineTemplate {
  const routine = structuredClone(ROUTINE)
  const press = routine.days.find((d) => d.id === 'd1')!.exercises.find((e) => e.exerciseId === 'flat-chest-press')!
  press.secondaryMuscles = ['삼두']
  routine.muscleTargets['삼두'] = { target: 3, weight: 1, auto: true }
  return routine
}
const pressOnly = (date: string) => completedSession({ dayId: 'd1', date, onlyExercises: ['flat-chest-press'], endedAt: `${date}T10:00:00.000Z` })

describe('⓪d-1 보조 부위는 세트당 0.5 (Pelland 외 2026 fractional)', () => {
  it('muscleShares: 주 부위 1, 보조 0.5, 주 부위가 보조에도 적혀 있으면 1, 유산소는 없음', () => {
    const ex = { muscle: '가슴', secondaryMuscles: ['삼두', '가슴', '어깨'] } as RoutineExercise
    expect(muscleShares(ex)).toEqual([['가슴', 1], ['삼두', 0.5], ['어깨', 0.5]])
    expect(muscleShares({ ...ex, cardio: { type: '걷기', minutes: 10 } })).toEqual([])
  })

  it('weeklyVolume: 플랫 프레스 3세트 → 가슴 3, 삼두 1.5. 노출 횟수는 보조도 1회', () => {
    const week = weeklyVolume([pressOnly('2026-12-08')], withSecondary(), '2026-12-08')
    expect(week.sets).toEqual({ 가슴: 3, 삼두: 1.5 })
    expect(week.exposures).toEqual({ 가슴: 1, 삼두: 1 })
  })

  it('muscleRecovery: 보조 부위의 필요 시간은 24 + 4 × 1.5 = 30시간 (가슴은 36시간) — 28시간 뒤 삼두는 회복됨(93%), 가슴은 회복 중(78%)', () => {
    const at28 = muscleRecovery([pressOnly('2026-12-08')], withSecondary(), new Date('2026-12-09T14:00:00.000Z'))
    expect(at28).toEqual([{ muscle: '가슴', stage: 'recovering' }, { muscle: '삼두', stage: 'recovered' }])
  })

  it('auto 목표는 보조 0.5로 다시 센다 — ⓪d 전에 저장된 auto 3도 다시 저장하지 않고 1.5로 읽는다', () => {
    const routine = withSecondary()
    expect(resolveMuscleTargets(routine)['삼두'].target).toBe(1.5)
    expect(deriveMuscleShares(routine.days.find((d) => d.id === 'd1')!.exercises)['삼두']).toBe(1.5)
    const bar = muscleBars([pressOnly('2026-12-08')], routine, '2026-12-08').bars.find((b) => b.muscle === '삼두')
    expect(bar).toMatchObject({ performed: 1.5, target: 1.5 })
    // 손으로 정한 목표(auto 없음)는 그대로
    expect(resolveMuscleTargets(ROUTINE)['측면어깨'].target).toBe(11)
  })

  it('볼륨 예산: 플랫 프레스를 한 주에는 삼두 부족분이 0이라 d1 점수에 삼두가 없다(옛 셈이면 목표 3에 1.5 모자라 남는다)', () => {
    const routine = withSecondary()
    const contributions = (sessions: ReturnType<typeof pressOnly>[]) => suggestNextDay({ sessions, routine, today: '2026-12-09', now: new Date('2026-12-09T12:00:00.000Z') })
      .scores.find((s) => s.dayId === 'd1')!.contributions.find((c) => c.muscle === '삼두')
    expect(contributions([pressOnly('2026-12-08')])).toBeUndefined()
    // 이번 주 기록이 없으면 d1이 삼두 1.5를 공급한다(공급량도 보조 0.5)
    expect(contributions([pressOnly('2026-12-01')])?.sets).toBe(1.5)
  })

  it('속성: weeklyVolume 합 = Σ 세트 × (1 + 0.5 × 보조 부위 수), 공급량 합도 같은 셈', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 3 }), fc.integer({ min: 1, max: 6 }), (extra, sets) => {
      const routine = structuredClone(ROUTINE)
      const ex = routine.days.find((d) => d.id === 'd1')!.exercises.find((e) => e.exerciseId === 'flat-chest-press')!
      const secondary = ['삼두', '어깨', '코어'].slice(0, extra)
      ex.secondaryMuscles = secondary
      ex.sets = sets
      for (const m of secondary) routine.muscleTargets[m] = { target: 1, weight: 1 }
      const session = completedSession({ dayId: 'd1', date: '2026-12-08', onlyExercises: ['flat-chest-press'] })
      session.entries[0].sets = session.entries[0].sets.slice(0, Math.min(sets, 3))
      const done = session.entries[0].sets.length
      const total = Object.values(weeklyVolume([session], routine, '2026-12-08').sets).reduce((a, b) => a + b, 0)
      expect(total).toBe(done * (1 + SECONDARY_SET_SHARE * extra))
      const supply = Object.values(deriveMuscleShares([ex])).reduce((a, b) => a + b, 0)
      expect(supply).toBe(sets * (1 + SECONDARY_SET_SHARE * extra))
    }))
  })
})

const KEY = 'lat-pulldown@d2'
/** 랫풀다운 세트를 직접 정한 d2 세션(다른 종목은 빈 기록) */
function pulldown(date: string, sets: { weight: number; reps: number }[]): Session {
  const base = completedSession({ dayId: 'd2', date, onlyExercises: ['lat-pulldown'] })
  return { ...base, entries: base.entries.map((e) => ({ ...e, sets: sets.map((x) => ({ ...x, done: true, doneAt: `${date}T09:00:00.000Z` })) })) }
}
const e1rmHits = (history: Session[], target: Session) => detectPrs([target, ...history], target).filter((h) => h.recordKey === KEY && h.kind === 'e1rm')
const BEFORE = '2026-12-10'
const AFTER = E1RM_PR_RULE_SINCE

describe('⓪d-3 e1RM — 1회는 무게 그대로, 12회 넘는 세트는 신기록·차트 최고 세트에서 뺀다 (Reynolds 외 2006)', () => {
  it('e1rm: 1회(와 0회)는 무게 그대로, 2회부터 Epley. weightForReps는 그 역', () => {
    expect([e1rm(100, 1), e1rm(100, 0), e1rm(90, 10)]).toEqual([100, 100, 120])
    expect([weightForReps(100, 1), weightForReps(120, 10)]).toEqual([100, 90])
  })

  it('신기록: 규칙 날부터 20회 세트는 e1RM 신기록이 아니다(이전 60×10=80 < 옛 Epley 50×20=83.3)', () => {
    expect(e1rmHits([pulldown('2026-12-01', [{ weight: 60, reps: 10 }])], pulldown(AFTER, [{ weight: 50, reps: 20 }]))).toEqual([])
  })

  it('과거 불변(R18): 규칙 날 전 세션은 옛 셈 그대로 — 같은 20회 세트가 신기록으로 남는다', () => {
    expect(e1rmHits([pulldown('2026-12-01', [{ weight: 60, reps: 10 }])], pulldown(BEFORE, [{ weight: 50, reps: 20 }])))
      .toEqual([{ recordKey: KEY, kind: 'e1rm', value: 83.3, previous: 80 }])
  })

  it('신기록: 규칙 날부터 1회 세트는 무게 그대로(이전 100×3=110 > 107×1). 규칙 날 전이면 옛 셈 110.6으로 신기록', () => {
    const history = [pulldown('2026-12-01', [{ weight: 100, reps: 3 }])]
    expect(e1rmHits(history, pulldown(AFTER, [{ weight: 107, reps: 1 }]))).toEqual([])
    expect(e1rmHits(history, pulldown(BEFORE, [{ weight: 107, reps: 1 }]))[0]?.value).toBe(110.6)
  })

  it('신기록: 규칙 날부터 이전 기준선도 12회 이하만 센다 — 옛 20회 세트가 막지 않고, 기준선이 아예 없으면 첫 기록처럼 본다', () => {
    const mixed = [pulldown('2026-12-01', [{ weight: 50, reps: 20 }, { weight: 60, reps: 10 }])]
    expect(e1rmHits(mixed, pulldown(AFTER, [{ weight: 65, reps: 6 }]))).toEqual([]) // 78 < 80
    expect(e1rmHits(mixed, pulldown(AFTER, [{ weight: 70, reps: 6 }]))).toEqual([{ recordKey: KEY, kind: 'e1rm', value: 84, previous: 80 }])
    expect(e1rmHits([pulldown('2026-12-01', [{ weight: 50, reps: 20 }])], pulldown(AFTER, [{ weight: 70, reps: 6 }]))).toEqual([])
  })

  it('신기록: 12회 세트는 아직 센다(경계), 세션에서 e1RM이 가장 높은 세트로 판정한다', () => {
    const history = [pulldown('2026-12-01', [{ weight: 60, reps: 10 }])] // 80
    expect(e1rmHits(history, pulldown(AFTER, [{ weight: 60, reps: 12 }]))).toEqual([{ recordKey: KEY, kind: 'e1rm', value: 84, previous: 80 }])
    expect(e1rmHits(history, pulldown(AFTER, [{ weight: 50, reps: 5 }, { weight: 70, reps: 6 }]))).toEqual([{ recordKey: KEY, kind: 'e1rm', value: 84, previous: 80 }])
  })

  it('과거 불변(R18): 규칙 날 전 이력의 새 기록 업적은 ⓪d 전과 같다(20회 신기록도 센다)', () => {
    const history = [pulldown('2026-12-01', [{ weight: 60, reps: 10 }]), pulldown(BEFORE, [{ weight: 50, reps: 20 }])]
    const prs = achievements(history, new Map(), BEFORE, () => false, NO_DIET).find((a) => a.kind === 'prs')
    expect(prs?.value).toBe(1)
  })

  it('차트 최고 세트: 12회 넘는 세트는 고르지 않는다. 그날 세트가 전부 12회를 넘으면 그중에서 고른다(점이 남는다)', () => {
    const [high, mixed] = strengthTrend([pulldown('2026-12-02', [{ weight: 40, reps: 20 }, { weight: 30, reps: 10 }]), pulldown('2026-12-01', [{ weight: 20, reps: 15 }, { weight: 25, reps: 13 }])], KEY)
    expect(mixed).toMatchObject({ topWeight: 30, maxReps: 10, e1rm: 40 })
    expect(high).toMatchObject({ topWeight: 25, maxReps: 13 })
  })
})

describe('⓪d-4 감량 목표 처방은 근비대와 같고, 문구는 근육 지키기 + 식단 (Helms 외 2015 · WHO 2020)', () => {
  // 처방을 견준다 — 시간 맞추기는 빼고(minutes 999). v2.9 PF4 뒤로 60분이면 감량 플랜은 유산소 20분 때문에 작은 동작이 빠진다(시간 맞추기, 처방과 별개)
  const lines = (goal: 'fatloss' | 'hypertrophy') => buildPlan({ ...DEFAULT_PLAN_ANSWERS, goal, minutes: 999 }).days.flatMap((d) => d.lines.filter((l) => !l.cardio))
    .map(({ exerciseId, sets, repMin, repMax, restSec }) => ({ exerciseId, sets, repMin, repMax, restSec }))

  it('감량 플랜의 근력 줄(종목·세트·반복·휴식)이 근비대 플랜과 같다 — 큰 동작 8~12회·2분', () => {
    expect(lines('fatloss')).toEqual(lines('hypertrophy'))
    expect(lines('fatloss')[0]).toMatchObject({ repMin: 8, repMax: 12, restSec: 120 })
  })

  it('설명은 "쉬는 시간을 짧게" 대신 식단으로 감량·근육 지키기, 유산소는 걷기 포함 주 150분', () => {
    const reasons = buildPlan({ ...DEFAULT_PLAN_ANSWERS, goal: 'fatloss' }).reasons.map((r) => r.text).join(' ')
    expect(reasons).not.toContain('쉬는 시간을 짧게')
    expect(reasons).toContain('감량은 식단으로 하고, 운동은 근육을 지키도록 근비대와 같이 큰 동작 8~12회로 해요.')
    expect(reasons).toContain('걷기를 포함해 주 150분')
  })
})

describe('⓪d-8 복합·고립은 카탈로그 mechanic을 읽어 세션 프리필까지 간다', () => {
  // 지난번만 상단을 채웠다(그 전 12번은 하단) — 복합은 1회로 증량, 고립은 2회 연속을 기다린다
  const incline = ['incline-chest-press']
  const sessions = [
    completedSession({ dayId: 'd1', date: '2026-12-10', fullReps: true, onlyExercises: incline }),
    ...maturedHistory(completedSession({ dayId: 'd1', date: '2026-12-08', onlyExercises: incline })),
  ]
  const progression = (compound?: (id: string) => boolean) => buildSession({
    routine: ROUTINE, day: findDay(ROUTINE, 'd1')!, mode: 'normal', sessions, today: '2026-12-12', now: new Date('2026-12-12T09:00:00.000Z'), isCompound: compound,
  }).prefills.get(makeRecordKey('incline-chest-press', 'd1'))?.progression

  it('isCompound가 참이면 한 번 채운 것으로 증량, 넘기지 않으면 고립(2회 연속)이라 그대로', () => {
    expect(progression(() => true)).toEqual({ from: 40, to: 42.5 })
    expect(progression()).toBeUndefined()
  })

  it('isCompound는 mechanic 값만 본다 — 값이 없으면 고립', () => {
    const base = { id: 'x', name: 'x', shortName: 'x', cueTip: '' }
    expect([isCompound({ ...base, catalog: { primary: ['가슴'], mechanic: 'compound' } }), isCompound({ ...base, catalog: { primary: ['가슴'] } }), isCompound(undefined)])
      .toEqual([true, false, false])
  })
})

describe('⓪d-6 런지·딥스는 복합, 전신 B에 RDL, 새 바벨 복합 줄은 2분 휴식', () => {
  const lineOf = (answers: Partial<typeof DEFAULT_PLAN_ANSWERS>, id: string) =>
    buildPlan({ ...DEFAULT_PLAN_ANSWERS, ...answers }).days.flatMap((d) => d.lines).find((l) => l.exerciseId === id)

  it('헬스장 런지(상체·하체 분할 하체 B)·맨몸 딥스는 복합 처방이다', () => {
    expect(lineOf({ daysPerWeek: 4 }, 'library-dumbbell-lunges')).toMatchObject({ kind: 'compound', repMin: 8, repMax: 12, restSec: 120 })
    expect(lineOf({ place: 'bodyweight' }, 'library-dips-triceps-version')).toMatchObject({ kind: 'compound', restSec: 90 })
  })

  it('기본 플랜 전신 B에 RDL이 들어가 햄스트링 주간 세트가 A의 레그 컬뿐이던 때보다 는다', () => {
    const plan = buildPlan(DEFAULT_PLAN_ANSWERS)
    expect(plan.days[1].lines.map((l) => l.exerciseId)).toContain('library-romanian-deadlift')
    const hamstring = plan.days.flatMap((d) => d.lines).filter((l) => l.muscle === '햄스트링').reduce((n, l) => n + l.sets, 0)
    expect(hamstring).toBe(4) // 레그 컬 2 + RDL 2 (한 바퀴)
    // 허리를 조심하면 RDL은 레그 컬로 바뀐다
    expect(buildPlan({ ...DEFAULT_PLAN_ANSWERS, cautions: ['back'] }).days[1].lines.map((l) => l.exerciseId)).toContain('leg-curl')
  })

  it('새 줄 기본 휴식: 바벨 복합 120초, 덤벨 복합·바벨 고립은 90초', () => {
    const rest = (id: string) => defaultLineFor(id, blankRoutine('r', '2026-12-11T00:00:00.000Z', DEFAULT_ROUTINE_RULES), undefined, BUNDLED_EXERCISES).restSec
    expect([rest('library-barbell-squat'), rest('library-dumbbell-lunges'), rest('library-barbell-shrug')]).toEqual([120, 90, 90])
    // 카탈로그 정보가 없는 내 종목은 부위 미정·90초
    const custom = { id: 'my-press', name: '내 프레스', shortName: '내 프레스', cueTip: '' }
    expect(defaultLineFor('my-press', blankRoutine('r', '2026-12-11T00:00:00.000Z', DEFAULT_ROUTINE_RULES), undefined, [custom])).toMatchObject({ muscle: '', restSec: 90 })
  })
})

describe('⓪d-7 개인 루틴 픽스처: 펙덱은 가슴 (Pinto 외 2025 — 상부·하부 가슴이 비슷하게 큰다)', () => {
  const lines = (r: RoutineTemplate, id: string) => [...r.days, ...r.fallbackDays].flatMap((d) => d.exercises).filter((e) => e.exerciseId === id)

  it('펙덱 줄은 모두 가슴, 머신 숄더프레스는 그대로 측면어깨(전면 삼각근 근거는 보류)', () => {
    expect(lines(ROUTINE, 'pec-deck-fly').map((e) => e.muscle)).toEqual(['가슴', '가슴'])
    expect(lines(ROUTINE, 'shoulder-press').map((e) => e.muscle)).toEqual(['측면어깨'])
  })

  it('Day 합계·목표가 같이 옮겨 가고(상부가슴 10→7, 가슴 3→6) 검증을 통과한다. 골든 입력용 옛 모양도 검증을 통과한다', () => {
    expect(ROUTINE.days.find((d) => d.id === 'd1')!.muscleSets).toMatchObject({ 상부가슴: 4, 가슴: 6 })
    expect([ROUTINE.muscleTargets['상부가슴'].target, ROUTINE.muscleTargets['가슴'].target]).toEqual([7, 6])
    expect(validateRoutine(ROUTINE, BUNDLED_EXERCISES)).toEqual([])
    expect(validateRoutine(ROUTINE_BEFORE_V29D, BUNDLED_EXERCISES)).toEqual([])
    expect(lines(ROUTINE_BEFORE_V29D, 'pec-deck-fly').map((e) => e.muscle)).toEqual(['상부가슴', '상부가슴'])
  })
})
