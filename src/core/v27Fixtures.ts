import { strengthRecordKeys } from './analysis'
import type { BackupTables } from './backup'
import { exportMarkdown } from './exportMarkdown'
import { holdReasonText, judgesByRir, progressionVerdicts } from './progression'
import { DEFAULT_ROUTINE_RULES } from './routineEdit'
import { buildSession } from './sessionFactory'
import { NO_COMPENSATION, makeRecordKey } from './types'
import { buildScaleMap, isInverseKey } from './weightScale'
import type { Exercise, RoutineDay, RoutineExercise, RoutineTemplate, Session, SessionEntry, SessionMode, SetRecord } from './types'

/**
 * v2.7 PD0·PD1 테스트가 같이 쓰는 **지어낸** 옛 짐박스 모양 루틴(`LEGACY`)과 이력.
 * 종목 이름·세트·숫자는 전부 지어낸 것이다(앱 주인의 실제 루틴이 아니다). 모양만 같다:
 * `program: 'gymbox-v3'`, 정규 Day 4개(`gymbox-push·pull·lower·upper`)와 주 2·3회용 `fallbackDays` 3개(`recordDayId` 없음),
 * 종목 id `gymbox-test-*`(`custom` 없음), 힙 쓰러스트 모양의 선택 줄, 대체가 있는 종목, 코어 줄.
 */

/** 선택 줄(힙 쓰러스트 모양)만 `gymbox-hip-thrust` — 지금 코드의 `gymboxPlan`이 이 id로 빼기 때문이다. PR②에서 이 분기가 사라지면 일반 id여도 된다 */
const exId = (id: string) => (id === 'hip-thrust' ? 'gymbox-hip-thrust' : `gymbox-test-${id}`)

type Line = readonly [id: string, muscle: string, group: RoutineExercise['group'], sets: number, min: number, max: number, rest: number, extra?: { optional?: true; secondary?: string[]; subs?: string[] }]

function dayOf(id: string, name: string, lines: readonly Line[]): RoutineDay {
  const muscleSets: Record<string, number> = {}
  const exercises: RoutineExercise[] = lines.map(([machine, muscle, group, sets, repMin, repMax, restSec, extra], index) => {
    for (const m of [muscle, ...(extra?.secondary ?? [])]) muscleSets[m] = (muscleSets[m] ?? 0) + sets
    return {
      exerciseId: exId(machine), muscle, group, sets, repMin, repMax, restSec, plannedOrder: index + 1,
      optional: extra?.optional === true, note: '',
      ...(extra?.secondary ? { secondaryMuscles: extra.secondary } : {}),
      ...(extra?.subs ? { substituteExerciseIds: extra.subs.map(exId) } : {}),
    }
  })
  return { id: `gymbox-${id}`, name, subtitle: '', isBuffer: false, exercises, muscleSets }
}

const press: Line = ['press', '가슴', 'A', 3, 8, 12, 150]
const fly: Line = ['fly', '가슴', 'B', 2, 12, 15, 90]
const lateral: Line = ['lateral', '측면어깨', 'B', 3, 12, 20, 105]
const pulldown: Line = ['pulldown', '광배', 'A', 3, 8, 12, 150]
const row: Line = ['row', '광배', 'B', 2, 12, 15, 105, { subs: ['row-alt'] }]
const curl: Line = ['curl', '이두', 'B', 2, 10, 15, 90]
const legPress: Line = ['legpress', '대퇴사두근', 'A', 3, 12, 20, 150, { secondary: ['대둔근'] }]
const legCurl: Line = ['legcurl', '햄스트링', 'B', 3, 10, 15, 105]
const hip: Line = ['hip-thrust', '대둔근', 'A', 2, 12, 15, 120, { optional: true }]
const deadBug: Line = ['deadbug', '복근·코어', 'core', 2, 10, 12, 60]
const with2 = (line: Line): Line => [line[0], line[1], line[2], 2, line[4], line[5], line[6], line[7]]

