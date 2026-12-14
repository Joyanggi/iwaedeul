import { hasFinalConsonant, withObjectParticle } from './korean'
import { blankRoutine, nextDayId, NO_GUARD_GAP_DAYS } from './routineEdit'
import type { MuscleKey, MuscleTarget, RoutineDay, RoutineExercise, RoutineRules, RoutineTemplate } from './types'

/**
 * 기본 플랜 (PLAN v2.5 §3). 설문 답을 규칙으로 템플릿·처방에 옮긴다 — AI 없이, 같은 답이면 같은 플랜.
 * 결과는 평범한 사용자 루틴이 되어 볼륨 예산 Day 제안·프리필·복귀 규칙을 그대로 탄다.
 */

export type PlanGoal = 'hypertrophy' | 'strength' | 'fatloss' | 'fitness'
export type PlanLevel = 'new' | 'some' | 'experienced'
export type PlanPlace = 'gym' | 'dumbbell' | 'bodyweight'
export type PlanCaution = 'knee' | 'back' | 'shoulder' | 'wrist'
export type PlanTemplateId = 'fullbody-ab' | 'upper-lower' | 'ppl' | 'strength-5x5' | 'dumbbell-fullbody' | 'dumbbell-upper-lower' | 'bodyweight' | 'bodyweight-abc'

export interface PlanAnswers {
  goal: PlanGoal
  level: PlanLevel
  daysPerWeek: number
  minutes: number
  place: PlanPlace
  cautions: PlanCaution[]
}

export const DEFAULT_PLAN_ANSWERS: PlanAnswers = { goal: 'hypertrophy', level: 'new', daysPerWeek: 3, minutes: 60, place: 'gym', cautions: [] }

export const PLAN_GOALS: { id: PlanGoal; title: string; detail: string }[] = [
  { id: 'hypertrophy', title: '몸을 키우고 싶어요', detail: '근비대' },
  { id: 'strength', title: '힘을 키우고 싶어요', detail: '근력' },
  { id: 'fatloss', title: '체지방을 줄이고 싶어요', detail: '감량' },
  { id: 'fitness', title: '체력과 건강이 먼저예요', detail: '체력' },
]
export const PLAN_LEVELS: { id: PlanLevel; title: string; detail: string }[] = [
  { id: 'new', title: '처음이에요', detail: '3개월 미만' },
  { id: 'some', title: '꾸준히 해 봤어요', detail: '3개월~1년' },
  { id: 'experienced', title: '1년 넘게 해 왔어요', detail: '1년 이상' },
]
export const PLAN_PLACES: { id: PlanPlace; title: string; detail: string }[] = [
  { id: 'gym', title: '헬스장', detail: '머신·바벨·덤벨' },
  { id: 'dumbbell', title: '덤벨이 있는 집', detail: '덤벨 한 쌍(벤치가 있으면 더 좋아요)' },
  { id: 'bodyweight', title: '맨몸', detail: '집·공원, 기구 없이' },
]
export const PLAN_CAUTIONS: { id: PlanCaution; title: string }[] = [
  { id: 'knee', title: '무릎' }, { id: 'back', title: '허리' }, { id: 'shoulder', title: '어깨' }, { id: 'wrist', title: '손목' },
]
const cautionName: Record<PlanCaution, string> = { knee: '무릎', back: '허리', shoulder: '어깨', wrist: '손목' }

type Kind = 'compound' | 'isolation' | 'core'
interface Slot {
  id: string
  muscle: MuscleKey
  kind: Kind
  /** 조심할 곳별 대체 종목. null이면 그 Day에서 뺀다 */
  swap?: Partial<Record<PlanCaution, string | null>>
  /** 처음인 사람에게 쉬운 종목으로 바꿀 때 */
  beginner?: string
  note?: string
}
interface DayTemplate { name: string; subtitle: string; slots: Slot[] }
/** `short`는 목록 카드의 한 줄(#150 줄인 말), `why`는 결과 이유 첫 줄 */
interface Template { id: PlanTemplateId; name: string; place: PlanPlace; days: DayTemplate[]; why: string; short: string }

