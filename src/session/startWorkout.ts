import type { BackupTables } from '../core/backup'
import { todayLocal } from '../core/dates'
import { findDay, strengthSessions } from '../core/derive'
import { gymboxPlan } from '../core/gymbox'
import { buildRoutineBundle, pickActiveRoutine, settingValue } from '../core/readModel'
import { applyReturnPreference, readReturnPreference } from '../core/returnPreference'
import { buildSession } from '../core/sessionFactory'
import { suggestNextDay } from '../core/suggestNextDay'
import type { Phase } from '../core/types'
import { buildScaleMap, isInverseKey } from '../core/weightScale'
import { newId } from '../platform/id'
import { startSession } from '../state/store'

export function startWorkout(tables: BackupTables, dayId: string, deload: boolean, applyReturn: boolean) {
  const routine = pickActiveRoutine(tables.routines, settingValue<string | null>(tables.settings, 'activeRoutineId', null))
  const day = routine && findDay(routine, dayId)
  if (!routine || !day) return false
  const now = new Date()
  const today = todayLocal(now)
  const gymbox = routine.program === 'gymbox-v3'
  const history = gymbox ? tables.sessions.filter((s) => s.routineId === routine.id) : tables.sessions
  const recent = strengthSessions(history)
  const returnStep = applyReturn && (!gymbox || recent.length > 0)
    ? applyReturnPreference(suggestNextDay({ sessions: history, routine, today, now }).returnStep, readReturnPreference(tables.settings))
    : undefined
  const { catalog } = buildRoutineBundle(routine, tables.exercises)
  const { session } = buildSession({
    routine, day, now, today, sessions: tables.sessions,
    sessionId: newId(),
    mode: deload ? 'deload' : returnStep ? 'return' : 'normal',
    returnStep,
    phase: settingValue<Phase>(tables.settings, 'currentPhase', 0),
    scales: buildScaleMap(tables.exerciseNotes, routine.rules.weightIncrementKg),
    isInverse: (key) => isInverseKey(catalog, key),
    bodyWeightKg: settingValue<number | undefined>(tables.settings, 'bodyWeightKg', undefined),
    startWeightPctBW: (id) => catalog.get(id)?.startWeightPctBW,
    allowsZeroWeight: (id) => catalog.get(id)?.allowZeroWeight === true,
    setLimits: gymbox ? gymboxPlan(day, today, settingValue(tables.settings, 'gymboxHipThrust', false)) : undefined,
    preventPrefillIncrease: gymbox ? () => true : undefined,
  })
  return startSession(session)
}
