// VV8 — 홈 조립. "웹과 같은 답": 웹 HomeScreen이 부르던 코어 함수를 같은 인자로 직접 불러 homeModel과 맞춘다.
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { BackupTables } from '../core/backup'
import { bannerQueue } from '../core/bannerQueue'
import { lastSessionOf, strengthCountThisWeek, weekDots } from '../core/dashboard'
import { formatDateTimeLocal } from '../core/dates'
import { nextUnloggedSlot, summarizeDietDay } from '../core/diet'
import { buildDietData, findPlan } from '../core/readModel'
import { homeCardState, returnChoiceReason } from '../core/dayChoice'
import { findDay } from '../core/derive'
import { applyReturnPreference, readReturnPreference } from '../core/returnPreference'
import { buildSession } from '../core/sessionFactory'
import { dayTitle } from '../core/weekly'
import { dayGapNotice, dayLastDone, staleDaysLine } from '../core/dayGap'
import { progressionSuggestions } from '../core/progression'
import { BUNDLED_EXERCISES } from '../core/seed'
import { suggestNextDay } from '../core/suggestNextDay'
import { ROUTINE, DIET_PLANS, completedSession, maturedHistory } from '../core/testFixtures'
import type { DietDay, Session, SettingRow } from '../core/types'
import { buildScaleMap, isInverseKey } from '../core/weightScale'
import { homeModel, type HomeModel } from './homeModel'

const TODAY = '2026-11-27' // 금요일
const NOW = new Date('2026-11-27T09:00:00.000Z')

const tables = (over: Partial<BackupTables> = {}): BackupTables => ({
  routines: [ROUTINE],
  exercises: BUNDLED_EXERCISES,
  sessions: [],
  settings: [],
  exerciseNotes: [],
  dietPlans: DIET_PLANS,
  dietDays: [],
  ...over,
})

function model(t: BackupTables, over: { applyReturn?: boolean; dismissed?: Record<string, true> } = {}): HomeModel {
  const m = homeModel({ tables: t, today: TODAY, now: NOW, applyReturn: over.applyReturn ?? true, dismissed: over.dismissed ?? {} })
  if (m.empty) throw new Error('empty')
  return m
}

/** 같은 날짜에 끝난 세션 여럿 — 날짜 문자열 → 세션 */
const done = (dayId: string, date: string, extra: Parameters<typeof completedSession>[0] extends infer A ? Partial<A> : never = {}) =>
  completedSession({ dayId, date, ...extra })

/** 최근 `weeks`주(이번 주 앞)를 주 3회씩 채운다 — 디로드·Phase 0 카운터가 차는 기록 */
function weeklyHistory(weeks: number): Session[] {
  const out: Session[] = []
  const monday = new Date('2026-11-23T00:00:00Z')
  for (let w = 1; w <= weeks; w++) {
    for (const [i, dayId] of ['d1', 'd2', 'd3'].entries()) {
      const d = new Date(monday.getTime() - w * 7 * 86_400_000 + i * 2 * 86_400_000)
      out.push(done(dayId, d.toISOString().slice(0, 10)))
    }
  }
  return out
}

/** 웹 홈이 부르던 코어 함수를 같은 인자로 직접 부른 값 (HomeScreen.tsx:123-298) */
function webAnswer(t: BackupTables, applyReturn: boolean, dismissed: Record<string, boolean> = {}) {
  const routine = ROUTINE
  const sessions = t.sessions
  const exerciseSettings = t.exerciseNotes
  const catalog = new Map(t.exercises.map((e) => [e.id, e]))
  const last = lastSessionOf(sessions)
  const suggestion = suggestNextDay({ sessions, routine, today: TODAY, now: NOW })
  const progressions = last ? progressionSuggestions(last, routine, sessions, buildScaleMap(exerciseSettings, routine.rules.weightIncrementKg), catalog) : []
  const lastDone = dayLastDone(sessions, routine, TODAY)
  const open = sessions.filter((s) => !s.endedAt).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0]
  const card = homeCardState({
    routine,
    suggested: suggestion.day,
    suggestionReason: returnChoiceReason({ suggestionReason: suggestion.reason, gapDays: suggestion.gapDays, hasReturnStep: Boolean(suggestion.returnStep), applyReturn }),
    pickedDayId: null,
    openDayId: open?.dayId ?? null,
  })
  const displayed = card.day
  return {
    cardDayId: displayed.id,
    reason: card.reason,
    gapNotice: card.resuming ? undefined : dayGapNotice({ sessions, routine, day: displayed, today: TODAY, returnSuggested: Boolean(suggestion.returnStep) }),
    staleLine: card.resuming ? undefined : staleDaysLine(lastDone, sessions, TODAY, displayed),
    dots: weekDots(sessions, TODAY, (key) => isInverseKey(catalog, key)),
    strengthWeek: strengthCountThisWeek(sessions, TODAY),
    queue: bannerQueue(
      {
        hasReturn: Boolean(suggestion.returnStep),
        backupStale: false,
        hasProgressions: progressions.length > 0,
      },
      dismissed,
    ),
  }
}

