import { exerciseSearchRank, exerciseSearchTerms } from './exerciseSearch'
import { DEFAULT_ROUTINE_RULES, NO_GUARD_GAP_DAYS, blankRoutine, nextDayId, routineLineFor } from './routineEdit'
import type { Exercise, MuscleKey, RoutineDay, RoutineExercise, RoutineTemplate } from './types'

/**
 * 텍스트로 루틴 가져오기 (v2.6 WK2) — 붙여 넣은 글 → 사용자 루틴. 순수 함수만 있다.
 * 형식은 docs/PLAN-v2.6.md 5.2. 오류는 처음 하나에서 멈추지 않고 모두 모은다. 어떤 문자열에도 던지지 않는다.
 */

export const IMPORT_TEXT_MAX = 50_000
const MAX_WEEKS = 52
const MAX_DAYS = 200
const MAX_LINES_PER_DAY = 30
const DEFAULT_NAME = '가져온 루틴'

export interface TextProblem {
  /** 1부터. 0이면 글 전체에 대한 것 */
  line: number
  message: string
}

export interface ParsedLine {
  line: number
  name: string
  sets: number
  repMin?: number
  repMax?: number
  openReps?: true
  targetRir?: { min: number; max: number }
  restSec?: number
  note: string
}

export interface ParsedDay {
  line: number
  week?: number
  /** 자리. Day 번호가 있으면 그 번호, 없으면 그 주차(일반 루틴이면 전체) 안 순서 */
  slot: number
  name: string
  subtitle: string
  lines: ParsedLine[]
}

export interface ParsedProgram {
  name: string
  weekly: boolean
  days: ParsedDay[]
}

export interface ParsedText {
  program: ParsedProgram
  problems: TextProblem[]
  notices: string[]
}

const OPEN_REPS = /^(?:max|최대|amrap|자율|자유)$/i
const RANGE = '(\\d+)(?:\\s*[-~]\\s*(\\d+))?'
const RIR_CELL = new RegExp(`^(?:(RIR|RPE)\\s*${RANGE}|${RANGE}\\s*(RIR|RPE))$`, 'i')
const REST_CELL = /^(\d+(?:\.\d+)?)\s*(초|s|sec|분|m|min)$/i
const SETS_X_REPS = new RegExp(`^(\\d+)\\s*[x×]\\s*(max|최대|amrap|자율|자유|${RANGE})$`, 'i')
const REPS_RANGE = /^(\d+)\s*[-~]\s*(\d+)$/
const WEEK_HEAD = /^(?:w(?:eek)?\s*(\d+)|(\d+)\s*주차)/i
const DAY_HEAD = /^(?:d(?:ay)?\s*(\d+)|(\d+)\s*일차)/i

/** `## W3 D2 — 하체` → 주차·Day 번호·제목. 주차와 Day 번호는 없어도 된다 */
function parseHeader(rest: string): { week?: number; dayNo?: number; title: string } {
  let text = rest.trim()
  const out: { week?: number; dayNo?: number; title: string } = { title: '' }
  const week = WEEK_HEAD.exec(text)
  if (week) {
    out.week = Number(week[1] ?? week[2])
    text = text.slice(week[0].length).replace(/^[\s,·]+/, '')
  }
  const day = DAY_HEAD.exec(text)
  if (day) {
    out.dayNo = Number(day[1] ?? day[2])
    text = text.slice(day[0].length)
  }
  out.title = text.replace(/^\s*[—\-:]\s*/, '').trim()
  return out
}

interface RowResult { line: Omit<ParsedLine, 'line'> | null; problems: string[] }

