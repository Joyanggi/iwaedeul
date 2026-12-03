import type { BackupTables } from '../core/backup'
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
import { daysBetween, formatDateTimeLocal, localDateOf } from '../core/dates'
import { homeCardState, returnChoiceReason } from '../core/dayChoice'
import { dayGapNotice, dayLastDone, staleDaysLine } from '../core/dayGap'
import { gymboxNextDay, type GymboxFrequency } from '../core/gymbox'
import { ADHERENCE_MARK, nextUnloggedSlot, summarizeDietDay } from '../core/diet'
import { completedSessions, doneSetsAll, findDayForRecord } from '../core/derive'
import { phaseReadiness } from '../core/phaseReadiness'
import { progressionSuggestions } from '../core/progression'
import { buildDietData, buildRoutineBundle, exerciseLabel, findPlan, pickActiveRoutine, pickOpenSession, settingValue } from '../core/readModel'
import { returnStepText } from '../core/setPlan'
import { suggestNextDay } from '../core/suggestNextDay'
import { parseRecordKey, type Phase } from '../core/types'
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

export type BannerTone = 'info' | 'success' | 'warning'
export type BannerAction = 'dismiss' | 'returnChoice'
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
    dayName: string
    subtitle: string
    reason: string
    gapNotice: string | undefined
    staleLine: string | undefined
    exerciseLine: string
    resuming: boolean
    cta: string
  }
  /** 큐의 id 순서 (우선순위) — 화면은 첫 번째만 펼친다 */
  queue: BannerId[]
  banners: BannerView[]
  diet: { label: string; value: string } | null
  week: { dots: WeekDot[]; target: number; strengthCount: number }
  volume: { bars: MuscleBar[]; sessionCount: number; minSessionsToJudge: number }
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

  // ── 식단 한 줄 (웹 dietChip) ──
  const diet = buildDietData({ plans: tables.dietPlans, rawDays: tables.dietDays, settings, sessions: tables.sessions })
  const stored = diet.days.find((d) => d.date === today)
  const plan = findPlan(diet.plans, stored?.planId ?? diet.defaultPlanId)
  const dietChip = plan ? { next: nextUnloggedSlot(plan, stored, stored?.isTrainingDay ?? false), summary: summarizeDietDay(plan, stored) } : null
  const dietLabel = dietChip
    ? dietChip.next
      ? `다음 식단 ${dietChip.next.name} ${dietChip.next.timeHint}`
      : `오늘 식단 ${ADHERENCE_MARK[dietChip.summary.adherence]}`
    : ''
  const dietValue = dietChip ? `단백질 ${dietChip.summary.proteinG}/${dietChip.summary.targetProteinG}g` : ''

  // ── 대시보드 (웹 dash) ──
  const last = lastSessionOf(sessions)
  const suggestion = suggestNextDay({ sessions, routine, today, now })
  const scheduled = gymbox ? gymboxNextDay(routine, sessions, today, frequency) : null
  const lastDone = dayLastDone(sessions, routine, today)
  const deload = deloadState(sessions, routine, today)
  const phase0 = phase0Progress(sessions, routine, today)
  const progressions = last
    ? progressionSuggestions(last, routine, currentPhase, buildScaleMap(exerciseSettings, routine.rules.weightIncrementKg), bundle.catalog)
    : []
  const phase = phaseReadiness(sessions, routine, currentPhase, today)
  const watches = bannerWatches(compensationWatches(sessions))
  const volume = muscleBars(sessions, routine, today)
  const done = completedSessions(sessions)

  // ── 카드 ──
  const sessionProgress = openSession
    ? `진행 중 · ${Math.max(0, Math.floor((now.getTime() - new Date(openSession.startedAt).getTime()) / 60_000))}분 · 완료 ${openSession.entries.reduce((n, e) => n + doneSetsAll(e).length, 0)}/${openSession.entries.reduce((n, e) => n + e.sets.length, 0)}세트`
    : ''
  const card = homeCardState({
    routine,
    suggested: scheduled?.day ?? suggestion.day,
    suggestionReason: scheduled?.reason ?? returnChoiceReason({
      suggestionReason: suggestion.reason,
      gapDays: suggestion.gapDays,
      hasReturnStep: Boolean(suggestion.returnStep),
      applyReturn,
    }),
    pickedDayId: input.pickedDayId ?? null,
    openDayId: openSession?.dayId ?? null,
  })
  const displayed = card.day
  const gapNotice = card.resuming ? undefined : dayGapNotice({ sessions, routine, day: displayed, today, returnSuggested: Boolean(suggestion.returnStep) })
  const staleLine = card.resuming ? undefined : staleDaysLine(lastDone, sessions, today, displayed)

  const autoBackup = settingValue(settings, 'gistAutoBackup', false)
  const lastBackup = settingValue<string | null>(settings, 'lastBackupAt', null)
  const signedIntoCloud = input.cloudBackup?.signedIn === true
  const backupAt = signedIntoCloud ? input.cloudBackup?.lastSyncAt ?? null : lastBackup
  const accountUnset = input.cloudBackup?.available && !signedIntoCloud && !autoBackup && !lastBackup
  const backupStale = (signedIntoCloud || autoBackup) && (!backupAt || daysBetween(localDateOf(backupAt), today) >= 7)
  const backupMessage = accountUnset
    ? '설정에서 로그인하면 같은 계정으로 기록을 이어갈 수 있습니다.'
    : signedIntoCloud
      ? (backupAt ? `마지막 동기화 ${formatDateTimeLocal(backupAt)}` : '설정에서 계정 동기화 상태를 확인하세요.')
      : (lastBackup ? `마지막 업로드 ${formatDateTimeLocal(lastBackup)}` : '이 기기에서 올린 백업이 없습니다.')
  // ── 배너 큐 ──
  const queue = bannerQueue(
    {
      hasReturn: Boolean(suggestion.returnStep),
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
      tone: 'info',
      title: `${suggestion.gapDays}일 공백 — ${suggestion.returnStep ? `${returnStepText(suggestion.returnStep)}로` : '조정 없이'} 복귀할까요?`,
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
      id: 'backup', tone: 'warning',
      title: accountUnset ? '백업이 설정되지 않았어요' : signedIntoCloud ? '계정 동기화를 확인하세요' : 'Gist 백업을 확인하세요',
      message: backupMessage,
      actions: ['dismiss'],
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
      tone: 'info',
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
      dayName: displayed.name,
      subtitle: card.resuming ? sessionProgress : displayed.subtitle,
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
    },
    queue,
    banners,
    diet: dietChip ? { label: dietLabel, value: dietValue } : null,
    week: { dots: weekDots(sessions, today), target: gymbox ? frequency : routine.days.length, strengthCount: strengthCountThisWeek(sessions, today) },
    volume: { bars: volume.bars, sessionCount: volume.sessionCount, minSessionsToJudge: routine.rules.deloadMinSessionsPerWeek },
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