function expectSameAsWeb(t: BackupTables, applyReturn = true) {
  const m = model(t, { applyReturn })
  const w = webAnswer(t, applyReturn)
  expect(m.card.dayId).toBe(w.cardDayId)
  expect(m.card.reason).toBe(w.reason)
  expect(m.card.gapNotice).toBe(w.gapNotice)
  expect(m.card.staleLine).toBe(w.staleLine)
  expect(m.week.dots).toEqual(w.dots)
  expect(m.week.strengthCount).toBe(w.strengthWeek)
  expect(m.queue).toEqual(w.queue)
  return m
}

// v2.9 ⓪b 전의 세션 모양 — 보상작용 값이 저장돼 있다. 지금 앱은 읽지 않는다
const withComp = (s: Session, note: string): Session => ({ ...s, entries: s.entries.map((e, i) => (i === 0 ? { ...e, compensation: note } as typeof e : e)) })
const dietDay = (over: Partial<DietDay> = {}): DietDay => ({ date: TODAY, planId: 'cut-1800-u', isTrainingDay: true, slots: {}, ...over })

describe('VV8 웹과 같은 답 — 코어 함수를 같은 인자로 직접 부른 값과 같다', () => {
  it('정상 주중', () => {
    expectSameAsWeb(tables({ sessions: [done('d1', '2026-11-23'), done('d2', '2026-11-25')] }))
  })
  it('14일+ 공백 — applyReturn true', () => {
    const m = expectSameAsWeb(tables({ sessions: [done('d1', '2026-10-20')] }), true)
    expect(m.queue).toEqual(['return'])
  })
  it('14일+ 공백 — applyReturn false', () => {
    expectSameAsWeb(tables({ sessions: [done('d1', '2026-10-20')] }), false)
  })
  it('옛 디로드 도달(8주+ 꾸준히)이어도 디로드 배너가 없다 (v2.9 ⓪c, 사람 결정 2026-12-11)', () => {
    const m = expectSameAsWeb(tables({ sessions: weeklyHistory(9) }))
    expect(m.queue).not.toContain('deload')
    expect(m).not.toHaveProperty('cycle')
  })
  it('옛 보상작용 값이 연속으로 저장돼 있어도 같은 답이다 (v2.9 ⓪b — 읽고 무시)', () => {
    const sessions = ['2026-11-18', '2026-11-20', '2026-11-22'].map((d) => withComp(done('d1', d), '허리 반동'))
    const plain = ['2026-11-18', '2026-11-20', '2026-11-22'].map((d) => done('d1', d))
    expect(expectSameAsWeb(tables({ sessions })).queue).toEqual(expectSameAsWeb(tables({ sessions: plain })).queue)
  })
  it('진행 중 세션이 있는 날 — 진행 중 · n분 · 완료 a/b세트', () => {
    const open = done('d2', '2026-11-27', { startedAt: '2026-11-27T08:00:00.000Z' })
    delete open.endedAt
    const total = open.entries.reduce((n, e) => n + e.sets.length, 0)
    open.entries[0].sets = open.entries[0].sets.map((s, i) => (i === 0 ? s : { ...s, done: false }))
    const done0 = open.entries[0].sets.filter((s) => s.done).length + open.entries.slice(1).reduce((n, e) => n + e.sets.length, 0)
    const m = expectSameAsWeb(tables({ sessions: [done('d1', '2026-11-25'), open] }))
    expect(m.card.resuming).toBe(true)
    expect(m.card.reason).toBe('진행 중인 세션이 있어요')
    expect(m.card.subtitle).toBe(`진행 중 · 60분 · 완료 ${done0}/${total}세트`)
  })
  it('대체 종목과 어시스티드 종목이 든 주', () => {
    const a = done('d1', '2026-11-24')
    // 대체(T8): 랫풀다운을 어시스티드 풀업(inverseWeight)으로 — 원 종목 키는 substituteFor
    const b = done('d2', '2026-11-25')
    const i = b.entries.findIndex((e) => e.recordKey === 'lat-pulldown@d2')
    expect(i).toBeGreaterThanOrEqual(0)
    b.entries[i] = { ...b.entries[i], recordKey: 'assisted-pullup@d2', substituteFor: b.entries[i].recordKey }
    const m = expectSameAsWeb(tables({ sessions: [a, b] }))
    expect(BUNDLED_EXERCISES.find((e) => e.id === 'assisted-pullup')?.inverseWeight).toBe(true)
    expect(m.week.dots.reduce((n, d) => n + d.count, 0)).toBe(2)
  })
  it('식단 옛 플랜을 쓰는 날 — 휴식일 기록의 합계를 보여준다', () => {
    // 옛 플랜(cut-1800): 휴식일은 아침·점심·오후 다음이 '보충 블록', 훈련일 구성이면 '훈련 전' — 갈리는 지점까지 기록
    const slots = { breakfast: { checkedItemIds: [] }, lunch: { checkedItemIds: [] }, afternoon: { checkedItemIds: [] } }
    const t = tables({ sessions: [done('d1', '2026-11-26')], dietDays: [dietDay({ planId: 'cut-1800', isTrainingDay: false, slots: slots as never })] })
    const m = expectSameAsWeb(t)
    const data = buildDietData({ plans: t.dietPlans, rawDays: t.dietDays, settings: t.settings, sessions: t.sessions })
    const stored = data.days.find((d) => d.date === TODAY)
    const plan = findPlan(data.plans, stored?.planId ?? data.defaultPlanId)!
    const next = nextUnloggedSlot(plan, stored, stored?.isTrainingDay ?? false)
    const summary = summarizeDietDay(plan, stored)
    expect(next?.id).toBe('shake')
    expect(nextUnloggedSlot(plan, stored, true)?.id).toBe('pre') // 훈련일 값이면 달라진다
    expect(m.diet).toEqual({ kcal: summary.kcal, proteinG: summary.proteinG, carbsG: null, fatG: null, goalKcal: null, macros: null })
  })
  it('루틴은 있고 세션 0건 — progressions [], 증량 배너 없음', () => {
    const m = expectSameAsWeb(tables())
    expect(m.queue).not.toContain('progression')
    expect(m.banners.map((b) => b.id)).not.toContain('progression')
  })
})