// ─── 종목 칸 ────────────────────────────────────────────
const s = (id: string, muscle: MuscleKey, kind: Kind, extra: Omit<Slot, 'id' | 'muscle' | 'kind'> = {}): Slot => ({ id, muscle, kind, ...extra })
const gym = {
  squat: s('library-barbell-squat', '대퇴사두', 'compound', { swap: { knee: 'library-leg-press', back: 'library-leg-press' }, note: '처음엔 빈 봉(20kg)으로 자세부터' }),
  legPress: s('library-leg-press', '대퇴사두', 'compound', { note: '무릎이 불편하면 내려가는 깊이를 줄여서' }),
  rdl: s('library-romanian-deadlift', '햄스트링', 'compound', { swap: { back: 'leg-curl' }, note: '등을 곧게, 햄스트링이 당기는 데까지만' }),
  deadlift: s('library-barbell-deadlift', '햄스트링', 'compound', { swap: { back: 'library-barbell-hip-thrust' }, note: '한 세트만 무겁게, 등은 끝까지 곧게' }),
  hipThrust: s('library-barbell-hip-thrust', '둔근', 'compound'),
  // 런지·딥스는 다관절이라 복합 처방 (v2.9 ⓪d — 카탈로그 mechanic과 같게)
  lunge: s('library-dumbbell-lunges', '대퇴사두', 'compound', { swap: { knee: 'library-barbell-hip-thrust' } }),
  legCurl: s('leg-curl', '햄스트링', 'isolation'),
  legExt: s('leg-extension', '대퇴사두', 'isolation', { swap: { knee: null } }),
  calf: s('library-standing-calf-raises', '종아리', 'isolation'),
  bench: s('library-barbell-bench-press-medium-grip', '가슴', 'compound', { swap: { shoulder: 'flat-chest-press', wrist: 'flat-chest-press' }, beginner: 'flat-chest-press' }),
  chestPress: s('flat-chest-press', '가슴', 'compound'),
  incline: s('db-incline-press', '상부가슴', 'compound', { swap: { shoulder: 'incline-chest-press', wrist: 'incline-chest-press' } }),
  ohp: s('library-standing-military-press', '어깨', 'compound', { swap: { shoulder: 'lateral-raise', back: 'shoulder-press' }, beginner: 'shoulder-press' }),
  shoulderPress: s('shoulder-press', '어깨', 'compound', { swap: { shoulder: 'lateral-raise' } }),
  dbShoulderPress: s('db-shoulder-press', '어깨', 'compound', { swap: { shoulder: 'lateral-raise' } }),
  lat: s('lat-pulldown', '광배', 'compound'),
  row: s('seated-cable-row', '등 두께', 'compound'),
  bbRow: s('library-bent-over-barbell-row', '등 두께', 'compound', { swap: { back: 'chest-supported-row' }, beginner: 'chest-supported-row' }),
  lateral: s('lateral-raise', '측면어깨', 'isolation'),
  rear: s('rear-delt-fly', '후면어깨', 'isolation'),
  curl: s('curl', '이두', 'isolation'),
  pushdown: s('pushdown', '삼두', 'isolation'),
  crunch: s('crunch', '코어', 'core'),
}
const dumbbell = {
  goblet: s('library-goblet-squat', '대퇴사두', 'compound', { swap: { knee: 'iwaedeul-glute-bridge' }, note: '덤벨 하나를 가슴 앞에 세워 들고' }),
  press: s('db-bench-press', '가슴', 'compound', { swap: { shoulder: 'library-pushups' }, note: '벤치가 없으면 바닥에 누워서(플로어 프레스)' }),
  row: s('one-arm-db-row', '등 두께', 'compound'),
  shoulder: s('db-shoulder-press', '어깨', 'compound', { swap: { shoulder: 'library-side-lateral-raise' } }),
  rdl: s('iwaedeul-db-rdl', '햄스트링', 'compound', { swap: { back: 'iwaedeul-glute-bridge' } }),
  lunge: s('library-dumbbell-lunges', '대퇴사두', 'compound', { swap: { knee: 'iwaedeul-glute-bridge' } }),
  fly: s('db-fly', '가슴', 'isolation', { swap: { shoulder: null } }),
  lateral: s('library-side-lateral-raise', '측면어깨', 'isolation'),
  curl: s('library-dumbbell-bicep-curl', '이두', 'isolation'),
  triceps: s('library-standing-dumbbell-triceps-extension', '삼두', 'isolation', { swap: { shoulder: null } }),
  bridge: s('iwaedeul-glute-bridge', '둔근', 'isolation'),
  crunch: s('library-crunches', '코어', 'core'),
  reverseCrunch: s('library-reverse-crunch', '코어', 'core'),
}
const bw = {
  squat: s('iwaedeul-bodyweight-squat', '대퇴사두', 'compound', { swap: { knee: 'iwaedeul-glute-bridge' } }),
  pushup: s('library-pushups', '가슴', 'compound', { beginner: 'iwaedeul-knee-pushup', note: '손목이 불편하면 주먹을 쥐거나 손잡이를 잡고' }),
  row: s('iwaedeul-inverted-row', '등 두께', 'compound'),
  lunge: s('iwaedeul-reverse-lunge', '대퇴사두', 'compound', { swap: { knee: 'iwaedeul-glute-bridge' } }),
  pike: s('iwaedeul-pike-pushup', '어깨', 'compound', { swap: { shoulder: null, wrist: null } }),
  dip: s('library-dips-triceps-version', '삼두', 'compound', { swap: { shoulder: null, wrist: null }, note: '의자나 벤치 끝에 손을 짚고' }),
  bridge: s('iwaedeul-glute-bridge', '둔근', 'isolation'),
  crunch: s('library-crunches', '코어', 'core'),
  reverseCrunch: s('library-reverse-crunch', '코어', 'core'),
}

