// PLAN v2.9 DS7 검증 — 분석 화면의 값(화면은 RTL이 없어 순수 함수와 소스 스캔으로 잠근다)
import { readFileSync } from 'node:fs'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { e1rmTrend, strengthTrend } from '../core/analysis'
import { exerciseHistory } from '../core/history'
import { muscleBars } from '../core/dashboard'
import { e1rm, weeklyVolume } from '../core/derive'
import { MUSCLE_SUGGESTIONS } from '../core/routineEdit'
import { ROUTINE, completedSession } from '../core/testFixtures'
import type { FoodLogEntry, RoutineTemplate, Session } from '../core/types'
import { emptyDietDay } from '../core/dietOps'
import { DAY_PAGE, analysisExercises, bestSetText, coveredColumns, dietFootprint, exerciseDays, exerciseTrend, goalChipBottom, otherRoutineInPeriod, partBalance, setCountText, setSummary, placeTrendLabels, TREND_LABEL, trendTitle, weekChange, weekKcal, weightChange } from './analysisModel'

const never = () => false
const sum = (rows: { percent: number }[]) => rows.reduce((n, row) => n + row.percent, 0)

describe('partBalance — 부위 균형 카드 (DS7)', () => {
  const muscles = fc.constantFrom(...MUSCLE_SUGGESTIONS, '전신', '스트레칭')
  // ⓪d: 주 부위는 세트당 1, 보조 부위는 0.5 — 값은 0.5 단위
  const sets = fc.dictionary(muscles, fc.integer({ min: 0, max: 60 }).map((n) => n / 2))
  it('부위가 하나라도 있으면 비율의 합은 언제나 100 — 0.5 세트가 섞여도', () => {
    fc.assert(fc.property(sets, (record) => {
      const rows = partBalance(record)
      if (rows.length) expect(sum(rows)).toBe(100)
      for (const row of rows) expect(row.percent).toBeGreaterThanOrEqual(0)
    }))
  })
  it('넣는 순서를 바꿔도 같다', () => {
    fc.assert(fc.property(sets, (record) => {
      const reversed = Object.fromEntries(Object.entries(record).reverse())
      expect(partBalance(reversed)).toEqual(partBalance(record))
    }))
  })
  it('빈 주(세트 0)·부위가 없는 이름만 있으면 [] — 카드를 숨긴다', () => {
    expect(partBalance({})).toEqual([])
    expect(partBalance({ 가슴: 0, 전신: 6 })).toEqual([])
  })
  it('이번 주 끝낸 세트(weeklyVolume.sets)에서: Push 날 하나 → 가슴 10·어깨 9·팔 3세트 = 45·41·14%, 많은 순', () => {
    const { sets: done } = weeklyVolume([completedSession({ dayId: 'd1', date: '2026-12-01' })], ROUTINE, '2026-12-01')
    expect(partBalance(done)).toEqual([{ part: 'chest', percent: 45 }, { part: 'shoulders', percent: 41 }, { part: 'arms', percent: 14 }])
  })
  it('보조 부위 0.5세트가 섞인 주 — 랫풀다운 4세트(광배 주·이두 보조) → 등 4 : 팔 2 = 67·33', () => {
    const routine: RoutineTemplate = { ...ROUTINE, days: ROUTINE.days.map((day) => ({ ...day,
      exercises: day.exercises.map((ex) => ex.exerciseId === 'lat-pulldown' ? { ...ex, secondaryMuscles: ['이두'] } : ex) })) }
    const { sets: done } = weeklyVolume([completedSession({ dayId: 'd2', date: '2026-12-02', onlyExercises: ['lat-pulldown'] })], routine, '2026-12-02')
    expect(partBalance(done)).toEqual([{ part: 'back', percent: 67 }, { part: 'arms', percent: 33 }])
  })
  it('0%로 반올림되는 칸은 그리지 않는다 — 큰 주의 보조 0.5세트 하나(코어 0.49%)', () => {
    expect(partBalance({ 가슴: 101.5, 코어: 0.5 })).toEqual([{ part: 'chest', percent: 100 }])
  })
  it('반올림 나머지는 가장 큰 칸이 가진다 — 1:1:1 → 34·33·33', () => {
    expect(partBalance({ 가슴: 1, 광배: 1, 하체: 1 })).toEqual([{ part: 'chest', percent: 34 }, { part: 'back', percent: 33 }, { part: 'legs', percent: 33 }])
  })
})

describe('weekChange — "지난주보다" 칩 (DS7 6절)', () => {
  const more = (diff: string) => `지난주보다 ${diff}번 더`
  it('늘면 초록 ↑', () => {
    expect(weekChange(3, 2, more)).toEqual({ label: '지난주보다 1번 더', tone: 'success', icon: 'up' })
  })
  it('같으면 회색 "지난주와 같아요"', () => {
    expect(weekChange(2, 2, more)).toEqual({ label: '지난주와 같아요', tone: 'neutral' })
  })
  it('줄면 칩 없음', () => {
    expect(weekChange(1, 2, more)).toBeUndefined()
  })
  it('차이는 천 단위 쉼표·소수 한 자리 — 1,250kg', () => {
    expect(weekChange(18_486, 17_236, (diff) => `${diff}kg`)?.label).toBe('1,250kg')
  })
})

describe('setSummary — 날짜별 기록의 세트 요약 (DS7 B14)', () => {
  const set = (weight: number, reps: number) => ({ weight, reps, done: true })
  it('같은 무게는 횟수만 이어 쓴다 — "60kg × 8 · 8 · 7"', () => {
    expect(setSummary([set(60, 8), set(60, 8), set(60, 7)])).toBe('60kg × 8 · 8 · 7')
  })
  it('무게가 바뀌면 " / "로 나눈다', () => {
    expect(setSummary([set(60, 8), set(62.5, 6), set(62.5, 5)])).toBe('60kg × 8 / 62.5kg × 6 · 5')
  })
  it('맨몸(0kg)은 횟수만, 어시스티드는 "보조"', () => {
    expect(setSummary([set(0, 12), set(0, 10)])).toBe('12 · 10회')
    expect(setSummary([set(20, 8)], true)).toBe('보조 20kg × 8')
  })
})