function parseRow(raw: string, earlier: Map<string, { repMin: number; repMax: number }>): RowResult {
  const cells = raw.split('|').map((c) => c.trim())
  const name = cells[0].replace(/^(?:[-*•]|\d+[.)])\s+/, '').trim()
  const problems: string[] = []
  if (name === '') return { line: null, problems: ['종목 이름을 적어 주세요'] }
  let sets: number | undefined
  let repMin: number | undefined
  let repMax: number | undefined
  let open = false
  let rir: { min: number; max: number } | undefined
  let rirBad = false
  let restSec: number | undefined
  let repBad = false
  const notes: string[] = []
  const setReps = (min: number, max: number) => { repMin = min; repMax = max }

  for (const cell of cells.slice(1)) {
    if (cell === '') continue
    const rirMatch = RIR_CELL.exec(cell)
    const rest = REST_CELL.exec(cell)
    const sxr = SETS_X_REPS.exec(cell)
    if (rirMatch) {
      const kind = (rirMatch[1] ?? rirMatch[6]).toUpperCase()
      const a = Number(rirMatch[2] ?? rirMatch[4])
      const b = Number(rirMatch[3] ?? rirMatch[5] ?? a)
      const lo = Math.min(a, b)
      const hi = Math.max(a, b)
      const range = kind === 'RIR' ? { min: lo, max: hi } : { min: 10 - hi, max: 10 - lo }
      if (range.min < 0 || range.max > 10) rirBad = true
      else rir = range
    } else if (rest) {
      const n = Number(rest[1])
      restSec = Math.round(/^(분|m|min)$/i.test(rest[2]) ? n * 60 : n)
    } else if (sxr) {
      sets = Number(sxr[1])
      if (OPEN_REPS.test(sxr[2])) open = true
      else {
        const min = Number(sxr[3])
        const max = Number(sxr[4] ?? sxr[3])
        if (min < 1 || max > 999 || min > max) repBad = true
        else setReps(min, max)
      }
    } else if (/^\d+$/.test(cell)) {
      const n = Number(cell)
      if (sets === undefined) sets = n
      else if (repMin === undefined && !open) {
        if (n < 1 || n > 999) repBad = true
        else setReps(n, n)
      } else notes.push(cell)
    } else if (REPS_RANGE.test(cell) && repMin === undefined && !open) {
      const m = REPS_RANGE.exec(cell)!
      const min = Number(m[1])
      const max = Number(m[2])
      if (min < 1 || max > 999 || min > max) repBad = true
      else setReps(min, max)
    } else if (OPEN_REPS.test(cell) && repMin === undefined && !open) {
      open = true
    } else notes.push(cell)
  }

  if (sets === undefined || (repMin === undefined && !open && !repBad)) problems.push('세트와 반복을 찾지 못했어요')
  else if (sets < 1 || sets > 20) problems.push('세트 수를 확인해 주세요')
  if (repBad) problems.push('반복 수를 확인해 주세요')
  if (rirBad) problems.push('RIR(또는 RPE)을 확인해 주세요')
  if (problems.length > 0 || sets === undefined) return { line: null, problems }

  const prior = earlier.get(name)
  // 반복을 정하지 않는 줄(MAX·자율)의 범위는 같은 종목의 앞선 줄 숫자다. 없으면 만들 때 줄 기본값(8~12)이 채운다
  const reps = repMin !== undefined && repMax !== undefined ? { repMin, repMax } : prior
  return {
    line: {
      name, sets, note: notes.join(' · '),
      ...(reps ? { repMin: reps.repMin, repMax: reps.repMax } : {}),
      ...(open ? { openReps: true as const } : {}),
      ...(rir ? { targetRir: rir } : {}),
      ...(restSec === undefined ? {} : { restSec }),
    },
    problems: [],
  }
}