describe('VV8 손으로 적은 기대값 (docs/DESIGN.md 4절 — 부위 볼륨 예산·14일+ 복귀)', () => {
  it('정상 주중(월 Day1·수 Day2): 다음은 Day 4, 도트·큐', () => {
    const m = model(tables({ sessions: [done('d1', '2026-11-23'), done('d2', '2026-11-25')] }))
    expect(m.card.dayId).toBe('d4')
    expect(m.card.reason).toBe('광배·상부가슴 2회차가 남았어요')
    expect(m.card.gapNotice).toBeUndefined()
    expect(m.card.staleLine).toBeUndefined()
    expect(m.week.dots.map((d) => d.count)).toEqual([1, 0, 1, 0, 0, 0, 0])
    expect(m.queue).toEqual([])
  })
  it('14일+ 공백, 복귀 적용: Day 1, 이유 줄·오래된 줄·큐', () => {
    const m = model(tables({ sessions: [done('d1', '2026-10-20')] }), { applyReturn: true })
    expect(m.card.dayId).toBe('d1')
    expect(m.card.reason).toBe('38일 공백 — Day 1로 가볍게 복귀합니다')
    expect(m.card.staleLine).toBe('오래 안 한 Day — Day 2 Pull 기록 없음 · Day 3 하체 + 코어 기록 없음 · Day 4 피지크 보완 기록 없음')
    expect(m.card.gapNotice).toBeUndefined()
    expect(m.queue).toEqual(['return'])
  })
  it('14일+ 공백, 복귀 안 함: 카드 이유 줄이 바뀐다(R11)', () => {
    const m = model(tables({ sessions: [done('d1', '2026-10-20')] }), { applyReturn: false })
    expect(m.card.reason).toBe('38일 공백 — 복귀 프로토콜 없이 평소 강도로 시작합니다')
    expect(m.queue).toEqual(['return'])
  })
})