describe('exerciseDays — 날짜별 기록 목록 (DS7 B14)', () => {
  const key = 'incline-chest-press@d1'
  const days = (n: number) => Array.from({ length: n }, (_, i) => completedSession({ dayId: 'd1', date: `2026-11-${String(i + 1).padStart(2, '0')}` }))
  it('줄 수 = 그 종목 exerciseHistory 길이(최근 12), 더 있으면 more', () => {
    for (const n of [0, 1, 12, 13, 25]) {
      const sessions = days(n)
      const { rows, more } = exerciseDays(sessions, key)
      expect(rows.length).toBe(Math.min(n, DAY_PAGE))
      expect(rows.map((row) => row.sessionId)).toEqual(exerciseHistory(sessions, key).slice(0, DAY_PAGE).map((p) => p.sessionId))
      expect(more).toBe(n > DAY_PAGE)
    }
  })
  it('"더 보기"는 12줄씩 늘린다 — limit 24면 25개 중 24줄', () => {
    expect(exerciseDays(days(25), key, { limit: 2 * DAY_PAGE }).rows.length).toBe(24)
  })
  it('통증 점·메모 줄은 그날 기록과 맞다', () => {
    const [plain, hurt] = [completedSession({ dayId: 'd1', date: '2026-12-01' }), completedSession({ dayId: 'd1', date: '2026-12-03' })]
    const noted: Session = { ...hurt, entries: hurt.entries.map((e) => e.recordKey === key ? { ...e, pain: { note: '' }, sensoryNote: ' 어깨 앞이 당김 ' } : e) }
    const { rows } = exerciseDays([plain, noted], key)
    expect(rows.map(({ date, pain, note }) => ({ date, pain, note }))).toEqual([
      { date: '2026-12-03', pain: true, note: '어깨 앞이 당김' },
      { date: '2026-12-01', pain: false, note: undefined },
    ])
    expect(rows[0].summary).toBe('40kg × 6 · 6 · 6 · 6') // 인클라인 4세트 × repMin 6
  })
  it('유산소는 "30분 · 5km", 거리가 없으면 "30분"', () => {
    const base = completedSession({ dayId: 'd3', date: '2026-12-02', onlyExercises: ['crunch'] })
    const cardio = (distanceKm?: number): Session => ({ ...base, entries: [{ ...base.entries[0], recordKey: 'cardio-treadmill@d3', sets: [],
      cardio: { type: '러닝머신', minutes: 30, done: true, ...(distanceKm ? { distanceKm } : {}) } }] })
    expect(exerciseDays([cardio(5)], 'cardio-treadmill@d3').rows[0].summary).toBe('30분 · 5km')
    expect(exerciseDays([cardio()], 'cardio-treadmill@d3').rows[0].summary).toBe('30분')
  })
  it('대체 운동으로 한 날도 그 대체 종목 목록에 있다(기록 키 기준) — 원 종목 목록에는 없다', () => {
    const session = completedSession({ dayId: 'd1', date: '2026-12-01', onlyExercises: ['flat-chest-press'] })
    const swapped: Session = { ...session, entries: session.entries.map((e) => ({ ...e, recordKey: 'dumbbell-press@d1', substituteFor: e.recordKey })) }
    expect(exerciseDays([swapped], 'dumbbell-press@d1').rows.map((row) => row.date)).toEqual(['2026-12-01'])
    expect(exerciseDays([swapped], 'flat-chest-press@d1').rows).toEqual([])
  })
})

describe('analysisExercises — 운동별 고르는 목록 넓히기 (DS7)', () => {
  const push = completedSession({ dayId: 'd1', date: '2026-12-01', onlyExercises: ['incline-chest-press', 'pec-deck-fly'] })
  const legs = completedSession({ dayId: 'd3', date: '2026-12-02', onlyExercises: ['crunch'] })
  const cardio: Session = { ...legs, id: 'cardio', entries: [{ ...legs.entries[0], recordKey: 'cardio-treadmill@d3', sets: [], cardio: { type: '러닝머신', minutes: 30, done: true } }] }
  const list = analysisExercises([push, legs, cardio], ROUTINE, never)
  it('유산소·코어 방식 종목도 고를 수 있다 — 추이 차트는 없이 목록만', () => {
    expect(list).toContainEqual({ recordKey: 'cardio-treadmill@d3', chart: false })
    expect(list).toContainEqual({ recordKey: 'crunch@d3', chart: false })
  })
  it('근력 종목은 추이 차트가 있다(주력·감각 모두 — ⓪c부터 감각 추이도 늘 보인다)', () => {
    expect(list).toContainEqual({ recordKey: 'incline-chest-press@d1', chart: true })
    expect(list).toContainEqual({ recordKey: 'pec-deck-fly@d1', chart: true })
  })
  it('무게를 단 적이 없는 맨몸 종목(모든 세트 0kg)은 차트 없이 목록만 — 최고 세트를 고를 잣대가 0뿐이다', () => {
    const bodyweight = completedSession({ dayId: 'd1', date: '2026-12-03', weight: 0, onlyExercises: ['pushdown'] })
    expect(analysisExercises([bodyweight], ROUTINE, never)).toEqual([{ recordKey: 'pushdown@d1', chart: false }])
    expect(analysisExercises([bodyweight, completedSession({ dayId: 'd1', date: '2026-12-05', onlyExercises: ['pushdown'] })], ROUTINE, never))
      .toEqual([{ recordKey: 'pushdown@d1', chart: true }])
  })
  it('어시스티드(표시 무게가 클수록 쉬운) 종목은 차트 없이 목록만 — 추이가 거꾸로 그려진다(T8)', () => {
    expect(analysisExercises([push], ROUTINE, (k) => k === 'pec-deck-fly@d1')).toContainEqual({ recordKey: 'pec-deck-fly@d1', chart: false })
  })
  it('목록은 루틴 순서', () => {
    expect(list.map((item) => item.recordKey)).toEqual(['incline-chest-press@d1', 'pec-deck-fly@d1', 'crunch@d3', 'cardio-treadmill@d3'])
  })
})