/** 옛 모양 — `program`은 v2.7 PD3에서 타입에서 지웠고 `legacyData.ts`만 지역 타입으로 읽는다 */
export const LEGACY: RoutineTemplate & { program?: string } = {
  id: 'gymbox-test-routine', name: '테스트 짐박스 루틴', version: '3.0', seedRevision: 1, createdAt: '2026-12-07T00:00:00+09:00', isActive: true,
  program: 'gymbox-v3',
  days: [
    dayOf('push', 'Day 1 · Push', [press, fly, lateral]),
    dayOf('pull', 'Day 2 · Pull', [pulldown, row]),
    dayOf('lower', 'Day 3 · Lower', [legPress, legCurl, hip, deadBug]),
    dayOf('upper', 'Day 4 · Upper', [['press', '가슴', 'A', 3, 10, 15, 150], ['pulldown', '광배', 'A', 2, 10, 15, 120], curl]),
  ],
  fallbackDays: [
    dayOf('upper-a', 'Upper A', [press, with2(pulldown), curl]),
    dayOf('full-a', '전신 A', [with2(press), with2(legPress), with2(legCurl)]),
    dayOf('full-b', '전신 B', [with2(pulldown), with2(legPress), with2(legCurl)]),
  ],
  muscleTargets: Object.fromEntries(['가슴', '측면어깨', '광배', '이두', '대퇴사두근', '햄스트링', '대둔근', '복근·코어'].map((m) => [m, { target: 6, weight: 1 }])),
  rules: { ...DEFAULT_ROUTINE_RULES, lowerBodyDayId: 'gymbox-lower', progressionNote: '테스트용' },
}

const machine = (id: string, name: string, extra: Partial<Exercise> = {}): Exercise => ({
  id: exId(id), name, shortName: name, cueTip: '지어낸 큐', compensationSigns: ['반동'], ...extra,
})
export const LEGACY_EXERCISES: Exercise[] = [
  machine('press', '테스트 프레스'), machine('fly', '테스트 플라이'), machine('lateral', '테스트 레터럴'),
  machine('pulldown', '테스트 풀다운'), machine('row', '테스트 로우', { substitutes: [{ exerciseId: exId('row-alt') }] }), machine('row-alt', '테스트 대체 로우'),
  machine('curl', '테스트 컬'), machine('legpress', '테스트 레그프레스'), machine('legcurl', '테스트 레그컬'),
  machine('hip-thrust', '테스트 힙 쓰러스트'), machine('deadbug', '테스트 코어', { allowZeroWeight: true }),
]

type E = { id: string; day?: string; sets: readonly (readonly [weight: number, reps: number, rir?: number])[]; planned?: number; generated?: number; sub?: string; sensory?: 0 | 1 | 2 | 3 }

function gSession(id: string, date: string, dayId: string, mode: SessionMode, entries: E[]): Session {
  const startedAt = `${date}T18:00:00.000Z`
  return {
    id, date, dayId, routineId: LEGACY.id, mode, startedAt, endedAt: `${date}T19:00:00.000Z`,
    entries: entries.map((e, i): SessionEntry => {
      const own = makeRecordKey(exId(e.sub ?? e.id), dayId)
      const sets: SetRecord[] = e.sets.map(([weight, reps, rir]) => ({ weight, reps, done: true, doneAt: startedAt, ...(rir === undefined ? {} : { rir }) }))
      return {
        recordKey: own, plannedOrder: i + 1, performedOrder: i + 1, firstSetAt: startedAt, sets, compensation: NO_COMPENSATION, skipped: false,
        ...(e.sensory === undefined ? {} : { sensoryScore: e.sensory }),
        ...(e.sub ? { substituteFor: makeRecordKey(exId(e.id), dayId) } : {}),
        ...(e.planned === undefined ? {} : { plannedSets: e.planned }),
        ...(e.generated === undefined ? {} : { generatedSets: e.generated }),
      }
    }),
  }
}

