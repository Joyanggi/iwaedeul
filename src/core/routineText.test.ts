import { describe, expect, it } from 'vitest'
import exerciseLibraryJson from '../data/exercise-library.json'
import { localizeExercise } from './exerciseSearch'
import { BUNDLED_EXERCISES, BUNDLED_ROUTINE } from './seed'
import { DEFAULT_ROUTINE_RULES, finalizeRoutine, takenDayIds, uniqueRoutineName, usedKeys } from './routineEdit'
import { buildImportedRoutine, matchExerciseName, parseRoutineText, type ParsedText } from './routineText'
import type { Exercise, RoutineTemplate } from './types'
import { validateRoutine } from './validateRoutine'

/** v2.6 WK2 — 텍스트로 루틴 가져오기. 글·종목·숫자는 전부 지어낸 것이다(5.2 예시) */
const EXAMPLE = `# 테스트 프로그램 3주
## W1 D1 상체
> 첫 주는 가볍게
벤치 프레스 | 3 | 8 | RIR 3
덤벨 로우 | 3 | 10-12 | 1-2RIR | 90초
## W1 D2 하체
레그 프레스 | 3x10 | RPE 8
레그 컬 | 2 | MAX | 0RIR
## W2 D1 상체
벤치 프레스 | 4 | 6 | RIR 2 | 마지막 세트 끝까지
`

const parse = (text: string) => parseRoutineText(text)
const messages = (r: ParsedText) => r.problems.map((p) => `${p.line}줄: ${p.message}`)

describe('WK2 5.2 예시를 읽는다', () => {
  const r = parse(EXAMPLE)
  it('주차형이고 Day 3개, 이름은 # 값이다', () => {
    expect(r.problems).toEqual([])
    expect(r.program).toMatchObject({ name: '테스트 프로그램 3주', weekly: true })
    expect(r.program.days.map((d) => [d.week, d.slot, d.name, d.subtitle])).toEqual([[1, 1, 'Day 1', '상체'], [1, 2, 'Day 2', '하체'], [2, 1, 'Day 1', '상체']])
  })
  it('벤치 W1은 8~8·RIR 3~3, W2는 6~6·RIR 2~2·메모 "마지막 세트 끝까지"다. > 메모는 머리줄 바로 아래라 첫 종목 note다', () => {
    const [w1, , w2] = r.program.days
    expect(w1.lines[0]).toMatchObject({ name: '벤치 프레스', sets: 3, repMin: 8, repMax: 8, targetRir: { min: 3, max: 3 }, note: '첫 주는 가볍게' })
    expect(w2.lines[0]).toMatchObject({ sets: 4, repMin: 6, repMax: 6, targetRir: { min: 2, max: 2 }, note: '마지막 세트 끝까지' })
  })
})

describe('WK2 칸 읽기', () => {
  const line = (cells: string, before = '') => parse(`## 상체\n${before}${cells}`).program.days[0].lines.at(-1)!
  it('3x10은 3세트 10~10이다', () => expect(line('벤치 | 3x10')).toMatchObject({ sets: 3, repMin: 10, repMax: 10 }))
  it('3×8-10도 3세트 8~10이다', () => expect(line('벤치 | 3×8-10')).toMatchObject({ sets: 3, repMin: 8, repMax: 10 }))
  it('RPE 8은 RIR 2~2, RPE 7-8은 2~3이다', () => {
    expect(line('벤치 | 3 | 8 | RPE 8').targetRir).toEqual({ min: 2, max: 2 })
    expect(line('벤치 | 3 | 8 | RPE 7-8').targetRir).toEqual({ min: 2, max: 3 })
    expect(line('벤치 | 3 | 8 | 8RPE').targetRir).toEqual({ min: 2, max: 2 })
  })
  it('RIR 표기 네 가지를 읽는다', () => {
    for (const cell of ['RIR 2', '2RIR', '2 RIR']) expect(line(`벤치 | 3 | 8 | ${cell}`).targetRir).toEqual({ min: 2, max: 2 })
    expect(line('벤치 | 3 | 8 | RIR 1~2').targetRir).toEqual({ min: 1, max: 2 })
  })
  it('MAX·자율은 openReps이고 범위는 앞선 같은 종목 줄 숫자, 없으면 비워 둔다(만들 때 8~12)', () => {
    expect(line('벤치 | 3 | MAX', '벤치 | 3 | 6-8\n')).toMatchObject({ openReps: true, repMin: 6, repMax: 8 })
    const first = line('벤치 | 3 | 자율')
    expect(first.openReps).toBe(true)
    expect(first.repMin).toBeUndefined()
    for (const word of ['max', '최대', 'AMRAP', '자유']) expect(line(`벤치 | 3 | ${word}`).openReps).toBe(true)
  })
  it('90초·2분·90s·2m은 휴식이다', () => {
    expect([line('벤치 | 3 | 8 | 90초'), line('벤치 | 3 | 8 | 2분'), line('벤치 | 3 | 8 | 90s'), line('벤치 | 3 | 8 | 2m')].map((l) => l.restSec)).toEqual([90, 120, 90, 120])
  })
  it('칸 순서를 바꿔도 같다: 이름 | 3 | RIR 2 | 8', () => {
    expect(line('벤치 | 3 | RIR 2 | 8')).toEqual(line('벤치 | 3 | 8 | RIR 2'))
  })
  it('남는 칸은 note에 · 로 잇고 목록 기호를 뗀다', () => {
    expect(line('- 벤치 | 3 | 8 | 천천히 | 멈춤')).toMatchObject({ name: '벤치', note: '천천히 · 멈춤' })
    expect(line('1. 벤치 | 3 | 8').name).toBe('벤치')
  })
})

