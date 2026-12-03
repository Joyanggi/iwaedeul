import { DarkTheme, DefaultTheme, ThemeProvider, type Theme as NavTheme } from '@react-navigation/native'
import { Stack, useRouter } from 'expo-router'
import { useEffect } from 'react'
import { Appearance } from 'react-native'
import { settingValue } from '../core/readModel'
import { useAutoBackup } from '../state/backups'
import { useCloudLifecycle } from '../state/cloudSync'
import { useRecords } from '../state/store'
import { useRestSignal } from '../session/rest'
import { Button, useTheme } from '../ui'
import { ThemePreferenceContext, type ThemePreference } from '../ui/theme'

export default function RootLayout() {
  const { tables } = useRecords()
  const theme = settingValue<ThemePreference>(tables?.settings ?? [], 'themePreference', 'system')
  const selected = theme === 'light' || theme === 'dark' ? theme : 'system'
  useEffect(() => { Appearance.setColorScheme(selected === 'system' ? 'unspecified' : selected) }, [selected])
  useRestSignal()
  useAutoBackup()
  useCloudLifecycle()
  return <ThemePreferenceContext.Provider value={selected}><Navigation /></ThemePreferenceContext.Provider>
}

function Navigation() {
  const t = useTheme()
  const router = useRouter()
  const nav: NavTheme = {
    ...(t.scheme === 'dark' ? DarkTheme : DefaultTheme),
    colors: { primary: t.colors.textAccent, background: t.colors.bgBody, card: t.colors.bgCard, text: t.colors.textPrimary, border: t.colors.border, notification: t.colors.error.text },
  }
  return (
    <ThemeProvider value={nav}>
      <Stack screenOptions={{
        headerShown: false,
        headerBackButtonDisplayMode: 'minimal',
        statusBarStyle: t.scheme === 'dark' ? 'light' : 'dark',
      }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="import"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: 'Gist에서 가져오기',
            headerLeft: () => <Button title="닫기" variant="plain" onPress={() => router.back()} />,
          }}
        />
      </Stack>
    </ThemeProvider>
  )
}
