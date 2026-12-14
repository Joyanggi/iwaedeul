import type { BackupTables } from '../core/backup'
import type { MuscleKey } from '../core/types'
import { muscleRecovery, type MuscleRecovery, type RecoveryStage } from '../core/recovery'
import { bannerQueue, type BannerId } from '../core/bannerQueue'
import {
  lastSessionOf,
  muscleBars,
  strengthCountThisWeek,
  weekDots,
  type MuscleBar,
  type WeekDot,
} from '../core/dashboard'
import { daysBetween, formatDateTimeLocal, localDateOf } from '../core/dates'
import { homeCardState, returnChoiceReason } from '../core/dayChoice'
import { dayGapNotice, dayLastDone, staleDaysLine } from '../core/dayGap'
import { logTotals, slotsFor, summarizeDietDay } from '../core/diet'
import { DIET_GOALS_KEY, readDietGoals } from '../core/dietGoals'
import { PERSONAL_DIET_PLAN } from '../core/dietMeals'
import { completedEntryCardio } from '../core/cardio'
import { completedSessions, doneSetsAll, findDayForRecord } from '../core/derive'
import { hasFinalConsonant } from '../core/korean'
import { progressionHintsOn, progressionSuggestions } from '../core/progression'
import { buildDietData, buildRoutineBundle, exerciseLabel, pickActiveRoutine, pickOpenSession, settingValue } from '../core/readModel'
import { applyReturnPreference, readReturnPreference } from '../core/returnPreference'
import { dayPlanSummary, MODE_SCREEN_NAME, modeAdjustFor, returnStepText } from '../core/setPlan'
import { suggestNextDay } from '../core/suggestNextDay'
import { dayTitle, isWeeklyRoutine } from '../core/weekly'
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

/**
 * 오늘 탭 말풍선(PLAN v2.9 DS3 B1, 20절 H1 B) — 순서 복귀 선택 > 공백 안내 > 증량·감량 제안. 판정은 bannerQueue·dayGapNotice 그대로이고
 * 여기서는 나눠 보일 뿐이다(R9). "첫 주 안내"는 PLAN에 조건·문구가 없어 넣지 않았다(지휘자 결정 2026-12-14)
 */
export type HomeBubble =
  | { kind: 'return'; title: string; message: string }
  | { kind: 'gap'; message: string }
  /** 종목마다 한 줄(최대 3), 넘는 수는 more — "외 n가지" */
  | { kind: 'progression'; title: string; lines: { text: string; down: boolean }[]; more: number }

/** 부위 세트 수 글자(DS3 ⑦): 보조 부위 0.5세트(⓪d) 때문에 소수가 나온다 — 정수면 정수, 아니면 소수 한 자리 그대로(반올림하지 않는다) */
export const setCountText = (sets: number): string => (Number.isInteger(sets) ? String(sets) : sets.toFixed(1))

/** 말풍선 증량·감량 줄은 3줄까지 */
const BUBBLE_LINES = 3

export interface HomeModel {
  empty: false
  header: { routineName: string; doneLabel: string; importedLabel: string | null }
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
  /** "운동 시작"이 만들 세션의 계획(DS3 hero, R9) — 진행 중·주차형 끝이면 없다(hero는 card.subtitle) */
  plan?: { exercises: number; sets: number; minutes: number }
  /** 큐의 id 순서 (우선순위) */
  queue: BannerId[]
  /** 큐의 판정 글(골든 v27·v29c가 이 모양을 잠근다). 화면은 bubbles·backup으로 나눠 그린다 */
  banners: BannerView[]
  bubbles: HomeBubble[]
  /** 계정 백업 작은 카드(DS3 ⑤) — 큐에 백업이 있을 때만 */
  backup: BannerView | null
  /** 오늘 식단 타일: 먹은 열량·단백질과 열량 목표(없으면 null). 탄단지 막대는 PR ⑦ 머지 뒤(지휘자 결정 2026-12-14) */
  /** 모르는 값(기록 없음, 영양값 없는 직접 기록뿐)은 null — 식단 탭처럼 0 대신 대시로 보인다 */
  /** macros: 탄단지 막대 g(식단 탭과 같은 값) — 옛 식단표 끼니를 기록한 날은 탄수·지방을 몰라 null(막대 숨김) */
  diet: { kcal: number | null; proteinG: number | null; carbsG: number | null; fatG: number | null; goalKcal: number | null; macros: { carb: number; protein: number; fat: number } | null }
  week: { dots: WeekDot[]; target: number; strengthCount: number; streak: number }
  volume: { bars: MuscleBar[] }
  /** 아직 덜 회복된 부위(덜 된 것부터). 다 회복됐으면 빈 배열 */
  recovery: MuscleRecovery[]
  /** 완료한 운동이 하나라도 있는가 — 회복 보기의 빈 문구를 가른다 */
  everWorked: boolean
  /** 회복 타일 문장(DS3 ⑥): 덜 회복된 첫 부위와 단계. %·남은 시간은 쓰지 않는다(⓪d) */
  recoveryTile: { text: string; muscle?: MuscleKey; stage?: RecoveryStage }
  scores: { dayId: string; name: string; penalized: boolean; detail: string; scoreText: string }[]
}