describe('WK2 > 메모', () => {
  it('종목 줄 아래면 그 종목 note 앞에 붙는다', () => {
    const r = parse('## 상체\n벤치 | 3 | 8 | 천천히\n> 마지막 세트는 힘껏\n')
    expect(r.program.days[0].lines[0].note).toBe('마지막 세트는 힘껏 · 천천히')
  })
  it('첫 머리줄 앞이면 넣지 않고 notices 하나로 알린다', () => {
    const r = parse('> 머리말\n> 또 한 줄\n## 상체\n벤치 | 3 | 8\n')
    expect(r.notices).toEqual(['운동일 밖 메모 2줄은 넣지 않았어요'])
    expect(r.program.days[0].lines[0].note).toBe('')
  })
})

describe('WK2 오류는 줄 번호와 문구로 모두 모은다', () => {
  it('머리줄보다 앞의 종목 줄', () => expect(messages(parse('벤치 | 3 | 8\n## 상체\n레그 | 3 | 8'))).toEqual(['1줄: 운동일(## …) 아래에 적어 주세요']))
  it('운동일 안에서 |가 없는 줄', () => expect(messages(parse('## 상체\n벤치 프레스 3 8'))).toContain('2줄: 칸을 |로 나눠 주세요'))
  it('세트나 반복이 없음', () => expect(messages(parse('## 상체\n벤치 | RIR 2\n덤벨 | 3'))).toEqual(['2줄: 세트와 반복을 찾지 못했어요', '3줄: 세트와 반복을 찾지 못했어요']))
  it('세트가 1~20 밖이면 세트 수를, 반복이 범위 밖·min > max면 반복 수를 확인하라고 한다', () => {
    expect(messages(parse('## 상체\n벤치 | 0 | 8\n벤치2 | 21 | 8'))).toEqual(['2줄: 세트 수를 확인해 주세요', '3줄: 세트 수를 확인해 주세요'])
    expect(messages(parse('## 상체\n벤치 | 3 | 12-8\n덤벨 | 3 | 1000\n레그 | 3 | 0'))).toEqual(['2줄: 반복 수를 확인해 주세요', '3줄: 반복 수를 확인해 주세요', '4줄: 반복 수를 확인해 주세요'])
  })
  it('RIR·RPE가 0~10 밖이면 확인하라고 한다', () => {
    expect(messages(parse('## 상체\n벤치 | 3 | 8 | RIR 11\n덤벨 | 3 | 8 | RPE 11'))).toEqual(['2줄: RIR(또는 RPE)을 확인해 주세요', '3줄: RIR(또는 RPE)을 확인해 주세요'])
  })
  it('주차 있는 머리줄과 없는 머리줄이 섞이면 없는 쪽 줄을 알린다', () => {
    expect(messages(parse('## W1 D1 상체\n벤치 | 3 | 8\n## 하체\n레그 | 3 | 8'))).toEqual(['3줄: 주차가 있는 운동일과 없는 운동일이 섞여 있어요'])
  })
  it('주차가 줄어들면 순서를 알리고, 1부터 빠짐없지 않으면 빠진 주차를 알린다', () => {
    expect(messages(parse('## W2 D1 상체\n벤치 | 3 | 8\n## W1 D1 상체\n벤치 | 3 | 8'))).toEqual(['3줄: 주차를 순서대로 적어 주세요'])
    expect(messages(parse('## W1 D1 상체\n벤치 | 3 | 8\n## W3 D1 상체\n벤치 | 3 | 8'))).toEqual(['3줄: 2주차가 없어요'])
  })
  it('같은 주차에 같은 Day 번호', () => {
    expect(messages(parse('## W1 D1 상체\n벤치 | 3 | 8\n## W1 D1 하체\n레그 | 3 | 8'))).toEqual(['3줄: 1주차 Day 1가 두 번 있어요'])
  })
  it('종목이 없는 운동일, 같은 운동일에 같은 이름 두 번', () => {
    expect(messages(parse('## 상체\n## 하체\n레그 | 3 | 8\n레그 | 2 | 10'))).toEqual(['1줄: 이 운동일에 종목이 없어요', '4줄: 같은 운동일에 같은 종목이 두 번 있어요'])
  })
  it('상한: 글 50,000자 · 주차 52 · 운동일 200 · 운동일당 종목 30', () => {
    expect(messages(parse('가'.repeat(50_001)))).toEqual(['0줄: 너무 길어요 — 글은 50,000자까지예요'])
    const manyWeeks = Array.from({ length: 53 }, (_, i) => `## W${i + 1} D1 상체\n벤치 | 3 | 8`).join('\n')
    expect(parse(manyWeeks).problems.map((p) => p.message)).toContain('너무 길어요 — 주차는 52개까지예요')
    const manyDays = Array.from({ length: 201 }, () => '## 상체\n벤치 | 3 | 8').join('\n')
    expect(parse(manyDays).problems.map((p) => p.message)).toContain('너무 길어요 — 운동일은 200개까지예요')
    const manyLines = `## 상체\n${Array.from({ length: 31 }, (_, i) => `종목${i} | 3 | 8`).join('\n')}`
    expect(parse(manyLines).problems.map((p) => p.message)).toContain('너무 길어요 — 한 운동일의 종목은 30개까지예요')
  })
  it('운동일이 하나도 없으면(제목·메모만) 읽기 단계에서 알린다', () => {
    expect(messages(parse('# 제목만\n> 메모'))).toEqual(['0줄: 운동일(## …)이 없어요'])
    expect(messages(parse(''))).toEqual(['0줄: 운동일(## …)이 없어요'])
  })
  it('오류가 둘이면 둘 다 나온다 — 처음 하나에서 멈추지 않는다', () => {
    expect(parse('## 상체\n벤치 | 0 | 8\n덤벨 | 3 | 8 | RIR 11').problems).toHaveLength(2)
  })
})

