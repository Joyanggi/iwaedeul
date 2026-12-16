import type { MuscleKey, RecordKey, RoutineTemplate, Session } from './types'
import { recordDayIdOf } from './types'
import { weekDates, weekStart, weekStartsBetween } from './dates'
import { completedSessions, strengthSessions, totalVolume, weeklyVolume } from './derive'
import { resolveMuscleTargets } from './routineEdit'

/**
 * 홈 대시보드용 파생 계산 (DESIGN.md §5.1 · §7).
 * 저장하지 않고 sessions에서 매번 계산한다 — 기록을 나중에 고쳐도 지표가 같이 맞춰지도록.
 */

/** A그룹 주요 종목 수 (§7). 옛 조기 디로드 신호가 쓰던 정의다(신호는 v2.9 ⓪c에서 지웠다) */
const KEY_EXERCISE_COUNT = 3

// ─── 주간 수행 횟수 ──────────────────────────────────────

export interface WeekCount {
  weekStart: string
  count: number
}

/**
 * 주별 **근력** 세션 수. 정규 Day + fallback 모두 카운트한다 (§7).
 * 기록이 없는 주도 count 0으로 포함해서 연속성 판정에 쓸 수 있게 한다.
 *
 * 유산소만 한 날은 세지 않는다 (X3) — 문서의 "주 3회"는 근력 세션이고,
 * 홈의 이번 주 근력 횟수가 이 값을 쓴다. 주간 도트는 반대로 유산소도 보여준다
 * (헬스장에 간 것은 사실이다) — **표시와 판정의 기준이 다르다**는 것을 홈에 명시했다.
 */
export function weekCounts(sessions: Session[], today: string): WeekCount[] {
  const done = strengthSessions(sessions)
  if (done.length === 0) return [{ weekStart: weekStart(today), count: 0 }]

  const oldest = done[done.length - 1].date
  const byWeek = new Map<string, number>()
  for (const session of done) {
    const key = weekStart(session.date)
    byWeek.set(key, (byWeek.get(key) ?? 0) + 1)
  }
  return weekStartsBetween(oldest, today).map((ws) => ({
    weekStart: ws,
    count: byWeek.get(ws) ?? 0,
  }))
}

/**
 * 이번 주 **근력** 세션 수 (X3).
 *
 * 도트 합계와 다를 수 있다 — 도트는 "헬스장에 간 날"이고 이 값은 "근력을 한 날"이다.
 * 주 목표 판정이 쓰는 기준이 이쪽이므로, 두 숫자가 갈릴 때
 * 홈에서 그 사실을 한 줄로 알린다 (설명 없이 다른 숫자가 나란히 있으면 버그로 보인다).
 */
export function strengthCountThisWeek(sessions: Session[], today: string): number {
  const ws = weekStart(today)
  return weekCounts(sessions, today).find((w) => w.weekStart === ws)?.count ?? 0
}

export interface WeekDot {
  date: string
  /** 그 날 완료된 세션 수 (같은 날 두 세션 허용 — §4) */
  count: number
  /** 그 날 들어 올린 무게 Σ(무게×반복) — 오늘 탭 '이번 주' 타일의 요일 막대(#162 5차, 짐워크 이번주 볼륨) */
  volume: number
  isToday: boolean
  isFuture: boolean
}

/** 이번 주 월~일 도트 (§5.1). `exclude`는 totalVolume과 같다 — 어시스티드 종목을 볼륨에서 뺀다 */
export function weekDots(sessions: Session[], today: string, exclude?: (recordKey: RecordKey) => boolean): WeekDot[] {
  const done = completedSessions(sessions)
  const byDate = new Map<string, number>()
  const volume = new Map<string, number>()
  for (const s of done) {
    byDate.set(s.date, (byDate.get(s.date) ?? 0) + 1)
    volume.set(s.date, (volume.get(s.date) ?? 0) + totalVolume(s, exclude))
  }

  return weekDates(today).map((date) => ({
    date,
    count: byDate.get(date) ?? 0,
    volume: volume.get(date) ?? 0,
    isToday: date === today,
    isFuture: date > today,
  }))
}

// ─── 부위별 볼륨 바 ──────────────────────────────────────

