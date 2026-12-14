import { DarkTheme, DefaultTheme, ThemeProvider, type Theme as NavTheme } from '@react-navigation/native'
import { Stack } from 'expo-router'
import { useEffect } from 'react'
import { Appearance } from 'react-native'
import { settingValue } from '../core/readModel'
import { clearLegacyGistToken } from '../platform/secureToken'
import { useCloudLifecycle } from '../state/cloudSync'
import { useManagedCatalogSync } from '../state/managedCatalog'
import { useHabitReminders } from '../state/habitReminders'
import { useRecords } from '../state/store'
import { useRestSignal, useWorkoutActivity } from '../session/rest'
import { faceFor, useBoldText, useTheme } from '../ui'
import { ThemePreferenceContext, type ThemePreference } from '../ui/theme'

export default function RootLayout() {
  const { tables } = useRecords()
  const theme = settingValue<ThemePreference>(tables?.settings ?? [], 'themePreference', 'system')
  const selected = theme === 'light' || theme === 'dark' ? theme : 'system'
  useEffect(() => { Appearance.setColorScheme(selected === 'system' ? 'unspecified' : selected) }, [selected])
  useRestSignal()
  useWorkoutActivity()
  useEffect(() => { void clearLegacyGistToken().catch(() => undefined) }, [])
  useCloudLifecycle()
  useHabitReminders()
  useManagedCatalogSync()
  return <ThemePreferenceContext.Provider value={selected}><Navigation /></ThemePreferenceContext.Provider>
}

function Navigation() {
  const t = useTheme()
  const bold = useBoldText()
  const nav: NavTheme = {
    ...(t.scheme === 'dark' ? DarkTheme : DefaultTheme),
    colors: { primary: t.colors.textAccent, background: t.colors.bgBody, card: t.colors.bgCard, text: t.colors.textPrimary, border: t.colors.border, notification: t.colors.error.text },
  }
  return (
    <ThemeProvider value={nav}>
      <Stack screenOptions={{
        headerShown: false,
        headerBackButtonDisplayMode: 'minimal',
        // 머리를 켠 화면(루틴·플랜 찾기·운동 완료 등)의 제목도 나눔스퀘어라운드 — iOS 제목 SF 600 → B(PLAN v2.9 23.3, 지휘자 결정)
        headerTitleStyle: { fontFamily: faceFor(t.weight.semibold, bold) },
        statusBarStyle: t.scheme === 'dark' ? 'light' : 'dark',
      }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
    </ThemeProvider>
  )
}