describe('VV8 카드 줄·식단 줄·제안 근거 — 글이 그대로 나온다', () => {
  const week = [done('d1', '2026-11-23'), done('d2', '2026-11-25')]
  it('종목 줄은 plannedOrder 순으로 짧은 이름을 ` · `로 잇는다', () => {
    expect(model(tables({ sessions: week })).card.exerciseLine).toBe('뉴트럴 랫풀 · 인클라인 프레스 · 레터럴 레이즈 · 리어델트 · 시티드 로우 · 컬 · 푸쉬다운')
  })
  // v2.9 DS3: 식단 줄 → 오늘 식단 타일(kcal 큰 숫자·단백질·열량 목표). 값은 같은 summarizeDietDay 합계다
  it('식단 타일 — 기록이 없으면 모르는 값(null, 식단 탭처럼 대시), 열량 목표가 설정돼 있으면 같이', () => {
    expect(model(tables({ sessions: week })).diet).toEqual({ kcal: null, proteinG: null, carbsG: null, fatG: null, goalKcal: null, macros: { carb: 0, protein: 0, fat: 0 } })
    expect(model(tables({ settings: [{ key: 'dietGoals', value: { kcal: 2200, proteinG: 150 } }] })).diet.goalKcal).toBe(2200)
  })
  it('식단 타일 — 해당 날짜에 쓴 기존 플랜의 열량·단백질 합계', () => {
    const plan = DIET_PLANS.find((p) => p.id === 'cut-1500-u')!
    const slots = Object.fromEntries(plan.slots.map((s) => [s.id, { checkedItemIds: s.items.map((i) => i.id) }]))
    const m = model(tables({ sessions: week, dietDays: [dietDay({ planId: 'cut-1500-u', slots: slots as never })] }))
    const kcal = plan.slots.flatMap((slot) => slot.items).reduce((sum, item) => sum + item.kcal, 0)
    expect(m.diet).toEqual({ kcal, proteinG: 162, carbsG: null, fatG: null, goalKcal: null, macros: null })
  })
  it('식단 타일 — 다른 날짜의 기록은 오늘 타일에 쓰지 않는다', () => {
    const plan = DIET_PLANS.find((p) => p.id === 'cut-1500-u')!
    const slots = Object.fromEntries(plan.slots.map((s) => [s.id, { checkedItemIds: s.items.map((i) => i.id) }]))
    const m = model(tables({ sessions: week, dietDays: [dietDay({ date: '2026-11-26', planId: 'cut-1500-u', slots: slots as never })] }))
    expect(m.diet).toEqual({ kcal: null, proteinG: null, carbsG: null, fatG: null, goalKcal: null, macros: { carb: 0, protein: 0, fat: 0 } })
  })
  it('식단 플랜 없이도 개인 식단을 열 수 있다', () => {
    expect(model(tables({ dietPlans: [] })).diet).toEqual({ kcal: null, proteinG: null, carbsG: null, fatG: null, goalKcal: null, macros: { carb: 0, protein: 0, fat: 0 } })
  })
  it('식단 타일 — 영양값 없이 직접 기록한 음식만 있으면 0이 아니라 모르는 값, 값이 있는 칸만 숫자', () => {
    const entry = { id: 'a', time: '12:00', name: '김밥', qty: '1줄', count: 1 }
    const bare = model(tables({ sessions: week, dietDays: [dietDay({ planId: 'personal-meals', log: [entry] })] }))
    expect(bare.diet).toEqual({ kcal: null, proteinG: null, carbsG: null, fatG: null, goalKcal: null, macros: { carb: 0, protein: 0, fat: 0 } })
    const kcalOnly = model(tables({ sessions: week, dietDays: [dietDay({ planId: 'personal-meals', log: [entry, { ...entry, id: 'b', kcal: 300 }] })] }))
    expect(kcalOnly.diet).toEqual({ kcal: 300, proteinG: null, carbsG: null, fatG: null, goalKcal: null, macros: { carb: 0, protein: 0, fat: 0 } })
  })
  // 지휘자 결정 4: ⑦이 먼저 머지돼 ④가 탄단지 막대를 붙인다 — 식단 탭(diet.tsx)과 같은 값·같은 숨김
  it('식단 타일 탄단지 — 직접 기록의 g(개수 곱)가 막대 값, 옛 식단표 끼니를 기록한 날은 막대 없음(null)', () => {
    const entry = { id: 'a', time: '12:00', name: '닭가슴살 덮밥', qty: '1그릇', count: 2, kcal: 400, proteinG: 30, carbsG: 50, fatG: 8 }
    const logged = model(tables({ sessions: week, dietDays: [dietDay({ planId: 'personal-meals', log: [entry] })] }))
    expect(logged.diet).toEqual({ kcal: 800, proteinG: 60, carbsG: 100, fatG: 16, goalKcal: null, macros: { carb: 100, protein: 60, fat: 16 } })
    const plan = DIET_PLANS.find((p) => p.id === 'cut-1500-u')!
    const slots = { [plan.slots[0].id]: { checkedItemIds: plan.slots[0].items.map((i) => i.id) } }
    const mixed = model(tables({ sessions: week, dietDays: [dietDay({ planId: 'cut-1500-u', slots: slots as never, log: [entry] })] }))
    expect(mixed.diet.macros).toBeNull()
    expect(mixed.diet.carbsG).toBe(100) // 글자는 남는다 — 식단 탭도 탄수·지방 칸은 기록 값 그대로
  })
  it('제안 근거는 코어 점수 순서 그대로, 이름·기여 부위·★·점수 한 자리', () => {
    const m = model(tables({ sessions: week }))
    expect(m.scores.map((x) => x.dayId)).toEqual(['d4', 'd3', 'd2', 'd1'])
    expect(m.scores[0]).toEqual({ dayId: 'd4', name: 'Day 4 — 피지크 보완', penalized: false, detail: '광배 6 · 상부가슴 3 · 측면어깨 2 · 후면어깨 1', scoreText: '10.5' })
    expect(m.scores[1].detail).toBe('하체 9★ · 코어 5★ · 내전근 3★')
    expect(m.scores.map((x) => x.scoreText)).toEqual(['10.5', '9.7', '7.8', '5.4'])
  })
})