/** 장소별 종목 사전. 바꿔 넣은 종목도 자기 부위·종류·위험 규칙을 갖는다(바꾼 뒤 다른 조심 부위에 다시 걸리는지 본다) */
const registries: Record<PlanPlace, Map<string, Slot>> = {
  gym: new Map([...Object.values(gym), s('incline-chest-press', '상부가슴', 'compound'), s('chest-supported-row', '등 두께', 'compound')].map((x) => [x.id, x])),
  dumbbell: new Map([...Object.values(dumbbell), s('library-pushups', '가슴', 'compound')].map((x) => [x.id, x])),
  bodyweight: new Map([...Object.values(bw), s('iwaedeul-knee-pushup', '가슴', 'compound')].map((x) => [x.id, x])),
}

// ─── 템플릿 ─────────────────────────────────────────────
export const PLAN_TEMPLATES: Template[] = [
  { id: 'fullbody-ab', name: '전신 A/B', place: 'gym', why: '매번 전신을 해요. 같은 동작을 자주 반복해서 자세를 빨리 익혀요.', short: '매번 전신, 자세를 빨리 익혀요', days: [
    { name: '전신 A', subtitle: '하체 앞 · 밀기 중심', slots: [gym.legPress, gym.chestPress, gym.lat, gym.shoulderPress, gym.legCurl, gym.crunch] },
    // 햄스트링이 전신 A 레그 컬뿐이라 주간 세트가 가장 적다 — 볼륨 용량-반응(Schoenfeld 외 2017)으로 B에 RDL (v2.9 ⓪d)
    { name: '전신 B', subtitle: '엉덩이 · 당기기 중심', slots: [gym.hipThrust, gym.incline, gym.row, gym.rdl, gym.lateral, gym.legExt, gym.curl, gym.pushdown] },
  ] },
  { id: 'upper-lower', name: '상체·하체 분할', place: 'gym', why: '상체와 하체를 번갈아 해서 부위마다 주 2번 자극이 가요.', short: '상체·하체 번갈아, 부위마다 주 2번', days: [
    { name: '상체 A', subtitle: '가슴 · 등 · 어깨 · 팔', slots: [gym.bench, gym.bbRow, gym.ohp, gym.lat, gym.lateral, gym.curl, gym.pushdown] },
    { name: '하체 A', subtitle: '스쿼트 중심', slots: [gym.squat, gym.rdl, gym.legExt, gym.legCurl, gym.calf, gym.crunch] },
    { name: '상체 B', subtitle: '윗가슴 · 등 넓이', slots: [gym.incline, gym.lat, gym.row, gym.dbShoulderPress, gym.rear, gym.curl, gym.pushdown] },
    { name: '하체 B', subtitle: '엉덩이 · 햄스트링 중심', slots: [gym.legPress, gym.hipThrust, gym.lunge, gym.legCurl, gym.calf, gym.crunch] },
  ] },
  { id: 'ppl', name: '밀기·당기기·하체', place: 'gym', why: '밀기·당기기·하체로 나눠 한 번에 한 부위군을 충분히 해요.', short: '밀기 · 당기기 · 하체를 하루씩', days: [
    { name: '밀기', subtitle: '가슴 · 어깨 · 삼두', slots: [gym.bench, gym.incline, gym.ohp, gym.lateral, gym.pushdown] },
    { name: '당기기', subtitle: '등 · 후면어깨 · 이두', slots: [gym.lat, gym.bbRow, gym.row, gym.rear, gym.curl] },
    { name: '하체', subtitle: '앞 · 뒤 · 엉덩이', slots: [gym.squat, gym.rdl, gym.legPress, gym.legCurl, gym.calf, gym.crunch] },
  ] },
  { id: 'strength-5x5', name: '5×5 스트렝스', place: 'gym', why: '큰 바벨 동작 3개를 무겁게, 적은 횟수로 해요. 매번 조금씩 무게를 올리는 게 핵심이에요.', short: '큰 바벨 3개를 무겁게, 조금씩 올려요', days: [
    { name: '스트렝스 A', subtitle: '스쿼트 · 벤치 · 로우', slots: [gym.squat, gym.bench, gym.bbRow, gym.crunch] },
    { name: '스트렝스 B', subtitle: '스쿼트 · 프레스 · 데드리프트', slots: [gym.squat, gym.ohp, gym.deadlift, gym.crunch] },
  ] },
  { id: 'dumbbell-fullbody', name: '덤벨 전신', place: 'dumbbell', why: '덤벨 한 쌍으로 전신을 고르게 해요.', short: '덤벨 한 쌍으로 전신', days: [
    { name: '덤벨 전신 A', subtitle: '스쿼트 · 프레스 · 로우', slots: [dumbbell.goblet, dumbbell.press, dumbbell.row, dumbbell.shoulder, dumbbell.curl, dumbbell.crunch] },
    { name: '덤벨 전신 B', subtitle: '힙힌지 · 런지 · 어깨', slots: [dumbbell.rdl, dumbbell.lunge, dumbbell.row, dumbbell.lateral, dumbbell.triceps, dumbbell.reverseCrunch] },
  ] },
  { id: 'dumbbell-upper-lower', name: '덤벨 상·하체', place: 'dumbbell', why: '덤벨로 상체와 하체를 번갈아 해요.', short: '덤벨로 상체·하체 번갈아', days: [
    { name: '덤벨 상체', subtitle: '가슴 · 등 · 어깨 · 팔', slots: [dumbbell.press, dumbbell.row, dumbbell.shoulder, dumbbell.fly, dumbbell.lateral, dumbbell.curl, dumbbell.triceps] },
    { name: '덤벨 하체', subtitle: '앞 · 뒤 · 엉덩이', slots: [dumbbell.goblet, dumbbell.rdl, dumbbell.lunge, dumbbell.bridge, dumbbell.crunch] },
  ] },
  { id: 'bodyweight', name: '맨몸 전신', place: 'bodyweight', why: '기구 없이 큰 근육부터 고르게 해요.', short: '기구 없이 큰 근육부터', days: [
    { name: '맨몸 A', subtitle: '스쿼트 · 푸시업 · 로우', slots: [bw.squat, bw.pushup, bw.row, bw.bridge, bw.crunch] },
    { name: '맨몸 B', subtitle: '런지 · 어깨 · 삼두', slots: [bw.lunge, bw.pike, bw.row, bw.dip, bw.reverseCrunch] },
  ] },
  { id: 'bodyweight-abc', name: '맨몸 전신 A/B/C', place: 'bodyweight', why: '기구 없이 큰 근육부터, 세 가지 날을 돌려 가며 해요.', short: '기구 없이, 세 가지 날을 돌려요', days: [
    { name: '맨몸 A', subtitle: '스쿼트 · 푸시업 · 로우', slots: [bw.squat, bw.pushup, bw.row, bw.bridge, bw.crunch] },
    { name: '맨몸 B', subtitle: '런지 · 어깨 · 삼두', slots: [bw.lunge, bw.pike, bw.row, bw.dip, bw.reverseCrunch] },
    { name: '맨몸 C', subtitle: '하체 · 가슴 · 코어', slots: [bw.squat, bw.lunge, bw.pushup, bw.bridge, bw.crunch] },
  ] },
]

