import { daysBetween, weekStart, weekdayKo } from './dates'
import { strengthSessions } from './derive'
import { BUNDLED_ROUTINE } from './seed'
import type { Exercise, RoutineDay, RoutineExercise, RoutineTemplate, Session } from './types'

export const GYMBOX_ID = 'gymboxx-jeongja-v3'
export const GYMBOX_START = '2026-12-07'

type Machine = readonly [id: string, name: string, shortName: string, cue: string, substitutes?: readonly string[]]
const machines: readonly Machine[] = [
  ['incline', 'Hammer Strength MTS 인클라인 프레스', '해머 MTS 인클라인 프레스', '견갑과 몸통을 안정시키고 좌우를 균등하게 밀어요.', ['usp-incline', 'super-incline']],
  ['wide-chest', 'Technogym Pure 와이드 체스트', '테크노짐 와이드 체스트', '어깨가 편한 범위까지만 깊게 내려요.', ['optima-chest']],
  ['pec-fly', 'Panatta X-Pression 펙 플라이', '파나타 펙 플라이', '팔꿈치 각도를 유지하고 가슴이 늘어나는 범위를 통제해요.', ['lf-pec-fly']],
  ['shoulder', 'Hammer Strength MTS 숄더 프레스', '해머 MTS 숄더 프레스', '몸통을 패드에 고정하고 어깨가 편한 궤적으로 밀어요.', ['technogym-shoulder', 'hoist-shoulder']],
  ['lateral', 'Precor Discovery 레터럴 레이즈', '프리코 레터럴 레이즈', '목에 힘을 빼고 반동 없이 팔꿈치로 패드를 밀어요.', ['freemotion-lateral']],
  ['overhead', '케이블 오버헤드 트라이셉스 익스텐션', '케이블 오버헤드 익스텐션', 'FreeMotion 또는 Panatta 케이블로 삼두 장두의 이완을 통제해요.', ['panatta-triceps']],
  ['front-pulldown', 'Hammer Strength MTS 프런트 풀다운', '해머 MTS 프런트 풀다운', '상체를 과도하게 젖히지 않고 팔꿈치를 몸통 쪽으로 당겨요.', ['panatta-pulldown', 'wide-pulldown']],
  ['low-row', 'Hammer Strength ISO 로우로우', '해머 ISO 로우로우', '가슴 패드를 사용하고 허리나 발로 반동을 만들지 않아요.', ['pure-row']],
  ['pullover', 'USP Classic 풀오버', 'USP Classic 풀오버', '팔꿈치 굽힘을 최소화하고 어깨로 당겨요.', ['cable-pulldown']],
  ['rear-fly', 'Star Trac Impact 델토이드 플라이', '스타트랙 델토이드 플라이', '목의 긴장을 줄이고 팔꿈치를 지나치게 높이지 않아요.', ['cable-reverse-fly']],
  ['curl', 'Panatta X-Pression 암컬', '파나타 암컬', '팔과 몸통을 고정하고 이완을 천천히 통제해요.', ['lf-curl']],
  ['leg-press', 'Panatta X-Pression 시티드 레그프레스', '파나타 시티드 레그프레스', '교정 깔창을 착용하고 발 전체를 댄 채 통증 없는 범위에서 수행해요.', ['lf-leg-press']],
  ['leg-curl', 'Panatta X-Pression 시티드 레그컬', '파나타 시티드 레그컬', '허벅지를 고정하고 햄스트링이 늘어나는 구간을 통제해요.', ['lf-leg-curl']],
  ['leg-extension', 'Panatta X-Pression 레그 익스텐션', '파나타 레그 익스텐션', '반동 없이 대퇴사두근으로 들어요.'],
  ['hip-thrust', 'Booty Builder 힙 쓰러스트', 'Booty Builder 힙 쓰러스트', '레그프레스 적응 후 발에 부담이 없을 때 추가해요.', ['panatta-glute']],
  ['abductor', 'Panatta X-Pression 아웃타이', '파나타 아웃타이', '골반을 고정하고 반동 없이 벌려요.'],
  ['crunch', 'Hammer Strength MTS 앱도미널 크런치', '해머 MTS 앱도미널 크런치', '통제된 동작으로 복직근을 수축해요.', ['panatta-abdominal']],
  ['dead-bug', '데드버그', '데드버그', '허리가 바닥에서 과도하게 뜨지 않게 좌우로 각 반복수를 수행해요.'],
  ['high-row', 'Hammer Strength MTS 하이로우', '해머 MTS 하이로우', '몸통을 고정하고 팔꿈치를 대각선으로 당겨요.', ['dynamic-row']],
  ['hammer-curl', '덤벨 해머 컬', '덤벨 해머 컬', '덤벨 한 개의 무게를 적고 몸통 반동을 줄여요.'],
  ['pushdown', '케이블 트라이셉스 푸쉬다운', '케이블 푸쉬다운', '팔꿈치 위치를 고정하고 끝까지 통제해요.', ['panatta-triceps', 'hoist-dip']],
]

