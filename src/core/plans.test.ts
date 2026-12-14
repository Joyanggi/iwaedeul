import { describe, expect, it } from 'vitest'
import { browseAnswers, buildPlan, choosePlanTemplate, DEFAULT_PLAN_ANSWERS, estimateDayMinutes, PLAN_TEMPLATES, planToRoutine, warmupSets, type PlanAnswers } from './plans'
import { finalizeRoutine } from './routineEdit'
import { BUNDLED_EXERCISES } from './seed'
import { ROUTINE } from './testFixtures'
import { validateRoutine } from './validateRoutine'

const names = (id: string) => BUNDLED_EXERCISES.find((e) => e.id === id)?.name ?? id
const answers = (patch: Partial<PlanAnswers>): PlanAnswers => ({ ...DEFAULT_PLAN_ANSWERS, ...patch })
const allCombos = (['gym', 'dumbbell', 'bodyweight'] as const).flatMap((place) =>
  (['hypertrophy', 'strength', 'fatloss', 'fitness'] as const).flatMap((goal) =>
    (['new', 'some', 'experienced'] as const).flatMap((level) => [2, 3, 4, 5, 6].map((daysPerWeek) =>
      [answers({ place, goal, level, daysPerWeek, cautions: ['knee', 'back', 'shoulder', 'wrist'] }), answers({ place, goal, level, daysPerWeek })]).flat())))

describe('기본 플랜', () => {
  it('템플릿과 대체 종목이 전부 한국어 이름으로 카탈로그에 있다', () => {
    const ids = new Set(BUNDLED_EXERCISES.map((e) => e.id))
    for (const combo of [...allCombos, answers({})]) {
      for (const line of buildPlan(combo, names).days.flatMap((d) => d.lines)) {
        expect(ids.has(line.exerciseId), line.exerciseId).toBe(true)
        expect(names(line.exerciseId), line.exerciseId).toMatch(/[가-힣]/)
      }
    }
    expect(PLAN_TEMPLATES.every((t) => t.days.length >= 2)).toBe(true)
  })

  it('장소·목표·빈도로 템플릿을 고른다', () => {
    expect(choosePlanTemplate(answers({ daysPerWeek: 3 })).id).toBe('fullbody-ab')
    expect(choosePlanTemplate(answers({ daysPerWeek: 4 })).id).toBe('upper-lower')
    expect(choosePlanTemplate(answers({ daysPerWeek: 6 })).id).toBe('ppl')
    expect(choosePlanTemplate(answers({ goal: 'strength', daysPerWeek: 3 })).id).toBe('strength-5x5')
    expect(choosePlanTemplate(answers({ goal: 'strength', daysPerWeek: 6 }))).toMatchObject({ id: 'upper-lower', daysPerWeek: 4 })
    expect(choosePlanTemplate(answers({ place: 'dumbbell', daysPerWeek: 2 })).id).toBe('dumbbell-fullbody')
    expect(choosePlanTemplate(answers({ place: 'bodyweight', daysPerWeek: 5 })).id).toBe('bodyweight-abc')
  })

  it('5×5는 처음이면 3×5, 데드리프트는 1×5다', () => {
    const plan = buildPlan(answers({ goal: 'strength', level: 'new' }), names)
    const squat = plan.days[0].lines.find((l) => l.exerciseId === 'library-barbell-squat')
    expect(squat).toMatchObject({ sets: 3, repMin: 5, repMax: 5, restSec: 180 })
    expect(plan.days[1].lines.find((l) => l.exerciseId === 'library-barbell-deadlift')).toMatchObject({ sets: 1, repMin: 5 })
  })

  it('정한 시간을 넘으면 작은 동작부터 빼고 이유를 남긴다', () => {
    const long = buildPlan(answers({ level: 'experienced', daysPerWeek: 4, minutes: 90 }), names)
    const short = buildPlan(answers({ level: 'experienced', daysPerWeek: 4, minutes: 45 }), names)
    for (const day of short.days) expect(day.minutes).toBe(estimateDayMinutes(day.lines))
    expect(short.days[0].lines.length).toBeLessThan(long.days[0].lines.length)
    expect(short.reasons.some((r) => r.startsWith('45분 안에'))).toBe(true)
    // 큰 동작은 남는다
    expect(short.days.every((d) => d.lines.filter((l) => l.kind === 'compound').length >= 2)).toBe(true)
  })

  it('조심할 곳은 종목을 바꾸거나 빼고, 조사까지 맞춰 말한다', () => {
    const plan = buildPlan(answers({ daysPerWeek: 4, level: 'some', cautions: ['knee', 'back'] }), names)
    const ids = plan.days.flatMap((d) => d.lines.map((l) => l.exerciseId))
    expect(ids).not.toContain('library-barbell-squat')
    expect(ids).not.toContain('leg-extension')
    expect(plan.reasons).toContain('무릎을 조심해서 바벨 백 스쿼트 대신 레그프레스를 넣었어요.')
    expect(plan.reasons.some((r) => r.startsWith('무릎을 조심해서 레그 익스텐션은 뺐어요'))).toBe(true)
  })

  it('조심할 곳은 누른 순서와 상관없고, 바꿔 넣은 종목은 다른 조심 부위에도 안전하며 자기 부위로 센다', () => {
    const a = buildPlan(answers({ daysPerWeek: 4, level: 'some', cautions: ['back', 'shoulder'] }), names)
    const b = buildPlan(answers({ daysPerWeek: 4, level: 'some', cautions: ['shoulder', 'back'] }), names)
    expect(a).toEqual(b)
    const lines = a.days.flatMap((d) => d.lines)
    // 오버헤드 프레스 → (허리) 숄더프레스 머신 → (어깨) 레터럴 레이즈
    expect(lines.map((l) => l.exerciseId)).not.toContain('shoulder-press')
    expect(lines.find((l) => l.exerciseId === 'lateral-raise')).toMatchObject({ muscle: '측면어깨', kind: 'isolation' })
    const knee = buildPlan(answers({ cautions: ['knee'] }), names).days.flatMap((d) => d.lines)
    expect(knee.find((l) => l.exerciseId === 'leg-curl')?.muscle).toBe('햄스트링')
  })

  it('맨몸 근력 플랜의 설명은 실제 휴식 시간을 말한다', () => {
    const plan = buildPlan(answers({ place: 'bodyweight', goal: 'strength' }), names)
    expect(plan.reasons.some((r) => r.includes('쉬는 시간은 90초예요'))).toBe(true)
  })

  it('감량·체력은 끝에 유산소를 붙인다', () => {
    const plan = buildPlan(answers({ goal: 'fatloss' }), names)
    for (const day of plan.days) expect(day.lines.at(-1)?.cardio).toEqual({ type: '트레드밀', minutes: 20 })
  })

  it('저장할 루틴이 검증을 통과하고, 주간 목표는 주 횟수만큼 늘린다', () => {
    for (const combo of allCombos) {
      const plan = buildPlan(combo, names)
      const draft = planToRoutine(plan, 'user-test', '2026-12-08T00:00:00Z', new Set(['d1']), ROUTINE.rules)
      const saved = finalizeRoutine(draft, undefined, { dayIds: new Set(), recordKeys: new Set() })
      expect(validateRoutine(saved, BUNDLED_EXERCISES), plan.title).toEqual([])
      expect(saved.days.map((d) => d.id)).not.toContain('d1')
    }
    const plan = buildPlan(answers({ daysPerWeek: 3, level: 'some' }), names)
    const saved = finalizeRoutine(planToRoutine(plan, 'user-a', '2026-12-08T00:00:00Z', new Set(), ROUTINE.rules), undefined, { dayIds: new Set(), recordKeys: new Set() })
    // 전신 A/B를 주 3번 → A·B 한 바퀴의 1.5배
    const chestOnce = plan.days.flatMap((d) => d.lines).filter((l) => l.muscle === '가슴').reduce((n, l) => n + l.sets, 0)
    expect(saved.muscleTargets['가슴'].target).toBe(Math.round(chestOnce * 1.5))
    expect(saved.weeklySessions).toBe(3)
  })
})