const muscleGroup: Record<MuscleKey, string> = {
  가슴: '가슴', 상부가슴: '가슴', 광배: '등', '등 두께': '등', 어깨: '어깨', 측면어깨: '어깨', 후면어깨: '어깨',
  이두: '팔', 삼두: '팔', 대퇴사두: '허벅지 앞', 햄스트링: '허벅지 뒤', 둔근: '엉덩이', 종아리: '종아리', 코어: '코어',
}

// ─── 처방 ───────────────────────────────────────────────
interface Prescription { reps: [number, number]; rest: number }
const hypertrophy: Record<Kind, Prescription> = { compound: { reps: [8, 12], rest: 120 }, isolation: { reps: [10, 15], rest: 90 }, core: { reps: [12, 20], rest: 60 } }
const prescriptions: Record<PlanGoal, Record<Kind, Prescription>> = {
  hypertrophy,
  strength: { compound: { reps: [3, 6], rest: 180 }, isolation: { reps: [8, 12], rest: 90 }, core: { reps: [10, 15], rest: 60 } },
  // 감량은 근육을 지키는 운동 — 근비대와 같은 처방, 살은 식단으로 (v2.9 ⓪d, Helms 외 2015 J Sports Med Phys Fitness 55:164)
  fatloss: hypertrophy,
  fitness: { compound: { reps: [12, 15], rest: 60 }, isolation: { reps: [12, 15], rest: 60 }, core: { reps: [15, 20], rest: 45 } },
}
const setsByLevel: Record<PlanLevel, Record<Kind, number>> = {
  new: { compound: 2, isolation: 2, core: 2 },
  some: { compound: 3, isolation: 2, core: 3 },
  experienced: { compound: 4, isolation: 3, core: 3 },
}
const cardioMinutes: Partial<Record<PlanGoal, number>> = { fatloss: 20, fitness: 15 }
const cardioFor: Record<PlanPlace, { exerciseId: string; type: string }> = {
  gym: { exerciseId: 'cardio-treadmill', type: '트레드밀' },
  dumbbell: { exerciseId: 'cardio-walking', type: '걷기' },
  bodyweight: { exerciseId: 'cardio-walking', type: '걷기' },
}