describe('VV8 배너 글 — 다섯 종류의 제목·설명', () => {
  it('복귀', () => {
    const b = model(tables({ sessions: [done('d1', '2026-10-20')] })).banners[0]
    expect(b).toEqual({
      id: 'return',
      tone: 'accent',
      title: '38일 공백 — 세트 −40% · 무게 한 단계 내림 · 힘 3회 남기기로 복귀할까요?',
      message: '오랜만이라 가볍게는 이번 운동에만 적용돼요',
      actions: ['returnChoice'],
    })
  })
  it('디로드 권장 배너는 없다 (v2.9 ⓪c)', () => {
    const banners = model(tables({ sessions: weeklyHistory(9) })).banners
    expect(banners.some((x) => /디로드/.test(`${x.title} ${x.message}`))).toBe(false)
  })
  it('옛 운동 단계 값이 저장돼 있어도 단계 배너는 없다 — 읽고 무시한다 (v2.9 ⓪c, 사람 결정 2026-12-11)', () => {
    for (const value of [0, 1, 2, 3]) {
      const t = tables({ sessions: weeklyHistory(9), settings: [{ key: 'currentPhase', value } as SettingRow, { key: 'phaseChangedAt', value: { 1: '2026-10-01T00:00:00.000Z' } } as SettingRow] })
      const m = model(t)
      expect(m.banners.map((x) => x.id)).toEqual(model(tables({ sessions: weeklyHistory(9) })).banners.map((x) => x.id))
      expect(m.banners.some((x) => /Phase|단계/.test(`${x.title} ${x.message}`))).toBe(false)
    }
  })
  it('옛 보상작용 값이 연속으로 저장돼 있어도 보상작용 배너는 없다 (v2.9 ⓪b)', () => {
    const sessions = ['2026-11-18', '2026-11-20', '2026-11-22'].map((d) => withComp(done('d1', d), '허리 반동'))
    const banners = model(tables({ sessions })).banners
    expect(banners.map((x) => x.id)).not.toContain('compensation')
    expect(banners.some((x) => /보상작용/.test(`${x.title} ${x.message}`))).toBe(false)
  })
  it('설정 "증량·감량 제안"을 끄면 증량 배너가 없다 (v2.9 ⓪c) — 켬(true)·값 없음은 보인다', () => {
    const sessions = maturedHistory(done('d1', '2026-11-25', { fullReps: true, weight: 40 }))
    const ids = (settings: SettingRow[]) => model(tables({ sessions, settings })).banners.map((x) => x.id)
    expect(ids([{ key: 'progressionHints', value: false }])).not.toContain('progression')
    expect(ids([{ key: 'progressionHints', value: true }])).toContain('progression')
    expect(ids([])).toContain('progression')
  })
  it('증량 제안은 단추가 없다', () => {
    // v2.9 ⓪c: 기록 1~2회째는 무게 찾기라 제안이 없다 → 기록이 쌓인 이력
    const sessions = maturedHistory(done('d1', '2026-11-25', { fullReps: true, weight: 40 }))
    const b = model(tables({ sessions })).banners.find((x) => x.id === 'progression')
    expect(b?.title).toBe('증량 제안')
    expect(b?.tone).toBe('accent')
    expect(b?.actions).toEqual([])
    expect(b?.message).toBe('인클라인 프레스 40 → 42.5kg · 체스트프레스 40 → 42.5kg · 숄더프레스 40 → 42.5kg')
  })
})

describe('VV8 머리 시각·큐 규칙', () => {
  it('머리 글 — 루틴 이름·누적 세션(운동 단계 글은 v2.9 ⓪c에서 지웠다), 화면은 큐 순서 그대로 배너를 만든다', () => {
    const m = model(tables({ sessions: weeklyHistory(9), settings: [{ key: 'currentPhase', value: 1 } as SettingRow] }))
    expect(m.header).toMatchObject({ routineName: '피지크형 상체 루틴 v2.4', doneLabel: '누적 27세션' })
    expect(m.header).not.toHaveProperty('phaseLabel')
    expect(m.banners.map((b) => b.id)).toEqual(m.queue)
  })
  it.each([
    '2026-11-26T15:30:00.000Z',
    '2026-11-27T00:30:00+09:00',
  ])('가져온 같은 시각 %s를 기기의 현지 시각으로 표시한다', (iso) => {
    const m = model(tables({ settings: [{ key: 'nativeImport', value: { exportedAt: iso } } as SettingRow] }))
    expect(m.header.importedLabel).toBe(`웹 기록 ${formatDateTimeLocal('2026-11-26T15:30:00.000Z')} 기준`)
  })
  it('nativeImport가 없으면 머리 시각 글이 없다', () => {
    expect(model(tables()).header.importedLabel).toBeNull()
  })
  it('dismissed에 든 배너는 큐에 없다', () => {
    // 디로드 배너를 지워(v2.9 ⓪c) 닫을 수 있는 배너는 백업뿐이다 — 계정 동기화가 7일 넘은 상태로 본다
    const at = (dismissed: Record<string, true>) => homeModel({ tables: tables(), today: TODAY, now: NOW, applyReturn: true, dismissed,
      cloudBackup: { available: true, signedIn: true, lastSyncAt: '2026-11-01T00:00:00.000Z' } })
    const open = at({}); const closed = at({ backup: true })
    expect(!open.empty && open.queue).toContain('backup')
    expect(!closed.empty && closed.queue).not.toContain('backup')
  })
  it('자동 백업을 설정하지 않으면 백업 배너가 없다', () => {
    for (const s of [[], weeklyHistory(9), [done('d1', '2026-10-20')]]) expect(model(tables({ sessions: s })).queue).not.toContain('backup')
  })
  it('actions에는 dismiss·returnChoice 말고 없다', () => {
    const t = tables({ sessions: weeklyHistory(9) })
    const all = [...model(t).banners, ...model(tables({ sessions: [done('d1', '2026-10-20')] })).banners]
    for (const b of all) for (const a of b.actions) expect(['dismiss', 'returnChoice']).toContain(a)
  })
  it('루틴 없는 표 → { empty: true }', () => {
    expect(homeModel({ tables: tables({ routines: [] }), today: TODAY, now: NOW, applyReturn: true, dismissed: {} })).toEqual({ empty: true })
  })
  it('운동 시작과 이어서 하기를 카드에 표시한다', () => {
    const empty = model(tables())
    expect(empty.card.cta).toBe(`${empty.card.dayName} 시작`)
    const open = done('d2', TODAY)
    delete open.endedAt
    expect(model(tables({ sessions: [open] })).card.cta).toBe('이어서 하기')
  })
})

