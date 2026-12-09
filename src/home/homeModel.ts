import type { BackupTables } from '../core/backup'
import { muscleRecovery, RECOVERED_PERCENT, type MuscleRecovery } from '../core/recovery'
import { bannerQueue, type BannerId } from '../core/bannerQueue'
import { bannerWatches, compensationWatches } from '../core/compensationWatch'
import {
  deloadState,
  lastSessionOf,
  muscleBars,
  phase0Progress,
  strengthCountThisWeek,
  weekDots,
  type DeloadState,
  type MuscleBar,
  type Phase0Progress,
  type WeekDot,
} from '../core/dashboard'
import { daysBetween, formatDateTimeLocal, localDateOf, weekStart } from '../core/dates'
import { homeCardState, returnChoiceReason } from '../core/dayChoice'
import { dayGapNotice, dayLastDone, staleDaysLine } from '../core/dayGap'
import { gymboxNextDay, type GymboxFrequency } from '../core/gymbox'
import { hasDietRecord, summarizeDietDay } from '../core/diet'
import { PERSONAL_DIET_PLAN } from '../core/dietMeals'
import { completedEntryCardio } from '../core/cardio'
import { completedSessions, doneSetsAll, findDayForRecord } from '../core/derive'
import { phaseReadiness } from '../core/phaseReadiness'
import { progressionSuggestions } from '../core/progression'
import { buildDietData, buildRoutineBundle, exerciseLabel, pickActiveRoutine, pickOpenSession, settingValue } from '../core/readModel'
import { applyReturnPreference, readReturnPreference } from '../core/returnPreference'
import { returnStepText } from '../core/setPlan'
import { suggestNextDay } from '../core/suggestNextDay'
import { dayTitle, isWeeklyRoutine } from '../core/weekly'
import { parseRecordKey, type Phase } from '../core/types'
import { weekStreak } from '../core/consistency'
import { buildScaleMap, formatProgression } from '../core/weightScale'

// 홈에서 보여주는 Day와 운동 시작 버튼이 같은 선택을 사용한다.
export interface HomeInput {
  tables: BackupTables
  today: string
  now: Date
  /** 복귀 배너의 적용/안 함 (화면 상태) */
  applyReturn: boolean
  pickedDayId?: string | null
  cloudBackup?: { available: boolean; signedIn: boolean; lastSyncAt: string | null }
  /** "나중에" (화면 상태 — 저장 안 함) */
  dismissed: Partial<Record<BannerId, true>>
}

export type BannerTone = 'accent' | 'success' | 'warning'
export type BannerAction = 'dismiss' | 'returnChoice' | 'openAccount'
export interface BannerView {
  id: BannerId
  tone: BannerTone
  title: string
  message: string
  actions: BannerAction[]
}

export interface HomeModel {
  empty: false
  header: { routineName: string; phaseLabel: string; doneLabel: string; importedLabel: string | null }
  card: {
    dayId: string
    recommendedDayId: string
    dayName: string
    subtitle: string
    reason: string
    gapNotice: string | undefined
    staleLine: string | undefined
    exerciseLine: string
    resuming: boolean
    cta: string
    /** WK1. 주차형을 끝까지 마친 완료 카드 — 주 행동은 운동 시작이 아니라 [다시 시작] */
    programDone?: true
  }
  /** 큐의 id 순서 (우선순위) — 화면은 첫 번째만 펼친다 */
  queue: BannerId[]
  banners: BannerView[]
  diet: { label: string; value: string } | null
  weekDietDays: number
  week: { dots: WeekDot[]; target: number; strengthCount: number; streak: number }
  volume: { bars: MuscleBar[]; sessionCount: number; minSessionsToJudge: number }
  /** 아직 덜 회복된 부위(덜 된 것부터). 다 회복됐으면 빈 배열 */
  recovery: MuscleRecovery[]
  cycle: { currentPhase: Phase; phase0: Phase0Progress; deload: DeloadState; minSessionsPerWeek: number }
  scores: { dayId: string; name: string; penalized: boolean; detail: string; scoreText: string }[]
}

