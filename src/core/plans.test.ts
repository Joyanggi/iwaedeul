import { describe, expect, it } from 'vitest'
import { browseAnswers, buildPlan, choosePlanTemplate, DEFAULT_PLAN_ANSWERS, estimateDayMinutes, PLAN_TEMPLATES, planToRoutine, restText, warmupSets, type PlanAnswers } from './plans'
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
    expect(short.reasons.some((r) => r.text.startsWith('45분 안에'))).toBe(true)
    // 큰 동작은 남는다
    expect(short.days.every((d) => d.lines.filter((l) => l.kind === 'compound').length >= 2)).toBe(true)
  })

  it('조심할 곳은 종목을 바꾸거나 빼고, 조사까지 맞춰 말한다', () => {
    const plan = buildPlan(answers({ daysPerWeek: 4, level: 'some', cautions: ['knee', 'back'] }), names)
    const ids = plan.days.flatMap((d) => d.lines.map((l) => l.exerciseId))
    expect(ids).not.toContain('library-barbell-squat')
    expect(ids).not.toContain('leg-extension')
    expect(plan.reasons).toContainEqual({ kind: 'caution', text: '무릎을 조심해서 바벨 백 스쿼트 대신 레그프레스를 넣었어요.' })
    expect(plan.reasons.some((r) => r.text.startsWith('무릎을 조심해서 레그 익스텐션은 뺐어요'))).toBe(true)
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
    expect(plan.reasons.some((r) => r.text.includes('쉬는 시간은 90초예요'))).toBe(true)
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
  it('5×5 (나): 1년 이상·60분이어도 5×5 큰 동작 세트는 5 그대로, 넘는 시간은 이유 줄이 실제 분으로 말한다', () => {
    const plan = buildPlan(answers({ goal: 'strength', level: 'experienced', minutes: 60 }), names, 'strength-5x5')
    const big = plan.days.flatMap((d) => d.lines).filter((l) => l.kind === 'compound' && l.exerciseId !== 'library-barbell-deadlift')
    expect(big.map((l) => l.sets)).toEqual(big.map(() => 5))
    expect(plan.minutes).toBeGreaterThan(60)
    expect(plan.minutes).toBe(65)
    expect(plan.reasons.filter((r) => r.kind === 'time')).toEqual([{ kind: 'time', text: '5×5는 세트를 줄이지 않아 약 65분 걸려요.' }])
  })
  it('5×5가 아닌 플랜은 시간을 넘지 않으면 "5×5는…" 줄이 없다', () => {
    for (const t of PLAN_TEMPLATES) expect(buildPlan(answers({ level: 'experienced' }), names, t.id).reasons.some((r) => r.text.startsWith('5×5는'))).toBe(false)
  })
  it('세트 줄이기는 시간 안에 들 때까지 되풀이하고, 들면 멈춘다 — 1년 이상·주4·30분(#150 리뷰: 한 바퀴만 돌아 40분이던 것)', () => {
    const plan = buildPlan(answers({ level: 'experienced', daysPerWeek: 4, minutes: 30 }), names)
    // 상체 A·B는 큰 동작 4 → 2세트까지 두 바퀴, 하체 A는 [3, 4, 2]에서 29분이 되어 멈춘다
    expect(plan.days.map((d) => d.lines.map((l) => l.sets))).toEqual([[2, 2, 2, 2], [3, 4, 2], [2, 2, 2, 2], [2, 3, 3]])
    expect(plan.days.map((d) => d.minutes)).toEqual([29, 29, 29, 28])
    expect(plan.reasons.filter((r) => r.kind === 'time')).toEqual([{ kind: 'time', text: '30분 안에 끝나게 작은 동작 12개를 뺐어요.' }])
  })
  it('PF4 표 값 잠금: 60분이면 루프 고침 전과 같다 — 8 플랜 × 처음·1년 이상(목록에서 누른 답)', () => {
    const days = (level: 'new' | 'experienced') => PLAN_TEMPLATES.map((t) => buildPlan(browseAnswers(t, answers({ level })), names, t.id).days.map((d) => d.minutes))
    expect(days('new')).toEqual([[36, 44], [41, 32, 41, 34], [31, 31, 34], [45, 38], [36, 34], [38, 30], [23, 24], [23, 24, 23]])
    expect(days('experienced')).toEqual([[56, 56], [56, 51, 56, 56], [51, 51, 56], [64, 54], [56, 56], [57, 50], [40, 43], [40, 43, 40]])
    const sets = PLAN_TEMPLATES.map((t) => buildPlan(browseAnswers(t, answers({ level: 'experienced' })), names, t.id).days.flatMap((d) => d.lines).reduce((n, l) => n + (l.cardio ? 0 : l.sets), 0))
    expect(sets).toEqual([38, 79, 57, 29, 40, 39, 37, 55])
  })
  it('시간이 모자라도 세트는 2 아래로 안 줄인다 — 감량·처음·전신 A/B·30분(유산소 20분 때문에 49분이어도 큰 동작은 2세트)', () => {
    const plan = buildPlan(answers({ goal: 'fatloss', minutes: 30 }), names, 'fullbody-ab')
    expect(plan.days[0].minutes).toBe(49)
    expect(plan.days.flatMap((d) => d.lines).filter((l) => !l.cardio).map((l) => l.sets)).toEqual([2, 2, 2, 2, 2, 2, 2, 2])
    // 못 맞추면 "안에 끝나게"라고 하지 않고 실제 분을 말한다
    expect(plan.reasons.filter((r) => r.kind === 'time')).toEqual([{ kind: 'time', text: '30분에 맞추려 작은 동작 6개를 뺐지만 약 50분 걸려요.' }])
  })
  it('5×5 (나)는 큰 동작만 지킨다 — 고립(어깨를 조심해 넣은 레터럴 레이즈)은 줄인다', () => {
    const plan = buildPlan(answers({ goal: 'strength', level: 'experienced', minutes: 30, cautions: ['shoulder'] }), names, 'strength-5x5')
    expect(plan.days[1].lines.map((l) => `${l.exerciseId}:${l.sets}`)).toEqual(['library-barbell-squat:5', 'lateral-raise:2', 'library-barbell-deadlift:1'])
    // 5×5는 시간 줄 하나 — 작은 동작을 뺐어도 "안에 끝나게"라고 하지 않는다
    expect(plan.reasons.filter((r) => r.kind === 'time')).toEqual([{ kind: 'time', text: `5×5는 세트를 줄이지 않아 약 ${plan.minutes}분 걸려요.` }])
    expect(plan.minutes).toBeGreaterThan(30)
  })
  it('시간 안이면 시간 줄이 없고, 세트 줄은 처음일 때만 "처음이라…"', () => {
    const first = buildPlan(answers({}), names)
    expect(first.reasons.some((r) => r.kind === 'time')).toBe(false)
    expect(first.reasons.find((r) => r.kind === 'sets')?.text).toBe('처음이라 종목당 2세트로 시작해요. 무게보다 자세가 먼저예요.')
    expect(buildPlan(answers({ level: 'some' }), names).reasons.find((r) => r.kind === 'sets')?.text).toBe('큰 동작은 3세트, 작은 동작은 2세트예요.')
  })
  it('목록 칩 = 누른 뒤 결과 분 — 8 플랜 × 기본 답("처음"), 5×5는 근력으로 센 45분', () => {
    const chips = PLAN_TEMPLATES.map((t) => buildPlan(browseAnswers(t, DEFAULT_PLAN_ANSWERS), names, t.id).minutes)
    expect(chips).toEqual([45, 40, 35, 45, 35, 40, 25, 25])
    expect(browseAnswers(PLAN_TEMPLATES[3], DEFAULT_PLAN_ANSWERS)).toMatchObject({ goal: 'strength', place: 'gym' })
    expect(browseAnswers(PLAN_TEMPLATES[4], DEFAULT_PLAN_ANSWERS)).toMatchObject({ goal: 'hypertrophy', place: 'dumbbell' })
  })
})