describe('VV8 속성 — 세션 배열 순서를 섞어도 결과가 같다', () => {
  it('startedAt이 다른 세션들을 어떤 순서로 줘도 homeModel이 같다', () => {
    const pool = [...weeklyHistory(3), done('d4', '2026-11-26')]
    fc.assert(
      fc.property(fc.shuffledSubarray(pool, { minLength: 1 }), fc.integer({ min: 0, max: 1000 }), (subset, seed) => {
        const shuffled = [...subset].sort((a, b) => ((a.id.length * 31 + seed) % 7) - ((b.id.length * 17 + seed) % 7) || (a.id < b.id ? 1 : -1))
        const a = homeModel({ tables: tables({ sessions: subset }), today: TODAY, now: NOW, applyReturn: true, dismissed: {} })
        const b = homeModel({ tables: tables({ sessions: shuffled }), today: TODAY, now: NOW, applyReturn: true, dismissed: {} })
        expect(b).toEqual(a)
      }),
      { numRuns: 100 },
    )
  })
})

describe('GR2 everWorked — 회복 지도 빈 문구를 가르는 값', () => {
  it('완료한 운동이 없으면 false, 있으면 회복이 끝나 recovery가 비어도 true', () => {
    expect(model(tables()).everWorked).toBe(false)
    const old = completedSession({ dayId: 'd1', date: '2026-11-01', endedAt: '2026-11-01T10:00:00.000Z' })
    const m = model(tables({ sessions: [old] }))
    expect(m.recovery).toEqual([])
    expect(m.everWorked).toBe(true)
  })
})

// ── v2.9 DS3 오늘 화면 ──
describe('DS3 hero — 보이는 Day·세트 수 = "운동 시작"이 만드는 세션 (R7·R9)', () => {
  const gap = [done('d1', '2026-10-20')] // 38일 공백 → 복귀 2단계(세트 −40%)
  const routineSets = (dayId: string) => findDay(ROUTINE, dayId)!.exercises.reduce((n, ex) => n + ex.sets, 0)
  /** startWorkout(src/session/startWorkout.ts)과 같은 입력으로 만든 세션의 근력 세트 줄 수 */
  const startedSets = (t: BackupTables, dayId: string, applyReturn: boolean) => {
    const returnStep = applyReturn
      ? applyReturnPreference(suggestNextDay({ sessions: t.sessions, routine: ROUTINE, today: TODAY, now: NOW }).returnStep, readReturnPreference(t.settings))
      : undefined
    const day = findDay(ROUTINE, dayId)!
    const { session } = buildSession({ routine: ROUTINE, day: { ...day, exercises: [...day.exercises] }, mode: returnStep ? 'return' : 'normal', returnStep,
      sessions: t.sessions, today: TODAY, now: NOW, sessionId: 's' })
    return session.entries.filter((entry) => !entry.cardio).reduce((n, entry) => n + entry.sets.length, 0)
  }
  const at = (t: BackupTables, applyReturn: boolean, pickedDayId: string | null = null) => {
    const m = homeModel({ tables: t, today: TODAY, now: NOW, applyReturn, dismissed: {}, pickedDayId })
    if (m.empty) throw new Error('empty')
    return m
  }
  it('복귀 대상에서 "가볍게 할게요"(applyReturn true) → hero 세트 수 = 시작한 세션의 계획 세트 수(조정 후)', () => {
    const t = tables({ sessions: gap })
    const m = at(t, true)
    expect(m.plan?.sets).toBe(startedSets(t, m.card.dayId, true))
    expect(m.plan).toEqual({ exercises: 7, sets: 13, minutes: 37 }) // Push 22세트 −40%, 분은 플랜 화면 공식(estimateDayMinutes) — v2.9 PF4가 쉬기 2분 이상 줄의 워밍업을 세어 32 → 37
  })
  it('"평소대로 할게요"(applyReturn false) → 루틴 원래 세트 합', () => {
    const t = tables({ sessions: gap })
    const m = at(t, false)
    expect(m.plan?.sets).toBe(startedSets(t, m.card.dayId, false))
    expect(m.plan?.sets).toBe(routineSets(m.card.dayId))
  })
  it('"다른 Day"로 고른 Day도 같은 조정이고, hero가 보여 주는 Day = 운동 시작에 넘기는 card.dayId', () => {
    const t = tables({ sessions: gap })
    const m = at(t, true, 'd3')
    expect([m.card.dayId, m.card.dayName]).toEqual(['d3', dayTitle(findDay(ROUTINE, 'd3')!)])
    expect(m.plan?.sets).toBe(startedSets(t, 'd3', true))
    expect(at(t, true).card.dayId).toBe(m.card.recommendedDayId) // 고르지 않으면 추천 Day
  })
  it('진행 중이면 계획 줄이 없다 — hero는 지금 진행(card.subtitle)을 쓴다', () => {
    const open = done('d2', TODAY)
    delete open.endedAt
    const m = model(tables({ sessions: [open] }))
    expect(m.card.resuming).toBe(true)
    expect(m.plan).toBeUndefined()
  })
})