/** 시작 전·적응 1·2주차(줄인 세트)·정규·디로드·복귀·B그룹·대체·주 3회 Day. 날짜 순서가 아니라 이름순으로 읽으면 된다 */
export const LEGACY_SESSIONS: Session[] = [
  // 시작(2026-12-07) 전 — plannedSets가 없던 옛 세션. 조건을 다 채워도 적응 전이라 보류
  gSession('g-1205', '2026-12-05', 'gymbox-push', 'normal', [
    { id: 'press', sets: [[50, 12, 1], [50, 12, 1], [50, 12, 1]] }, { id: 'fly', sets: [[30, 15, 2], [30, 15, 2]] }, { id: 'lateral', sets: [[10, 20, 2], [10, 20, 2], [10, 20, 2]] },
  ]),
  // 1주차 — 줄인 세트(계획 3 → 2). 세트 부족 보류
  gSession('g-1209', '2026-12-09', 'gymbox-pull', 'normal', [
    { id: 'pulldown', sets: [[40, 12, 1], [40, 12, 1]], planned: 3, generated: 2 }, { id: 'row', sets: [[30, 15, 2]], planned: 2, generated: 1 },
  ]),
  // 2주차 — 플라이는 계획 세트를 다 채운 줄(적응 보류), 나머지는 줄인 세트
  gSession('g-1216', '2026-12-16', 'gymbox-push', 'normal', [
    { id: 'press', sets: [[50, 12, 1], [50, 12, 1]], planned: 3, generated: 2 }, { id: 'fly', sets: [[30, 15, 2], [30, 15, 2]], planned: 2, generated: 2 },
    { id: 'lateral', sets: [[10, 20, 2], [10, 20, 2]], planned: 3, generated: 2 },
  ]),
  // 정규 — RIR 범위 안(증량) / RIR 없음 / 무게 섞임(레터럴은 무게를 올리고 감각 1점 — Phase 2의 B그룹 복귀 경고 조건, 짐박스는 안내하지 않는다)
  gSession('g-1223', '2026-12-23', 'gymbox-push', 'normal', [
    { id: 'press', sets: [[60, 12, 1], [60, 12, 1], [60, 12, 1]], planned: 3, generated: 3 }, { id: 'fly', sets: [[30, 15], [30, 15]], planned: 2, generated: 2 },
    { id: 'lateral', sets: [[10, 20, 2], [12, 20, 2], [10, 20, 2]], planned: 3, generated: 3, sensory: 1 },
  ]),
  // 디로드 — 프레스는 세트 부족, 플라이는 세트를 다 채워 디로드라서 보류
  gSession('g-1224', '2026-12-24', 'gymbox-push', 'deload', [
    { id: 'press', sets: [[60, 12, 1], [60, 12, 1]], planned: 3, generated: 2 }, { id: 'fly', sets: [[30, 15, 1], [30, 15, 1]], planned: 2, generated: 2 },
  ]),
  // 하체 — 하체 A RIR 3(증량), 하체 B RIR 범위 밖(보류), 코어는 판정 없음
  gSession('g-1225', '2026-12-25', 'gymbox-lower', 'normal', [
    { id: 'legpress', sets: [[100, 20, 3], [100, 20, 3], [100, 20, 3]], planned: 3, generated: 3 },
    { id: 'legcurl', sets: [[50, 15, 2], [50, 15, 2], [50, 15, 4]], planned: 3, generated: 3 },
    { id: 'deadbug', sets: [[0, 12], [0, 12]], planned: 2, generated: 2 },
  ]),
  // 상체 — B그룹(컬)도 증량
  gSession('g-1226', '2026-12-26', 'gymbox-upper', 'normal', [
    { id: 'press', sets: [[60, 15, 1], [60, 15, 1], [60, 15, 1]], planned: 3, generated: 3 }, { id: 'pulldown', sets: [[40, 15, 1], [40, 15, 2]], planned: 2, generated: 2 },
    { id: 'curl', sets: [[15, 15, 1], [15, 15, 1]], planned: 2, generated: 2 },
  ]),
  // 대체 수행 — 로우를 대체 기구로. 원 종목(B그룹)을 따라 판정
  gSession('g-1227', '2026-12-27', 'gymbox-pull', 'normal', [
    { id: 'pulldown', sets: [[40, 12, 1], [40, 12, 1], [40, 12, 1]], planned: 3, generated: 3 },
    { id: 'row', sub: 'row-alt', sets: [[30, 15, 2], [30, 15, 2]], planned: 2, generated: 2 },
  ]),
  // 하체 A RIR이 모자란 경우(문구 "RIR 3 이상")
  gSession('g-1229', '2026-12-29', 'gymbox-lower', 'normal', [
    { id: 'legpress', sets: [[100, 20, 2], [100, 20, 3], [100, 20, 3]], planned: 3, generated: 3 },
  ]),
  // 저장된 계획 세트(4)가 지금 루틴의 세트 수(3)보다 많은 세션 — 판정은 저장된 값을 따라 세트 부족으로 보류한다
  gSession('g-1230', '2026-12-30', 'gymbox-lower', 'normal', [
    { id: 'legcurl', sets: [[50, 15, 2], [50, 15, 2], [50, 15, 2]], planned: 4, generated: 3 },
  ]),
  // 주 3회용 Day(`gymbox-upper-a`)의 세션
  gSession('g-1231', '2026-12-31', 'gymbox-upper-a', 'normal', [
    { id: 'press', sets: [[60, 12, 1], [60, 12, 1], [60, 12, 1]], planned: 3, generated: 3 }, { id: 'curl', sets: [[15, 15, 1], [15, 15, 1]], planned: 2, generated: 2 },
  ]),
  // 복귀 — 프레스는 세트 부족, 플라이는 다 채워 복귀라서 보류
  gSession('g-0120', '2027-01-20', 'gymbox-push', 'return', [
    { id: 'press', sets: [[50, 12, 2], [50, 12, 2]], planned: 3, generated: 2 }, { id: 'fly', sets: [[25, 15, 2], [25, 15, 2]], planned: 2, generated: 2 },
  ]),
]

