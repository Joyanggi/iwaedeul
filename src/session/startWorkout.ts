import type { BackupTables } from '../core/backup'
import { todayLocal } from '../core/dates'
import { findDay } from '../core/derive'
import { judgesByRir, progressionHintsOn } from '../core/progression'
import { buildRoutineBundle, pickActiveRoutine, settingValue } from '../core/readModel'
import { applyReturnPreference, readReturnPreference } from '../core/returnPreference'
import { buildSession } from '../core/sessionFactory'
import { suggestNextDay } from '../core/suggestNextDay'
import { isCompound } from '../core/types'
import { buildScaleMap, isInverseKey } from '../core/weightScale'
import { newId } from '../platform/id'
import { startSession } from '../state/store'

export function startWorkout(tables: BackupTables, dayId: string, deload: boolean, applyReturn: boolean) {
  const routine = pickActiveRoutine(tables.routines, settingValue<string | null>(tables.settings, 'activeRoutineId', null))
  const day = routine && findDay(routine, dayId)
  if (!routine || !day) return false
  const now = new Date()
  const today = todayLocal(now)
  const returnStep = applyReturn
    ? applyReturnPreference(suggestNextDay({ sessions: tables.sessions, routine, today, now }).returnStep, readReturnPreference(tables.settings))
    : undefined
  const { catalog } = buildRoutineBundle(routine, tables.exercises)
  const { session } = buildSession({
    routine, day, now, today, sessions: tables.sessions,
    sessionId: newId(),
    mode: deload ? 'deload' : returnStep ? 'return' : 'normal',
    returnStep,
    scales: buildScaleMap(tables.exerciseNotes, routine.rules.weightIncrementKg),
    isInverse: (key) => isInverseKey(catalog, key),
    isCompound: (id) => isCompound(catalog.get(id)),
    bodyWeightKg: settingValue<number | undefined>(tables.settings, 'bodyWeightKg', undefined),
    startWeightPctBW: (id) => catalog.get(id)?.startWeightPctBW,
    allowsZeroWeight: (id) => catalog.get(id)?.allowZeroWeight === true,
    preventPrefillIncrease: (line) => judgesByRir(routine, line),
    hints: progressionHintsOn(tables.settings),
  })
  return startSession(session)
}
