// 속성 테스트 (fast-check) — 예시 몇 개가 아니라 "어떤 입력에서도 성립해야 하는 것"을 수백 개의 무작위 입력으로 잠근다.
// 판정·계산 함수에 새 규칙을 더할 때 여기에 속성을 한 줄 더한다(agents/IMPLEMENTER.md 2절).
// 실패하면 fast-check가 가장 작은 반례를 찍어 준다. 그 반례를 이름 붙은 예시 테스트로 옮겨 고정한다.
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { contentDigest, sortTables, type BackupTables } from './backup'
import { recordTotals } from './recordTotals'
import { achievements, achievementTiers, MEDAL_GROUP, medalMetal, newlyEarned, type AchievementKind } from './achievements'
import { isMilestone, weekStreak, workoutOrdinal } from './consistency'
import { dietDayRecorded } from './diet'
import { recoveryLevel, recoveryStage } from './recovery'
import { BARBELL_KG, barbellPlates, completedCount, kettlebellStage, levelOf, stackWindow } from './level'
import { addDays, daysBetween, parseDateStr, weekDates, weekStart } from './dates'
import { STEP_PRESETS, snapDownToScale, stepBelow, stepDown, stepUp } from './weightScale'
import { deletableRoutineIds, pickActiveRoutine, pickOpenSession } from './readModel'
import { BUNDLED_EXERCISES } from './seed'
import { findDayForRecord, plannedInDay, routineExerciseOfEntry, weeklyVolume } from './derive'
import { upgradeLegacyData } from './legacyData'
import { buildSession } from './sessionFactory'
import { weekShiftWeight } from './prefill'
import { judgeProgression, progressionVerdicts, verdictText, type PastRecord } from './progression'
import { appendWeekCopy, finalizeRoutine, nextDayId, resolveMuscleTargets, takenDayIds, usedKeys } from './routineEdit'
import { FREE_DAY_ID } from './freeWorkout'
import { parseRoutineText } from './routineText'
import { estimateDayMinutes, warmupSets } from './plans'
import { nextWeeklyDay, RETURN_GAP_DAYS, suggestNextDay } from './suggestNextDay'
import { completedSession, DIET_PLANS, ROUTINE } from './testFixtures'
import { makeRecordKey, parseRecordKey, recordDayIdOf } from './types'
import type { DietDay, RoutineExercise, Session, SessionEntry } from './types'
import { goldenHistory, planRoutine, sess } from './v26Fixtures'
import { LEGACY, LEGACY_EXERCISES } from './v27Fixtures'
import { validateRoutine } from './validateRoutine'
import { weeklyRoutine } from './weeklyFixtures'
/** 식단 메달 입력 없음 — 운동 메달만 보는 테스트 */
const NO_DIET = { plans: [], days: [] }