describe('PF1·PF2 줄인 말과 이유 모양 (PLAN v2.9 23.2)', () => {
  it('결과 요약은 Day 이름만, 같은 앞말은 한 번 — "전신 A·B를 돌려 가며 해요"', () => {
    const summary = (id: (typeof PLAN_TEMPLATES)[number]['id']) => buildPlan(answers({}), names, id).summary
    expect(summary('fullbody-ab')).toBe('전신 A·B를 돌려 가며 해요')
    expect(summary('upper-lower')).toBe('상체 A·하체 A·상체 B·하체 B를 돌려 가며 해요')
    expect(summary('ppl')).toBe('밀기·당기기·하체를 돌려 가며 해요')
    expect(summary('dumbbell-upper-lower')).toBe('덤벨 상체·하체를 돌려 가며 해요')
    expect(summary('bodyweight-abc')).toBe('맨몸 A·B·C를 돌려 가며 해요')
  })
  it('플랜마다 목록 한 줄(short)이 있고 이유 첫 줄(why)은 그대로다', () => {
    expect(PLAN_TEMPLATES.map((t) => t.short)).toEqual(['매번 전신, 자세를 빨리 익혀요', '상체·하체 번갈아, 부위마다 주 2번', '밀기 · 당기기 · 하체를 하루씩',
      '큰 바벨 3개를 무겁게, 조금씩 올려요', '덤벨 한 쌍으로 전신', '덤벨로 상체·하체 번갈아', '기구 없이 큰 근육부터', '기구 없이, 세 가지 날을 돌려요'])
    expect(buildPlan(answers({}), names, 'fullbody-ab').reasons[0]).toEqual({ kind: 'plan', text: '주 3회 · 매번 전신을 해요. 같은 동작을 자주 반복해서 자세를 빨리 익혀요.' })
  })
  it('이유 줄의 kind: 플랜·안내·목표·세트·시간·조심', () => {
    expect(buildPlan(answers({ goal: 'strength', daysPerWeek: 6 }), names).reasons.map((r) => r.kind)).toEqual(['plan', 'note', 'goal', 'sets', 'time'])
    const kinds = buildPlan(answers({ level: 'experienced', daysPerWeek: 4, minutes: 45, cautions: ['knee'] }), names).reasons.map((r) => r.kind)
    expect(kinds).toEqual(['plan', 'goal', 'sets', 'time', 'caution', 'caution', 'caution'])
  })
  it('쉬는 시간 말: 120초 이상이고 분으로 떨어지면 분, 아니면 초', () => {
    expect([restText(60), restText(90), restText(119), restText(120), restText(150), restText(180)]).toEqual(['60초', '90초', '119초', '2분', '150초', '3분'])
  })
})