const alternatives: Record<string, string> = {
  'usp-incline': 'USP 인클라인 체스트',
  'super-incline': 'Hammer Strength 슈퍼 인클라인',
  'optima-chest': 'Life Fitness Optima 체스트 프레스',
  'lf-pec-fly': 'Life Fitness 펙 플라이',
  'technogym-shoulder': 'Technogym 숄더 프레스',
  'hoist-shoulder': 'Hoist 숄더 프레스',
  'freemotion-lateral': 'FreeMotion 케이블 레터럴 레이즈',
  'cable-reverse-fly': '케이블 리버스 플라이',
  'panatta-pulldown': 'Panatta 랫풀다운',
  'wide-pulldown': 'Hammer Strength 와이드 풀다운',
  'cable-pulldown': '케이블 암 풀다운',
  'pure-row': 'Technogym Pure 로우',
  'dynamic-row': 'Dynamic 인클라인 레버 로우',
  'lf-curl': 'Life Fitness 바이셉스 컬',
  'panatta-triceps': 'Panatta 트라이셉스',
  'hoist-dip': 'Hoist 시티드 딥',
  'lf-leg-press': 'Life Fitness 시티드 레그프레스',
  'lf-leg-curl': 'Life Fitness 라잉 레그컬',
  'panatta-glute': 'Panatta 글루트',
  'panatta-abdominal': 'Panatta 업도미널',
}

const exerciseId = (id: string) => `gymbox-${id}`
export const GYMBOX_HIP_THRUST = exerciseId('hip-thrust')
export const GYMBOX_CATALOG: Exercise[] = [
  ...machines.map(([id, name, shortName, cueTip, subs]): Exercise => ({
    id: exerciseId(id), name, shortName, cueTip,
    compensationSigns: ['반동', '가동범위 감소', '자세 흐트러짐'],
    ...(subs ? { substitutes: subs.map((sub) => ({ exerciseId: exerciseId(sub) })) } : {}),
    ...(id === 'dead-bug' ? { allowZeroWeight: true } : {}),
  })),
  ...Object.entries(alternatives).map(([id, name]): Exercise => ({
    id: exerciseId(id), name, shortName: name,
    cueTip: '기구 세팅과 실제 표시 중량을 확인하고 기록해요.',
    compensationSigns: ['반동', '가동범위 감소', '자세 흐트러짐'],
  })),
]

export const GYMBOX_CHECKLIST = ['incline', 'wide-chest', 'pec-fly', 'front-pulldown', 'low-row', 'high-row', 'pullover', 'shoulder', 'lateral', 'rear-fly', 'curl', 'leg-press', 'leg-curl', 'leg-extension', 'abductor', 'hip-thrust', 'crunch'].map(exerciseId)

type Line = readonly [id: string, muscle: string, group: RoutineExercise['group'], sets: number, min: number, max: number, rest: number, note?: string]
function day(id: string, name: string, subtitle: string, lines: readonly Line[]): RoutineDay {
  const muscleSets: Record<string, number> = {}
  const exercises = lines.map(([machine, muscle, group, sets, repMin, repMax, restSec, note], index) => {
    muscleSets[muscle] = (muscleSets[muscle] ?? 0) + sets
    const secondaryMuscles = machine === 'leg-press' ? ['대둔근'] : undefined
    for (const secondary of secondaryMuscles ?? []) muscleSets[secondary] = (muscleSets[secondary] ?? 0) + sets
    return { exerciseId: exerciseId(machine), muscle, secondaryMuscles, group, sets, repMin, repMax, restSec, plannedOrder: index + 1, optional: machine === 'hip-thrust', note: note ?? '' }
  })
  return { id: `gymbox-${id}`, name, subtitle, isBuffer: false, exercises, muscleSets }
}

