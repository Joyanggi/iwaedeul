import { DarkTheme, ThemeProvider, type Theme as NavTheme } from '@react-navigation/native'
import { Stack } from 'expo-router'
import { useEffect } from 'react'
import { Appearance } from 'react-native'
import { clearLegacyGistToken } from '../platform/secureToken'
import { useCloudLifecycle } from '../state/cloudSync'
import { useManagedCatalogSync } from '../state/managedCatalog'
import { useHabitReminders } from '../state/habitReminders'
import { useRestSignal, useWorkoutActivity } from '../session/rest'
import { faceFor, useBoldText, useTheme } from '../ui'

export default function RootLayout() {
  // 다크만(사람 결정 2026-12-15, 애슬로직처럼) — 시스템 알림·시트·키보드도 다크로 고정
  useEffect(() => { Appearance.setColorScheme('dark') }, [])
  useRestSignal()
  useWorkoutActivity()
  useEffect(() => { void clearLegacyGistToken().catch(() => undefined) }, [])
  useCloudLifecycle()
  useHabitReminders()
  useManagedCatalogSync()
  return <Navigation />
}

function Navigation() {
  const t = useTheme()
  const bold = useBoldText()
  const nav: NavTheme = {
    ...DarkTheme,
    colors: { primary: t.colors.textAccent, background: t.colors.bgBody, card: t.colors.bgCard, text: t.colors.textPrimary, border: t.colors.border, notification: t.colors.error.text },
  }
  return (
    <ThemeProvider value={nav}>
      <Stack screenOptions={{
        headerShown: false,
        headerBackButtonDisplayMode: 'minimal',
        // 머리를 켠 화면(루틴·플랜 찾기·운동 완료 등)의 제목도 나눔스퀘어라운드 — iOS 제목 SF 600 → B(PLAN v2.9 23.3, 지휘자 결정)
        headerTitleStyle: { fontFamily: faceFor(t.weight.semibold, bold) },
        statusBarStyle: 'light',
      }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
    </ThemeProvider>
  )
}
