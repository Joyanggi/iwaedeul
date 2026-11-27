import type { ExpoConfig } from 'expo/config'

// 식별자는 PLAN v2.0 17절. 번들 ID를 바꾸면 무료 계정 7일 App ID 한도(10개)를 먹는다.
const config: ExpoConfig = {
  name: 'iwaedeul',
  slug: 'iwaedeul',
  scheme: 'iwaedeul',
  version: '2.1.0',
  orientation: 'portrait',
  platforms: ['ios', 'android'],
  userInterfaceStyle: 'automatic',
  updates: { enabled: false }, // OTA는 범위 밖 — 켜져 있으면 knip이 expo-updates를 필수 의존성으로 본다
  icon: './assets/icon.png',
  ios: {
    bundleIdentifier: 'com.joyanggi.iwaedeul',
    supportsTablet: false,
    infoPlist: { CFBundleDisplayName: '이왜들' },
    ...(process.env.APPLE_TEAM_ID ? { appleTeamId: process.env.APPLE_TEAM_ID } : {}),
  },
  android: { package: 'com.joyanggi.iwaedeul' },
  plugins: [
    'expo-router',
    'expo-sqlite',
    'expo-secure-store',
    'expo-status-bar',
    ['expo-splash-screen', { image: './assets/splash-icon.png', imageWidth: 76, backgroundColor: '#ffffff' }],
  ],
}

export default config
