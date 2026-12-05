import { useEffect } from 'react'
import { AppState } from 'react-native'
import { HABIT_REMINDERS_KEY, planHabitNotices, readHabitPreference } from '../core/habitReminders'
import { settingValue } from '../core/readModel'
import { replaceHabitReminders, supportsHabitReminders } from '../platform/workoutDevice'
import { currentRecords, useRecords } from './store'

let reminderQueue = Promise.resolve()
let lastRequested = ''

export function synchronizeHabitReminders(force = false) {
  const records = currentRecords()
  if (!records || !supportsHabitReminders) return
  const preference = readHabitPreference(settingValue(records.settings, HABIT_REMINDERS_KEY, null))
  const notices = planHabitNotices(preference, records.sessions, records.dietDays, new Date())
  const signature = JSON.stringify(notices)
  if (!force && signature === lastRequested) return
  lastRequested = signature
  reminderQueue = reminderQueue.then(async () => {
    if (signature !== lastRequested) return
    const scheduled = await replaceHabitReminders(notices)
    if (!scheduled && lastRequested === signature) lastRequested = ''
  }).catch(() => { if (lastRequested === signature) lastRequested = '' })
}

export function useHabitReminders() {
  const { tables } = useRecords()
  useEffect(() => { synchronizeHabitReminders() }, [tables])
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') synchronizeHabitReminders(true)
    })
    return () => listener.remove()
  }, [])
}
