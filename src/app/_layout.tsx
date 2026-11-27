import { DarkTheme, DefaultTheme, ThemeProvider, type Theme as NavTheme } from '@react-navigation/native'
import { Stack, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { Button, useTheme } from '../ui'

export default function RootLayout() {
  const t = useTheme()
  const router = useRouter()
  const nav: NavTheme = {
    ...(t.scheme === 'dark' ? DarkTheme : DefaultTheme),
    colors: { primary: t.colors.accent, background: t.colors.bgBody, card: t.colors.bgCard, text: t.colors.textPrimary, border: t.colors.border, notification: t.colors.error.text },
  }
  return (
    <ThemeProvider value={nav}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }}>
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