describe('PF4 시간 어림 — 워밍업 세트 (PLAN v2.9 23.2)', () => {
  it('warmupSets 경계: 쉬기 119초 → 0, 120초·6회 → 2, 120초·7회 → 1, 유산소 → 0', () => {
    expect(warmupSets({ restSec: 119, repMax: 5 })).toBe(0)
    expect(warmupSets({ restSec: 120, repMax: 6 })).toBe(2)
    expect(warmupSets({ restSec: 120, repMax: 7 })).toBe(1)
    expect(warmupSets({ restSec: 180, repMax: 5, cardio: { type: '트레드밀', minutes: 20 } })).toBe(0)
  })
  it('손셈: 5×5 스트렝스 A(처음·근력)는 45분', () => {
    // 준비 300초
    // + 큰 동작 3개(스쿼트·체스트 프레스·체스트 서포티드 로우, 3×5 쉬기 180초, 워밍업 2세트) 각 60 + 3×40 + 2×180 + 2×(40+60) = 740초 → 2220초
    // + 크런치(2×15 쉬기 60초, 워밍업 없음) 60 + 2×40 + 1×60 = 200초
    // = 2720초 ≈ 45분(45.3)
    const plan = buildPlan(answers({ goal: 'strength' }), names, 'strength-5x5')
    expect(plan.days[0].lines.map((l) => `${l.sets}×${l.repMax}/${l.restSec}`)).toEqual(['3×5/180', '3×5/180', '3×5/180', '2×15/60'])
    expect(plan.days[0].minutes).toBe(45)
  })
  it('5×5 (나): 1년 이상·60분이어도 5×5 큰 동작 세트는 5 그대로, 넘는 시간은 이유 줄로 말한다', () => {
    const plan = buildPlan(answers({ goal: 'strength', level: 'experienced', minutes: 60 }), names, 'strength-5x5')
    const big = plan.days.flatMap((d) => d.lines).filter((l) => l.kind === 'compound' && l.exerciseId !== 'library-barbell-deadlift')
    expect(big.map((l) => l.sets)).toEqual(big.map(() => 5))
    expect(plan.minutes).toBeGreaterThan(60)
    expect(plan.reasons).toContain('5×5는 세트를 줄이지 않아 60분을 조금 넘어요.')
  })
  it('5×5가 아닌 플랜은 시간을 넘지 않으면 "5×5는…" 줄이 없다', () => {
    for (const t of PLAN_TEMPLATES) expect(buildPlan(answers({ level: 'experienced' }), names, t.id).reasons.some((r) => r.startsWith('5×5는'))).toBe(false)
  })
  it('목록 칩 = 누른 뒤 결과 분 — 8 플랜 × 기본 답("처음"), 5×5는 근력으로 센 45분', () => {
    const chips = PLAN_TEMPLATES.map((t) => buildPlan(browseAnswers(t, DEFAULT_PLAN_ANSWERS), names, t.id).minutes)
    expect(chips).toEqual([45, 40, 35, 45, 35, 40, 25, 25])
    expect(browseAnswers(PLAN_TEMPLATES[3], DEFAULT_PLAN_ANSWERS)).toMatchObject({ goal: 'strength', place: 'gym' })
    expect(browseAnswers(PLAN_TEMPLATES[4], DEFAULT_PLAN_ANSWERS)).toMatchObject({ goal: 'hypertrophy', place: 'dumbbell' })
  })
})