const push: Line[] = [
  ['incline', '상부가슴', 'A', 3, 8, 12, 150],
  ['wide-chest', '가슴', 'A', 3, 8, 12, 150],
  ['pec-fly', '가슴', 'B', 2, 12, 15, 90],
  ['shoulder', '전면어깨', 'A', 2, 8, 12, 120],
  ['lateral', '측면어깨', 'B', 4, 12, 20, 105],
  ['overhead', '삼두', 'B', 2, 10, 15, 90],
]
const pull: Line[] = [
  ['front-pulldown', '광배', 'A', 3, 8, 12, 150],
  ['low-row', '등 두께', 'A', 3, 8, 12, 150],
  ['pullover', '광배', 'B', 2, 12, 15, 105],
  ['rear-fly', '후면어깨', 'B', 3, 12, 20, 105],
  ['curl', '이두·상완근', 'B', 3, 10, 15, 90],
]
const lower: Line[] = [
  ['leg-press', '대퇴사두근', 'A', 3, 12, 20, 150, '교정 깔창 · 낮은 중량 · 처음 RIR 3 이상'],
  ['leg-curl', '햄스트링', 'B', 3, 10, 15, 105, '교정 깔창 · RIR 2~3'],
  ['leg-extension', '대퇴사두근', 'B', 2, 12, 20, 105, 'RIR 2~3'],
  ['hip-thrust', '대둔근', 'A', 2, 12, 15, 120, '레그프레스 적응 후 · 발 상태 우선'],
  ['abductor', '중둔근', 'B', 2, 15, 20, 90, 'RIR 2~3'],
  ['crunch', '복근·코어', 'B', 3, 10, 15, 90],
  ['dead-bug', '복근·코어', 'core', 2, 10, 12, 60, '좌우 각각 10~12회'],
]
const upper: Line[] = [
  ['incline', '상부가슴', 'A', 3, 10, 15, 150],
  ['high-row', '등 두께', 'A', 3, 8, 12, 150],
  ['front-pulldown', '광배', 'A', 2, 10, 15, 120],
  push[4],
  ['rear-fly', '후면어깨', 'B', 2, 12, 20, 90],
  ['hammer-curl', '이두·상완근', 'B', 2, 10, 15, 90],
  ['pushdown', '삼두', 'B', 2, 10, 15, 90],
]
const cardio = '좌식 사이클 20~25분 · 대화 가능한 강도'
const lowerNote = '교정 깔창 · 발 상태와 중량 제한 우선 · 휴식 또는 가벼운 사이클'
const days = [
  day('push', 'Day 1 · Push', `가슴 · 어깨 · 삼두 / ${cardio}`, push),
  day('pull', 'Day 2 · Pull', `등 · 후면어깨 · 이두 / ${cardio}`, pull),
  day('lower', 'Day 3 · Lower & Core', lowerNote, lower),
  day('upper', 'Day 4 · Aesthetic Upper', `상체 / ${cardio}`, upper),
]

function withSets(line: Line, sets: number): Line {
  const [id, muscle, group, , min, max, rest, note] = line
  return [id, muscle, group, sets, min, max, rest, note]
}

const reduced = [
  day('upper-a', 'Upper A', `가슴 · 등 · 어깨 · 팔 / ${cardio}`, [
    push[0], pull[0], withSets(push[1], 2), withSets(pull[1], 2),
    withSets(push[4], 3), withSets(pull[3], 2), withSets(pull[4], 2), push[5],
  ]),
  day('full-a', '전신 A', lowerNote, [push[0], pull[0], push[4], lower[0], lower[1]].map((line) => withSets(line, 2))),
  day('full-b', '전신 B', lowerNote, [push[0], pull[1], push[4], lower[0], lower[1]].map((line) => withSets(line, 2))),
]
const nominalTargets = { 상부가슴: 6, 가슴: 5, 광배: 7, '등 두께': 6, 측면어깨: 8, 후면어깨: 5, 전면어깨: 2, '이두·상완근': 5, 삼두: 4, 대퇴사두근: 5, 햄스트링: 3, 대둔근: 5, 중둔근: 2, '복근·코어': 5 }

/** 짐박스 루틴을 이 기기에 한 번 깔았는지. 깐 뒤에는 사용자가 지워도 다시 깔지 않는다(웹 시절 seededRoutineRevision과 다른 키) */
export const GYMBOX_INSTALLED_KEY = 'gymboxInstalled'

