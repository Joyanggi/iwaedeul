import { describe, expect, it } from 'vitest'
import { expectedExposures, keyARecordKeys, muscleBars } from './dashboard'
import { weeklyVolume } from './derive'
import { buildPrefill, defaultSetFor } from './prefill'
import { progressionVerdicts } from './progression'
import { resolveMuscleTargets, takenDayIds } from './routineEdit'
import { BUNDLED_EXERCISES } from './seed'
import { strengthRecordKeys } from './analysis'
import { suggestNextDay } from './suggestNextDay'
import { ROUTINE_BEFORE_V29D } from './testFixtures'
import { makeRecordKey, recordDayIdOf } from './types'
import type { Exercise, RoutineTemplate } from './types'
import { goldenHistory, planRoutine } from './v26Fixtures'
import golden from './v26.golden.json'
import golden29c from './v29c-v26.golden.json'
import golden29d from './v29d-v26.golden.json'

/**
 * v2.6 WK0 — 일반 루틴 판정 골든 (WK1보다 먼저 커밋).
 *
 * 주차형(WK1)이 판정 경로(findRoutineExercise·expectedExposures·keyARecordKeys·resolveMuscleTargets·
 * takenDayIds·분석 순서 맵·내보내기)를 건드려도 **`week`가 없는 루틴의 답은 그대로**임을 고정한다.
 * `v26.golden.json`은 WK1 이전 코드로 만든 표이고 이후 커밋에서 고치지 않는다(리뷰어가 diff로 본다).
 * 루틴 셋: 피지크 JSON 픽스처 · 기본 답의 planToRoutine · (따로 describe) 짐박스.
 * 번들 루틴(BUNDLED_ROUTINE)은 골든 입력으로 쓰지 않는다 — 이슈 #102가 지워도 골든이 남는다.
 */


const stable = (v: unknown) => JSON.stringify(v)
const catalogOf = (list: Exercise[]) => new Map(list.map((e) => [e.id, e]))

/** 루틴 하나의 판정 결과를 키별 JSON 문자열로. 시각은 고정(`now`)이고 시간대에 기대는 것은 없앤다 */
export function goldenSnapshot(routine: RoutineTemplate, exercises: Exercise[]): Record<string, string> {
  const all = goldenHistory(routine)
  const catalog = catalogOf(exercises)
  const out: Record<string, string> = {}

  // 제안: 직후 · 10일 · 20일 공백 · 복귀 세션 다음 날
  for (const today of ['2026-10-24', '2026-11-02', '2026-11-12', '2026-11-17']) {
    const sessions = all.filter((s) => s.date <= today)
    const s = suggestNextDay({ sessions, routine, today, now: new Date(`${today}T12:00:00.000Z`) })
    out[`suggest@${today}`] = stable({ rule: s.rule, day: s.day.id, reason: s.reason, scores: s.scores, gapDays: s.gapDays, returnStep: s.returnStep })
  }

  // 볼륨·빈도
  for (const today of ['2026-10-21', '2026-10-23']) {
    const sessions = all.filter((s) => s.date <= today)
    out[`muscleBars@${today}`] = stable(muscleBars(sessions, routine, today))
    out[`weeklyVolume@${today}`] = stable(weeklyVolume(sessions, routine, today))
  }
  out.expectedExposures = stable(Object.keys(routine.muscleTargets).map((m) => [m, expectedExposures(routine, m)]))

  // 키·순서
  out.keyARecordKeys = stable(keyARecordKeys(routine))
  out.strengthRecordKeys = stable(strengthRecordKeys(all, routine))

  // 루틴 저장
  out.resolveMuscleTargets = stable(resolveMuscleTargets(routine))
  out.takenDayIds = stable([...takenDayIds([routine], all, routine)].sort())

  // 판정
  out.progressionVerdicts = stable(all.map((s) => [s.id, [...progressionVerdicts(s, routine, all, undefined, catalog)]]))

  // 프리필
  const prefill: unknown[] = []
  for (const day of routine.days) {
    for (const ex of day.exercises) {
      if (ex.cardio) continue
      const recordKey = makeRecordKey(ex.exerciseId, recordDayIdOf(day))
      const p = buildPrefill({ sessions: all, routine, recordKey, routineExercise: ex })
      prefill.push([recordKey, p, (['normal', 'return', 'deload'] as const).map((m) => [0, 1, 2].map((i) => defaultSetFor(p, i, ex, m)))])
    }
  }
  out.prefill = stable(prefill)
  return out
}

/** 골든 파일의 키가 모자라거나 남지 않게 — 키 목록도 고정이다 */
function check(name: string, actual: Record<string, string>) {
  // v2.9 ⓪b: Markdown 내보내기를 지워 골든의 exportMarkdown 키는 비교하지 않는다(골든 파일은 고치지 않는다)
  const { exportMarkdown: _removed, ...want } = (golden as Record<string, Record<string, string>>)[name]
  void _removed
  expect(Object.keys(actual)).toEqual(Object.keys(want))
  // v2.9 ⓪c(사람 결정 2026-12-11): 증량·감량 규칙을 바꿔 판정·프리필 칸은 v29c-v26 골든과 비교한다(⓪c가 만든 표, 이후 커밋에서 고치지 않는다)
  const judged = (golden29c as Record<string, Record<string, string>>)[name]
  // v2.9 ⓪d: 볼륨 예산 공급량을 저장된 muscleSets 대신 종목(보조 0.5)에서 센다. 골든 입력 planToRoutine은 finalize 전(muscleSets {})이라
  // 옛 제안은 공급 0으로 '목표 충족'이었다 — 앱은 finalize한 루틴을 쓰므로 실제 제안은 같다.
  // 또 ⓪d-6이 기본 플랜 전신 B에 RDL을 넣어 planToRoutine 입력이 바뀌었다(plan 칸 다수). 바뀐 칸만 v29d-v26 골든과 비교한다
  const shares = (golden29d as Record<string, Record<string, string>>)[name] ?? {}
  // v2.9 ⓪d: 빈도 미달 판정을 지워 muscleBars에서 underFrequency 칸만 빠진다
  const noFrequency = (v: string) => v.replace(/,"underFrequency":(true|false)/g, '')
  for (const key of Object.keys(want)) expect(actual[key], `${name}/${key}`).toBe(shares[key] ?? judged[key] ?? noFrequency(want[key]))
}

describe('WK0 일반 루틴 판정 골든 (WK1 이후에도 그대로)', () => {
  it('피지크 픽스처 루틴의 제안·볼륨·키·판정·프리필이 고정돼 있다', () => {
    // v2.9 ⓪d: 골든 입력은 펙덱을 가슴으로 고치기 전 픽스처다(testFixtures.ROUTINE_BEFORE_V29D)
    check('physique', goldenSnapshot(ROUTINE_BEFORE_V29D, BUNDLED_EXERCISES))
  })

  it('기본 답의 planToRoutine 결과(recordDayId·week 없음)도 고정돼 있다', () => {
    const routine = planRoutine()
    expect(routine.days.some((d) => 'week' in d || 'recordDayId' in d)).toBe(false)
    check('plan', goldenSnapshot(routine, BUNDLED_EXERCISES))
  })
})