describe('DS3 말풍선(B1) — bannerQueue 판정을 말풍선과 백업 카드로 나눈다 (20절 H1 B)', () => {
  const mature = (over: Parameters<typeof completedSession>[0]) => maturedHistory(completedSession(over))
  const kinds = (m: HomeModel) => m.bubbles.map((b) => b.kind)
  it('복귀 대상 → 첫째가 복귀 선택이고 증량 말풍선은 없다(복귀가 증량을 가린다)', () => {
    const m = model(tables({ sessions: mature({ dayId: 'd1', date: '2026-10-20', fullReps: true, weight: 40 }) }))
    expect(m.bubbles).toEqual([{ kind: 'return', title: '오랜만이라 가볍게', message: '38일 공백 — 세트 −40% · 무게 한 단계 내림 · 힘 3회 남기기로 복귀할까요?' }])
  })
  it('공백 안내 + 증량 → 첫째 공백, 둘째 증량(화면은 "다른 알림 1개")', () => {
    const sessions = [done('d2', '2026-10-20'), ...mature({ dayId: 'd1', date: '2026-11-25', fullReps: true, weight: 40 })]
    const m = homeModel({ tables: tables({ sessions }), today: TODAY, now: NOW, applyReturn: true, dismissed: {}, pickedDayId: 'd2' })
    if (m.empty) throw new Error('empty')
    expect(kinds(m)).toEqual(['gap', 'progression'])
    expect(m.bubbles[0]).toEqual({ kind: 'gap', message: m.card.gapNotice })
  })
  it('백업 + 증량 → 말풍선은 증량 하나, 백업은 따로 작은 카드', () => {
    const m = homeModel({ tables: tables({ sessions: mature({ dayId: 'd1', date: '2026-11-25', fullReps: true, weight: 40 }) }), today: TODAY, now: NOW,
      applyReturn: true, dismissed: {}, cloudBackup: { available: true, signedIn: true, lastSyncAt: '2026-11-01T00:00:00.000Z' } })
    if (m.empty) throw new Error('empty')
    expect(m.queue).toEqual(['backup', 'progression'])
    expect(kinds(m)).toEqual(['progression'])
    expect(m.backup).toMatchObject({ id: 'backup', title: '계정 동기화를 확인해 주세요', actions: ['openAccount', 'dismiss'] })
    expect(model(tables()).backup).toBeNull()
  })
  it('증량 말풍선: 제목 = 배너 제목, 종목마다 "이름 60 → 62.5kg" 한 줄(증량은 down false)', () => {
    const m = model(tables({ sessions: mature({ dayId: 'd1', date: '2026-11-25', fullReps: true, weight: 40 }) }))
    expect(m.bubbles).toEqual([{ kind: 'progression', title: '증량 제안', more: 0, lines: [
      { text: '인클라인 프레스 40 → 42.5kg', down: false }, { text: '체스트프레스 40 → 42.5kg', down: false }, { text: '숄더프레스 40 → 42.5kg', down: false },
    ] }])
    expect(m.backup).toBeNull() // 큐에 증량만 있으면 백업 카드는 없다
  })
  it('감량이 하나라도 있으면 제목 "증량·감량 제안", 감량 줄은 down', () => {
    const m = model(tables({ sessions: mature({ dayId: 'd1', date: '2026-11-25', weight: 40, repsOverride: 5 }) }))
    const bubble = m.bubbles[0]
    expect(bubble.kind === 'progression' && bubble.title).toBe('증량·감량 제안')
    expect(bubble.kind === 'progression' && bubble.lines[0]).toEqual({ text: '인클라인 프레스 40 → 35kg', down: true })
  })
  it('증량과 감량이 섞이면 제목 "증량·감량 제안", 줄마다 제 표시', () => {
    const up = completedSession({ dayId: 'd1', date: '2026-11-25', fullReps: true, weight: 40 })
    const low = completedSession({ dayId: 'd1', date: '2026-11-25', weight: 40, repsOverride: 5 })
    const mixed = { ...up, entries: up.entries.map((entry, i) => (i === 0 ? entry : low.entries[i])) }
    const bubble = model(tables({ sessions: maturedHistory(mixed) })).bubbles[0]
    expect(bubble.kind === 'progression' && [bubble.title, bubble.lines.map((line) => line.down)]).toEqual(['증량·감량 제안', [false, true, true]])
  })
  it('설정 "증량·감량 제안"을 끄면 증량 말풍선이 없다', () => {
    const sessions = mature({ dayId: 'd1', date: '2026-11-25', fullReps: true, weight: 40 })
    expect(kinds(model(tables({ sessions, settings: [{ key: 'progressionHints', value: false }] })))).toEqual([])
  })
  it('종목 4개면 3줄 + 외 1가지(more 1)', () => {
    // 감각(B) 종목은 여유 횟수 기록이 있어야 판정해 픽스처 세션으로는 제안이 없다 — 모두 주력(A)으로 본 루틴
    const routine = { ...ROUTINE, days: ROUTINE.days.map((d) => ({ ...d, exercises: d.exercises.map((e) => ({ ...e, group: 'A' as const })) })) }
    const sessions = mature({ dayId: 'd1', date: '2026-11-25', fullReps: true, weight: 60, onlyExercises: ['incline-chest-press', 'pec-deck-fly', 'flat-chest-press', 'shoulder-press'] })
    const bubble = model(tables({ routines: [routine], sessions })).bubbles[0]
    expect(bubble.kind === 'progression' && [bubble.lines.length, bubble.more]).toEqual([3, 1])
  })
})

