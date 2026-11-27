// 생성물: node scripts/theme-tokens.mjs — 손으로 고치지 않는다
export const colors = {
  light: {
    bgBody: '#f1f1f1',
    bgCard: '#ffffff',
    bgSurface: '#ffffff',
    fillNeutral: '#0000000f',
    border: '#00000014',
    borderEmphasized: '#d4d4d4',
    textPrimary: '#000000',
    textSecondary: '#474747',
    textDisabled: '#919191',
    overlayPressed: '#0000001a',
    accent: '#0074e2',
    accentMuted: '#d0e5ff',
    textAccent: '#0067ce',
    onAccent: '#ffffff',
    info: {
      text: '#0067ce',
      muted: '#b9d7ff',
      onMuted: '#003978'
    },
    success: {
      text: '#2f7d33',
      muted: '#bce0bb',
      onMuted: '#00490b'
    },
    warning: {
      text: '#836700',
      muted: '#fae19e',
      onMuted: '#4b3900'
    },
    error: {
      text: '#c0262c',
      muted: '#ffc4be',
      onMuted: '#76000c'
    }
  },
  dark: {
    bgBody: '#1b1b1b',
    bgCard: '#262626',
    bgSurface: '#262626',
    fillNeutral: '#474747',
    border: '#525252',
    borderEmphasized: '#525252',
    textPrimary: '#ffffff',
    textSecondary: '#9e9e9e',
    textDisabled: '#525252',
    overlayPressed: '#ffffff1a',
    accent: '#5aa0f8',
    accentMuted: '#253c5a',
    textAccent: '#a1caff',
    onAccent: '#111111',
    info: {
      text: '#a1caff',
      muted: '#88bcff3d',
      onMuted: '#a1caff'
    },
    success: {
      text: '#90ca90',
      muted: '#90ca903d',
      onMuted: '#90ca90'
    },
    warning: {
      text: '#eec448',
      muted: '#e2b6233d',
      onMuted: '#eec448'
    },
    error: {
      text: '#ffaea7',
      muted: '#ff98903d',
      onMuted: '#ffaea7'
    }
  }
} as const

export const space = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  7: 28,
  8: 32,
  9: 36,
  10: 40,
  11: 44,
  12: 48,
  0.5: 2,
  1.5: 6
} as const

export const radius = {
  inner: 6,
  element: 10,
  container: 12,
  page: 28
} as const

export const type = {
  largeTitle: 34,
  title1: 28,
  title2: 22,
  title3: 20,
  body: 17,
  footnote: 13,
  caption1: 12,
  caption2: 11
} as const

export const weight = {
  normal: '400',
  medium: '500',
  semibold: '600',
  bold: '700'
} as const

export const duration = {
  fast: 125,
  medium: 300
} as const