export function parseRoutineText(text: string): ParsedText {
  const program: ParsedProgram = { name: DEFAULT_NAME, weekly: false, days: [] }
  const problems: TextProblem[] = []
  const notices: string[] = []
  if (text.length > IMPORT_TEXT_MAX) {
    return { program, problems: [{ line: 0, message: `너무 길어요 — 글은 ${IMPORT_TEXT_MAX.toLocaleString('en-US')}자까지예요` }], notices }
  }

  const earlier = new Map<string, { repMin: number; repMax: number }>()
  let current: ParsedDay | undefined
  let currentNames = new Set<string>()
  let target: { kind: 'dayFirst' } | { kind: 'line'; line: ParsedLine } | undefined
  const pendingMemo = new Map<ParsedDay, string[]>()
  /** 줄을 적어 본 운동일 — 줄이 오류로 빠져도 "종목이 없어요"를 또 내지 않는다 */
  const attempted = new Set<ParsedDay>()
  const heads = new Map<ParsedDay, { dayNo?: number; title: string }>()
  let ignoredMemos = 0
  let named = false
  const tooLong = new Set<string>()
  const longOnce = (key: string, line: number, message: string) => {
    if (tooLong.has(key)) return
    tooLong.add(key)
    problems.push({ line, message: `너무 길어요 — ${message}` })
  }

  const rows = text.split(/\r\n|\r|\n/)
  for (const [index, raw] of rows.entries()) {
    const n = index + 1
    const line = raw.trim()
    if (line === '') continue

    if (line.startsWith('##')) {
      const head = parseHeader(line.replace(/^#+/, ''))
      // 이름·자리는 아래에서 주차별 순서를 알고 나서 정한다 — 일단 번호와 제목을 보관한다
      current = { line: n, week: head.week, slot: 0, name: '', subtitle: '', lines: [] }
      heads.set(current, head)
      program.days.push(current)
      currentNames = new Set()
      target = { kind: 'dayFirst' }
      if (program.days.length > MAX_DAYS) longOnce('days', n, `운동일은 ${MAX_DAYS}개까지예요`)
      continue
    }
    if (line.startsWith('#') && !named && program.days.length === 0) {
      program.name = line.replace(/^#+\s*/, '').trim() || DEFAULT_NAME
      named = true
      continue
    }
    if (line.startsWith('>')) {
      const memo = line.replace(/^>\s*/, '').trim()
      if (!current) ignoredMemos += 1
      else if (target && memo !== '') {
        if (target.kind === 'line') target.line.note = [memo, target.line.note].filter(Boolean).join(' · ')
        else pendingMemo.set(current, [...(pendingMemo.get(current) ?? []), memo])
      }
      continue
    }
    if (!current) {
      problems.push({ line: n, message: '운동일(## …) 아래에 적어 주세요' })
      continue
    }
    if (!line.includes('|')) {
      problems.push({ line: n, message: '칸을 |로 나눠 주세요' })
      target = undefined
      continue
    }
    const row = parseRow(line, earlier)
    attempted.add(current)
    for (const message of row.problems) problems.push({ line: n, message })
    if (!row.line) { target = undefined; continue }
    if (currentNames.has(row.line.name)) problems.push({ line: n, message: '같은 운동일에 같은 종목이 두 번 있어요' })
    currentNames.add(row.line.name)
    const parsed: ParsedLine = { line: n, ...row.line }
    if (parsed.repMin !== undefined && !parsed.openReps) earlier.set(parsed.name, { repMin: parsed.repMin, repMax: parsed.repMax ?? parsed.repMin })
    const memos = pendingMemo.get(current)
    if (memos && current.lines.length === 0) {
      parsed.note = [...memos, parsed.note].filter(Boolean).join(' · ')
      pendingMemo.delete(current)
    }
    current.lines.push(parsed)
    if (current.lines.length === MAX_LINES_PER_DAY + 1) longOnce(`lines-${current.line}`, n, `한 운동일의 종목은 ${MAX_LINES_PER_DAY}개까지예요`)
    target = { kind: 'line', line: parsed }
  }
  if (ignoredMemos > 0) notices.push(`운동일 밖 메모 ${ignoredMemos}줄은 넣지 않았어요`)

  finishDays(program, heads, attempted, problems, longOnce)
  if (program.days.length === 0 && problems.length === 0) problems.push({ line: 0, message: '운동일(## …)이 없어요' })
  problems.sort((a, b) => a.line - b.line) // 안정 정렬 — 같은 줄은 찾은 순서
  return { program, problems, notices }
}

/** 주차형 여부·이름·자리·주차 순서·빈 운동일을 정한다 */
function finishDays(
  program: ParsedProgram,
  heads: Map<ParsedDay, { dayNo?: number; title: string }>,
  attempted: Set<ParsedDay>,
  problems: TextProblem[],
  longOnce: (key: string, line: number, message: string) => void,
) {
  const days = program.days
  program.weekly = days.some((d) => d.week !== undefined)
  const order = new Map<number, number>()
  let previousWeek = 0
  const seenSlots = new Map<string, number>()
  for (const day of days) {
    if (day.lines.length === 0 && !attempted.has(day)) problems.push({ line: day.line, message: '이 운동일에 종목이 없어요' })
    if (program.weekly && day.week === undefined) {
      problems.push({ line: day.line, message: '주차가 있는 운동일과 없는 운동일이 섞여 있어요' })
    }
    const group = program.weekly ? day.week ?? 0 : 0
    const k = (order.get(group) ?? 0) + 1
    order.set(group, k)
    const head = heads.get(day) ?? { title: '' }
    if (head.dayNo === undefined) { day.name = head.title === '' ? `Day ${k}` : head.title; day.subtitle = ''; day.slot = k }
    else { day.name = `Day ${head.dayNo}`; day.subtitle = head.title; day.slot = head.dayNo }
    if (program.weekly && day.week !== undefined) {
      if (day.week < previousWeek) problems.push({ line: day.line, message: '주차를 순서대로 적어 주세요' })
      previousWeek = Math.max(previousWeek, day.week)
      const key = `${day.week}/${day.slot}`
      if (seenSlots.has(key)) problems.push({ line: day.line, message: `${day.week}주차 Day ${day.slot}가 두 번 있어요` })
      seenSlots.set(key, day.line)
    }
  }
  if (!program.weekly) return
  const weeks = [...new Set(days.flatMap((d) => (d.week === undefined ? [] : [d.week])))].sort((a, b) => a - b)
  if (weeks.length > MAX_WEEKS) longOnce('weeks', days.find((d) => d.week === weeks[MAX_WEEKS])?.line ?? 0, `주차는 ${MAX_WEEKS}개까지예요`)
  let expected = 1
  for (const week of weeks.slice(0, MAX_WEEKS)) {
    for (; expected < week; expected += 1) {
      problems.push({ line: days.find((d) => d.week === week)?.line ?? 0, message: `${expected}주차가 없어요` })
    }
    expected = week + 1
  }
}

// ─── 종목 이름 연결 ──────────────────────────────────────

export type ExerciseMatch = { kind: 'exact'; id: string } | { kind: 'new'; muscle?: MuscleKey }

/** 원문 · 괄호 안 이름 — "풀업 (턱걸이)"는 둘 다로 잰다. 정확 연결은 이 둘만 쓴다 */
function exactNames(name: string): string[] {
  const inner = [...name.matchAll(/[(（]([^)）]*)[)）]/g)].map((m) => m[1].trim())
  return [...new Set([name.trim(), ...inner].filter(Boolean))]
}

/** 부위 추정에만 괄호를 뺀 이름도 쓴다 — "벤치 프레스 (덤벨)"을 바벨 벤치로 잇지는 않고 가슴이라고만 짐작한다 */
function nearNames(name: string): string[] {
  const outer = name.replace(/[(（][^)）]*[)）]/g, ' ').trim()
  return [...new Set([...exactNames(name), outer].filter(Boolean))]
}

/**
 * 가져온 이름 → 앱 종목. **이름·별칭이 정확히 같을 때만** 잇는다 (rank 0, 원문 또는 괄호 안 이름). 이름만 비슷한 다른 운동을 앱이 고르면
 * 그 종목의 부위·시작 무게·원판 계산이 붙기 때문이다 — 괄호로 꾸민 이름("스쿼트 (스미스 머신)")도 괄호를 뗀 이름으로는 잇지 않는다.
 * 후보는 숨김이 아니고 부위가 있는 종목(짐박스 항목은 부위가 없어 빠진다 — 이슈 #102).
 * 정확히 같은 종목이 여럿이면 내 종목, 그다음 카탈로그 배열 순서의 첫 종목. 없으면 새 내 종목이고, 비슷한 종목의 부위를 추정값으로 준다.
 */
export function matchExerciseName(name: string, catalog: Exercise[]): ExerciseMatch {
  const candidates = catalog.filter((e) => !e.catalogHidden && (e.catalog?.primary?.length ?? 0) > 0)
  const best = (names: string[]) => candidates
    .map((exercise) => ({ exercise, rank: Math.min(...names.map((n) => exerciseSearchRank(exercise, exerciseSearchTerms(n)))) }))
  const exact = best(exactNames(name)).filter((r) => r.rank === 0)
  if (exact.length > 0) return { kind: 'exact', id: (exact.find((r) => r.exercise.custom) ?? exact[0]).exercise.id }
  const near = best(nearNames(name)).find((r) => r.rank <= 2)
  const muscle = near?.exercise.catalog?.primary[0]
  return muscle ? { kind: 'new', muscle } : { kind: 'new' }
}

// ─── 루틴 만들기 ─────────────────────────────────────────

/**
 * 읽은 글 + 이름 연결 → 저장 전 루틴 초안 (`finalizeRoutine`을 거쳐 저장한다). `planToRoutine`과 같은 모양이다.
 * 줄의 부위·그룹·보조 부위는 `routineLineFor`가 정한다 — 번들 루틴을 보지 않으므로 코어 부위면 core, 아니면 A다 (이슈 #102).
 * `mapping`은 글 이름 → 종목 id이고, 같은 이름은 어디서나 같은 종목이다.
 */
export function buildImportedRoutine(
  program: ParsedProgram,
  mapping: ReadonlyMap<string, string>,
  o: { id: string; now: string; taken: Set<string>; catalog: Exercise[] },
): RoutineTemplate {
  const draft = blankRoutine(o.id, o.now, DEFAULT_ROUTINE_RULES)
  draft.name = program.name.trim().slice(0, 30) || DEFAULT_NAME
  const byId = new Map(o.catalog.map((e) => [e.id, e]))
  const taken = new Set(o.taken)
  const representative = new Map<number, string>()
  draft.days = program.days.map((parsed): RoutineDay => {
    const id = nextDayId(taken)
    taken.add(id)
    const exercises = parsed.lines.map((line, i): RoutineExercise => {
      const exercise = byId.get(mapping.get(line.name) ?? '')
      if (!exercise) throw new Error(`연결되지 않은 종목: ${line.name}`)
      const base = routineLineFor(exercise, blankRoutine(o.id, o.now, DEFAULT_ROUTINE_RULES), undefined, o.catalog, i + 1)
      // shortcut: 유산소 종목에 연결되면 글의 세트·반복은 쓰지 않는다(목표 시간 20분 기본), 유산소 줄 편집은 편집 화면에서
      if (base.cardio) return { ...base, note: line.note }
      return {
        ...base, sets: line.sets, note: line.note,
        ...(line.repMin === undefined ? {} : { repMin: line.repMin, repMax: line.repMax ?? line.repMin }),
        ...(line.restSec === undefined ? {} : { restSec: line.restSec }),
        ...(line.targetRir ? { targetRir: line.targetRir } : {}),
        ...(line.openReps ? { openReps: true as const } : {}),
      }
    })
    const day: RoutineDay = { id, name: parsed.name, subtitle: parsed.subtitle, isBuffer: false, muscleSets: {}, exercises }
    if (!program.weekly) return day
    const home = representative.get(parsed.slot)
    if (home === undefined) representative.set(parsed.slot, id)
    return { ...day, week: parsed.week, ...(home === undefined ? {} : { recordDayId: home }) }
  })
  if (draft.days[0]) draft.rules = { ...draft.rules, lowerBodyDayId: draft.days[0].id, lowerBodyMaxGapDays: NO_GUARD_GAP_DAYS }
  return draft
}
