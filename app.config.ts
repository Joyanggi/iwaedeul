import type { ExpoConfig } from 'expo/config'
import { AndroidConfig, withStringsXml } from 'expo/config-plugins'

const displayName = '이왜들'
const launchBackgroundColor = '#FFF3DC' // 아이콘 그라데이션 위쪽 크림 — 시작 화면 바탕은 그라데이션이 안 된다(PLAN v2.9 4.1)
const launchMark = './assets/adaptive-icon.png' // scripts/blender/app_icon.py가 만든다
const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID

// 식별자는 PLAN v2.0 17절. 번들 ID를 바꾸면 무료 계정 7일 App ID 한도(10개)를 먹는다.
const config: ExpoConfig = {
  name: 'iwaedeul',
  slug: 'iwaedeul',
  scheme: 'iwaedeul',
  version: '2.1.0',
  orientation: 'portrait',
  platforms: ['ios', 'android'],
  // 다크만(사람 결정 2026-12-15, 애슬로직처럼) — 시스템 라이트여도 다크
  userInterfaceStyle: 'dark',
  updates: { enabled: false }, // OTA는 범위 밖 — 켜져 있으면 knip이 expo-updates를 필수 의존성으로 본다
  icon: './assets/icon.png',
  ios: {
    bundleIdentifier: 'com.joyanggi.iwaedeul',
    // 아이콘을 바꾸면 올린다 — iOS는 빌드 번호가 같으면 알림에 예전 아이콘(수달)을 계속 띄운다
    buildNumber: '3',
    supportsTablet: false,
    // 라이트·다크(배경 없음)·틴트(흑백 판) — 모두 scripts/blender/app_icon.py가 만든다
    icon: { light: './assets/icon.png', dark: './assets/icon-dark.png', tinted: './assets/icon-tinted.png' },
    entitlements: { 'com.apple.developer.healthkit': true },
    infoPlist: {
      CFBundleDisplayName: displayName,
      NSSupportsLiveActivities: true,
      NSHealthUpdateUsageDescription: '완료한 운동의 종류와 시간을 Apple 건강에 저장합니다.',
    },
    ...(process.env.APPLE_TEAM_ID ? { appleTeamId: process.env.APPLE_TEAM_ID } : {}),
  },
  android: {
    package: 'com.joyanggi.iwaedeul',
    adaptiveIcon: {
      backgroundImage: './assets/adaptive-icon-background.png', // 아이콘과 같은 그라데이션(색 하나로는 안 된다)
      foregroundImage: launchMark,
      monochromeImage: './assets/splash-icon.png',
    },
  },
  plugins: [
    'expo-router',
    'expo-sqlite',
    'expo-secure-store',
    'expo-status-bar',
    // 나눔스퀘어라운드(PLAN v2.9 23.3 RF1). 파일 이름 = PostScript 이름 — iOS는 UIAppFonts, 안드로이드는 assets/fonts에서 이 이름으로 찾는다.
    // 굵기 표는 src/ui/tokens.ts font.face 한 곳(안드로이드 xml 묶음은 쓰지 않는다 — 지휘자 결정)
    ['expo-font', { fonts: ['./assets/fonts/NanumSquareRoundOTFR.otf', './assets/fonts/NanumSquareRoundOTFB.otf', './assets/fonts/NanumSquareRoundOTFEB.otf'] }],
    './plugins/with-rest-widget.cjs',
    // 개발 빌드의 떠 있는 도구 버튼(톱니)이 운동 화면 [마치기]를 가린다 — 끈다(흔들기·세 손가락으로 개발 메뉴는 그대로)
    ['expo-dev-client', { ios: { toolsButton: false } }],
    ...(googleIosClientId ? [[
      '@react-native-google-signin/google-signin',
      { iosUrlScheme: googleIosClientId.split('.').reverse().join('.') },
    ] as const satisfies NonNullable<ExpoConfig['plugins']>[number]] : []),
    ['expo-splash-screen', { image: launchMark, imageWidth: 300, backgroundColor: launchBackgroundColor }],
  ],
}

export default withStringsXml(config, (config) => {
  const appName = AndroidConfig.Resources.buildResourceItem({ name: 'app_name', value: displayName })
  config.modResults = AndroidConfig.Strings.setStringItem([appName], config.modResults)
  return config
})