export function homeModel(input: HomeInput): HomeModel | { empty: true } {
  const { tables, today, now, applyReturn, dismissed } = input
  const { settings } = tables
  const activeRoutine = pickActiveRoutine(tables.routines, settingValue<string | null>(settings, 'activeRoutineId', null))
  if (!activeRoutine) return { empty: true }
  const bundle = buildRoutineBundle(activeRoutine, tables.exercises)
  const currentPhase = settingValue<Phase>(settings, 'currentPhase', 0)
  const openSession = pickOpenSession(tables.sessions)
  const exerciseSettings = tables.exerciseNotes
  const { routine, catalog } = bundle
  const gymbox = routine.program === 'gymbox-v3'
  const sessions = gymbox ? tables.sessions.filter((s) => s.routineId === routine.id) : tables.sessions
  const frequency = settingValue<GymboxFrequency>(settings, 'gymboxFrequency', 4)

  const diet = buildDietData({ plans: tables.dietPlans, rawDays: tables.dietDays, settings, sessions: tables.sessions })
  const stored = diet.days.find((day) => day.date === today)
  const plan = diet.plans.find((item) => item.id === stored?.planId)
  const summary = summarizeDietDay(plan ?? PERSONAL_DIET_PLAN, stored)
  const startOfWeek = weekStart(today)
  const dietChip = {
    label: '오늘 식단',
    value: !hasDietRecord(summary) ? '음식 기록'
      : summary.logCount ? `음식 ${summary.logCount}건` : `${summary.kcal} kcal · 단백질 ${summary.proteinG} g`,
  }

  // ── 대시보드 (웹 dash) ──
  const last = lastSessionOf(sessions)
  const suggestion = suggestNextDay({ sessions, routine, today, now })
  const returnStep = applyReturnPreference(suggestion.returnStep, readReturnPreference(settings))
  const scheduled = gymbox ? gymboxNextDay(routine, sessions, today, frequency) : null
  const lastDone = dayLastDone(sessions, routine, today)
  const deload = deloadState(sessions, routine, today)
  const phase0 = phase0Progress(sessions, routine, today)
  const weekly = isWeeklyRoutine(routine)
  // 주차형은 다음 주에 같은 종목의 목표 반복이 달라 지난 세션 기준의 증량 제안이 맞지 않는다 — 배너를 숨긴다 (WK5가 무게를 제안한다)
  const progressions = last && !weekly
    ? progressionSuggestions(last, routine, currentPhase, buildScaleMap(exerciseSettings, routine.rules.weightIncrementKg), bundle.catalog)
    : []
  const phase = phaseReadiness(sessions, routine, currentPhase, today)
  const watches = bannerWatches(compensationWatches(sessions))
  const volume = muscleBars(sessions, routine, today)
  const done = completedSessions(sessions)

  // ── 카드 ──
  const openSets = openSession?.entries.reduce((n, e) => n + e.sets.length, 0) ?? 0
  const openCardio = openSession?.entries.filter((entry) => entry.cardio && !entry.skipped) ?? []
  const sessionProgress = openSession ? [
    `진행 중 · ${Math.max(0, Math.floor((now.getTime() - new Date(openSession.startedAt).getTime()) / 60_000))}분`,
    openSets > 0 && `완료 ${openSession.entries.reduce((n, e) => n + doneSetsAll(e).length, 0)}/${openSets}세트`,
    openCardio.length > 0 && `유산소 ${openCardio.filter(completedEntryCardio).length}/${openCardio.length}`,
  ].filter(Boolean).join(' · ') : ''
  const recommended = scheduled?.day ?? suggestion.day
  const card = homeCardState({
    routine,
    suggested: recommended,
    suggestionReason: scheduled?.reason ?? returnChoiceReason({
      suggestionReason: suggestion.reason,
      gapDays: suggestion.gapDays,
      hasReturnStep: Boolean(suggestion.returnStep),
      applyReturn: applyReturn && !!returnStep,
    }),
    pickedDayId: input.pickedDayId ?? null,
    openDayId: openSession?.dayId ?? null,
    programDone: suggestion.programDone,
  })
  const displayed = card.day
  const gapNotice = card.resuming || card.programDone ? undefined : dayGapNotice({ sessions, routine, day: displayed, today, returnSuggested: Boolean(returnStep) })
  const staleLine = card.resuming || weekly ? undefined : staleDaysLine(lastDone, sessions, today, displayed)

  const signedIntoCloud = input.cloudBackup?.signedIn === true
  const backupAt = input.cloudBackup?.lastSyncAt ?? null
  const accountUnset = input.cloudBackup?.available && !signedIntoCloud
  const backupStale = signedIntoCloud && (!backupAt || daysBetween(localDateOf(backupAt), today) >= 7)
  const backupMessage = accountUnset
    ? '설정에서 로그인하면 다른 기기에서도 기록을 이어갈 수 있어요.'
    : backupAt ? `마지막 동기화 ${formatDateTimeLocal(backupAt)}` : '설정에서 계정 동기화 상태를 확인해 주세요.'
  // ── 배너 큐 ──
  const queue = bannerQueue(
    {
      hasReturn: !!returnStep && !card.resuming,
      deloadDue: deload.due || deload.earlySignal,
      backupStale: backupStale || Boolean(accountUnset),
      phaseReady: phase.allMet && phase.to !== null,
      hasWatches: watches.length > 0,
      hasProgressions: progressions.length > 0,
    },
    dismissed,
  )
  const BANNER_VIEW: Record<BannerId, BannerView | null> = {
    return: {
      id: 'return',
      tone: 'accent',
      title: `${suggestion.gapDays}일 공백 — ${returnStep ? `${returnStepText(returnStep)}로` : '조정 없이'} 복귀할까요?`,
      message: '복귀 조정은 이번 세션에만 적용',
      actions: ['returnChoice'],
    },
    deload: {
      id: 'deload',
      tone: 'warning',
      title: '디로드 권장 — 세트 50%, 무게 유지',
      message: deload.due ? `수행 ${deload.performedWeeks}주 도달` : `조기 신호: ${deload.earlyDetail}`,
      actions: ['dismiss'],
    },
    backup: {
      id: 'backup', tone: 'accent',
      title: accountUnset ? '계정에 기록 백업하기' : '계정 동기화를 확인해 주세요',
      message: backupMessage,
      actions: ['openAccount', 'dismiss'],
    },
    phase: {
      id: 'phase',
      tone: 'success',
      title: `Phase ${phase.from} 조건을 모두 충족했어요`,
      message: phase.checks.map((c) => c.detail).join(' · '),
      actions: ['dismiss'],
    },
    compensation: {
      id: 'compensation',
      tone: 'warning',
      title: '보상작용 반복 — 무게 하향 검토',
      message: watches.map((w) => `${exerciseLabel(catalog, parseRecordKey(w.recordKey).exerciseId)} ${w.streak}회 연속`).join(' · '),
      actions: ['dismiss'],
    },
    progression: {
      id: 'progression',
      tone: 'accent',
      title: '증량 제안',
      message: progressions.map((p) => `${exerciseLabel(catalog, p.exerciseId)} ${gymbox ? `${p.from}kg에서 최소 단위 검토` : formatProgression(p.from, p.to, p.inverse)}`).join(' · '),
      actions: [],
    },
  }
  const banners = queue.flatMap((id) => BANNER_VIEW[id] ?? [])

  const importedAt = settingValue<{ exportedAt?: string } | null>(settings, 'nativeImport', null)?.exportedAt
  return {
    empty: false,
    header: {
      routineName: routine.name,
      phaseLabel: `Phase ${currentPhase}`,
      doneLabel: `누적 ${done.length}세션`,
      importedLabel: importedAt ? `웹 기록 ${formatDateTimeLocal(importedAt)} 기준` : null,
    },
    card: {
      dayId: displayed.id,
      recommendedDayId: recommended.id,
      dayName: card.programDone ? '프로그램을 끝까지 마쳤어요' : dayTitle(displayed),
      subtitle: card.resuming ? sessionProgress : card.programDone ? `다시 시작하면 ${dayTitle(routine.days[0])}부터 해요` : displayed.subtitle,
      reason: card.reason,
      gapNotice,
      staleLine,
      exerciseLine: displayed.exercises
        .slice()
        .sort((a, b) => a.plannedOrder - b.plannedOrder)
        .map((ex) => exerciseLabel(catalog, ex.exerciseId))
        .join(' · '),
      resuming: card.resuming,
      cta: card.cta,
      // 일반 카드는 키를 만들지 않는다 (WK0 골든이 그대로다)
      ...(card.programDone ? { programDone: true as const } : {}),
    },
    queue,
    banners,
    diet: dietChip,
    weekDietDays: tables.dietDays.filter((day) => day.date >= startOfWeek && day.date <= today && Boolean(day.log?.length)).length,
    week: { dots: weekDots(sessions, today), target: gymbox ? frequency : routine.weeklySessions ?? routine.days.length, strengthCount: strengthCountThisWeek(sessions, today), streak: weekStreak(sessions, today) },
    volume: { bars: volume.bars, sessionCount: volume.sessionCount, minSessionsToJudge: routine.rules.deloadMinSessionsPerWeek },
    recovery: muscleRecovery(sessions, routine, now).filter((r) => r.percent < RECOVERED_PERCENT),
    cycle: { currentPhase, phase0, deload, minSessionsPerWeek: routine.rules.deloadMinSessionsPerWeek },
    scores: (gymbox ? [] : suggestion.scores).map((s) => ({
      dayId: s.dayId,
      name: findDayForRecord(routine, s.dayId)?.name ?? s.dayId,
      penalized: s.penalized,
      detail: s.contributions.length === 0 ? '목표 충족' : s.contributions.map((c) => `${c.muscle} ${c.sets}${c.firstExposure ? '★' : ''}`).join(' · '),
      scoreText: s.score.toFixed(1),
    })),
  }
}
