import { useState } from 'react'
import { Alert, AppState, Linking, Switch } from 'react-native'
import { todayLocal } from '../core/dates'
import { HABIT_REMINDERS_KEY, habitGaps, habitTime, readHabitPreference, type HabitPreference } from '../core/habitReminders'
import { settingValue } from '../core/readModel'
import { authorizeHabitReminders, pickReminderTime, supportsHabitReminders } from '../platform/workoutDevice'
import { synchronizeHabitReminders } from '../state/habitReminders'
import { currentRecords, saveSetting, useRecords } from '../state/store'
import { ListRow, Panel, Section, Segmented, Text, useTheme } from '../ui'

export function HabitRemindersPanel() {
  const t = useTheme()
  const { tables } = useRecords()
  const preferences = readHabitPreference(settingValue(tables?.settings ?? [], HABIT_REMINDERS_KEY, null))
  const [busy, setBusy] = useState(false)

  if (!supportsHabitReminders || !tables) return null

  function save(value: HabitPreference) {
    try {
      saveSetting(HABIT_REMINDERS_KEY, value)
      synchronizeHabitReminders(true)
    } catch { Alert.alert('알림 설정을 저장하지 못했어요.') }
  }

  async function change(type: 'workoutSince' | 'diet', enabled: boolean) {
    if (busy) return
    const value = type === 'diet' ? { ...preferences, diet: enabled }
      : { ...preferences, workoutSince: enabled ? todayLocal() : null }
    setBusy(true)
    try {
      if (enabled && !await authorizeHabitReminders()) {
        if (AppState.currentState === 'active') Alert.alert('알림 권한을 켜 주세요', '아이폰 설정에서 이왜들의 알림을 허용할 수 있어요.', [
          { text: '취소', style: 'cancel' },
          { text: '설정 열기', onPress: () => { void Linking.openSettings().catch(() => {}) } },
        ])
        return
      }
      save(value)
    } catch { Alert.alert('알림 권한을 확인하지 못했어요.') }
    finally { setBusy(false) }
  }

  async function chooseTime(field: 'time' | 'dietTime', title: string) {
    if (busy) return
    setBusy(true)
    try {
      const chosen = await pickReminderTime(preferences[field], title)
      if (chosen && habitTime.test(chosen) && chosen !== preferences[field]) {
        const current = readHabitPreference(settingValue(currentRecords()?.settings ?? [], HABIT_REMINDERS_KEY, null))
        save({ ...current, [field]: chosen })
      }
    } catch { Alert.alert('알림 시간 선택을 열지 못했어요.') }
    finally { setBusy(false) }
  }
  return <Section title="기록 알림">
    <Panel style={{ padding: 0, gap: 0 }}>
      <ListRow icon="strength" title="운동 복귀 알림" description="운동 기록이 비어 있으면 한 번 알려드려요."
        control={<Switch accessibilityLabel="운동 복귀 알림" value={Boolean(preferences.workoutSince)}
          disabled={busy} onValueChange={(enabled) => { void change('workoutSince', enabled) }} trackColor={{ true: t.colors.accent.fill }} />} />
      <ListRow icon="food" title="식단 기록 알림" description="오늘 식단을 기록하면 건너뛰어요." divider={false}
        control={<Switch accessibilityLabel="식단 기록 알림" value={preferences.diet}
          disabled={busy} onValueChange={(enabled) => { void change('diet', enabled) }} trackColor={{ true: t.colors.accent.fill }} />} />
    </Panel>
    {(preferences.workoutSince || preferences.diet) && <Panel>
      {preferences.workoutSince && <>
        <Text variant="footnote" tone="secondary" strong>운동 공백</Text>
        <Segmented label="운동 공백" values={habitGaps.map((gap) => `${gap}일`)}
          selectedIndex={habitGaps.findIndex((gap) => gap === preferences.gap)}
          onChange={(index) => { if (habitGaps[index]) save({ ...preferences, gap: habitGaps[index] }) }} />
        <ListRow title="운동 알림 시간" value={preferences.time} icon="timer" divider={preferences.diet}
          onPress={() => { void chooseTime('time', '운동 알림 시간') }} />
      </>}
      {preferences.diet && <ListRow title="식단 알림 시간" value={preferences.dietTime} icon="timer" divider={false}
        onPress={() => { void chooseTime('dietTime', '식단 알림 시간') }} />}
    </Panel>}
  </Section>
}