export interface MuscleBar {
  muscle: MuscleKey
  performed: number
  target: number
  weight: number
  /** 이번 주 노출 세션 수 */
  exposures: number
  /** 루틴이 이 부위를 제공하는 정규 Day 수 (최대 2로 캡). 미달 판정은 하지 않는다 — 볼륨이 같으면 빈도는 근비대를 바꾸지 않는다 (v2.9 ⓪d) */
  expectedExposures: number
}

/**
 * 부위별 기대 빈도는 **루틴이 그 부위를 몇 개 Day에서 제공하는지**로 구한다.
 * 부위 이름을 하드코딩하지 않기 위한 것 (§3: v2.5+ 루틴이 부위를 추가할 수 있다).
 * 정보로만 낸다. 옛 §7의 "볼륨을 맞춰도 주 2회 > 주 1회"는 뒤의 메타분석이 뒤집었다 — 볼륨을 맞추면 빈도는
 * 근비대에 의미 있는 차이를 내지 않는다(Schoenfeld·Grgic·Krieger 2019 J Sports Sci 37:1286). 그래서 '빈도 미달' 경고는 v2.9 ⓪d에서 지웠다.
 */
export function expectedExposures(routine: RoutineTemplate, muscle: MuscleKey): number {
  // 자리(recordDayIdOf)로 센다 — 주차형은 같은 자리가 주차마다 반복된다. 일반 루틴은 Day 수와 같다 (WK1)
  const slots = new Set(routine.days.filter((d) => (d.muscleSets[muscle] ?? 0) > 0).map(recordDayIdOf)).size
  return Math.min(2, slots)
}

export function muscleBars(
  sessions: Session[],
  routine: RoutineTemplate,
  today: string,
): { bars: MuscleBar[]; sessionCount: number } {
  const week = weeklyVolume(sessions, routine, today)
  const resolved = resolveMuscleTargets(routine) // auto 목표는 보조 부위 0.5로 다시 센 값 (v2.9 ⓪d)
  const bars = Object.entries(routine.muscleTargets)
    .map(([muscle, target]) => ({
      muscle,
      performed: week.sets[muscle] ?? 0,
      target: resolved[muscle]?.target ?? target.target,
      weight: target.weight,
      exposures: week.exposures[muscle] ?? 0,
      expectedExposures: expectedExposures(routine, muscle),
    }))
    // 우선순위(가중치) 순 정렬 (§5.1)
    .sort((a, b) => b.weight - a.weight)

  return { bars, sessionCount: week.sessionCount }
}

// ─── 주요 종목 ──────────────────────────────────────────

/**
 * "A그룹 주요 3종목"의 정의가 §7에 없다. A그룹 중 세트 수가 많은 순으로 3개를 고른다
 * (동수면 부위 가중치). v2.4에서는 인클라인 프레스·랫풀다운·시티드 로우 —
 * D1/D2의 앵커 리프트라 "주요"의 상식적 해석과 맞는다.
 */
export function keyARecordKeys(routine: RoutineTemplate): string[] {
  // 키는 기록 라인(`recordDayIdOf`)이다. 주차형은 같은 라인이 주차마다 나오므로 처음 것 하나만 둔다 (WK1)
  return routine.days
    .flatMap((day) =>
      day.exercises
        .filter((ex) => ex.group === 'A')
        .map((ex) => ({
          recordKey: `${ex.exerciseId}@${recordDayIdOf(day)}`,
          sets: ex.sets,
          weight: routine.muscleTargets[ex.muscle]?.weight ?? 0,
        })),
    )
    .filter((x, i, all) => all.findIndex((y) => y.recordKey === x.recordKey) === i)
    .sort((a, b) => (b.sets === a.sets ? b.weight - a.weight : b.sets - a.sets))
    .slice(0, KEY_EXERCISE_COUNT)
    .map((x) => x.recordKey)
}

// ─── 증량 배지 ───────────────────────────────────────────

/** 홈 배지용 — 직전 완료 세션에서 더블 프로그레션을 충족한 종목 (§5.1) */
export function lastSessionOf(sessions: Session[]): Session | undefined {
  return completedSessions(sessions)[0]
}
