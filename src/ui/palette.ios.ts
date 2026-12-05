import { colors } from './palette.generated'

// Astryx에서 상태 의미색은 가져오고 iOS 앱의 화면, 입력, 강조색은 별도로 정한다.
export const colorsIOS = {
  light: {
    ...colors.light,
    bgBody: '#FFF8F0',
    bgCard: '#FFFFFF',
    bgSurface: '#FFF3E6',
    fillNeutral: '#F5ECE5',
    border: '#DED0C6',
    borderEmphasized: '#8A7567',
    textPrimary: '#18181B',
    textSecondary: '#515158',
    textDisabled: '#606068',
    overlayPressed: '#00000014',
    accent: '#B44303',
    accentMuted: '#FFE4C6',
    textAccent: '#A13A02',
    onAccent: '#FFFFFF',
  },
  dark: {
    ...colors.dark,
    bgBody: '#101012',
    bgCard: '#1C1C1E',
    bgSurface: '#262629',
    fillNeutral: '#353539',
    border: '#414147',
    borderEmphasized: '#7B7B87',
    textPrimary: '#F7F7FA',
    textSecondary: '#BCBCC7',
    textDisabled: '#ADADB9',
    overlayPressed: '#FFFFFF18',
    accent: '#FF923E',
    accentMuted: '#472C22',
    textAccent: '#FFA563',
    onAccent: '#231306',
  },
}