describe('e1rmTrend — 운동별 추이 점은 최대 무게(추정) (DS7, 사람 결정 2026-12-14)', () => {
  const key = 'incline-chest-press@d1'
  const day = (date: string, sets: [number, number][]): Session => {
    const session = completedSession({ dayId: 'd1', date, onlyExercises: ['incline-chest-press'] })
    return { ...session, entries: session.entries.map((e) => ({ ...e, sets: sets.map(([weight, reps]) => ({ weight, reps, done: true })) })) }
  }
  it('점은 ⓪d 최고 세트(e1RM이 가장 큰 실제 세트)와 그 e1RM — derive.e1rm 그대로(새 식 없음)', () => {
    const [point] = e1rmTrend([day('2026-12-01', [[100, 3], [90, 10], [80, 15]])], key)
    expect(point).toMatchObject({ topWeight: 90, maxReps: 10, e1rm: Math.round(e1rm(90, 10) * 10) / 10 })
    expect(bestSetText(point)).toBe('90kg × 10회')
  })
  it('1회 세트는 그 무게가 곧 최대 무게(추정)', () => {
    expect(e1rmTrend([day('2026-12-01', [[120, 1], [100, 3]])], key)[0]).toMatchObject({ topWeight: 120, maxReps: 1, e1rm: 120 })
  })
  it('13회 이상만 한 날은 점을 뺀다 — 12회 세트가 하나라도 있으면 그 세트로 남는다', () => {
    const sessions = [day('2026-12-01', [[40, 15], [40, 13]]), day('2026-12-03', [[40, 15], [42.5, 12]]), day('2026-12-05', [[45, 8]])]
    expect(e1rmTrend(sessions, key).map(({ date, maxReps }) => ({ date, maxReps }))).toEqual([{ date: '2026-12-03', maxReps: 12 }, { date: '2026-12-05', maxReps: 8 }])
  })
  it('0kg(맨몸)만 한 날은 점을 뺀다 — 띠를 찬 날과 섞여도 "띠 무게만큼 늘었어요"가 되지 않는다', () => {
    const sessions = [day('2026-12-01', [[0, 10]]), day('2026-12-08', [[20, 8]])]
    expect(e1rmTrend(sessions, key).map(({ date }) => date)).toEqual(['2026-12-08'])
    expect(trendTitle('딥스', e1rmTrend(sessions, key))).toBe('딥스 20kg × 8회')
  })
})

describe('exerciseTrend — e1RM 점이 없으면 예전 가장 잘한 세트 무게 선 (DS7, 사람 결정 2026-12-14)', () => {
  const key = 'lateral-raise@d1'
  const day = (date: string, sets: [number, number][]): Session => {
    const session = completedSession({ dayId: 'd1', date, onlyExercises: ['lateral-raise'] })
    return { ...session, entries: session.entries.map((e) => ({ ...e, sets: sets.map(([weight, reps]) => ({ weight, reps, done: true })) })) }
  }
  it('e1RM 점이 하나라도 있으면 최대 무게(추정)만 — 13회 이상만 한 날은 그 선에 없다', () => {
    const trend = exerciseTrend([day('2026-12-01', [[7, 15]]), day('2026-12-03', [[8, 12]])], key)
    expect(trend.kind).toBe('e1rm')
    expect(trend.points.map(({ date }) => date)).toEqual(['2026-12-03'])
  })
  it('하나도 없으면(늘 13회 이상만 한 무게 운동) 무게 선 — 점은 strengthTrend 그대로(topWeight·그날 세트)', () => {
    const sessions = [day('2026-12-01', [[10, 15], [12, 13]]), day('2026-12-03', [[12, 15]])]
    const trend = exerciseTrend(sessions, key)
    expect(trend.kind).toBe('weight')
    expect(trend.points).toEqual(strengthTrend(sessions, key))
    expect(trend.points.map(bestSetText)).toEqual(['12kg × 13회', '12kg × 15회'])
  })
  it('무게 선에서도 0kg 날은 뺀다 — 맨몸만 했으면 점이 없어 차트 없이 목록만', () => {
    expect(exerciseTrend([day('2026-12-01', [[0, 20]]), day('2026-12-03', [[5, 15]])], key).points.map(({ date }) => date)).toEqual(['2026-12-03'])
    expect(analysisExercises([day('2026-12-01', [[0, 20]])], ROUTINE, never)).toEqual([{ recordKey: key, chart: false }])
  })
  it('13회 이상만 한 무게 운동도 차트가 있다(예전처럼)', () => {
    expect(analysisExercises([day('2026-12-01', [[7, 15]])], ROUTINE, never)).toEqual([{ recordKey: key, chart: true }])
  })
})

describe('trendTitle — 운동별 추이 카드 제목은 결론 문장 (DS7 6절, 사람 결정 2026-12-14)', () => {
  const p = (topWeight: number, maxReps: number) => ({ topWeight, maxReps, e1rm: Math.round(e1rm(topWeight, maxReps) * 10) / 10 })
  it('최대 무게(추정)가 늘면 "벤치프레스 최대 무게(추정)가 nkg 늘었어요" — 무게를 내리고 횟수를 늘린 날도(100 × 3 → 90 × 10)', () => {
    expect(trendTitle('벤치프레스', [p(100, 3), p(90, 10)])).toBe('벤치프레스 최대 무게(추정)가 10kg 늘었어요')
    expect(trendTitle('벤치프레스', [p(60, 8), p(55, 10), p(62.5, 8)])).toBe('벤치프레스 최대 무게(추정)가 3.2kg 늘었어요') // 76 → 79.2
  })
  it('같거나 줄면 판단 없이 마지막 점 설명 — 무게만 오르고 e1RM은 준 날(60 × 12 → 62.5 × 3)도', () => {
    expect(trendTitle('벤치프레스', [p(60, 12), p(62.5, 3)])).toBe('벤치프레스 62.5kg × 3회')
    expect(trendTitle('벤치프레스', [p(60, 8), p(60, 8)])).toBe('벤치프레스 60kg × 8회')
    expect(trendTitle('벤치프레스', [p(60, 8)])).toBe('벤치프레스 60kg × 8회')
  })
  it('무게 선: 무게가 늘면 "…가장 잘한 세트 무게가 nkg 늘었어요", 아니면 마지막 점 설명 "12kg × 15회"', () => {
    expect(trendTitle('사이드 레이즈', [p(10, 15), p(12, 13)], 'weight')).toBe('사이드 레이즈 가장 잘한 세트 무게가 2kg 늘었어요')
    expect(trendTitle('사이드 레이즈', [p(12, 13), p(12, 15)], 'weight')).toBe('사이드 레이즈 12kg × 15회')
    expect(trendTitle('사이드 레이즈', [p(12, 15), p(10, 20)], 'weight')).toBe('사이드 레이즈 10kg × 20회')
  })
  it('늘어난 값은 소수 잡음 없이 — 72 → 76.7은 4.7kg', () => {
    expect(trendTitle('x', [{ topWeight: 0, maxReps: 0, e1rm: 72 }, { topWeight: 0, maxReps: 0, e1rm: 76.7 }])).toBe('x 최대 무게(추정)가 4.7kg 늘었어요')
  })
  it('"늘었어요"는 언제나 최대 무게(추정)가 는 때만', () => {
    const point = fc.record({ w: fc.integer({ min: 0, max: 80 }).map((n) => n * 2.5), r: fc.integer({ min: 1, max: 12 }) }).map(({ w, r }) => p(w, r))
    fc.assert(fc.property(fc.array(point, { minLength: 1, maxLength: 12 }), (points) => {
      expect(trendTitle('x', points).endsWith('늘었어요')).toBe(points[points.length - 1].e1rm > points[0].e1rm)
    }))
  })
})