describe('DS3 회복 타일 문장 (⓪d 세 단계 — %·남은 시간 없음)', () => {
  const ended = (hoursAgo: number, onlyExercises?: string[]) =>
    completedSession({ dayId: 'd1', date: '2026-11-27', endedAt: new Date(NOW.getTime() - hoursAgo * 3_600_000).toISOString(), onlyExercises })
  const tile = (sessions: Session[]) => model(tables({ sessions })).recoveryTile
  it('방금(just) — "상부가슴은 방금 운동했어요"(받침 있으면 은)', () => {
    expect(tile([ended(1, ['incline-chest-press'])])).toEqual({ muscle: '상부가슴', stage: 'just', text: '상부가슴은 방금 운동했어요' })
  })
  it('회복 중(recovering) — "측면어깨는 아직 회복 중이에요"(받침 없으면 는)', () => {
    expect(tile([ended(24, ['lateral-raise'])])).toEqual({ muscle: '측면어깨', stage: 'recovering', text: '측면어깨는 아직 회복 중이에요' })
  })
  it('둘 이상이면 덜 회복된 첫 부위 + " 외 n곳"', () => {
    const m = model(tables({ sessions: [ended(1)] }))
    expect([m.recoveryTile.muscle, m.recovery.length]).toEqual([m.recovery[0].muscle, 5])
    expect(m.recoveryTile.text).toBe('측면어깨는 방금 운동했어요 외 4곳')
  })
  it('비었고 운동 기록이 있으면 "모든 부위가 회복됐어요", 기록이 없으면 "운동을 마치면 회복이 여기에 보여요"', () => {
    expect(tile([ended(70)])).toEqual({ text: '모든 부위가 회복됐어요' }) // 72시간 안이어도 다 회복된 부위는 빠진다
    expect(tile([completedSession({ dayId: 'd1', date: '2026-11-01' })])).toEqual({ text: '모든 부위가 회복됐어요' })
    expect(tile([])).toEqual({ text: '운동을 마치면 회복이 여기에 보여요' })
  })
  it('어느 문장에도 %·시간이 없다', () => {
    for (const sessions of [[ended(1)], [ended(24)], [ended(1, ['incline-chest-press'])], [], [completedSession({ dayId: 'd1', date: '2026-11-01' })]]) {
      expect(tile(sessions).text).not.toMatch(/%|시간/)
    }
  })
})

describe('FW1 자유 운동 카드 (PLAN v2.9 24.1 — 계획·Day 공백·복귀 없음)', () => {
  const gap = [done('d1', '2026-10-20')] // 38일 공백 → 복귀 말풍선이 뜨는 기록
  const at = (sessions: Session[], pickedDayId: string | null) => {
    const m = homeModel({ tables: tables({ sessions }), today: TODAY, now: NOW, applyReturn: true, dismissed: {}, pickedDayId })
    if (m.empty) throw new Error('empty')
    return m
  }
  it('고른 값 FREE → 카드 "자유 운동"·설명, plan·gapNotice·staleLine 없음, 복귀 말풍선 없음, card.dayId = free(운동 시작에 넘긴다)', () => {
    const m = at(gap, 'free')
    expect(m.card).toMatchObject({ dayId: 'free', dayName: '자유 운동', subtitle: '종목을 직접 골라 넣어요', resuming: false, cta: '자유 운동 시작', exerciseLine: '' })
    expect(m.card.gapNotice).toBeUndefined()
    expect(m.card.staleLine).toBeUndefined()
    expect(m.plan).toBeUndefined()
    expect(m.queue).not.toContain('return')
    expect(m.bubbles.some((b) => b.kind === 'return' || b.kind === 'gap')).toBe(false)
    // 같은 기록에서 Day 카드는 복귀 말풍선이 있다 — 숨긴 것은 자유 운동 카드뿐
    expect(at(gap, null).queue).toContain('return')
  })
  it('예전 자유 운동(20일 전) + 최근 Day 운동이 있어도 자유 운동 카드에는 Day 공백 줄·오래 안 한 줄이 없다', () => {
    const old: Session = { id: 'old-free', date: '2026-11-07', dayId: 'free', routineId: ROUTINE.id, mode: 'normal', startedAt: '2026-11-07T08:00:00.000Z', endedAt: '2026-11-07T09:00:00.000Z',
      entries: [{ recordKey: 'lateral-raise@d1', plannedOrder: 1, performedOrder: 1, extra: true, skipped: false, sets: [{ weight: 8, reps: 12, done: true, doneAt: '2026-11-07T08:10:00.000Z' }] }] }
    const m = at([old, done('d2', '2026-11-25')], 'free')
    expect(m.card.gapNotice).toBeUndefined()
    expect(m.card.staleLine).toBeUndefined()
  })
  it('진행 중 자유 운동 → "자유 운동" 이어 하기 카드', () => {
    const open: Session = { id: 'open-free', date: TODAY, dayId: 'free', routineId: ROUTINE.id, mode: 'normal', startedAt: `${TODAY}T08:30:00.000Z`, entries: [] }
    const m = at([open], null)
    expect(m.card).toMatchObject({ dayId: 'free', dayName: '자유 운동', resuming: true, cta: '이어서 하기' })
  })
})