export interface PlanLine {
  exerciseId: string
  muscle: MuscleKey
  kind: Kind
  sets: number
  repMin: number
  repMax: number
  restSec: number
  note: string
  cardio?: { type: string; minutes: number }
}
export interface PlanDay { name: string; subtitle: string; lines: PlanLine[]; minutes: number }
/** 결과 이유 한 줄 — kind가 앞 아이콘을 고른다(#150 PF2): plan 달력 · note 안내 · goal 목표 · sets 세트 · time 시간 · caution 바꿈 */
export interface PlanReason { kind: 'plan' | 'note' | 'goal' | 'sets' | 'time' | 'caution'; text: string }
export interface PlanResult {
  templateId: PlanTemplateId
  title: string
  summary: string
  daysPerWeek: number
  minutes: number
  level: PlanLevel
  reasons: PlanReason[]
  days: PlanDay[]
}

export function choosePlanTemplate(answers: PlanAnswers): { id: PlanTemplateId; daysPerWeek: number; note?: string } {
  const n = Math.min(6, Math.max(2, Math.round(answers.daysPerWeek)))
  if (answers.place === 'bodyweight') return { id: n >= 4 ? 'bodyweight-abc' : 'bodyweight', daysPerWeek: n }
  if (answers.place === 'dumbbell') {
    if (n <= 3) return { id: 'dumbbell-fullbody', daysPerWeek: n }
    return n > 4 ? { id: 'dumbbell-upper-lower', daysPerWeek: 4, note: '덤벨만으로는 주 4회면 부위마다 2번씩 충분히 돌아가요. 그래서 주 4회로 짰어요.' }
      : { id: 'dumbbell-upper-lower', daysPerWeek: 4 }
  }
  if (answers.goal === 'strength') {
    if (n <= 3) return { id: 'strength-5x5', daysPerWeek: n }
    return n > 4 ? { id: 'upper-lower', daysPerWeek: 4, note: '근력은 무거운 날 사이 회복이 중요해서 주 4회로 짰어요.' }
      : { id: 'upper-lower', daysPerWeek: 4 }
  }
  if (n <= 3) return { id: 'fullbody-ab', daysPerWeek: n }
  if (n === 4) return { id: 'upper-lower', daysPerWeek: 4 }
  return { id: 'ppl', daysPerWeek: n }
}

/**
 * 워밍업 세트 수 — PLAN v2.9 23.2 PF4 근거 표. 쉬는 시간 2분 이상인 줄(무거운 다관절, ACSM 2009)만:
 * 6회 이하면 2세트(NSCA 1RM 절차·Ribeiro 2020), 그 밖은 1세트(관례). 시간 어림에만 센다 — 세션에 만들지 않는다
 */
export function warmupSets(line: Pick<PlanLine, 'restSec' | 'repMax' | 'cardio'>): number {
  if (line.cardio || line.restSec < 120) return 0
  return line.repMax <= 6 ? 2 : 1
}