describe('WK2 matchExerciseName (지어낸 카탈로그)', () => {
  const ex = (id: string, name: string, extra: Partial<Exercise> = {}): Exercise => ({
    id, name, shortName: name, cueTip: '', compensationSigns: [], catalog: { primary: ['가슴'], aliases: [] }, ...extra,
  })
  const catalog = [
    ex('a', '바벨 벤치프레스', { catalog: { primary: ['가슴'], aliases: ['Barbell Bench Press', '벤치 프레스'] } }),
    ex('b', '스미스 벤치프레스', { catalog: { primary: ['가슴'], aliases: [] } }),
    ex('c', '풀업', { catalog: { primary: ['광배'], aliases: ['턱걸이'] } }),
    ex('hidden', '숨긴 운동', { catalogHidden: true }),
    ex('nomuscle', '부위 없는 운동', { catalog: { primary: [] } }),
    ex('no-catalog', '카탈로그 없는 항목', { catalog: undefined }),
  ]
  it('이름·별칭이 정확히 같으면 exact, 띄어쓰기·대소문자는 무시한다', () => {
    expect(matchExerciseName('바벨 벤치프레스', catalog)).toEqual({ kind: 'exact', id: 'a' })
    expect(matchExerciseName('벤치 프레스', catalog)).toEqual({ kind: 'exact', id: 'a' })
    expect(matchExerciseName('barbell bench press', catalog)).toEqual({ kind: 'exact', id: 'a' })
  })
  it('괄호 안 별칭으로도 exact다', () => {
    expect(matchExerciseName('풀업 (턱걸이)', catalog)).toEqual({ kind: 'exact', id: 'c' })
    expect(matchExerciseName('턱걸이 (풀업)', catalog)).toEqual({ kind: 'exact', id: 'c' })
  })
  it('정확히 같은 것이 번들과 내 종목에 다 있으면 내 종목이다', () => {
    const mine = ex('custom-1', '풀업', { custom: true })
    expect(matchExerciseName('풀업', [...catalog, mine])).toEqual({ kind: 'exact', id: 'custom-1' })
    expect(matchExerciseName('풀업', [mine, ...catalog])).toEqual({ kind: 'exact', id: 'custom-1' })
  })
  it('앞부분만 맞으면 new이고 그 종목의 부위를 추정값으로 준다 — 비슷하다고 잇지 않는다', () => {
    expect(matchExerciseName('바벨', catalog)).toEqual({ kind: 'new', muscle: '가슴' })
    expect(matchExerciseName('스미스 벤치', catalog)).toEqual({ kind: 'new', muscle: '가슴' })
  })
  it('괄호로 꾸민 이름은 괄호를 뗀 이름으로 잇지 않는다 — 바벨 벤치가 아니라 new, 부위만 짐작한다', () => {
    expect(matchExerciseName('벤치 프레스 (덤벨)', catalog)).toEqual({ kind: 'new', muscle: '가슴' })
  })
  it('아무것도 안 맞으면 new이고 부위가 없다', () => {
    expect(matchExerciseName('전혀 다른 운동', catalog)).toEqual({ kind: 'new' })
  })
  it('숨김 종목과 부위 없는 종목은 정확히 같아도 안 나온다', () => {
    expect(matchExerciseName('숨긴 운동', catalog)).toEqual({ kind: 'new' })
    expect(matchExerciseName('부위 없는 운동', catalog)).toEqual({ kind: 'new' })
    expect(matchExerciseName('카탈로그 없는 항목', catalog)).toEqual({ kind: 'new' })
  })
  it('앱 카탈로그: 7.2 표의 이름이 모두 exact다 (벤치 프레스 → 바벨 벤치프레스)', () => {
    expect(matchExerciseName('벤치 프레스', BUNDLED_EXERCISES)).toEqual({ kind: 'exact', id: 'library-barbell-bench-press-medium-grip' })
    expect(matchExerciseName('힙 어브덕션 (아웃 타이)', BUNDLED_EXERCISES)).toEqual({ kind: 'exact', id: 'library-thigh-abductor' })
    expect(matchExerciseName('힙 어덕션 (이너 타이)', BUNDLED_EXERCISES)).toEqual({ kind: 'exact', id: 'hip-adduction' })
    expect(matchExerciseName('불가리안 스플릿 스쿼트', BUNDLED_EXERCISES)).toEqual({ kind: 'exact', id: 'iwaedeul-bulgarian-split-squat' })
  })
})