export const GYMBOX_ROUTINE: RoutineTemplate = {
  id: GYMBOX_ID, name: 'GYMBOXX 분당정자점 · 피지크 v3.0', version: '3.0',
  seedRevision: 1, createdAt: '2026-12-07T00:00:00+09:00', isActive: true,
  program: 'gymbox-v3',
  days, fallbackDays: reduced,
  muscleTargets: Object.fromEntries(Object.entries(nominalTargets).map(([key, sets]) => [key, {
    target: sets, weight: ['상부가슴', '광배', '측면어깨'].includes(key) ? 1 : 0.5,
  }])),
  rules: {
    ...BUNDLED_ROUTINE.rules,
    lowerBodyDayId: days[2].id,
    progressionNote: '자세·가동범위·목표 RIR을 유지하며 모든 계획 세트에서 상한에 도달하면 최소 단위 증량을 검토합니다. 하체는 중량 제한과 발 상태가 우선입니다.',
  },
}

export type GymboxFrequency = 2 | 3 | 4

export function gymboxSchedule(routine: RoutineTemplate, frequency: GymboxFrequency): { day: RoutineDay; weekday: number }[] {
  const source = [...routine.days, ...routine.fallbackDays]
  const schedule: [string, number][] = frequency === 2
    ? [['full-a', 0], ['full-b', 3]]
    : frequency === 3
      ? [['upper-a', 0], ['lower', 3], ['upper', 5]]
      : [['push', 0], ['pull', 1], ['lower', 3], ['upper', 5]]
  const selected = schedule.flatMap(([id, weekday]) => {
    const match = source.find((d) => d.id === `gymbox-${id}`)
    return match ? [{ day: match, weekday }] : []
  })
  return selected.length > 0 ? selected : routine.days.map((day, index) => ({ day, weekday: index }))
}

export function gymboxNextDay(routine: RoutineTemplate, sessions: Session[], date: string, frequency: GymboxFrequency) {
  const plan = gymboxSchedule(routine, frequency)
  const monday = weekStart(date)
  const completed = new Set(strengthSessions(sessions).filter((s) => s.routineId === routine.id && s.date >= monday && s.date <= date).map((s) => s.dayId))
  const weekday = daysBetween(monday, date)
  const pending = plan.filter(({ day }) => !completed.has(day.id))
  const match = pending.find((item) => item.weekday === weekday) ?? pending[0] ?? plan[0]
  const reason = pending.length === 0
    ? '이번 주 계획 완료 · 다음 주 첫 운동'
    : match.weekday > weekday
      ? `다음 계획은 ${['월', '화', '수', '목', '금', '토', '일'][match.weekday]}요일 · 오늘 ${weekdayKo(date)}요일`
      : match.weekday === weekday ? '오늘의 짐박스 계획' : '이번 주에 아직 완료하지 않은 운동'
  return { day: match.day, reason }
}

export function gymboxAdaptation(date: string) {
  if (date < GYMBOX_START) return 0
  const elapsed = daysBetween(GYMBOX_START, date)
  return elapsed < 7 ? 1 : elapsed < 14 ? 2 : 3
}

export function gymboxPlan(day: RoutineDay, date: string, includeHipThrust: boolean) {
  const week = gymboxAdaptation(date)
  const exercises = day.exercises.filter((e) => includeHipThrust && week >= 3 || e.exerciseId !== GYMBOX_HIP_THRUST)
  const counts = exercises.map((e) => e.sets)
  if (week <= 1) return new Map(exercises.map((e) => [e.exerciseId, Math.min(2, Math.ceil(e.sets / 2))]))
  if (week === 2) {
    const target = Math.round(counts.reduce((sum, n) => sum + n, 0) * 0.75)
    const reduced = counts.map((n) => Math.max(1, Math.floor(n * 0.75)))
    const byRemainder = counts.map((n, i) => ({ i, rest: n * 0.75 - reduced[i] })).sort((a, b) => b.rest - a.rest)
    let remaining = target - reduced.reduce((sum, n) => sum + n, 0)
    for (const { i } of byRemainder) {
      if (remaining <= 0) break
      if (reduced[i] < counts[i]) { reduced[i] += 1; remaining -= 1 }
    }
    return new Map(exercises.map((e, i) => [e.exerciseId, reduced[i]]))
  }
  return new Map(exercises.map((e) => [e.exerciseId, e.sets]))
}

export function gymboxManualWeight(exercise: RoutineExercise) {
  return ['대퇴사두근', '햄스트링', '대둔근', '중둔근'].includes(exercise.muscle)
}
