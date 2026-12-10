import { colors } from './palette.generated'

// Astryx에서 상태 의미색은 가져오고 화면·입력·강조색은 별도로 정한다.
// 무채색 면 + 파란 강조(애슬로직·번핏 계열). 대비 하한은 palette.test.ts가 지킨다.
export const colorsIOS = {
  light: {
    ...colors.light,
    bgBody: '#F4F5F7',
    bgCard: '#FFFFFF',
    bgSurface: '#EEF0F3',
    fillNeutral: '#E9EBEF',
    border: '#E2E4E8',
    borderEmphasized: '#7A7F88',
    // 외곽선 버튼: 회색 기본 테두리 대신 강조색을 옅게 깐 테두리
    borderAccent: '#B8CFF5',
    // 탭 바 위 진행 중 운동 줄: 유리 위에 강조색을 옅게 깐다
    accessoryTint: '#1E66E01F',
    textPrimary: '#111114',
    textSecondary: '#55575E',
    textDisabled: '#5F6168',
    overlayPressed: '#00000012',
    accent: '#1E66E0',
    accentMuted: '#E3EDFF',
    textAccent: '#1556C4',
    onAccent: '#FFFFFF',
    // 근육 볼륨 지도: 회색 몸 + 노랑→빨강 열 색(밝기도 함께 내려가 색약에서도 순서가 보인다).
    // 몸은 카드(bgSurface)에서 떨어지도록 한 단계 어둡게(근육 지도 그림 교체 B1, 2026-12-10)
    muscleBase: '#C4C8D1',
    heat: ['#FFC94D', '#FF9636', '#F25A2B', '#C81E3A'],
    // 근육 회복 지도(PLAN v2.8 GR2): 볼륨 열 색과 다른 청록→남보라 계열. 진할수록 덜 회복됐고, 밝기도 내려가 순서가 보인다
    recovery: ['#5CCDB9', '#2A8FB0', '#4A3FA6'],
    // 메달(PLAN v2.8 GR6): 면 PNG에 칠하는 금속·잠금 색, 가운데 그림(각인) 색, 종류별 리본 색. 대비는 palette.test.ts.
    // 잠금은 은보다 어두운 회색 — 옅게 하면 흰 카드에서 윤곽이 사라진다(리본·빛이 없어서)
    medal: { bronze: '#C98A5A', silver: '#A9B2BF', gold: '#E8B93E', locked: '#8A8E97', ink: '#2A2118' },
    ribbon: { workouts: '#2F6FE0', streak: '#E8572A', prs: '#8A4FD8', muscle: '#1E9C86' },
    cardEdge: '#00000000',
    scrim: '#00000052',
  },
  dark: {
    ...colors.dark,
    bgBody: '#0A0A0C',
    bgCard: '#18181C',
    bgSurface: '#222228',
    fillNeutral: '#2C2C33',
    border: '#2E2E35',
    borderEmphasized: '#6E6E7A',
    borderAccent: '#2B4675',
    accessoryTint: '#7DB0FF29',
    textPrimary: '#F5F5F7',
    textSecondary: '#A8A8B3',
    textDisabled: '#9A9AA5',
    overlayPressed: '#FFFFFF14',
    accent: '#1E66E0',
    accentMuted: '#16233D',
    textAccent: '#7DB0FF',
    onAccent: '#FFFFFF',
    // 근육 볼륨 지도: 회색 몸 + 노랑→빨강 열 색(밝기도 함께 내려가 색약에서도 순서가 보인다)
    muscleBase: '#D3D4DA',
    heat: ['#FFC94D', '#FF9636', '#F25A2B', '#C81E3A'],
    // 근육 회복 지도(PLAN v2.8 GR2): 볼륨 열 색과 다른 청록→남보라 계열. 진할수록 덜 회복됐고, 밝기도 내려가 순서가 보인다
    recovery: ['#5CCDB9', '#2A8FB0', '#4A3FA6'],
    // 메달(PLAN v2.8 GR6): 금속은 어두운 카드에서도 금속으로 읽히게 라이트와 비슷한 밝기, 잠금은 카드와 금속 사이 회색
    medal: { bronze: '#D19463', silver: '#C3CAD4', gold: '#EDC04A', locked: '#8A8D96', ink: '#231B13' },
    ribbon: { workouts: '#4A86F0', streak: '#F06A3C', prs: '#9B66E6', muscle: '#2DB39B' },
    cardEdge: '#FFFFFF1F',
    scrim: '#0000008C',
  },
}