export function homeModel(input: HomeInput): HomeModel | { empty: true } {
  const { tables, today, now, applyReturn, dismissed } = input
  const { settings } = tables
  const activeRoutine = pickActiveRoutine(tables.routines, settingValue<string | null>(settings, 'activeRoutineId', null))
  if (!activeRoutine) return { empty: true }
  const bundle = buildRoutineBundle(activeRoutine, tables.exercises)
  const openSession = pickOpenSession(tables.sessions)
  const exerciseSettings = tables.exerciseNotes
  const { routine, catalog } = bundle
  const sessions = tables.sessions

  const diet = buildDietData({ plans: tables.dietPlans, rawDays: tables.dietDays, settings, sessions: tables.sessions })
  const stored = diet.days.find((day) => day.date === today)
  const plan = diet.plans.find((item) => item.id === stored?.planId)
  const summary = summarizeDietDay(plan ?? PERSONAL_DIET_PLAN, stored)
  // 식단 탭(diet.tsx)과 같은 판단: 플랜 끼니를 하나라도 기록했거나, 직접 기록에 그 값이 있으면 아는 값이다
  const planLogged = plan && stored ? slotsFor(plan, stored.isTrainingDay).some((slot) => stored.slots[slot.id]) : false
  const known = (key: 'kcal' | 'proteinG') => planLogged || stored?.log?.some((entry) => entry[key] !== undefined) === true
  const logged = logTotals(stored?.log)

  // ── 대시보드 (웹 dash) ──
  const last = lastSessionOf(sessions)
  const suggestion = suggestNextDay({ sessions, routine, today, now })
  const returnStep = applyReturnPreference(suggestion.returnStep, readReturnPreference(settings))
  const lastDone = dayLastDone(sessions, routine, today)
  const weekly = isWeeklyRoutine(routine)
  // 주차형은 다음 주에 같은 종목의 목표 반복이 달라 지난 세션 기준의 증량 제안이 맞지 않는다 — 배너를 숨긴다 (WK5가 무게를 제안한다)
  // 설정 "증량·감량 제안"을 끄면 배너도 없다 (v2.9 ⓪c)
  const progressions = last && !weekly && progressionHintsOn(settings)
    ? progressionSuggestions(last, routine, sessions, buildScaleMap(exerciseSettings, routine.rules.weightIncrementKg), bundle.catalog)
    : []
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
  const recommended = suggestion.day
  const card = homeCardState({
    routine,
    suggested: recommended,
    suggestionReason: returnChoiceReason({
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
  // "운동 시작"(startWorkout)과 같은 입력 — 복귀 단계는 "평소대로/가볍게" 선택(applyReturn)이 켰을 때만 세트를 줄인다(R7)
  const setPct = modeAdjustFor(applyReturn && returnStep ? 'return' : 'normal', returnStep)?.setPct ?? 0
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
      backupStale: backupStale || Boolean(accountUnset),
      hasProgressions: progressions.length > 0,
    },
    dismissed,
  )
  const BANNER_VIEW: Record<BannerId, BannerView | null> = {
    return: {
      id: 'return',
      tone: 'accent',
      title: `${suggestion.gapDays}일 공백 — ${returnStep ? `${returnStepText(returnStep)}로` : '조정 없이'} 복귀할까요?`,
      message: `${MODE_SCREEN_NAME.return}는 이번 운동에만 적용돼요`,
      actions: ['returnChoice'],
    },
    backup: {
      id: 'backup', tone: 'accent',
      title: accountUnset ? '계정에 기록 백업하기' : '계정 동기화를 확인해 주세요',
      message: backupMessage,
      actions: ['openAccount', 'dismiss'],
    },
    progression: {
      id: 'progression',
      tone: 'accent',
      // 감량 제안이 디로드 권장을 대신한다 (v2.9 ⓪c, 사람 결정 2026-12-11)
      title: progressions.some((p) => p.down) ? '증량·감량 제안' : '증량 제안',
      // RIR 줄도 운동 화면·세션 요약과 같은 목표 무게를 말한다(옛 "최소 단위 검토"는 v2.9 ⓪c에서 바꿨다). RIR 줄은 프리필이 무게를 바꾸지 않아 손으로 올린다
      message: progressions.map((p) => `${exerciseLabel(catalog, p.exerciseId)} ${formatProgression(p.from, p.to, p.inverse)}`).join(' · '),
      actions: [],
    },
  }
  const banners = queue.flatMap((id) => BANNER_VIEW[id] ?? [])
  const bubbles: HomeBubble[] = [
    ...banners.filter((b) => b.id === 'return').map((b) => ({ kind: 'return' as const, title: MODE_SCREEN_NAME.return, message: b.title })),
    ...(gapNotice ? [{ kind: 'gap' as const, message: gapNotice }] : []),
    ...banners.filter((b) => b.id === 'progression').map((b) => ({
      kind: 'progression' as const, title: b.title, more: Math.max(0, progressions.length - BUBBLE_LINES),
      lines: progressions.slice(0, BUBBLE_LINES).map((p) => ({ text: `${exerciseLabel(catalog, p.exerciseId)} ${formatProgression(p.from, p.to, p.inverse)}`, down: p.down === true })),
    })),
  ]
  const recovery = muscleRecovery(sessions, routine, now).filter((r) => r.stage !== 'recovered')
  const tired = recovery[0]

  const importedAt = settingValue<{ exportedAt?: string } | null>(settings, 'nativeImport', null)?.exportedAt
  return {
    empty: false,
    header: {
      routineName: routine.name,
      doneLabel: `누적 ${done.length}세션`,
      importedLabel: importedAt ? `웹 기록 ${formatDateTimeLocal(importedAt)} 기준` : null,
    },
    card: {
      dayId: displayed.id,
      recommendedDayId: recommended.id,
      dayName: card.programDone ? '루틴을 끝까지 했어요' : dayTitle(displayed),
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
    ...(card.resuming || card.programDone ? {} : { plan: dayPlanSummary(displayed, setPct) }),
    queue,
    banners,
    bubbles,
    backup: banners.find((b) => b.id === 'backup') ?? null,
    diet: {
      kcal: known('kcal') ? summary.kcal : null,
      proteinG: known('proteinG') ? summary.proteinG : null,
      carbsG: logged.carbsG ?? null,
      fatG: logged.fatG ?? null,
      goalKcal: readDietGoals(settingValue(settings, DIET_GOALS_KEY, null)).kcal,
      macros: planLogged ? null : { carb: logged.carbsG ?? 0, protein: logged.proteinG, fat: logged.fatG ?? 0 },
    },
    week: { dots: weekDots(sessions, today), target: routine.weeklySessions ?? routine.days.length, strengthCount: strengthCountThisWeek(sessions, today), streak: weekStreak(sessions, today) },
    volume: { bars: volume.bars },
    recovery,
    everWorked: done.length > 0,
    recoveryTile: tired ? {
      muscle: tired.muscle, stage: tired.stage,
      text: `${tired.muscle}${hasFinalConsonant(tired.muscle) === true ? '은' : '는'} ${tired.stage === 'just' ? '방금 운동했어요' : '아직 회복 중이에요'}${recovery.length > 1 ? ` 외 ${recovery.length - 1}곳` : ''}`,
    } : { text: done.length > 0 ? '모든 부위가 회복됐어요' : '운동을 마치면 회복이 여기에 보여요' },
    scores: suggestion.scores.map((s) => ({
      dayId: s.dayId,
      name: findDayForRecord(routine, s.dayId)?.name ?? s.dayId,
      penalized: s.penalized,
      detail: s.contributions.length === 0 ? '목표 충족' : s.contributions.map((c) => `${c.muscle} ${c.sets}${c.firstExposure ? '★' : ''}`).join(' · '),
      scoreText: s.score.toFixed(1),
    })),
  }
}