/** 세트당 40초 + 휴식, 워밍업 한 세트 40초 + 쉬기 60초, 종목 사이 1분, 준비 5분 */
export function estimateDayMinutes(lines: readonly Pick<PlanLine, 'sets' | 'restSec' | 'repMax' | 'cardio'>[]): number {
  let seconds = 5 * 60
  for (const line of lines) {
    if (line.cardio) { seconds += line.cardio.minutes * 60; continue }
    seconds += 60 + line.sets * 40 + Math.max(0, line.sets - 1) * line.restSec + warmupSets(line) * (40 + 60)
  }
  return Math.round(seconds / 60)
}

function lineFor(slot: Slot, answers: PlanAnswers, templateId: PlanTemplateId): PlanLine {
  const rx = prescriptions[answers.goal][slot.kind]
  let sets = setsByLevel[answers.level][slot.kind]
  let reps = rx.reps
  // 5×5는 이름 그대로 — 처음이면 3×5, 데드리프트는 1×5
  if (templateId === 'strength-5x5' && slot.kind === 'compound') {
    reps = [5, 5]
    sets = slot.id === gym.deadlift.id ? 1 : answers.level === 'new' ? 3 : 5
  } else if (answers.goal === 'strength' && slot.kind === 'compound') {
    sets = { new: 3, some: 4, experienced: 5 }[answers.level]
  }
  // 맨몸 동작은 무게가 가벼워 긴 휴식이 필요 없다
  const restSec = templateId.startsWith('bodyweight') ? Math.min(rx.rest, slot.kind === 'compound' ? 90 : 60) : rx.rest
  return { exerciseId: slot.id, muscle: slot.muscle, kind: slot.kind, sets, repMin: reps[0], repMax: reps[1], restSec, note: slot.note ?? '' }
}

/**
 * 목록에서 플랜을 누를 때의 답 — 장소는 그 플랜의 것, 5×5는 목표를 근력으로. 목록 칩 "약 N분"과 누른 뒤 결과가
 * 같은 답으로 `buildPlan`을 부르게 둘이 이 함수를 같이 쓴다(#150 — 칩 30분 ≠ 결과 35분이던 버그)
 */
export function browseAnswers(template: Pick<Template, 'id' | 'place'>, answers: PlanAnswers): PlanAnswers {
  return { ...answers, place: template.place, ...(template.id === 'strength-5x5' ? { goal: 'strength' as const } : {}) }
}

/** 쉬는 시간 말: 120초 이상이고 분으로 떨어지면 "2분", 아니면 "90초" — 이유 문장과 종목 줄(#150 "쉬기 2분")이 같이 쓴다 */
export function restText(sec: number): string {
  return sec >= 120 && sec % 60 === 0 ? `${sec / 60}분` : `${sec}초`
}

/** "전신 A, 전신 B" → "전신 A·B": 모든 Day 이름이 같은 앞말로 시작하면 한 번만 쓴다(#150 줄인 말 — 결과 요약) */
function dayNamesShort(names: string[]): string {
  const words = names.map((n) => n.split(' '))
  let k = 0
  while (words.every((w) => w.length > k + 1 && w[k] === words[0][k])) k += 1
  const rest = words.map((w) => w.slice(k).join(' ')).join('·')
  return k ? `${words[0].slice(0, k).join(' ')} ${rest}` : rest
}