describe('WK2 buildImportedRoutine', () => {
  const catalog: Exercise[] = [
    ...BUNDLED_EXERCISES,
    { id: 'custom-row', name: '덤벨 로우', shortName: '덤벨 로우', cueTip: '', compensationSigns: [], custom: true, catalog: { primary: ['등'] } },
  ]
  /** 화면이 하는 일: 이름마다 match → new면 내 종목으로 */
  const mapping = (text: string, extra: Record<string, string> = {}) => {
    const out = new Map<string, string>()
    for (const day of parse(text).program.days) {
      for (const line of day.lines) out.set(line.name, extra[line.name] ?? (() => { const m = matchExerciseName(line.name, catalog); return m.kind === 'exact' ? m.id : 'custom-row' })())
    }
    return out
  }
  const build = (text: string, taken = new Set<string>(), id = 'user-test') => {
    const program = parse(text).program
    return buildImportedRoutine(program, mapping(text), { id, now: '2026-12-01T00:00:00.000Z', taken, catalog })
  }
  const finalize = (draft: RoutineTemplate) => finalizeRoutine(draft, undefined, usedKeys([]))

  it('buildImportedRoutine → finalizeRoutine → validateRoutine이 문제 없다(주차형)', () => {
    const routine = finalize(build(EXAMPLE))
    expect(validateRoutine(routine, catalog)).toEqual([])
    expect(routine.days.map((d) => d.week)).toEqual([1, 1, 2])
    expect(routine.weeklySessions).toBe(2)
  })
  it('W2D1의 recordDayId는 W1D1 id다 — 같은 자리는 같은 기록 라인', () => {
    const routine = build(EXAMPLE)
    expect(routine.days[2].recordDayId).toBe(routine.days[0].id)
    expect(routine.days[0].recordDayId).toBeUndefined()
    expect(routine.days[1].recordDayId).toBeUndefined()
  })
  it('줄에 글의 세트·반복·RIR·휴식·메모가 덮이고 MAX 줄은 openReps다', () => {
    const routine = build(EXAMPLE)
    expect(routine.days[0].exercises[0]).toMatchObject({ sets: 3, repMin: 8, repMax: 8, targetRir: { min: 3, max: 3 }, note: '첫 주는 가볍게' })
    expect(routine.days[0].exercises[1]).toMatchObject({ restSec: 90, repMin: 10, repMax: 12 })
    expect(routine.days[1].exercises[1]).toMatchObject({ openReps: true, repMin: 8, repMax: 12 })
  })
  it('Day id는 taken과 겹치지 않고 서로 다르며 id가 user-로 시작한다', () => {
    const taken = new Set(['d1', 'd2'])
    const routine = build(EXAMPLE, taken, 'user-abc')
    expect(routine.id.startsWith('user-')).toBe(true)
    expect(routine.days.map((d) => d.id)).toEqual(['d3', 'd4', 'd5'])
    expect(taken).toEqual(new Set(['d1', 'd2'])) // 호출자의 집합은 건드리지 않는다
  })
  it('rules가 DEFAULT_ROUTINE_RULES 값이고(하체 가드는 끈다) isActive다', () => {
    const routine = build(EXAMPLE)
    expect(routine.rules).toEqual({ ...DEFAULT_ROUTINE_RULES, lowerBodyDayId: routine.days[0].id, lowerBodyMaxGapDays: 100000 })
    expect(routine.isActive).toBe(true)
    expect(routine.muscleTargets).toEqual({})
  })
  it('DEFAULT_ROUTINE_RULES는 BUNDLED_ROUTINE.rules와 같다 (#102 전까지 두 값이 갈라지지 않게)', () => {
    expect(DEFAULT_ROUTINE_RULES).toEqual(BUNDLED_ROUTINE.rules)
  })
  it('가져온 줄은 번들 루틴을 보지 않는다 — 번들에 B그룹으로 있는 종목도 A, 코어 부위면 core다', () => {
    const bundledB = BUNDLED_ROUTINE.days.flatMap((d) => d.exercises).find((e) => e.group === 'B')!
    const core = catalog.find((e) => e.catalog?.primary?.[0] === '코어')!
    const text = `## 하루\n${catalog.find((e) => e.id === bundledB.exerciseId)!.name} | 3 | 12\n${core.name} | 3 | 12\n`
    const routine = buildImportedRoutine(parse(text).program, new Map([[catalog.find((e) => e.id === bundledB.exerciseId)!.name, bundledB.exerciseId], [core.name, core.id]]), {
      id: 'user-x', now: '2026-12-01T00:00:00.000Z', taken: new Set(), catalog,
    })
    expect(routine.days[0].exercises.map((e) => e.group)).toEqual(['A', 'core'])
  })
  it('주차 없는 글은 일반 루틴(week 없음, recordDayId 없음)이 되고 validateRoutine을 통과한다', () => {
    const routine = finalize(build('## 상체\n벤치 프레스 | 3 | 8\n## 하체\n레그 프레스 | 3 | 10\n'))
    expect(routine.days.some((d) => d.week !== undefined || d.recordDayId !== undefined)).toBe(false)
    expect(validateRoutine(routine, catalog)).toEqual([])
    expect(routine.weeklySessions).toBeUndefined()
  })
  it('같은 운동일에 두 이름이 같은 종목으로 연결되면 validateRoutine의 중복 문제가 난다 — 저장하지 않는다', () => {
    const text = '## 상체\n벤치 프레스 | 3 | 8\n바벨 벤치프레스 | 3 | 8\n'
    const program = parse(text).program
    const routine = finalize(buildImportedRoutine(program, new Map([['벤치 프레스', 'library-barbell-bench-press-medium-grip'], ['바벨 벤치프레스', 'library-barbell-bench-press-medium-grip']]),
      { id: 'user-x', now: '2026-12-01T00:00:00.000Z', taken: new Set(), catalog }))
    expect(validateRoutine(routine, catalog).some((p) => p.includes('recordKey 충돌'))).toBe(true)
  })
  it('takenDayIds와 함께 쓰면 다른 루틴이 쓰던 Day id를 피한다', () => {
    const other = finalize(build(EXAMPLE, new Set(), 'user-first'))
    const taken = takenDayIds([other], [], other)
    const second = build(EXAMPLE, taken, 'user-second')
    expect(second.days.every((d) => !taken.has(d.id))).toBe(true)
  })
  it('같은 이름의 루틴이 있으면 "(2)"가 붙고 지운 번호가 있어도 가장 큰 번호 + 1이다', () => {
    const routines = [{ name: '내 루틴' }, { name: '내 루틴 (2)' }] as RoutineTemplate[]
    expect(uniqueRoutineName('내 루틴', routines)).toBe('내 루틴 (3)')
    expect(uniqueRoutineName('새 루틴', routines)).toBe('새 루틴')
    expect(uniqueRoutineName('내 루틴', [{ name: '내 루틴' }] as RoutineTemplate[])).toBe('내 루틴 (2)')
  })
})

