import { colors } from './palette.generated'

// Astryx에서 상태 의미색은 가져오고 iOS 앱의 화면, 입력, 강조색은 별도로 정한다.
export const colorsIOS = {
  light: {
    ...colors.light,
    bgBody: '#F2F2F7',
    bgCard: '#FFFFFF',
    bgSurface: '#F7F7FA',
    fillNeutral: '#ECECF1',
    border: '#D0D0D8',
    borderEmphasized: '#80808A',
    textPrimary: '#18181B',
    textSecondary: '#515158',
    textDisabled: '#606068',
    overlayPressed: '#00000014',
    accent: '#B44303',
    accentMuted: '#FCE5D6',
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
    accentMuted: '#472A1C',
    textAccent: '#FFA563',
    onAccent: '#231306',
  },
}