/** `forced`는 목록에서 플랜을 직접 고른 경우 — 빈도는 답을 쓰되 2~6으로 맞춘다 */
export function buildPlan(answers: PlanAnswers, names: (id: string) => string = (id) => id, forced?: PlanTemplateId): PlanResult {
  const choice = forced ? { id: forced, daysPerWeek: Math.min(6, Math.max(2, Math.round(answers.daysPerWeek))), note: undefined } : choosePlanTemplate(answers)
  const template = PLAN_TEMPLATES.find((t) => t.id === choice.id) ?? PLAN_TEMPLATES[0]
  const reasons: PlanReason[] = [{ kind: 'plan', text: `주 ${choice.daysPerWeek}회 · ${template.why}` }]
  if (choice.note) reasons.push({ kind: 'note', text: choice.note })
  const swaps = new Set<string>()
  let dropped = 0
  const registry = registries[template.place]
  const cautions = PLAN_CAUTIONS.map((c) => c.id).filter((c) => answers.cautions.includes(c))

  const days = template.days.map((day): PlanDay => {
    const lines: PlanLine[] = []
    for (const slot of day.slots) {
      const start = answers.level === 'new' && slot.beginner ? slot.beginner : slot.id
      // 정해진 순서로, 바꿔 넣은 종목이 모든 조심 부위에 안전해질 때까지 — 누른 순서와 상관없이 같은 플랜
      let id: string | null = start
      let first: PlanCaution | undefined
      for (let guard = 0; id !== null && guard < 5; guard += 1) {
        const rules: Slot['swap'] = registry.get(id)?.swap
        const hit: PlanCaution | undefined = cautions.find((c) => rules && c in rules)
        if (!hit) break
        first ??= hit
        id = rules?.[hit] ?? null
      }
      if (first && id !== start) {
        const from = names(start)
        swaps.add(id === null ? `${withObjectParticle(cautionName[first])} 조심해서 ${from}${hasFinalConsonant(from) === true ? '은' : '는'} 뺐어요.`
          : `${withObjectParticle(cautionName[first])} 조심해서 ${from} 대신 ${withObjectParticle(names(id))} 넣었어요.`)
      }
      if (id === null || lines.some((l) => l.exerciseId === id)) continue
      lines.push(lineFor(registry.get(id) ?? { ...slot, id }, answers, template.id))
    }
    const minutes = cardioMinutes[answers.goal]
    if (minutes) lines.push({ ...cardioFor[template.place], muscle: '', kind: 'core', sets: 1, repMin: 1, repMax: 1, restSec: 0, note: '대화할 수 있을 정도의 강도', cardio: { type: cardioFor[template.place].type, minutes } })

    // 시간 맞추기: 뒤쪽 고립·코어부터 빼고, 그래도 넘으면 세트를 줄인다
    const fits = () => estimateDayMinutes(lines) <= answers.minutes
    for (let i = lines.length - 1; i >= 0 && !fits(); i -= 1) {
      if (lines[i].kind !== 'compound' && !lines[i].cardio && lines.filter((l) => !l.cardio).length > 3) { lines.splice(i, 1); dropped += 1 }
    }
    // 5×5는 이름 그대로 큰 동작 세트를 깎지 않는다(PLAN v2.9 23.2 (나)) — 그래도 넘으면 이유 줄이 말한다.
    // 고립 → 코어 → 큰 동작 순으로 한 세트씩, 시간 안에 들거나 줄일 줄(2세트 초과)이 없을 때까지 되풀이한다(#150 리뷰 — 한 바퀴만 돌고 멈추던 것)
    const keepsSets = (line: PlanLine) => template.id === 'strength-5x5' && line.kind === 'compound'
    for (let trimmed = true; trimmed && !fits();) {
      trimmed = false
      for (const kind of ['isolation', 'core', 'compound'] as const) {
        for (const line of lines) if (!fits() && line.kind === kind && !line.cardio && line.sets > 2 && !keepsSets(line)) { line.sets -= 1; trimmed = true }
      }
    }
    // 부제는 남은 종목에서 — 시간·조심할 곳으로 빠진 부위를 말하지 않게
    const groups = [...new Set(lines.filter((l) => !l.cardio).map((l) => muscleGroup[l.muscle] ?? l.muscle))]
    return { name: day.name, subtitle: groups.join(' · '), lines, minutes: estimateDayMinutes(lines) }
  })

  // 설명은 실제로 만든 줄에서 읽는다 — 5×5·맨몸처럼 처방이 바뀌어도 화면 말과 플랜이 어긋나지 않게
  const lines = days.flatMap((d) => d.lines).filter((l) => !l.cardio)
  const big = lines.find((l) => l.kind === 'compound')
  const reps = big ? (big.repMin === big.repMax ? `${big.repMin}회씩` : `${big.repMin}~${big.repMax}회`) : ''
  const rest = big ? restText(big.restSec) : ''
  const restIs = `${rest}${hasFinalConsonant(rest) === true ? '이에요' : '예요'}`
  reasons.push({ kind: 'goal', text: {
    hypertrophy: `근비대가 목표라 큰 동작은 ${reps}, 2~3회 더 할 수 있을 만큼 남기고 끝내요.`,
    strength: `근력이 목표라 큰 동작은 ${reps} 무겁게, 쉬는 시간은 ${restIs}.`,
    fatloss: `감량은 식단으로 하고, 운동은 근육을 지키도록 근비대와 같이 큰 동작 ${reps}로 해요. 끝에 유산소 ${cardioMinutes.fatloss}분을 붙였어요 — 걷기를 포함해 주 150분이 기준이에요.`,
    fitness: `체력이 목표라 가벼운 무게로 ${reps}, 끝에 유산소 ${cardioMinutes.fitness}분을 붙였어요.`,
  }[answers.goal] })
  const most = (kind: Kind) => {
    const counts = lines.filter((l) => l.kind === kind).map((l) => l.sets)
    return counts.length ? Math.max(...counts) : undefined
  }
  const [bigSets, smallSets] = [most('compound'), most('isolation')]
  const sets = bigSets === smallSets || !smallSets ? `종목당 ${bigSets ?? smallSets}세트` : `큰 동작은 ${bigSets}세트, 작은 동작은 ${smallSets}세트`
  reasons.push({ kind: 'sets', text: answers.level === 'new' ? `처음이라 ${sets}로 시작해요. 무게보다 자세가 먼저예요.` : `${sets}예요.` })
  // 시간 줄은 하나 — 결과 "한 번에" 칸(minutes)이 고른 시간을 넘으면 그 값을 말한다(#150 리뷰: "N분 안에 끝나게"가 사실이 아니던 것)
  const minutes = Math.round(Math.max(...days.map((d) => d.minutes)) / 5) * 5
  const over = minutes > answers.minutes
  if (over && template.id === 'strength-5x5') reasons.push({ kind: 'time', text: `5×5는 세트를 줄이지 않아 약 ${minutes}분 걸려요.` })
  else if (over && dropped > 0) reasons.push({ kind: 'time', text: `${answers.minutes}분에 맞추려 작은 동작 ${dropped}개를 뺐지만 약 ${minutes}분 걸려요.` })
  else if (dropped > 0) reasons.push({ kind: 'time', text: `${answers.minutes}분 안에 끝나게 작은 동작 ${dropped}개를 뺐어요.` })
  reasons.push(...[...swaps].map((text): PlanReason => ({ kind: 'caution', text })))

  const goalLabel = PLAN_GOALS.find((g) => g.id === answers.goal)?.detail ?? ''
  return {
    templateId: template.id,
    title: `주 ${choice.daysPerWeek}회 ${template.name} · ${goalLabel}`,
    // 경험은 결과 칸 "경험"이 말한다 — 요약은 Day 이름만(#150 줄인 말)
    summary: `${withObjectParticle(dayNamesShort(template.days.map((d) => d.name)))} 돌려 가며 해요`,
    daysPerWeek: choice.daysPerWeek,
    minutes,
    level: answers.level,
    reasons,
    days,
  }
}