// 화면 배치는 RTL이 없어 소스로 잠근다(app-scans와 같은 방식). 동시에 도는 다른 화면 PR과 app-scans가 겹치지 않게 여기 둔다
describe('분석 화면 소스 (DS7)', () => {
  const read = (file: string) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
  const screen = read('src/app/(tabs)/analysis.tsx')
  const charts = read('src/records/Charts.tsx')
  it('한 주 요약: 기간·지표 Segmented 두 줄이 없고, 기간은 카드 아래 small 칩 세 개(4주·8주·12주)', () => {
    expect(screen).not.toMatch(/label="(주간 운동 기간|주간 지표|분석 지표)"/)
    expect(screen).toContain('const PERIODS = [4, 8, 12]')
    expect(screen).toMatch(/PERIODS\.map\(\(count, index\) => <Button key=\{count\} size="small" title=\{`\$\{count\}주`\}/)
  })
  it('주 목표는 오늘 탭 이번 주 카드와 같은 값(weeklySessions ?? Day 수) — 디로드 판정 값이 아니다', () => {
    expect(screen).toContain('const target = routine.weeklySessions ?? routine.days.length')
    expect(screen).not.toMatch(/deloadMinSessionsPerWeek/)
    expect(read('src/home/homeModel.ts')).toContain('target: routine.weeklySessions ?? routine.days.length')
  })
  it('제목은 결론 문장 "n번 운동했어요" + 지난주 칩, 목표선은 운동 횟수 막대에만', () => {
    expect(screen).toMatch(/\{now\.count\}번 운동했어요<\/Text>\s*\{countChange && <Badge \{\.\.\.countChange\} \/>\}/)
    expect(screen).toContain('rows={weekly.map((row) => ({ label: row.label, value: row.count }))} unit="번" target={target}')
  })
  it('끝낸 세트·들어 올린 무게는 차트 없이 StatTile 둘(숫자 + 변화 칩, 폭 1 : 1.35), 무게 타일 안 volumeAnalogy 문장(#145)', () => {
    expect(screen).toMatch(/<StatTile label="끝낸 세트" value=\{now\.sets\.toLocaleString\(\)\} change=\{weekChange\(/)
    expect(screen).toMatch(/<StatTile grow=\{1\.35\} label="들어 올린 무게" value=\{volume\.toLocaleString\(\)\} unit="kg" change=\{weekChange\(/)
    expect(screen).toContain('const analogy = volumeAnalogy(volume)')
    // #145: 비유는 무게 타일 안(note), 설명 ⓘ는 무게 타일 라벨 끝 — 제목 옆 ⓘ가 없다
    expect(screen).toContain("note={analogy} info={{ title: '들어 올린 무게가 뭔가요?', onPress: () => setHelp('week') }} />")
    expect(screen).not.toMatch(/<IconButton title="들어 올린 무게가 뭔가요\?"/)
  })
  it('부위 균형은 이번 주 끝낸 세트(weeklyVolume(...).sets)에서 — 루틴의 계획 muscleSets가 아니다', () => {
    expect(screen).toContain('const week = weeklyVolume(sessions, routine, today)')
    expect(screen).not.toMatch(/muscleSets/)
    expect(screen).toContain('const parts = partBalance(week.sets)')
    expect(screen).toContain('{parts.length > 0 ? <Section><Panel>')
    // #145: 부위 칩은 점 없이 이름 + %(시안)
    expect(screen).toMatch(/<Badge key=\{part\} tone=\{\{ chartPart: part \}\} label=\{`\$\{PART_LABEL\[part\]\} \$\{percent\}%`\} \/>/)
  })
  it('운동별: 고르는 목록은 analysisExercises(allRecordKeys), 추이는 근력 종목에만 선 하나(최대 무게(추정) — e1RM 점이 없으면 가장 잘한 세트 무게, 점 설명은 그 세트), ⓘ 시트', () => {
    expect(screen).toContain('const exercises = analysisExercises(sessions, routine, isInverse)')
    expect(screen).toContain('const trend = picked?.chart ? exerciseTrend(sessions, picked.recordKey) : undefined')
    expect(screen).toContain('date: point.date, value: byWeight ? point.topWeight : point.e1rm, detail: bestSetText(point),')
    expect(screen).toContain("lines={['12회 넘게 한 세트만 있어 무게로 보여 줘요.']}")
    expect(screen).not.toMatch(/point\[metric\.key\]|METRICS/)
    // DS9: 한 번에 들 수 있는 무게 문장은 결정 3 그대로(src/help/helpTopics.ts) — 시트가 거기서 글을 가져온다(칩 공식은 HELP_TOPICS.e1rm.chips)
    expect(screen).toContain("chips={[...(HELP_TOPICS.e1rm.chips ?? []), '들어 올린 무게 = 세트 × 횟수 × 무게']}")
    expect(screen).toContain('가장 잘한 세트가 ${bestSetText(latest)}')
  })
  it('날짜별 기록: 그 종목 exerciseDays를 12줄씩, 줄을 누르면 그날 기록 상세(기록 탭과 같은 운동 화면 id)', () => {
    expect(screen).toContain('exerciseDays(sessions, picked.recordKey, { inverse: isInverse(picked.recordKey), limit: DAY_PAGE * dayPages })')
    // #162: 날짜별 기록은 시트 — 운동 화면(스택)을 열기 전에 시트를 닫는다
    expect(screen).toContain("open={(id) => { setSheet(null); router.push({ pathname: '/workout', params: { id } }) }}")
    expect(screen).toContain('<Section title="날짜별 기록">')
  })
  it('R17: 분석 화면은 새 세션 조회를 하지 않는다 — useRecords의 tables만 읽는다', () => {
    expect(screen).not.toMatch(/from '\.\.\/\.\.\/(db|platform)\//)
    expect(read('src/records/analysisModel.ts')).not.toMatch(/from '\.\.\/(db|platform)\//)
  })
  it('WeekBars: 이번 주만 accent.fill, 지난 주와 0인 주는 chart.past(0인 주는 낮은 막대 6 — #145 시안), 값은 막대 위 숫자, 목표 칩 — 세로축 눈금이 없다', () => {
    expect(charts).toContain('backgroundColor: index === now && value > 0 ? t.colors.accent.fill : t.colors.chart.past')
    expect(charts).toContain('const barHeight = (value: number) => Math.max(t.space[1.5], value / max * barMax)')
    expect(charts).toMatch(/\{value > 0 && <Text [^>]*>\{showValue\(value\)\}<\/Text>\}/)
    expect(charts).toContain('목표 {target}{unit}</Text>')
    expect(charts).not.toMatch(/PlotGrid|ticks|showTick/)
  })
  it('TrendChart: 값 글자 자리는 placeTrendLabels가 정한다(처음·가장 높은·마지막, 겹치면 비킴)', () => {
    expect(charts).toContain('placeTrendLabels(nodes, texts, width, plotHeight)')
  })
  it('그래프 폭: onLayout만 믿지 않고 그릴 때마다 measure로 다시 잰다(기기: 첫 진입에 선이 안 그려짐)', () => {
    expect(charts).toMatch(/function usePlotWidth\(\)[\s\S]*useLayoutEffect\(\(\) => \{\s*ref\.current\?\.measure\(/)
    // 점·선 자리를 px로 계산하는 그래프는 모두 이 훅으로 폭을 얻는다
    expect(charts.match(/usePlotWidth\(\)/g)).toHaveLength(4)
    expect(charts).not.toMatch(/onLayout=\{\(event\) => set(Width|PlotWidth)\(/)
  })
  it('시트: 시트 제목 바로 아래 Section 제목이 같은 말이 아니다(몸무게 시트 "몸무게" 두 번)', () => {
    expect(read('src/records/BodyWeight.tsx')).not.toMatch(/<Section title="몸무게"/)
    // 시트 제목(글자 그대로)과 그 바로 안 첫 Section 제목 짝
    const pairs = (src: string) => [...src.matchAll(/<PageSheet\b[^\n]*?title="([^"]+)"[^\n]*?\}>\s*(?:<Section title="([^"]+)")?/g)].map(([, sheet, section]) => [sheet, section])
    expect(pairs('<PageSheet title="한 주 요약" close={() => setSheet(null)}>\n      <Section title="한 주 요약">')).toEqual([['한 주 요약', '한 주 요약']])
    const files = ['src/app/(tabs)/analysis.tsx', 'src/app/(tabs)/settings.tsx', 'src/app/(tabs)/diet.tsx', 'src/app/workout.tsx', 'src/diet/FoodLog.tsx', 'src/session/ExerciseSheet.tsx', 'src/home/WorkoutDayPicker.tsx']
    const found = files.flatMap((file) => pairs(read(file)).map(([sheet, section]) => ({ file, sheet, section })))
    expect(found.length).toBeGreaterThan(5)
    expect(found.filter(({ sheet, section }) => sheet === section)).toEqual([])
  })
  it('발자취: 연속 주 칩에 작은 불꽃', () => {
    expect(read('src/records/Footprint.tsx')).toContain('<Badge label={`${streak}주 연속`} tone="streak" icon="flame" />')
  })
})

// #145 시안 맞추기 — 분석 한 주 요약(사람 판단: 의도적 변경까지 시안대로)
describe('#145 분석 한 주 요약 시안', () => {
  const read = (file: string) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
  const screen = read('src/app/(tabs)/analysis.tsx')
  const charts = read('src/records/Charts.tsx')
  it('목표 점선은 짧은 선 조각(DashedLine) — iOS가 실선으로 그리는 한쪽 테두리 dashed를 쓰지 않는다', () => {
    expect(charts).not.toMatch(/borderStyle: 'dashed'/)
    expect(charts).toContain('{target !== undefined && <DashedLine bottom={line} />}')
    expect(charts).toContain('{Array.from({ length: DASHES }, (_, i) => <View key={i} style={{ width: t.space[1.5], height: t.space[0.5]')
    expect(charts).toMatch(/const DASHES = 48\b/)
  })
  it('"목표 n번" 칩은 점선 바로 위 왼쪽, 흰 면 + 얇은 테두리, goal이면 누름 44 버튼(볼 루틴 고르기)', () => {
    expect(charts).toContain("style={{ position: 'absolute', left: 0, bottom: chipBottom }}")
    expect(charts).toContain('const chipBottom = goalChipBottom({ line, gap, label: t.space[6], columns: rows.slice(0, covered)')
    expect(charts).toContain('backgroundColor: t.colors.bgCard, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: t.colors.border')
    expect(charts).toContain('hitSlop={(MIN_TOUCH - t.space[6]) / 2}')
    expect(screen).toContain("goal={{ label: `목표 주 ${target}번, ${routine.name}, 볼 루틴 바꾸기`, onPress: () => setChoosing('routine') }} />")
  })
  it('"볼 루틴" 줄은 근력 향상도 카드에 — 한 주 요약 시트는 목표 칩이 같은 루틴 선택 시트를 연다(#162: 시트 안에서 그린다)', () => {
    expect(screen).toContain('<Section title="근력 향상도">\n      <ListRow title="볼 루틴" icon="routine"')
    expect(screen).toContain('{sheet !== \'week\' && overlays}')
    expect(screen).toMatch(/<\/Panel><\/Collapsible><\/Section>\}\n\s+\{overlays\}\n\s+<\/PageSheet>\}/)
  })
  it('기간 칩은 고른 것만 chosen(검정 면 + 흰 글자, 다크는 흰 면)', () => {
    expect(screen).toContain("variant={index === period ? 'chosen' : 'secondary'} selected={index === period}")
  })
})

// #145 리뷰 Important: 점선 바로 위 목표 칩이 앞 칸의 막대 위 숫자를 가렸다(첫 주 횟수 = 목표일 때)
describe('#145 목표 칩 높이 goalChipBottom·coveredColumns', () => {
  const base = { line: 100, gap: 6, label: 24 }
  it('덮는 칸이 없거나 숫자가 없는 칸(0)뿐이면 점선 바로 위(line + gap)', () => {
    expect(goalChipBottom({ ...base, columns: [] })).toBe(106)
    expect(goalChipBottom({ ...base, columns: [{ height: 6, value: 0 }] })).toBe(106)
  })
  it('첫 주 횟수 = 목표(막대 끝 = 점선)면 그 숫자 위로 올린다 — 칩이 숫자를 가리지 않는다', () => {
    expect(goalChipBottom({ ...base, columns: [{ height: 100, value: 3 }, { height: 50, value: 1 }] })).toBe(130)
  })
  it('칩 아래 끝은 덮는 칸의 숫자 줄 위보다 늘 높다(속성)', () => {
    fc.assert(fc.property(fc.array(fc.record({ height: fc.integer({ min: 6, max: 111 }), value: fc.integer({ min: 0, max: 7 }) }), { maxLength: 4 }), fc.integer({ min: 0, max: 111 }), (columns, line) => {
      const bottom = goalChipBottom({ ...base, line, columns })
      expect(bottom).toBeGreaterThanOrEqual(line + base.gap)
      for (const column of columns) if (column.value > 0) expect(bottom).toBeGreaterThanOrEqual(column.height + base.label)
    }))
  })
  it('칩이 덮는 앞 칸 수: 칩 폭 ÷ (칸 + 사이), 재기 전(0)은 0', () => {
    expect(coveredColumns(0, 30, 6)).toBe(0)
    expect(coveredColumns(70, 0, 6)).toBe(0)
    expect(coveredColumns(70, 36, 6)).toBe(2)
    expect(coveredColumns(30, 36, 6)).toBe(1)
  })
})

// #145 리뷰 Important(REVIEW 1.3): 한 주 요약 숫자는 고른 루틴만 센다 — 보는 기간에 다른 루틴 운동이 있을 때만 머리에 루틴 이름
describe('#145 한 주 요약 머리 루틴 이름 otherRoutineInPeriod', () => {
  it('보는 기간 안에 고른 루틴이 아닌 끝낸 운동이 있으면 true, 기간 밖·진행 중·같은 루틴뿐이면 false', () => {
    const mine = completedSession({ dayId: 'd1', date: '2026-12-08' })
    const other = { ...completedSession({ dayId: 'd1', date: '2026-12-09' }), id: 'o1', routineId: 'other' }
    expect(otherRoutineInPeriod([mine], mine.routineId, '2026-11-16')).toBe(false)
    expect(otherRoutineInPeriod([mine, other], mine.routineId, '2026-11-16')).toBe(true)
    expect(otherRoutineInPeriod([mine, other], mine.routineId, '2026-12-14')).toBe(false)
    expect(otherRoutineInPeriod([mine, { ...other, endedAt: undefined }], mine.routineId, '2026-11-16')).toBe(false)
  })
  it('화면은 이 값으로 "이번 주 · 루틴 이름"(한 줄 말줄임) 또는 "이번 주"', () => {
    const screen = readFileSync('src/app/(tabs)/analysis.tsx', 'utf8')
    expect(screen).toContain("numberOfLines={1}>{otherRoutineInPeriod(tables.sessions, routine.id, weekly[0].weekStart) ? `이번 주 · ${routine.name}` : '이번 주'}</Text>")
  })
})

describe('분석 "부위별 세트와 목표" 세트 수 — 보조 부위 0.5세트(⓪d)는 소수 한 자리 그대로 (#141 MM1: 오늘 탭에서 옮김)', () => {
  it('정수면 정수, 아니면 소수 한 자리("4.5/10세트") — 반올림하지 않는다', () => {
    expect([setCountText(4), setCountText(4.5), setCountText(0.5), setCountText(10), setCountText(0)]).toEqual(['4', '4.5', '0.5', '10', '0'])
  })
  it('0.5 단위 값은 글자를 다시 숫자로 읽으면 같은 값이다', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 400 }), (halves) => {
      expect(Number(setCountText(halves / 2))).toBe(halves / 2)
    }))
  })
  it('보조 부위가 든 주의 목록 값이 실제로 소수로 나온다 — 랫풀다운 4 + 컬 3세트 × 보조 0.5 = 광배 5.5', () => {
    const routine = { ...ROUTINE, days: ROUTINE.days.map((d) => ({ ...d, exercises: d.exercises.map((e) => e.exerciseId === 'curl' ? { ...e, secondaryMuscles: ['광배'] } : e) })) }
    const bars = muscleBars([completedSession({ dayId: 'd2', date: '2026-11-25', onlyExercises: ['lat-pulldown', 'curl'] })], routine, '2026-11-25').bars
    expect(setCountText(bars.find((b) => b.muscle === '광배')!.performed)).toBe('5.5')
  })
})

describe('#141 MM1 분석 — 근력 0인 주의 부위 균형 카드와 "부위별 세트와 목표" 목록', () => {
  const screen = readFileSync('src/app/(tabs)/analysis.tsx', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
  it('끝낸 세트가 0인 주엔 카드를 남긴다: 제목 "이번 주엔 근력 운동이 없어요" + 회색 막대(보이스오버에서 빠짐), 칩 없음. 세트가 있는데 부위가 비는 주(전신·루틴 밖 추가 종목만)는 카드가 없다', () => {
    // 빈 주는 "끝낸 세트" 타일과 같은 값(now.sets)으로 가른다 — 루틴에 맞춘 부위 세트(weeklyVolume)의 합으로 가르면 추가 종목만 한 주에 타일과 어긋난다(리뷰 반영)
    expect(screen).toContain("</Panel></Section> : now.sets === 0 && <Section><Panel>")
    expect(screen).not.toContain('strengthSets')
    expect(screen).toContain('<Text variant="title3" accessibilityRole="header">이번 주엔 근력 운동이 없어요</Text>')
    expect(screen).toContain('<View accessible={false} importantForAccessibility="no-hide-descendants" style={{ height: t.space[3], borderRadius: t.radius.pill, backgroundColor: t.colors.bgSurface }} />')
  })
  it('목록은 볼 루틴의 sessions로 muscleBars(sessions, routine, today) — 새 전체 조회 없음(R17), 루틴에 목표 부위가 있을 때만, 접힌 Collapsible', () => {
    expect(screen).toContain('const bars = muscleBars(sessions, routine, today).bars')
    expect(screen).toContain('{bars.length > 0 && <Section><Collapsible title="부위별 세트와 목표"><Panel style={{ padding: 0, gap: 0 }}>')
    expect(screen).toContain('description={`이번 주 ${exposures}회`}')
    expect(screen).not.toContain('루틴에 등록된 목표 부위가 없습니다.')
  })
  it('목록의 세트 수는 setCountText(소수 한 자리)로만 쓴다', () => {
    expect(screen).toContain('value={`${setCountText(performed)}/${target}세트`}')
    expect(screen).not.toMatch(/\$\{performed\}/)
  })
})

// #162 분석 애슬로직 틀: 식단 절 영양 섭취량 막대 · 습관 절 식단 발자취
describe('#162 분석 식단 — weekKcal·dietFootprint', () => {
  const entry = { id: 'a', time: '12:00', name: '김밥', qty: '1줄', count: 2, kcal: 300 }
  const logged = (date: string, log: FoodLogEntry[] = [entry]) => ({ ...emptyDietDay(date, 'personal', true), log })
  it('weekKcal: 이번 주 월~일 7칸, 기록한 날은 개수를 곱한 열량, 열량을 모르는 날은 null(0이 아니다), 오늘 표시', () => {
    const week = weekKcal([logged('2026-12-15'), logged('2026-12-14', [{ id: 'b', time: '08:00', name: '물', qty: '1잔', count: 1 }]), logged('2026-12-08')], [], '2026-12-16')
    expect(week.map((d) => d.date)).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'])
    expect(week.map((d) => d.kcal)).toEqual([null, 600, null, null, null, null, null])
    expect(week.filter((d) => d.isToday).map((d) => d.date)).toEqual(['2026-12-16'])
  })
  it('dietFootprint: 식단을 기록한 날만 1, 빈 날(기록 없는 DietDay)은 0, 마지막 열이 이번 주', () => {
    const grid = dietFootprint([logged('2026-12-15'), emptyDietDay('2026-12-14', 'personal', true), logged('2026-12-07')], [], '2026-12-16', 2)
    expect(grid).toHaveLength(2)
    expect(grid[1].map((d) => d.count)).toEqual([0, 1, 0, 0, 0, 0, 0])
    expect(grid[0][0]).toEqual({ date: '2026-12-07', count: 1, future: false })
    expect(grid[1][2].future).toBe(false)
    expect(grid[1][3].future).toBe(true)
  })
})

describe('#162 분석 화면 소스 — 애슬로직 틀(운동 → 식단 → 습관)', () => {
  const screen = readFileSync('src/app/(tabs)/analysis.tsx', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
  const at = (text: string) => {
    const index = screen.indexOf(text)
    expect(index, text).toBeGreaterThan(-1)
    return index
  }
  it('절 순서: 운동(근육 지도 → 2열 운동 횟수·들어 올린 무게 → 근력 향상도) → 식단(영양 섭취량·몸무게 흐름) → 습관(운동·식단 발자취 → 메달)', () => {
    const order = ['<GroupTitle>운동</GroupTitle>', '<GroupTitle>식단</GroupTitle>', 'title="영양 섭취량"', 'title="몸무게 흐름"', '<GroupTitle>습관</GroupTitle>',
      'title="운동 발자취"', 'title="식단 발자취"', '<ListRow title="메달"']
    const indexes = order.map(at)
    expect(indexes).toEqual([...indexes].sort((a, b) => a - b))
    const workout = ['<MuscleMap ', 'title="운동 횟수"', 'title="들어 올린 무게"', '<Section title="근력 향상도">'].map(at)
    expect(workout).toEqual([...workout].sort((a, b) => a - b))
  })
  it('옛 보기 Segmented가 없고, 옛 기능은 카드를 누르면 여는 시트에 있다(한 주 요약·날짜별 기록·몸무게·메달)', () => {
    expect(screen).not.toContain('<Segmented')
    expect(screen).toContain("onPress={() => setSheet('week')}")
    expect(screen).toContain("<ListRow title=\"날짜별 기록\" onPress={() => setSheet('days')} />")
    expect(screen).toContain('<PageSheet title="몸무게" close={() => setSheet(null)}><BodyWeight settings={tables.settings} /></PageSheet>')
    expect(screen).toContain('<PageSheet title="메달" close={() => setSheet(null)}><Achievements tables={tables} /></PageSheet>')
  })
  it('운동 횟수 카드는 오늘 › 이번 주 타일과 같은 값(strengthCountThisWeek / 지금 루틴 목표) — 볼 루틴 이름을 붙이지 않는다(사람 결정 2026-12-16)', () => {
    expect(screen).toContain('const strengthCount = strengthCountThisWeek(tables.sessions, today)')
    expect(screen).toContain('const weekTarget = active.weeklySessions ?? active.days.length')
    expect(screen).toContain('<Tile icon="calendar" title="운동 횟수" value={`${strengthCount} / ${weekTarget}번`}')
    expect(screen).toContain('label={`이번 주 운동 ${strengthCount}번, 목표 ${weekTarget}번, 한 주 요약 열기`}')
    expect(readFileSync('src/home/homeModel.ts', 'utf8')).toContain('strengthCount: strengthCountThisWeek(sessions, today)')
  })
  it('2열 카드는 애슬로직 높이(size.analysisTile 245), 영양 섭취량은 식단 탭으로', () => {
    expect(screen).toContain('minHeight: t.size.analysisTile')
    expect(readFileSync('src/ui/tokens.ts', 'utf8')).toContain('analysisTile: 245')
    expect(screen).toContain("onPress={() => router.navigate('/diet')}")
  })
})

describe('#162 weightChange — 오늘 › 몸무게 타일과 분석 › 몸무게 흐름이 같이 쓰는 변화 글자', () => {
  it('기록 없음 null, 하나면 날짜, 같으면 "지난번과 같아요"(보이스오버도 말한다), 다르면 0.1 kg 반올림 부호', () => {
    expect(weightChange([])).toBeNull()
    expect(weightChange([{ date: '2026-12-15', kg: 72 }])).toMatchObject({ text: '12월 15일 기록', spoken: '' })
    expect(weightChange([{ date: '2026-12-14', kg: 72 }, { date: '2026-12-15', kg: 72 }])).toMatchObject({ text: '지난번과 같아요', spoken: ', 지난번과 같아요' })
    expect(weightChange([{ date: '2026-12-14', kg: 72 }, { date: '2026-12-15', kg: 72.34 }])).toMatchObject({ text: '지난번보다 +0.3 kg', spoken: ', 지난번보다 +0.3 킬로그램' })
    expect(weightChange([{ date: '2026-12-14', kg: 72 }, { date: '2026-12-15', kg: 71.5 }])?.text).toBe('지난번보다 -0.5 kg')
  })
  it('short(식단 최근 몸무게 줄 값 칸): 부호 붙은 변화만 — 하나면 빈 글, 같으면 0 kg', () => {
    expect(weightChange([{ date: '2026-12-15', kg: 72 }])?.short).toBe('')
    expect(weightChange([{ date: '2026-12-14', kg: 72 }, { date: '2026-12-15', kg: 72 }])?.short).toBe('0 kg')
    expect(weightChange([{ date: '2026-12-14', kg: 72 }, { date: '2026-12-15', kg: 72.34 }])?.short).toBe('+0.3 kg')
    expect(weightChange([{ date: '2026-12-14', kg: 72 }, { date: '2026-12-15', kg: 71.5 }])?.short).toBe('-0.5 kg')
  })
})

describe('placeTrendLabels — 추이 선 값 글자 자리', () => {
  // 그래프 실제 크기: 폭 366, 높이 135, 점 12개면 약 32pt 간격
  const W = 366, H = 135
  const at = (ys: number[], xs = ys.map((_, i) => 6 + i * (W - 12) / Math.max(1, ys.length - 1))) => xs.map((x, i) => ({ x, y: ys[i] }))
  const boxes = (nodes: { x: number; y: number }[], texts: string[]) => placeTrendLabels(nodes, texts, W, H).map((label) =>
    ({ ...label, left: label.center - label.width / 2, right: label.center + label.width / 2, bottom: label.top + TREND_LABEL.height }))
  type Box = ReturnType<typeof boxes>[number]
  const overlap = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  const noOverlap = (list: Box[]) => list.every((a, i) => list.slice(i + 1).every((b) => !overlap(a, b)))
  const flat = (n: number, y = 100) => Array.from({ length: n }, () => y)

  it('가장 높은 값이 마지막 값과 같고 나란하면 한 번만(사람 기기: 인클라인 프레스 41이 두 번)', () => {
    const ys = [...flat(10), 40, 40]
    const texts = [...ys.map(() => '40').slice(0, 10), '41', '41']
    expect(boxes(at(ys), texts).map((b) => b.index).sort((a, b) => a - b)).toEqual([0, 11])
  })
  it('값이 다른 글자가 가까운 점에 붙으면(42·41) 둘 다 보이고 겹치지 않는다', () => {
    const ys = [...flat(10), 40, 50]
    const texts = [...ys.map(() => '30').slice(0, 10), '42', '41']
    const list = boxes(at(ys), texts)
    expect(list.map((b) => b.index).sort((a, b) => a - b)).toEqual([0, 10, 11])
    expect(noOverlap(list)).toBe(true)
  })
  it('가장 높은 점이 마지막 점 바로 옆·조금 위면(102.5·101.5) 마지막을 아래로 내려 가장 높은 값도 보인다', () => {
    const ys = [...flat(10), 40, 53]
    const list = boxes(at(ys), [...ys.map(() => '90').slice(0, 10), '102.5', '101.5'])
    expect(list.map((b) => b.index)).toContain(10)
    expect(noOverlap(list)).toBe(true)
  })
  it('가장 높은 점이 마지막 점 바로 옆이면 높은 점 글자는 위, 마지막 글자는 아래(기기: 몸무게 75.5·75.4)', () => {
    // 3점 8일: 12/09 75.0, 12/16 75.5, 12/17 75.4
    const nodes = [{ x: 6, y: 100 }, { x: 316, y: 37 }, { x: 360, y: 42 }]
    const list = boxes(nodes, ['75', '75.5', '75.4'])
    expect(list.find((b) => b.index === 1)!.top).toBeLessThan(37)
    expect(list.find((b) => b.index === 2)!.top).toBeGreaterThan(42)
    expect(noOverlap(list)).toBe(true)
  })
  it('보이는 값이 같으면(40.83과 40.8 → 둘 다 "40.8") 멀리 있어도 가장 높은 글자는 마지막 하나로', () => {
    const ys = [100, 40, 60, 41]
    const list = boxes(at(ys), ['30', '40.8', '35', '40.8'])
    expect(list.map((b) => b.index).sort((a, b) => a - b)).toEqual([0, 3])
  })
  it('같은 날 점 두 개(같은 x)여도 둘 다 보이고 겹치지 않는다', () => {
    const nodes = [{ x: 6, y: 100 }, { x: 360, y: 40 }, { x: 360, y: 46 }]
    const list = boxes(nodes, ['70', '75.5', '75.4'])
    expect(list.map((b) => b.index).sort((a, b) => a - b)).toEqual([0, 1, 2])
    expect(noOverlap(list)).toBe(true)
  })
  it('처음 값이 마지막 값과 같아도 멀리 있으면 처음 글자도 보인다', () => {
    const ys = [60, 100, 30, 60]
    const list = boxes(at(ys), ['41', '35', '45', '41'])
    expect(list.map((b) => b.index).sort((a, b) => a - b)).toEqual([0, 2, 3])
  })
  it('어떤 점이든 글자끼리 겹치지 않고, 그래프 안에 있고, 마지막 값은 늘 보인다', () => {
    const point = fc.record({ x: fc.integer({ min: 6, max: W - 6 }), y: fc.integer({ min: 24, max: 129 }), text: fc.constantFrom('7', '41', '75.5', '120.5', '1,234') })
    fc.assert(fc.property(fc.array(point, { minLength: 1, maxLength: 12 }), (points) => {
      const sorted = [...points].sort((a, b) => a.x - b.x)
      const list = boxes(sorted, sorted.map((p) => p.text))
      expect(noOverlap(list)).toBe(true)
      expect(list.every((b) => b.top >= 0 && b.bottom <= H && b.left >= 0 && b.right <= W)).toBe(true)
      expect(list.map((b) => b.index)).toContain(sorted.length - 1)
    }))
  })
  it('TrendChart와 같은 높이 계산이면 가장 높은 값의 글자는 늘 보인다', () => {
    // Charts.tsx TrendChart: 위 24, 안쪽 높이 135-24-6, 위아래 여백 max(폭×0.16, 1)
    fc.assert(fc.property(fc.array(fc.integer({ min: 300, max: 1200 }), { minLength: 2, maxLength: 12 }), fc.array(fc.integer({ min: 0, max: 120 }), { minLength: 12, maxLength: 12 }), (tenths, days) => {
      const values = tenths.map((v) => v / 10)
      const low = Math.min(...values), high = Math.max(...values)
      const pad = Math.max((high - low) * 0.16, 1)
      const minimum = Math.max(0, low - pad), maximum = high + pad
      const xs = [...days.slice(0, values.length)].sort((a, b) => a - b)
      const span = xs[xs.length - 1] - xs[0]
      const nodes = values.map((v, i) => ({ x: 6 + (span > 0 ? (xs[i] - xs[0]) / span : i / (values.length - 1)) * (W - 12), y: 24 + (maximum - v) / (maximum - minimum) * (H - 30) }))
      const texts = values.map(String)
      const list = boxes(nodes, texts)
      expect(noOverlap(list)).toBe(true)
      expect(list.map((b) => texts[b.index])).toContain(String(high))
    }))
  })
})