export const LEGACY_SETTINGS = [{ key: 'activeRoutineId', value: LEGACY.id }, { key: 'gymboxFrequency', value: 4 }]

export function legacyTables(routine: RoutineTemplate = LEGACY, sessions: Session[] = LEGACY_SESSIONS): BackupTables {
  return { routines: [routine], exercises: LEGACY_EXERCISES, sessions, exerciseNotes: [], dietPlans: [], dietDays: [], settings: LEGACY_SETTINGS }
}

const stable = (v: unknown) => JSON.stringify(v)
/** 증량 판정은 Phase 0(짐박스는 Phase 0 보류가 없다), 다음 세션 프리필은 Phase 2(B그룹 안내가 켜지는 단계 — 짐박스는 안내하지 않는다) */
const LEGACY_PHASE = 0
const NEXT_PHASE = 2

/**
 * 짐박스 경로 골든 (PD0). 세션별 판정·내보내기·B그룹 차트 키·다음 세션 entry를 JSON 문자열로 낸다.
 * PR①: `LEGACY` 그대로의 지금 코드가 낸 값. PR②: `upgradeLegacyData`를 건 루틴 + 일반 코드가 **같은 값**을 내야 한다.
 */
export function legacySnapshot(routine: RoutineTemplate, exercises: Exercise[], sessions: Session[] = LEGACY_SESSIONS): Record<string, string> {
  const catalog = new Map(exercises.map((e) => [e.id, e]))
  const out: Record<string, string> = {}

  out.progressionVerdicts = stable(sessions.map((s) => [s.id, [...progressionVerdicts(s, routine, LEGACY_PHASE, undefined, catalog)].map(([key, v]) => [key, v, v.kind === 'hold' ? holdReasonText(v.reason) : null])]))
  out.strengthRecordKeys = stable(strengthRecordKeys(sessions, routine, { includeB: true }))

  // 내보내기: 머리말(루틴 이름·범위)은 빼고 세션 부분만 — 시각은 시간대에 기대므로 가린다
  const md = exportMarkdown({ sessions, routine, catalog, phase: LEGACY_PHASE, range: { from: '2026-12-01', to: '2027-01-31' } })
  out.exportMarkdown = md.replace(/\[\d\d:\d\d–\d\d:\d\d, /g, '[시각, ')

  // 다음 세션: 적응이 끝난 뒤(2026-12-28·2027-01-21)의 오늘 Day 4개. 세트를 줄이지 않고 RIR 줄은 프리필이 무게를 올리지 않는다(`startWorkout`과 같은 인자)
  for (const [today, cut] of [['2026-12-28', '2026-12-27'], ['2027-01-21', '2027-01-20']] as const) {
    const history = sessions.filter((s) => s.date <= cut)
    out[`next@${today}`] = stable(routine.days.map((day) => {
      const { session, prefills } = buildSession({
        routine, day, now: new Date(`${today}T12:00:00.000Z`), today, sessions: history, sessionId: 'next', mode: 'normal', phase: NEXT_PHASE,
        scales: buildScaleMap([], routine.rules.weightIncrementKg), isInverse: (key) => isInverseKey(catalog, key),
        allowsZeroWeight: (id) => catalog.get(id)?.allowZeroWeight === true,
        preventPrefillIncrease: (line) => judgesByRir(routine, line),
      })
      // 프리필의 지난 판정·증량 제안·B그룹 안내도 같이 — 짐박스는 B그룹 안내가 없고 판정은 저장된 plannedSets를 따른다
      const prefill = [...prefills].map(([key, p]) => [key, p.lastVerdict, p.progression, p.bGroup])
      return [day.id, session.entries.map((e) => [e.recordKey, e.sets.map((s) => [s.weight, s.reps])]), prefill]
    }))
  }
  return out
}