/** 0.25kg 단위 무게 (부동소수로 정확히 표현되는 값만) */
const weight = fc.integer({ min: 0, max: 1200 }).map((n) => n / 4)
const step = fc.constantFrom(...STEP_PRESETS)
/** 오름차순, 중복 없는 핀 사다리 */
const ladder = fc.uniqueArray(fc.integer({ min: 1, max: 800 }), { minLength: 1, maxLength: 12 }).map((a) => a.map((n) => n / 4).sort((x, y) => x - y))
const dateStr = fc
  .tuple(fc.integer({ min: 2024, max: 2030 }), fc.integer({ min: 1, max: 12 }), fc.integer({ min: 1, max: 28 }))
  .map(([y, m, d]) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`)

const onGrid = (v: number, s: number) => Math.abs(v / s - Math.round(v / s)) < 1e-6

describe('속성: 무게 단위 (weightScale)', () => {
  it('사다리의 ± 는 언제나 사다리 위의 핀이거나 제자리다 — 없는 무게를 만들지 않는다', () => {
    fc.assert(
      fc.property(weight, ladder, (w, l) => {
        for (const next of [stepUp(w, { step: 2.5, ladder: l }), stepDown(w, { step: 2.5, ladder: l })]) {
          expect(next === w || l.includes(next)).toBe(true)
        }
      }),
    )
  })

  it('사다리에서 + 는 내려가지 않고 − 는 올라가지 않으며, 이웃 핀을 건너뛰지 않는다', () => {
    fc.assert(
      fc.property(weight, ladder, (w, l) => {
        const scale = { step: 2.5, ladder: l }
        const up = stepUp(w, scale)
        const down = stepDown(w, scale)
        expect(up).toBeGreaterThanOrEqual(w)
        expect(down).toBeLessThanOrEqual(w)
        expect(l.some((v) => v > w && v < up)).toBe(false)
        expect(l.some((v) => v < w && v > down)).toBe(false)
      }),
    )
  })

  it('사다리 안의 핀(최상단 제외)에서 올렸다 내리면 제자리다', () => {
    fc.assert(
      fc.property(ladder, fc.nat(), (l, i) => {
        fc.pre(l.length > 1)
        const scale = { step: 2.5, ladder: l }
        const at = l[i % (l.length - 1)]
        expect(stepDown(stepUp(at, scale), scale)).toBe(at)
      }),
    )
  })

  it('snapDownToScale은 목표를 넘지 않고(내림), 걸 수 있는 무게이며, 두 번 해도 같다', () => {
    fc.assert(
      fc.property(weight, step, (w, s) => {
        const snapped = snapDownToScale(w, { step: s })
        expect(snapped).toBeLessThanOrEqual(w)
        expect(w - snapped).toBeLessThan(s)
        expect(onGrid(snapped, s)).toBe(true)
        expect(snapDownToScale(snapped, { step: s })).toBe(snapped)
      }),
    )
    fc.assert(
      fc.property(weight, ladder, (w, l) => {
        const snapped = snapDownToScale(w, { step: 2.5, ladder: l })
        expect(l.includes(snapped)).toBe(true)
        // 최하단보다 가벼운 목표만 위로 간다(핀을 안 꽂는 것은 답이 아니다)
        expect(snapped <= w || snapped === l[0]).toBe(true)
        // 목표 이하의 핀 가운데 가장 무거운 것이다 (변이 테스트가 이 줄 없이는 '늘 최하단'을 못 잡는다는 걸 보여 줬다)
        expect(l.some((v) => v > snapped && v <= w)).toBe(false)
        expect(snapDownToScale(snapped, { step: 2.5, ladder: l })).toBe(snapped)
      }),
    )
  })

  it('stepBelow(복귀 "한 단계 내림")는 0보다 무거우면 반드시 더 가볍고, 격자 위이며, 음수가 아니다', () => {
    fc.assert(
      fc.property(weight, step, (w, s) => {
        const below = stepBelow(w, { step: s })
        expect(below).toBeGreaterThanOrEqual(0)
        expect(onGrid(below, s)).toBe(true)
        if (w > 0) expect(below).toBeLessThan(w)
        expect(w - below).toBeLessThanOrEqual(s)
      }),
    )
  })
})

describe('속성: 날짜 (dates)', () => {
  it('addDays와 daysBetween은 서로 역이다 (DST·월말·윤년 포함)', () => {
    fc.assert(
      fc.property(dateStr, fc.integer({ min: -800, max: 800 }), (d, n) => {
        expect(daysBetween(d, addDays(d, n))).toBe(n)
        expect(addDays(addDays(d, n), -n)).toBe(d)
      }),
    )
  })

  it('weekStart는 그 주의 월요일이다 — 0~6일 앞이고, 두 번 해도 같고, 같은 주의 날은 모두 같은 값이다', () => {
    fc.assert(
      fc.property(dateStr, (d) => {
        const start = weekStart(d)
        expect(parseDateStr(start).getDay()).toBe(1)
        const gap = daysBetween(start, d)
        expect(gap).toBeGreaterThanOrEqual(0)
        expect(gap).toBeLessThanOrEqual(6)
        expect(weekStart(start)).toBe(start)
        const days = weekDates(d)
        expect(days).toHaveLength(7)
        expect(days).toContain(d)
        expect(new Set(days.map(weekStart)).size).toBe(1)
      }),
    )
  })
})

describe('속성: 읽기 모델 (readModel — VV2)', () => {
  const baseSession = (startedAt: string, ended: boolean): Session => ({
    id: `s-${startedAt}`,
    date: startedAt.slice(0, 10),
    dayId: 'd1',
    routineId: 'r',
    mode: 'normal',
    startedAt,
    ...(ended ? { endedAt: startedAt } : {}),
    entries: [],
  })
  /** startedAt이 서로 다른 세션들 (동점은 "정렬 동점의 순서 의존" — 이 속성의 대상이 아니다) */
  const sessions = fc
    .uniqueArray(fc.integer({ min: 0, max: 400 }), { minLength: 0, maxLength: 12 })
    .chain((ts) =>
      fc.tuple(
        fc.constant(ts),
        fc.array(fc.boolean(), { minLength: ts.length, maxLength: ts.length }),
      ),
    )
    .map(([ts, ended]) =>
      ts.map((t, i) => baseSession(`2026-01-01T00:00:${String(t).padStart(3, '0')}.000Z`, ended[i])),
    )
  const shuffled = <T>(a: T[]) =>
    fc.shuffledSubarray(a, { minLength: a.length, maxLength: a.length })
  const routineOf = (id: string) => ({ ...ROUTINE, id })
  const routines = fc
    .uniqueArray(fc.integer({ min: 0, max: 400 }), { minLength: 0, maxLength: 8 })
    .map((ns) => ns.map((n) => routineOf(`r${String(n).padStart(3, '0')}`)))

  it('pickOpenSession은 배열 순서를 바꿔도 같은 세션을 고른다 — 끝나지 않은 것 중 가장 늦게 시작한 것', () => {
    fc.assert(
      fc.property(sessions.chain((a) => fc.tuple(fc.constant(a), shuffled(a))), ([a, b]) => {
        const picked = pickOpenSession(a)
        expect(pickOpenSession(b)?.id).toBe(picked?.id)
        const open = a.filter((s) => !s.endedAt)
        expect(picked === undefined).toBe(open.length === 0)
        if (picked) {
          expect(picked.endedAt).toBeUndefined()
          for (const s of open) expect(s.startedAt <= picked.startedAt).toBe(true)
        }
      }),
    )
  })

  it('pickActiveRoutine은 배열 순서를 바꿔도 같은 루틴을 고른다 — 저장된 id가 있으면 그것, 아니면 기본키 순 첫 루틴', () => {
    fc.assert(
      fc.property(
        routines.chain((a) => fc.tuple(fc.constant(a), shuffled(a), fc.oneof(fc.constant(null), fc.integer({ min: 0, max: 400 })))),
        ([a, b, n]) => {
          const activeId = n === null ? null : `r${String(n).padStart(3, '0')}`
          const picked = pickActiveRoutine(a, activeId)
          expect(pickActiveRoutine(b, activeId)?.id).toBe(picked?.id)
          const exists = activeId !== null && a.some((r) => r.id === activeId)
          if (exists) expect(picked?.id).toBe(activeId)
          else expect(picked?.id).toBe([...a].map((r) => r.id).sort()[0])
        },
      ),
    )
  })
})

describe('속성: 기록 합계·내용 지문 (VV5)', () => {
  const mkSession = (id: string, w: number, reps: number): Session =>
    ({ id, date: '2026-11-10', dayId: 'd1', routineId: 'r', mode: 'normal', startedAt: 's', entries: [{ recordKey: 'x@d1', plannedOrder: 1, performedOrder: 1, firstSetAt: 's', skipped: false, sets: [{ weight: w, reps, done: true, doneAt: 's' }] }] }) as unknown as Session
  const tablesOf = (sessions: Session[]): BackupTables => ({ routines: [], exercises: [], sessions, settings: [], exerciseNotes: [], dietPlans: [], dietDays: [] })
  const sess = fc.uniqueArray(fc.tuple(fc.integer({ min: 0, max: 999 }), weight, fc.integer({ min: 1, max: 15 })), { selector: (t) => t[0], maxLength: 12 })
  const shuffled = <T>(a: T[]) => fc.shuffledSubarray(a, { minLength: a.length, maxLength: a.length })
  const build = (rows: [number, number, number][], tag = 'a') => rows.map(([i, w, r]) => mkSession(`${tag}${i}`, w, r))

  it('recordTotals·contentDigest는 행 순서를 섞어도 같다', () => {
    fc.assert(
      fc.property(sess.chain((a) => fc.tuple(fc.constant(a), shuffled(a))), ([a, b]) => {
        expect(recordTotals(tablesOf(build(b)))).toEqual(recordTotals(tablesOf(build(a))))
        expect(contentDigest(tablesOf(build(b)))).toBe(contentDigest(tablesOf(build(a))))
      }),
    )
  })

  it('서로 다른 id의 두 묶음 A·B에서 recordTotals(A∪B)의 sessions·sets·volumeKg는 합이다', () => {
    fc.assert(
      fc.property(sess, sess, (a, b) => {
        const ra = recordTotals(tablesOf(build(a, 'a')))
        const rb = recordTotals(tablesOf(build(b, 'b')))
        const rab = recordTotals(tablesOf([...build(a, 'a'), ...build(b, 'b')]))
        expect(ra.sets).toBe(a.length) // 픽스처 세션마다 완료 세트 1개 — 합이 부호까지 맞아야 한다
        expect(ra.volumeKg).toBeCloseTo(a.reduce((v, [, w, r]) => v + w * r, 0), 6)
        expect(rab.sessions).toBe(ra.sessions + rb.sessions)
        expect(rab.sets).toBe(ra.sets + rb.sets)
        expect(rab.volumeKg).toBeCloseTo(ra.volumeKg + rb.volumeKg, 6)
      }),
    )
  })

  it('세트 하나의 reps를 바꾸면 contentDigest가 바뀐다', () => {
    fc.assert(
      fc.property(weight, fc.integer({ min: 1, max: 15 }), (w, reps) => {
        expect(contentDigest(tablesOf([mkSession('s', w, reps)]))).not.toBe(contentDigest(tablesOf([mkSession('s', w, reps + 1)])))
      }),
    )
  })

  it('sortTables는 일곱 테이블을 각각 기본키 오름차순으로 놓는다', () => {
    const t = {
      routines: [{ id: 'b' }, { id: 'a' }],
      exercises: [{ id: 'y' }, { id: 'x' }],
      sessions: [{ id: 's2' }, { id: 's1' }],
      settings: [{ key: 'k2' }, { key: 'k1' }],
      exerciseNotes: [{ recordKey: 'n2' }, { recordKey: 'n1' }],
      dietPlans: [{ id: 'p2' }, { id: 'p1' }],
      dietDays: [{ date: '2026-11-02' }, { date: '2026-11-01' }],
    } as unknown as BackupTables
    const out = sortTables(t) as unknown as Record<string, Record<string, string>[]>
    const keys = Object.values(out).map((rows) => rows.map((r) => Object.values(r)[0]))
    expect(keys).toEqual([['a', 'b'], ['x', 'y'], ['s1', 's2'], ['k1', 'k2'], ['n1', 'n2'], ['p1', 'p2'], ['2026-11-01', '2026-11-02']])
  })
})

describe('속성: 주차형 (WK1)', () => {
  it('(P1) week가 없는 루틴에서 routineExerciseOfEntry(r, e, s)는 s가 무엇이든 (r, e)와 같다', () => {
    const lines = ROUTINE.days.flatMap((d) => d.exercises.map((ex) => ({ ex, day: d })))
    fc.assert(
      fc.property(fc.integer({ min: 0, max: lines.length - 1 }), fc.boolean(), fc.string(), (i, substitute, sessionDayId) => {
        const { ex, day } = lines[i]
        const key = makeRecordKey(ex.exerciseId, recordDayIdOf(day))
        const entry: SessionEntry = {
          recordKey: substitute ? makeRecordKey('substitute-x', recordDayIdOf(day)) : key, plannedOrder: 1, performedOrder: 1,
          sets: [], skipped: false, ...(substitute ? { substituteFor: key } : {}),
        }
        expect(routineExerciseOfEntry(ROUTINE, entry, sessionDayId)).toEqual(routineExerciseOfEntry(ROUTINE, entry))
      }),
    )
  })

  it('(P6) appendWeekCopy를 k번 해도 validateRoutine이 통과하고 weeklySessions가 그대로다', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 4 }), fc.integer({ min: 1, max: 6 }), (weeks, k) => {
        const base = weeklyRoutine(weeks)
        let draft = { ...base, days: base.days.map((d) => ({ ...d })) }
        for (let i = 0; i < k; i += 1) draft = appendWeekCopy(draft, takenDayIds([], [], draft))
        const out = finalizeRoutine(draft, base, usedKeys([]))
        expect(validateRoutine(out, BUNDLED_EXERCISES)).toEqual([])
        expect(out.weeklySessions).toBe(base.weeklySessions)
        expect(out.days).toHaveLength(base.days.length + 3 * k)
      }),
    )
  })

  it('(P2) 순서 제안은 언제나 루틴의 Day이고, 최신 세션의 위치 i가 정한다: i<n−1이면 i+1, 끝이면 programDone, 14일 이상 쉬면 그 주차 첫 Day + returnStep', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 4 }),
        fc.array(fc.tuple(fc.integer({ min: 0, max: 11 }), fc.integer({ min: 1, max: 20 })), { minLength: 0, maxLength: 8 }),
        fc.integer({ min: 0, max: 30 }),
        (weeks, picks, wait) => {
          const r = weeklyRoutine(weeks)
          const n = r.days.length
          let t = Date.parse('2026-01-05T00:00:00Z')
          const sessions: Session[] = picks.map(([dayPick, step], k) => {
            t += step * 86_400_000
            return sess(r, r.days[dayPick % n], new Date(t).toISOString().slice(0, 10), { id: `p${k}` })
          })
          const today = new Date(t + wait * 86_400_000).toISOString().slice(0, 10)
          const s = nextWeeklyDay({ sessions, routine: r, today })
          expect(r.days.some((d) => d.id === s.day.id)).toBe(true)
          if (sessions.length === 0) {
            expect(s.day.id).toBe(r.days[0].id)
            return
          }
          const i = r.days.findIndex((d) => d.id === sessions[sessions.length - 1].dayId)
          if (i === n - 1) {
            expect(s.programDone).toBe(true)
            expect(s.day.id).toBe(r.days[0].id)
            expect(s.returnStep).toBeUndefined()
          } else if (wait < RETURN_GAP_DAYS) {
            expect(s.day.id).toBe(r.days[i + 1].id)
          } else {
            expect(s.day.id).toBe(r.days.find((d) => d.week === r.days[i + 1].week)!.id)
            expect(s.returnStep).toBeDefined()
          }
        },
      ),
    )
  })

  it('(P3) 한 주차를 k번 복사한 주차형 루틴의 auto 목표는 그 한 주차 루틴의 목표와 같다', () => {
    const one = weeklyRoutine(1)
    const targetsOf = (k: number) =>
      resolveMuscleTargets({
        ...one, muscleTargets: {},
        days: Array.from({ length: k }, (_, i) => one.days.map((d) => ({ ...d, id: `${d.id}-${i}`, week: i + 1 }))).flat(),
      })
    fc.assert(fc.property(fc.integer({ min: 1, max: 9 }), (k) => {
      expect(targetsOf(k)).toEqual(targetsOf(1))
    }))
  })

  it('(P4) parseRoutineText는 어떤 문자열에서도 던지지 않고 problems/program을 돌려준다', () => {
    fc.assert(fc.property(fc.string({ maxLength: 400 }), (text) => {
      const r = parseRoutineText(text)
      expect(Array.isArray(r.problems)).toBe(true)
      expect(Array.isArray(r.program.days)).toBe(true)
    }))
    const pieces = ['## W1 D1', '## 상체', '> 메모', '벤치 | 3 | 8 | RIR 2', '| |', '#', '레그 | 3x10', '##', '\n']
    fc.assert(fc.property(fc.array(fc.constantFrom(...pieces), { maxLength: 40 }), (parts) => {
      parseRoutineText(parts.join('\n'))
    }))
  })

  it('(P5) 빈 줄·앞뒤 공백·| 둘레 공백을 더해도 오류 없는 글의 결과(줄 번호 뺀)가 같다', () => {
    const base = ['# 프로그램', '## W1 D1 상체', '벤치 프레스 | 3 | 8 | RIR 3', '> 천천히', '덤벨 로우 | 3x10 | 90초', '## W1 D2 하체', '레그 프레스 | 3 | 10-12 | RPE 8', '## W2 D1 상체', '벤치 프레스 | 4 | 6 | RIR 2']
    const strip = (r: ReturnType<typeof parseRoutineText>) => JSON.stringify(r, (k, v) => (k === 'line' ? undefined : v))
    const expected = strip(parseRoutineText(base.join('\n')))
    expect(parseRoutineText(base.join('\n')).problems).toEqual([])
    fc.assert(fc.property(
      fc.array(fc.tuple(fc.nat({ max: 3 }), fc.constantFrom('', ' ', '\t', '  ')), { minLength: base.length, maxLength: base.length }),
      (pads) => {
        const text = base.map((line, i) => {
          const [blank, pad] = pads[i]
          return '\n'.repeat(blank) + pad + line.split('|').join(` ${pad}|${pad} `) + pad
        }).join('\n')
        expect(strip(parseRoutineText(text))).toBe(expected)
      },
    ))
  })
  it('(P7) 아무 e1RM·기구에서 목표 반복+RIR이 커지면 제안 무게가 커지지 않는다(반올림 뒤에도)', () => {
    const scale = fc.oneof(step.map((st) => ({ step: st })), ladder.map((l) => ({ step: 2.5, ladder: l })))
    fc.assert(fc.property(fc.integer({ min: 40, max: 4000 }).map((n) => n / 4), scale, fc.integer({ min: 1, max: 12 }), fc.integer({ min: 1, max: 12 }), (e1, sc, a, b) => {
      const [lo, hi] = a <= b ? [a, b] : [b, a]
      const light = weekShiftWeight(e1, hi, sc)
      const heavy = weekShiftWeight(e1, lo, sc)
      // 계산 불가(undefined, 0 이하로 내려간 경우)는 비교에서 뺀다
      if (light !== undefined && heavy !== undefined) expect(light).toBeLessThanOrEqual(heavy)
    }))
  })

  it('(P8) week 없는 루틴에서 buildSession이 만든 prefill에는 weekShift가 늘 없다', () => {
    const plain = ROUTINE
    fc.assert(fc.property(fc.integer({ min: 0, max: plain.days.length - 1 }), fc.integer({ min: 0, max: plain.days.length - 1 }), (a, b) => {
      const done = sess(plain, plain.days[a], '2026-10-05', { id: 'p8', w: 80 })
      const { prefills } = buildSession({ routine: plain, day: plain.days[b], mode: 'normal', sessions: [done], today: '2026-10-12', sessionId: 'p8b' })
      expect([...prefills.values()].every((p) => p.weekShift === undefined)).toBe(true)
    }))
  })
})

describe('속성: 옛 데이터 변환 (PD1 upgradeLegacyData)', () => {
  const legacyDays = [...LEGACY.days, ...LEGACY.fallbackDays]
  /** 옛 짐박스 모양 루틴(원본·user- 포크) + 일반 루틴(피지크 픽스처)과 아무 Day·종목의 세션들, 아무 설정 */
  const tablesArb = fc.record({
    frequency: fc.constantFrom(undefined, 2, 3, 4, 5, '3'),
    hip: fc.constantFrom(undefined, true, false),
    fork: fc.boolean(),
    picks: fc.array(fc.tuple(fc.integer({ min: 0, max: legacyDays.length - 1 }), fc.array(fc.integer({ min: 0, max: 5 }), { maxLength: 4 })), { maxLength: 8 }),
  }).map(({ frequency, hip, fork, picks }) => {
    const routines = [LEGACY, ROUTINE, ...(fork ? [{ ...LEGACY, id: 'user-fork' }] : [])]
    const sessions: Session[] = picks.flatMap(([dayIdx, exIdxs], k) => routines.filter((r) => 'program' in r).map((r, ri): Session => {
      const day = legacyDays[dayIdx]
      const chosen = [...new Set(exIdxs.map((i) => i % day.exercises.length))]
      return {
        id: `p${k}-${ri}`, date: '2026-12-30', dayId: day.id, routineId: r.id, mode: 'normal', startedAt: '2026-12-30T18:00:00.000Z', endedAt: '2026-12-30T19:00:00.000Z',
        entries: chosen.map((i, n) => ({ recordKey: makeRecordKey(day.exercises[i].exerciseId, day.id), plannedOrder: n + 1, performedOrder: n + 1, sets: [{ weight: 50, reps: 10, done: true }], skipped: false })),
      }
    }))
    const settings = [
      ...(frequency === undefined ? [] : [{ key: 'gymboxFrequency', value: frequency }]),
      ...(hip === undefined ? [] : [{ key: 'gymboxHipThrust', value: hip }]),
    ]
    return { routines, exercises: [...BUNDLED_EXERCISES, ...LEGACY_EXERCISES], sessions, exerciseNotes: [], dietPlans: [], dietDays: [], settings }
  })

  it('(P1) 아무 표에서 두 번 걸면 두 번째 changed가 비고 표가 같다', () => {
    fc.assert(fc.property(tablesArb, (tables) => {
      const once = upgradeLegacyData(tables)
      const twice = upgradeLegacyData(once.tables)
      expect(twice.changed).toEqual({ routines: [], exercises: [] })
      expect(twice.tables).toEqual(once.tables)
    }))
  })

  it('(P2) 변환 전에 findDayForRecord로 찾히던 모든 세션은 변환 뒤에도 찾히고, 그 종목 줄의 부위·그룹·반복 범위가 같다', () => {
    fc.assert(fc.property(tablesArb, (tables) => {
      const out = upgradeLegacyData(tables)
      expect(out.changed.routines).toContain(LEGACY.id) // 생성기의 루틴은 늘 바뀐다 — 안 바뀌면 이 속성이 빈 말이 된다
      for (const before of tables.routines) {
        const after = out.tables.routines.find((r) => r.id === before.id)!
        for (const s of tables.sessions.filter((x) => x.routineId === before.id)) {
          const day0 = findDayForRecord(before, s.dayId)
          if (!day0) continue
          const day1 = findDayForRecord(after, s.dayId)
          expect(day1, `${s.dayId}`).toBeDefined()
          for (const entry of s.entries) {
            const { exerciseId } = parseRecordKey(entry.recordKey)
            const line0 = plannedInDay(day0, exerciseId)
            if (!line0) continue
            const line1 = plannedInDay(day1!, exerciseId)
            expect(line1, `${s.dayId}/${exerciseId}`).toBeDefined()
            expect([line1!.muscle, line1!.group, line1!.repMin, line1!.repMax]).toEqual([line0.muscle, line0.group, line0.repMin, line0.repMax])
          }
        }
      }
    }))
  })

  it('(P3) program이 없는 루틴과 gymbox-가 아닌 종목은 같은 객체로 남는다', () => {
    fc.assert(fc.property(tablesArb, (tables) => {
      const out = upgradeLegacyData(tables).tables
      expect(out.routines.find((r) => r.id === ROUTINE.id)).toBe(ROUTINE)
      BUNDLED_EXERCISES.forEach((e) => expect(out.exercises.find((x) => x.id === e.id)).toBe(e))
    }))
  })
})

describe('속성: 밀어서 지울 수 있는 루틴 (PLAN v2.8 GR1)', () => {
  const ids = fc.uniqueArray(fc.constantFrom('r1', 'r2', 'r3', 'r4', 'r5'), { minLength: 1, maxLength: 5 })
  const sessionsOf = (used: string[]) => used.map((routineId) => ({ routineId }) as Session)
  it('사용 중인 루틴과 운동 기록이 있는 루틴은 지울 수 없고, 나머지는 모두 지울 수 있다', () => {
    fc.assert(fc.property(ids, fc.array(fc.constantFrom('r1', 'r2', 'r3', 'r4', 'r5', 'gone')), fc.constantFrom('r1', 'r2', 'r3', 'r4', 'r5', undefined), (routineIds, used, activeId) => {
      const routines = routineIds.map((id) => ({ ...ROUTINE, id }))
      const result = deletableRoutineIds(routines, sessionsOf(used), activeId)
      for (const id of routineIds) expect(result.has(id)).toBe(id !== activeId && !used.includes(id))
      for (const id of result) expect(routineIds).toContain(id)
    }))
  })
  it('기록을 하나 더하면 지울 수 있는 루틴이 늘어나지 않는다', () => {
    fc.assert(fc.property(ids, fc.array(fc.constantFrom('r1', 'r2', 'r3')), fc.constantFrom('r1', 'r2', 'r3', 'r4', 'r5'), (routineIds, used, extra) => {
      const routines = routineIds.map((id) => ({ ...ROUTINE, id }))
      const before = deletableRoutineIds(routines, sessionsOf(used), undefined)
      const after = deletableRoutineIds(routines, sessionsOf([...used, extra]), undefined)
      for (const id of after) expect(before.has(id)).toBe(true)
    }))
  })
})

describe('속성: 회복 단계 (recoveryStage — v2.8 GR2, v2.9 ⓪d 세 단계)', () => {
  it('percent가 커지면 단계는 덜 지친 쪽으로만 간다(지도 색 단계 단조 비증가)', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 100 }), (a, b) => {
      const [lo, hi] = a <= b ? [a, b] : [b, a]
      expect(recoveryLevel(recoveryStage(hi))).toBeLessThanOrEqual(recoveryLevel(recoveryStage(lo)))
    }))
  })
  it('회복됨은 percent가 90 이상일 때뿐이다', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 100 }), (p) => { expect(recoveryStage(p) === 'recovered').toBe(p >= 90) }))
  })
})

describe('속성: 메달 (v2.8 GR4)', () => {
  // DS11: 새 종류 다섯도 같은 등급 규칙(단계 위치)이다
  const KINDS = Object.keys(MEDAL_GROUP) as AchievementKind[]
  const RANK = { bronze: 0, silver: 1, gold: 2 }
  const never = () => false
  const catalog = new Map(BUNDLED_EXERCISES.map((e) => [e.id, e]))
  /** 서로 다른 날(시작 시각도 다름)의 인클라인 운동 — 무게가 오르내려 새 기록·주 연속이 생겼다 끊긴다 */
  const sessionsArb = (max: number) => fc.uniqueArray(fc.integer({ min: 0, max: 120 }), { minLength: 1, maxLength: max })
    .chain((days) => fc.tuple(fc.constant(days.sort((a, b) => a - b)), fc.array(fc.constantFrom(40, 42.5, 45), { minLength: days.length, maxLength: days.length })))
    .map(([days, weights]) => days.map((d, i) => completedSession({ dayId: 'd1', date: addDays('2026-09-07', d), weight: weights[i], onlyExercises: ['incline-chest-press'] })))

  it('medalMetal: 한 종류 안에서 단계가 커지면 등급이 내려가지 않고, 가장 낮은 단계는 동·가장 높은 단계는 금', () => {
    fc.assert(fc.property(fc.constantFrom(...KINDS), fc.nat(), fc.nat(), (kind, x, y) => {
      const tiers = achievementTiers(kind)
      const [i, j] = [x % tiers.length, y % tiers.length].sort((a, b) => a - b)
      expect(RANK[medalMetal(kind, tiers[i])]).toBeLessThanOrEqual(RANK[medalMetal(kind, tiers[j])])
      expect(medalMetal(kind, tiers[0])).toBe('bronze')
      expect(medalMetal(kind, tiers.at(-1)!)).toBe('gold')
    }))
  })

  it('잠금(판정 한 곳): 가장 늦게 시작한 운동 s에서 isMilestone(workoutOrdinal) ⇔ 운동 횟수 reached.tier === workoutOrdinal', () => {
    fc.assert(fc.property(sessionsArb(35), (sessions) => {
      const s = sessions.at(-1)!
      const ordinal = workoutOrdinal(sessions, s)
      const reached = achievements(sessions, catalog, '2027-01-31', never, NO_DIET).find((a) => a.kind === 'workouts')!.reached
      expect(isMilestone(ordinal)).toBe(reached?.tier === ordinal)
    }), { numRuns: 60 })
  })

  it('newlyEarned: 결과의 모든 단계는 지금 계산의 earned에 있고 그 운동을 뺀 계산의 earned에는 없다', () => {
    fc.assert(fc.property(sessionsArb(14), fc.nat(), (sessions, pick) => {
      const session = sessions[pick % sessions.length]
      const has = (list: ReturnType<typeof achievements>, m: { kind: AchievementKind; muscle?: string; tier: number }) =>
        list.some((a) => a.kind === m.kind && a.muscle === m.muscle && a.earned.some((e) => e.tier === m.tier))
      const after = achievements(sessions, catalog, '2027-01-31', never, NO_DIET)
      const before = achievements(sessions.filter((s) => s.id !== session.id), catalog, '2027-01-31', never, NO_DIET)
      for (const m of newlyEarned(sessions, session, catalog, '2027-01-31', never)) {
        expect(has(after, m)).toBe(true)
        expect(has(before, m)).toBe(false)
      }
    }), { numRuns: 60 })
  })

  it('newlyEarned: 그 운동이 완료가 아니면 결과는 빈 배열이다', () => {
    fc.assert(fc.property(sessionsArb(14), fc.nat(), (sessions, pick) => {
      const i = pick % sessions.length
      const open = { ...sessions[i], endedAt: undefined }
      const list = sessions.map((s, k) => k === i ? open : s)
      expect(newlyEarned(list, open, catalog, '2027-01-31', never)).toEqual([])
    }), { numRuns: 60 })
  })
})

describe('속성: 새 메달 종류 (PLAN v2.9 DS11)', () => {
  const never = () => false
  const catalog = new Map(BUNDLED_EXERCISES.map((e) => [e.id, e]))
  const NO_DIET = { plans: [], days: [] }
  const NEW_SESSION_KINDS: AchievementKind[] = ['steadyWeeks', 'comeback', 'volume', 'cardio']
  /** 근력 또는 유산소만 한 운동이 0~90일 사이에 흩어진 기록 — 같은 날 여러 번도 생긴다(시작 시각은 모두 다르다) */
  const mixedArb = fc.array(fc.tuple(fc.integer({ min: 0, max: 90 }), fc.boolean(), fc.integer({ min: 0, max: 600 }), fc.constantFrom(20, 35, 50)), { minLength: 1, maxLength: 16 })
    .map((rows) => rows.map(([day, strength, minute, cardioMin], i) => {
      const date = addDays('2026-09-07', day)
      const s = completedSession({ dayId: 'd1', date, startedAt: `${date}T${String(8 + Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}:${String(i).padStart(2, '0')}.000Z`, onlyExercises: ['incline-chest-press'] })
      return strength ? s : { ...s, entries: [{ ...s.entries[0], recordKey: makeRecordKey('cardio-running', 'd1'), sets: [], cardio: { type: '러닝', minutes: cardioMin, done: true } }] }
    }))
  const kindOf = (list: ReturnType<typeof achievements>, kind: AchievementKind) => list.find((a) => a.kind === kind)!

  it('comeback: 메달 수 = 근력 세션 s 중 "s를 뺀 앞선 기록으로 s.date에 부른 suggestNextDay의 gapDays ≥ RETURN_GAP_DAYS"인 수', () => {
    fc.assert(fc.property(mixedArb, (sessions) => {
      const isStrength = (s: Session) => s.entries.some((e) => e.sets.some((x) => x.done))
      const prior = (s: Session) => sessions.filter((x) => x.id !== s.id && (x.date < s.date || (x.date === s.date && x.startedAt < s.startedAt)))
      const expected = sessions.filter((s) => isStrength(s) && (suggestNextDay({ sessions: prior(s), routine: ROUTINE, today: s.date }).gapDays ?? 0) >= RETURN_GAP_DAYS).length
      expect(kindOf(achievements(sessions, catalog, '2027-01-31', never, NO_DIET), 'comeback').value).toBe(expected)
    }), { numRuns: 80 })
  })

  it('새 종류: 마지막 운동 뒤에 완료 운동을 하나 더해도 earned가 줄지 않고 앞 단계의 받은 날도 그대로다', () => {
    fc.assert(fc.property(mixedArb, mixedArb, (sessions, extra) => {
      const last = sessions.reduce((m, s) => (s.date > m ? s.date : m), '')
      const next = { ...extra[0], date: addDays(last, 1 + (extra.length % 20)), startedAt: `${addDays(last, 1 + (extra.length % 20))}T23:00:00.000Z` }
      const before = achievements(sessions, catalog, '2027-01-31', never, NO_DIET)
      const after = achievements([...sessions, next], catalog, '2027-01-31', never, NO_DIET)
      for (const kind of NEW_SESSION_KINDS) {
        expect(kindOf(after, kind).earned.slice(0, kindOf(before, kind).earned.length)).toEqual(kindOf(before, kind).earned)
      }
    }), { numRuns: 60 })
  })

  it('diet: 기록한 날을 더해도 earned가 줄지 않고, 식단 일수 = dietDayRecorded가 참인 날 수', () => {
    const plan = DIET_PLANS[0]
    const dayArb = fc.tuple(fc.integer({ min: 0, max: 60 }), fc.constantFrom('log', 'slot', 'blank')).map(([d, kind]): DietDay => {
      const date = addDays('2026-10-01', d)
      return { date, planId: plan.id, isTrainingDay: true,
        slots: kind === 'slot' ? { [plan.slots[0].id]: { checkedItemIds: [plan.slots[0].items[0].id] } } : {},
        ...(kind === 'log' && { log: [{ id: date, time: '12:00', name: '밥', qty: '', count: 1, kcal: 300 }] }) }
    })
    const daysArb = fc.uniqueArray(dayArb, { selector: (d) => d.date, maxLength: 20 })
    fc.assert(fc.property(daysArb, dayArb, (days, added) => {
      const diet = (list: DietDay[]) => kindOf(achievements([], catalog, '2027-01-31', never, { plans: DIET_PLANS, days: list }), 'diet')
      expect(diet(days).value).toBe(days.filter((d) => dietDayRecorded(d, DIET_PLANS)).length)
      if (days.some((d) => d.date === added.date)) return
      expect(diet([...days, added]).earned.length).toBeGreaterThanOrEqual(diet(days).earned.length)
    }), { numRuns: 80 })
  })

  it('과거 판정: 날짜는 그대로 두고 모든 세션의 시작 시각을 같은 만큼 밀어도(순서 그대로) 결과가 같다 — 시간대를 mock하지 않는다(R6)', () => {
    fc.assert(fc.property(mixedArb, fc.integer({ min: -14 * 3600, max: 14 * 3600 }), (sessions, shiftSec) => {
      const shifted = sessions.map((s) => ({ ...s, startedAt: new Date(Date.parse(s.startedAt) + shiftSec * 1000).toISOString() }))
      expect(achievements(shifted, catalog, '2027-01-31', never, NO_DIET)).toEqual(achievements(sessions, catalog, '2027-01-31', never, NO_DIET))
    }), { numRuns: 60 })
  })

  it('주 연속 값은 오늘 탭 불꽃 칩과 같은 weekStreak이다', () => {
    fc.assert(fc.property(mixedArb, fc.integer({ min: 0, max: 100 }), (sessions, d) => {
      const today = addDays('2026-09-07', d)
      expect(kindOf(achievements(sessions, catalog, today, never, NO_DIET), 'streak').value).toBe(weekStreak(sessions, today))
    }), { numRuns: 60 })
  })
})

describe('속성: 내 레벨 (PLAN v2.9 DS10)', () => {
  /** 마친 운동과 끝나지 않은 운동이 섞인 기록 */
  const sessionsArb = fc.array(fc.tuple(fc.integer({ min: 0, max: 60 }), fc.boolean()), { maxLength: 40 })
    .map((rows) => rows.map(([day, done], i) => {
      const s = completedSession({ dayId: 'd1', date: addDays('2026-10-01', day), startedAt: `${addDays('2026-10-01', day)}T09:00:${String(i % 60).padStart(2, '0')}.000Z` })
      return done ? s : { ...s, endedAt: undefined }
    }))

  it('완료 운동을 하나 더하면 레벨은 줄지 않고, inLevel이 1 늘거나 레벨이 1 오르며 inLevel이 0이 된다', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 5000 }), (n) => {
      const before = levelOf(n)
      const after = levelOf(n + 1)
      const stepped = after.level === before.level && after.inLevel === before.inLevel + 1
      const rose = after.level === before.level + 1 && after.inLevel === 0 && before.toNext === 1
      expect(stepped || rose).toBe(true)
      expect(after.inLevel + after.toNext).toBe(7)
    }))
  })

  it('완료가 아닌 세션은 세지 않고, 세션 순서를 섞어도 같다', () => {
    const pair = sessionsArb.chain((s) => fc.tuple(fc.constant(s), fc.shuffledSubarray(s, { minLength: s.length, maxLength: s.length })))
    fc.assert(fc.property(pair, ([sessions, shuffled]) => {
      expect(completedCount(sessions)).toBe(sessions.filter((s) => s.endedAt).length)
      expect(levelOf(completedCount(shuffled))).toEqual(levelOf(completedCount(sessions)))
    }), { numRuns: 80 })
  })

  it('stackWindow: 판 10장이 1씩 이어지고 지금 판이 들어 있으며, 레벨 7부터는 위에서 7번째다', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 2000 }), (level) => {
      const w = stackWindow(level)
      expect(w).toHaveLength(10)
      expect(w.every((n, i) => n === w[0] + i)).toBe(true)
      expect(w.indexOf(level)).toBe(Math.min(level, 7) - 1)
    }))
  })

  it('barbellPlates: 합 = min(1.25×(레벨−1), 200), 큰 판부터, 국제 원판만, 레벨이 오르면 합이 줄지 않는다', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 400 }), (level) => {
      const plates = barbellPlates(level)
      expect(plates.reduce((a, b) => a + b, 0)).toBe(Math.min(1.25 * (level - 1), 200))
      expect([...plates].sort((a, b) => b - a)).toEqual(plates)
      expect(plates.every((kg) => (BARBELL_KG as readonly number[]).includes(kg))).toBe(true)
      expect(barbellPlates(level + 1).reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(plates.reduce((a, b) => a + b, 0))
    }))
  })

  it('kettlebellStage: 레벨이 오르면 크기·다 키운 수가 줄지 않고, 다 키운 케틀벨이 있으면 크기는 최대(12)다', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 2000 }), (level) => {
      const a = kettlebellStage(level)
      const b = kettlebellStage(level + 1)
      expect(b.size >= a.size && b.done >= a.done).toBe(true)
      expect(a.size).toBeGreaterThanOrEqual(1)
      expect(a.size).toBeLessThanOrEqual(12)
      if (a.done > 0) expect(a.size).toBe(12)
      expect(a.done).toBe(Math.floor((level - 1) / 12))
    }))
  })
})

describe('속성: 증량·감량 제안 (v2.9 ⓪c)', () => {
  const mode = fc.constantFrom('normal' as const, 'deload' as const, 'return' as const)
  const setsOf = (w: number) => fc.array(fc.record({ reps: fc.integer({ min: 0, max: 20 }), rir: fc.option(fc.integer({ min: 0, max: 6 }), { nil: undefined }) }), { minLength: 1, maxLength: 5 })
    .map((a) => a.map((x) => ({ weight: w, reps: x.reps, ...(x.rir === undefined ? {} : { rir: x.rir }) })))
  const input = fc.record({
    w: weight, repMin: fc.integer({ min: 1, max: 15 }), span: fc.integer({ min: 0, max: 6 }), planned: fc.integer({ min: 1, max: 5 }),
    pastCount: fc.integer({ min: 0, max: 16 }), pastW: weight, mode, pastMode: mode, compound: fc.boolean(), inverse: fc.boolean(),
    scale: fc.oneof(step.map((st) => ({ step: st })), ladder.map((l) => ({ step: 2.5, ladder: l }))), pain: fc.boolean(),
  }).chain((x) => fc.record({ x: fc.constant(x), sets: setsOf(x.w), past: setsOf(x.pastW) }))
  const run = ({ x, sets, past }: { x: { w: number; repMin: number; span: number; planned: number; pastCount: number; mode: 'normal' | 'deload' | 'return'; pastMode: 'normal' | 'deload' | 'return'; compound: boolean; inverse: boolean; scale: { step: number; ladder?: number[] }; pain: boolean }; sets: { weight: number; reps: number; rir?: number }[]; past: { weight: number; reps: number; rir?: number }[] }) => {
    const routineExercise: RoutineExercise = { exerciseId: 'p', muscle: '가슴', group: 'A', sets: x.planned, repMin: x.repMin, repMax: x.repMin + x.span, restSec: 90, plannedOrder: 0, optional: false, note: '' }
    const previous: PastRecord[] = Array.from({ length: x.pastCount }, (_, i) => ({ sets: past, mode: i === 0 ? x.pastMode : 'normal' }))
    return { v: judgeProgression({ routine: ROUTINE, routineExercise, sets, previous, compound: x.compound, pain: x.pain, mode: x.mode, scale: { ...x.scale, inverse: x.inverse } }), routineExercise, previous }
  }

  it('증량은 쉬워지지 않고 10%를 넘으면 횟수가 repMax + 2까지 쌓인 1단위뿐이며(0kg 제외), 감량은 언제나 더 쉬운 무게다', () => {
    fc.assert(fc.property(input, (c) => {
      const { v } = run(c)
      const harder = (a: number, b: number) => (c.x.inverse ? a < b : a > b)
      if (v?.kind === 'up' && v.to !== null) {
        expect(harder(v.to, v.from)).toBe(true)
        if (Math.abs(v.to - v.from) > v.from * 0.1 + 1e-9) {
          expect(v).toMatchObject({ bigStep: true, steps: 1 })
          expect(v.from).not.toBe(0)
          expect(c.sets.every((s) => s.reps >= c.x.repMin + c.x.span + 2)).toBe(true)
          // 역방향이 아니면 다음 무게에서도 repMin회가 나오는 무게(e1RM)까지만
          if (!c.x.inverse) expect(v.to).toBeLessThanOrEqual(Math.min(...c.sets.map((s) => s.weight * (1 + s.reps / 30))) / (1 + c.x.repMin / 30) + 1e-9)
        } else expect(v.bigStep).toBeUndefined()
      }
      if (v?.kind === 'down') expect(harder(v.from, v.to)).toBe(true)
    }), { numRuns: 400 })
  })
  it('통증이면 증량·감량이 없고, 저반복 줄은 판정하지 않으며, 무게 찾기(첫 1~2회)에 감량은 없다', () => {
    fc.assert(fc.property(input, (c) => {
      const { v, routineExercise, previous } = run(c)
      if (c.x.pain) expect(v === undefined || v.kind === 'hold').toBe(true)
      if (routineExercise.repMax <= 5) expect(v).toBeUndefined()
      if (previous.length < 2) expect(v?.kind).not.toBe('down')
      if (v) expect(verdictText(v, c.x.inverse)).not.toMatch(/실패|해야|NaN|undefined/)
    }), { numRuns: 400 })
  })
})

describe('속성: 시간 어림 워밍업 (PLAN v2.9 23.2 PF4)', () => {
  // 옛 식(v2.9 PF4 전) — 새 식과 견주는 기준
  const before = (lines: readonly { sets: number; restSec: number; cardio?: { minutes: number } }[]) =>
    Math.round(lines.reduce((sec, l) => sec + (l.cardio ? l.cardio.minutes * 60 : 60 + l.sets * 40 + Math.max(0, l.sets - 1) * l.restSec), 5 * 60) / 60)
  const line = (rest: fc.Arbitrary<number>) => fc.record({ sets: fc.integer({ min: 1, max: 8 }), restSec: rest, repMax: fc.integer({ min: 1, max: 20 }),
    cardio: fc.option(fc.record({ type: fc.constant('걷기'), minutes: fc.integer({ min: 5, max: 40 }) }), { nil: undefined }) })
  const lines = fc.array(line(fc.integer({ min: 0, max: 300 })), { maxLength: 8 })
  it('새 값은 옛 식 값 이상이다', () => {
    fc.assert(fc.property(lines, (ls) => estimateDayMinutes(ls) >= before(ls)))
  })
  it('쉬는 시간 120초 미만 줄만 있으면 옛 식과 같다', () => {
    fc.assert(fc.property(fc.array(line(fc.integer({ min: 0, max: 119 })), { maxLength: 8 }), (ls) => estimateDayMinutes(ls) === before(ls)))
  })
  it('세트 수에 단조 증가한다', () => {
    fc.assert(fc.property(lines, fc.nat(), (ls, pick) => {
      if (ls.length === 0) return true
      const i = pick % ls.length
      const more = ls.map((l, j) => (j === i ? { ...l, sets: l.sets + 1 } : l))
      return estimateDayMinutes(more) >= estimateDayMinutes(ls)
    }))
  })
  it('유산소 줄은 분만 더한다(워밍업·세트·쉬기를 세지 않는다)', () => {
    fc.assert(fc.property(lines, line(fc.integer({ min: 0, max: 300 })), fc.integer({ min: 5, max: 40 }), (ls, l, minutes) => {
      expect(warmupSets({ ...l, cardio: { type: '걷기', minutes } })).toBe(0)
      return estimateDayMinutes([...ls, { ...l, cardio: { type: '걷기', minutes } }]) === estimateDayMinutes(ls) + minutes
    }))
  })
})

describe('속성: 자유 운동은 과거 판정을 바꾸지 않는다 (PLAN v2.9 24.1 FW0)', () => {
  // 지어낸 3주치 골든 기록 끝(마지막 날 다음 날 이후)에 자유 운동 세션(`dayId: 'free'`)을 하나 더한다.
  // 루틴 종목은 원래 Day 줄(F1), 유산소는 `@free` 줄이다. 그 전 세션·날짜·주의 판정이 더하기 전과 같아야 한다
  const routine = planRoutine()
  const golden = goldenHistory(routine)
  const lastDate = golden.reduce((d, s) => (s.date > d ? s.date : d), '')
  // 사이드 레터럴이 있는 Day의 근력 줄 전부 — 고립 종목(직전 기록을 보는 판정)이 있어야 미래 기록이 새어 들어가는 결함을 잡는다
  const lineDay = routine.days.find((d) => d.exercises.some((e) => e.exerciseId === 'lateral-raise')) ?? routine.days[0]
  const lines = lineDay.exercises.filter((e) => !e.cardio)
  const freeSession = (gap: number, setCount: number, weight: number, reps: number, minutes: number): Session => {
    const date = addDays(lastDate, gap)
    const at = `${date}T09:00:00.000Z`
    return {
      id: 'free-1', date, dayId: 'free', routineId: routine.id, mode: 'normal', startedAt: at, endedAt: `${date}T10:00:00.000Z`,
      entries: [
        ...lines.map((line, i): SessionEntry => ({ recordKey: makeRecordKey(line.exerciseId, recordDayIdOf(lineDay)), plannedOrder: i + 1, performedOrder: i + 1, firstSetAt: at, extra: true, skipped: false,
          sets: Array.from({ length: setCount }, () => ({ weight, reps, done: true, doneAt: at })) })),
        { recordKey: makeRecordKey('cardio-treadmill', 'free'), plannedOrder: 99, performedOrder: 99, extra: true, skipped: false, sets: [],
          cardio: { type: '트레드밀', minutes, done: true } },
      ],
    }
  }
  const free = fc.tuple(fc.integer({ min: 1, max: 20 }), fc.integer({ min: 1, max: 6 }), fc.integer({ min: 0, max: 200 }), fc.integer({ min: 1, max: 30 }), fc.integer({ min: 1, max: 90 }))
  const catalog = new Map(BUNDLED_EXERCISES.map((e) => [e.id, e]))
  const goldenDates = [...new Set(golden.map((s) => s.date))].sort()

  it('그 전 세션마다의 progressionVerdicts가 같다', () => {
    const before = golden.map((s) => [...progressionVerdicts(s, routine, golden, undefined, catalog)])
    fc.assert(fc.property(free, ([gap, n, w, r, m]) => {
      const all = [...golden, freeSession(gap, n, w, r, m)]
      expect(golden.map((s) => [...progressionVerdicts(s, routine, all, undefined, catalog)])).toEqual(before)
    }), { numRuns: 20 })
  })

  it('그 전 날짜의 suggestNextDay가 같다', () => {
    const at = (sessions: Session[], today: string) => {
      const s = suggestNextDay({ sessions: sessions.filter((x) => x.date <= today), routine, today, now: new Date(`${today}T12:00:00.000Z`) })
      return { day: s.day.id, rule: s.rule, reason: s.reason, scores: s.scores, gapDays: s.gapDays }
    }
    const before = goldenDates.map((d) => at(golden, d))
    fc.assert(fc.property(free, ([gap, n, w, r, m]) => {
      const all = [...golden, freeSession(gap, n, w, r, m)]
      expect(goldenDates.map((d) => at(all, d))).toEqual(before)
    }), { numRuns: 20 })
  })

  it('그 전 주의 weeklyVolume이 같다', () => {
    fc.assert(fc.property(free, ([gap, n, w, r, m]) => {
      const added = freeSession(gap, n, w, r, m)
      const all = [...golden, added]
      for (const d of goldenDates.filter((x) => weekStart(x) < weekStart(added.date))) {
        expect(weeklyVolume(all, routine, d)).toEqual(weeklyVolume(golden, routine, d))
      }
    }), { numRuns: 20 })
  })
})

describe('속성: 루틴 Day id는 자유 운동 id와 겹치지 않는다 (PLAN v2.9 24.1 FW1)', () => {
  // 루틴 Day id를 만드는 길은 nextDayId뿐이다(플랜 만들기·텍스트 가져오기·주차 복사)
  it('nextDayId는 어떤 taken에서도 free를 내지 않는다', () => {
    const id = fc.oneof(fc.string(), fc.constant(FREE_DAY_ID), fc.nat({ max: 60 }).map((n) => `d${n}`))
    fc.assert(fc.property(fc.array(id, { maxLength: 40 }), (taken) => nextDayId(new Set(taken)) !== FREE_DAY_ID))
  })
})