/** PLAN v2.6 7절 표의 33개 이름(종목 이름만 — 샘플 파일은 레포 밖). 33개가 모두 exact여야 하고 "새 내 종목"이 생기면 안 된다. 실기기에서 13번이 new였다 */
describe('WK4 샘플 33종목 전부 exact', () => {
  const NAMES = ['펙 덱 플라이', '덤벨 숄더 프레스', '덤벨 사이드 레터럴 레이즈', '레그 익스텐션', '레그 컬', '바벨 컬', '덤벨 해머 컬', '행잉 레그 레이즈',
    '풀업 (턱걸이)', '와이드 그립 랫 풀다운', '원 암 덤벨 로우', '인클라인 체스트 프레스 머신', '힙 어덕션 (이너 타이)', '레그 프레스', '케이블 크런치', '티 바 로우',
    '벤치 프레스', '덤벨 인클라인 벤치 프레스', '딥스', '중량 딥스', '힙 어브덕션 (아웃 타이)', '스쿼트', '바벨 로우', '언더 그립 랫 풀다운',
    '라잉 트라이셉스 익스텐션 (스컬 크러셔)', '케이블 로프 푸쉬다운', '오버헤드 프레스', '리버스 펙 덱 플라이', '데드리프트', '케이블 암 풀다운',
    '덤벨 킥백', '불가리안 스플릿 스쿼트', '언더 그립 시티드 로우']
  it('이름이 33개다', () => { expect(NAMES).toHaveLength(33) })
  it('앱 카탈로그(번들)에서 33개 모두 exact다', () => {
    const results = NAMES.map((name) => [name, matchExerciseName(name, BUNDLED_EXERCISES).kind] as const)
    expect(results.filter(([, kind]) => kind !== 'exact')).toEqual([])
  })
  it('저장된 영어 이름을 읽을 때 한국어로 바꾼 카탈로그(기기)에서도 33개 모두 exact다', () => {
    const english = new Map(exerciseLibraryJson.map((row) => [row.id, row]))
    const device = BUNDLED_EXERCISES.map((e) => {
      const row = english.get(e.id)
      return localizeExercise(row ? { ...e, name: row.name, shortName: row.name, catalog: row.catalog, catalogHidden: undefined } : e)
    })
    expect(NAMES.filter((name) => matchExerciseName(name, device).kind !== 'exact')).toEqual([])
  })
})