/**
 * 플랜을 저장할 루틴 초안으로. `finalizeRoutine`을 거쳐 저장한다.
 * 주간 목표는 플랜 한 바퀴 합 × (주 횟수 ÷ Day 수) — 주 3회 A/B면 A·B·A만큼을 한 주 예산으로 본다.
 */
export function planToRoutine(plan: PlanResult, id: string, now: string, takenDayIds: Set<string>, rules: RoutineRules): RoutineTemplate {
  const routine = blankRoutine(id, now, rules)
  routine.name = plan.title
  routine.weeklySessions = plan.daysPerWeek
  const taken = new Set(takenDayIds)
  routine.days = plan.days.map((day): RoutineDay => {
    const dayId = nextDayId(taken)
    taken.add(dayId)
    const exercises = day.lines.map((line, index): RoutineExercise => ({
      exerciseId: line.exerciseId, muscle: line.muscle, group: line.cardio ? 'A' : line.kind === 'core' ? 'core' : 'A',
      sets: line.sets, repMin: line.repMin, repMax: line.repMax, restSec: line.restSec,
      plannedOrder: index + 1, optional: false, note: line.note,
      ...(line.cardio ? { cardio: line.cardio } : {}),
    }))
    return { id: dayId, name: day.name, subtitle: day.subtitle, isBuffer: false, muscleSets: {}, exercises }
  })
  const perWeek = plan.daysPerWeek / plan.days.length
  const sums: Record<MuscleKey, number> = {}
  for (const line of plan.days.flatMap((d) => d.lines)) if (!line.cardio) sums[line.muscle] = (sums[line.muscle] ?? 0) + line.sets
  routine.muscleTargets = Object.fromEntries(Object.entries(sums).map(([muscle, sets]): [MuscleKey, MuscleTarget] => [muscle, { target: Math.round(sets * perWeek), weight: 1 }]))
  routine.rules = { ...routine.rules, lowerBodyDayId: routine.days[0].id, lowerBodyMaxGapDays: NO_GUARD_GAP_DAYS }
  return routine
}
