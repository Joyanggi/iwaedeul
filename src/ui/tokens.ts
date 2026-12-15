// 테마 값 — 손으로 적는다(PLAN v2.9 3절, Astryx 생성물을 걷어냈다). 화면은 역할 이름만 쓴다.
// 대비 하한은 palette.test.ts가 두 테마 모두 잰다. 값을 바꾸면 R12(다크 면·경계)를 실기기로 본다.

/** 한 색 = 그래픽(fill)·그 색 글자(text)·옅은 바탕(soft, 위 글자는 text) */
const role = (fill: string, text: string, soft: string) => ({ fill, text, soft })
/** 상태색. muted·onMuted는 옛 이름의 별칭 — 화면을 고치는 PR(②~⑧)에서 soft·text로 옮기고 ⑨에서 지운다 */
const status = (fill: string, text: string, soft: string) => ({ ...role(fill, text, soft), muted: soft, onMuted: text })

// 회복 지도 단계 색(PLAN v2.9 22절 MM3 빨강): 지도·범례·칩·부위 그림이 이 두 값 하나를 쓴다(두 테마 같다)
const RECOVERING = '#EE7B22'
const JUST = '#C0262E'
// [0]은 recoveryLevel이 내지 않는 칸(그리지 않는다) — 같은 계열의 밝은 값으로만 채운다
const recovery = ['#F5A04A', RECOVERING, JUST]

// 강조 파랑: 애슬로직 #0085FF는 흰 글자 대비 3.6이라 한 단계 진하게(docs/ATHLOGIC-SPEC.md 3절·단점 ⑦)
const lightAccent = role('#0D71EA', '#0A5FC9', '#E3EEFD')
const lightDanger = status('#D93025', '#B3261E', '#FCEAE8')

const light = {
  bgBody: '#F2F2F7',
  bgCard: '#FFFFFF',
  bgSurface: '#EEEEF2',
  fillNeutral: '#EDEDF2',
  border: '#E2E2E7',
  borderEmphasized: '#767C88',
  cardEdge: '#00000000',
  textPrimary: '#141416',
  textSecondary: '#5D5D63',
  textDisabled: '#60656F',
  overlayPressed: '#00000012',
  scrim: '#00000052',
  accent: lightAccent,
  onAccent: '#FFFFFF',
  // 옛 이름 별칭(②~⑧에서 accent.text·accent.soft로 옮긴다)
  textAccent: lightAccent.text,
  accentMuted: lightAccent.soft,
  success: status('#12A155', '#0E7A42', '#E2F6EA'),
  streak: role('#F25A12', '#BF3F06', '#FFEEE4'),
  warning: status('#C27C00', '#8A5800', '#FFF4D6'),
  danger: lightDanger,
  error: lightDanger,
  // hero(accent.fill 면) 위 보조 버튼의 면 — 흰색 16%, 테두리 없음(시안, #145 사람 결정). 위 굵은 흰 글자 3.86 — UI-STANDARD 3.1 예외(굵은 글자 3:1)
  onAccentSoft: '#FFFFFF29',
  // 꺼진 hero 버튼: 면 흰색 6%, 글자 흰색 60%(켜진 버튼과 구분 — 꺼진 컨트롤은 대비 기준 밖, 접근성 disabled는 남긴다. #145 지휘자 결정)
  onAccentFaint: '#FFFFFF0F',
  onAccentDim: '#FFFFFF99',
  // 오늘 hero 오른쪽 위 장식 원 — 흰색 7%(시안). 걸치는 흰 글자 4.53
  heroDecor: '#FFFFFF00',
  // 완료 화면 불꽃 원 안쪽 주황 빛(시안 radial-gradient — 두 테마 같은 값, #145)
  streakGlow: 'radial-gradient(circle at 50% 60%, #FFAA3C73, transparent 70%)',
  // 휴식 막대의 어두운 면(PLAN v2.9 8절 운동 중 ⑦, 지휘자 결정 ⑤b-6). 위 글자·버튼은 hero 면 규칙(onAccent 흰 글자) 그대로
  inverse: '#1E1E1E',
  /** 휴식 막대 고리: 청록 채움 + 반투명 흰 바탕(막대 면 inverse 위 — 두 테마 같은 값, 시안 mock.html) */
  restRing: { fill: '#5CCDB9', track: '#FFFFFF24' },
  // 떠 있는 것만(3.2 shadow.float): 휴식 막대. RN boxShadow 문자열
  shadow: { float: '0px 8px 24px #0D71EA47' },
  // 부위 6색 + 유산소 — 부위끼리 견주는 그림(분석 › 부위 균형 막대·칩, 메달 리본)과 완료 꽃가루에만 쓴다(PLAN v2.9 22.7 MM4)
  chartPart: {
    chest: role('#EE4F78', '#BD2652', '#FDE8EE'),
    back: role('#7B5CF0', '#5F3FD6', '#EFEAFE'),
    shoulders: role('#DB7200', '#9E5500', '#FEF1E2'),
    arms: role('#0E9DAB', '#0A7782', '#E0F6F8'),
    legs: role('#3E9F2F', '#2B7A20', '#E8F6E4'),
    core: role('#D14BB8', '#A62F8D', '#FBE9F7'),
    cardio: role('#2B8FE0', '#1769B0', '#E5F2FE'),
  },
  macro: {
    carb: role('#C28A00', '#855E00', '#FEF6DA'),
    protein: role('#EA5A38', '#BD3C1F', '#FDEBE6'),
    fat: role('#14A37C', '#0F7659', '#E1F6EF'),
  },
  // past = accent.fill을 bgCard 위에 42% 섞은 값(palette.test.ts가 다시 계산해 맞춘다)
  chart: { past: '#99C3F6' },
  // 근육 지도 회색 몸. 카드(bgSurface)에서 떨어지도록 한 단계 어둡게(근육 지도 그림 교체 B1, 2026-12-10)
  muscleBase: '#C4C8D1',
  // 근육 회복 지도(PLAN v2.8 GR2 → v2.9 #141 MM3): 회복 중 주황 → 방금 빨강. 진할수록 덜 회복됐고, 밝기도 내려가 순서가 보인다
  recovery,
  // 지도 아래 부위 칩(#141 MM3): 안 고른 칩 = soft 면 + text 글, 고른 칩 = text 면 + bgCard 글. fill은 지도 색과 같은 상수
  recoveryTone: { recovering: role(RECOVERING, '#A84A00', '#FDEEE2'), just: role(JUST, '#A51D26', '#FCE7E8') },
  // 메달(PLAN v2.8 GR6): 면 PNG에 칠하는 금속·잠금 색, 가운데 그림(각인) 색.
  // 잠금은 은보다 어두운 회색 — 옅게 하면 흰 카드에서 윤곽이 사라진다(리본·빛이 없어서)
  // 리본(PLAN v2.9 DS11, 3.1 "메달 리본")은 src/records/Medal.tsx ribbonColor가 역할 색을 고른다 — 새 기록만 고유 보라. 부위 메달은 그 부위 색
  medal: { bronze: '#C98A5A', silver: '#A9B2BF', gold: '#E8B93E', locked: '#8A8E97', ink: '#2A2118' },
  ribbon: { prs: '#8A4FD8' },
  // 내 레벨 웨이트 스택(PLAN v2.9 DS10): 빈 판·빈 판 번호. 시안 #D5D9E1·#7D828D는 카드 대비 1.41·번호 2.54라 한 단계 진하게(지휘자 결정 2026-12-14)
  levelStack: { plate: '#CFD2DA', number: '#51545C' },
  // 레벨 그림 바벨(PLAN v2.9 DS10 옵션): 봉과 국제 원판 색 — 기구의 실제 색이라 정보가 아니고 다크에서도 같다.
  // plates는 BARBELL_KG(25·20·15·10·5·2.5·1.25) 순. 값은 시안 compare-level-options, 초록 10은 시안에 없어 국제 원판 초록(⑪b 지휘자 결정). 흰 5는 테두리(plateEdge)
  levelBarbell: { bar: '#A7ADB8', plateEdge: '#E0E3E8', plates: ['#D7263D', '#1F5FD1', '#E8B800', '#1E9E4A', '#F1F2F4', '#D7263D', '#B9BEC7'] },
}

// 다크 = 애슬로직 실측(docs/ATHLOGIC-SPEC.md 3절): 바탕 #1E1E1E · 카드 #2D2D2D · 완료 줄 파랑 22% · 수정 글자 #5CB1FF
const darkAccent = role('#0D71EA', '#5CB1FF', '#0D71EA38')
const darkDanger = status('#EC4235', '#FF8A80', '#EC42352E')

const dark: typeof light = {
  bgBody: '#1E1E1E',
  bgCard: '#2B2B2B',
  bgSurface: '#373739',
  fillNeutral: '#3C3C3E',
  border: '#3E3E40',
  borderEmphasized: '#8A8A90',
  cardEdge: '#00000000',
  textPrimary: '#FFFFFF',
  textSecondary: '#B8B8BD',
  textDisabled: '#BCBCC1',
  overlayPressed: '#FFFFFF14',
  scrim: '#0000008C',
  accent: darkAccent,
  onAccent: '#FFFFFF',
  textAccent: darkAccent.text,
  accentMuted: darkAccent.soft,
  success: status('#2FC46F', '#6FDB9C', '#2FC46F2E'),
  streak: role('#FF7A3D', '#FFA57A', '#FF7A3D2E'),
  warning: status('#F2B124', '#FFD36B', '#F2B12414'),
  danger: darkDanger,
  error: darkDanger,
  onAccentSoft: '#FFFFFF29',
  onAccentFaint: '#FFFFFF0F',
  onAccentDim: '#FFFFFF99',
  heroDecor: '#FFFFFF00',
  streakGlow: 'radial-gradient(circle at 50% 60%, #FFAA3C73, transparent 70%)',
  // 휴식 패널: 애슬로직 #242324는 바탕과 1.09라 선으로만 구분됐다 → 카드보다 한 단계 아래
  inverse: '#313133',
  restRing: { fill: '#5CCDB9', track: '#FFFFFF24' },
  shadow: { float: '0px 8px 24px #00000066' },
  chartPart: {
    chest: role('#FF6B92', '#FF9DB7', '#FF6B922E'),
    back: role('#9378FF', '#BDAEFF', '#9378FF33'),
    shoulders: role('#FF9A33', '#FFC27F', '#FF9A332E'),
    arms: role('#23C1CF', '#7FE0E8', '#23C1CF2E'),
    legs: role('#5FC74E', '#9CE290', '#5FC74E2E'),
    core: role('#E066C8', '#F2A6E2', '#E066C82E'),
    cardio: role('#4FAEFF', '#9ACFFF', '#4FAEFF2E'),
  },
  macro: {
    carb: role('#F5C033', '#FFDA73', '#F5C0332E'),
    protein: role('#FF7454', '#FFA690', '#FF74542E'),
    fat: role('#2FCB9E', '#7FE6C8', '#2FCB9E2E'),
  },
  chart: { past: '#1E487B' },
  // 근육 지도 회색 몸 — 라이트와 같은 값. #D3D4DA는 실기기 다크에서 카드 안 밝은 덩어리로 튀어 회색 단계 한 칸 아래로(사람 결정 2026-12-15, #141).
  // 다음 칸 #A3A7B3(textSecondary)은 방금 빨강과 2.46이라 3:1(palette.test MM4 ①)에 못 미친다
  muscleBase: '#C4C8D1',
  recovery,
  recoveryTone: { recovering: role(RECOVERING, '#FFB37A', '#EE7B222E'), just: role(JUST, '#FF9AA0', '#C0262E38') },
  // 메달(PLAN v2.8 GR6): 금속은 어두운 카드에서도 금속으로 읽히게 라이트와 비슷한 밝기, 잠금은 카드와 금속 사이 회색
  medal: { bronze: '#D19463', silver: '#C3CAD4', gold: '#EDC04A', locked: '#8A8D96', ink: '#231B13' },
  ribbon: { prs: '#9B66E6' },
  // 빈 판은 시안 그대로, 번호는 textSecondary와 같은 값(시안 #8A8E97은 판 위 3.30)
  levelStack: { plate: '#484850', number: '#B8B8BD' },
  // 봉만 시안 다크 값으로 한 단계 어둡게, 원판은 라이트와 같다
  levelBarbell: { bar: '#8E949F', plateEdge: '#E0E3E8', plates: ['#D7263D', '#1F5FD1', '#E8B800', '#1E9E4A', '#F1F2F4', '#D7263D', '#B9BEC7'] },
}

export const colors = { light, dark }

/** 숫자 키(0~12·0.5·1.5)는 v2.1부터 쓰는 4pt 눈금, 이름 키는 PLAN v2.9 3.2 */
export const space = {
  0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 7: 28, 8: 32, 9: 36, 10: 40, 11: 44, 12: 48, 0.5: 2, 1.5: 6,
  screen: 16, gap: 12, section: 24, card: 16,
} as const

/** inner·element·container·page는 옛 이름(DS1에서 부품이 새 이름으로 옮긴다) */
export const radius = {
  inner: 6, element: 12, container: 16, page: 20,
  hero: 20, card: 16, tile: 12, control: 12, pill: 999,
  /** 마스코트 말풍선: 애슬로직은 꼬리 없는 r16 */
  bubble: 16, bubbleTail: 16,
  /** 키패드 키(애슬로직 91×48 r8) */
  key: 8,
} as const

/** caption1·caption2는 옛 이름(⑨에서 caption으로). 굵기(글꼴)·자간은 Text가 3.3 표대로 붙인다 */
export const type = {
  largeTitle: 26, title1: 24, title2: 20, title3: 17, body: 16, footnote: 13, caption1: 12, caption2: 11,
  display: 40, subhead: 15, caption: 12,
} as const

export const weight = { normal: '400', semibold: '600', bold: '700', heavy: '800' } as const

export const duration = { fast: 125, medium: 300 } as const

/**
 * 글꼴은 나눔스퀘어라운드 하나(PLAN v2.9 23.3 RF2). 앱 굵기 → PostScript 이름(묶음 이름이 굵기마다 달라 fontWeight로는 못 고른다).
 * 같은 이름의 굵기가 SF보다 한 단계 가벼워 한 칸씩 올려 잇는다: 400 R · 600 B · 700·800 EB. 파일은 assets/fonts/<이름>.otf
 */
export const font = { face: { '400': 'NanumSquareRoundOTFR', '600': 'NanumSquareRoundOTFB', '700': 'NanumSquareRoundOTFEB', '800': 'NanumSquareRoundOTFEB' } } as const

/** 크기 고정표(PLAN v2.9 3.4) — 보이는 크기. 누름 영역은 theme.ts MIN_TOUCH(44) 이상 */
export const size = {
  button: { large: 52, medium: 48, small: 36 },
  /** small 버튼의 좌우 여백(글자 폭 + 14) */
  smallButtonInset: 14,
  iconButton: 44,
  /** 카드 제목 줄의 작은 원 버튼(오늘 식단 +): 보이는 28, 누름 44(hitSlop) — 제목 줄이 밀리지 않게(시안, #145) */
  iconButtonSmall: 28,
  /** 세트 칸(애슬로직 115×40 r12) · 번호 원 36 · ✓ 원 44 */
  setField: { height: 40, radius: 12 },
  setNumber: 36,
  /** 앱 키패드(애슬로직): 키 48, 틈 6, 오른쪽 열 보정 키 54, RIR 칩 30 */
  key: { height: 48, gap: 6, side: 54, rir: 30 },
  stepGlyph: { field: 20, small: 16 },
  badge: 28,
  /** 탭 바 라벨 = iOS 기본 크기(UITabBarItem 10pt). 글꼴을 주면 크기도 같이 줘야 한다 — 안 주면 RN이 14로 그린다(RCTFont 기본, #152) */
  tabLabel: 10,
  /** 오늘 제목 옆 "n주 연속" 칩: 높이 34, 불꽃 20(시안, #145) */
  streakBadge: { height: 34, flame: 20 },
  /** 말풍선 마스코트(시안 notices B 64, #145) */
  bubbleMascot: 64,
  /** 오늘 식단 카드 끼니 타일 높이(애슬로직 85×101 — 폭은 4등분) */
  mealTile: 101,
  /** 기록 달력 칸 높이(애슬로직 117 — 아래 날 카드가 같이 보이게 줄였다, 칩 둘 자리) */
  calendarCell: 64,
  /** 이번 주 카드 불꽃: 제목 옆 38, 요일 원 안 26(시안, #145) */
  weekFlame: { title: 38, day: 26 },
  /** 오늘 hero 오른쪽 위 장식 원(시안 180, 오른쪽 −30·위 −40에서 hero 밖으로 잘린다, #145) */
  heroDecor: { size: 180, right: -30, top: -40 },
  /** 완료 화면 맨 위 그림(시안 celebrate): 칸·불꽃 원 170, 불꽃(과 먼저 나오는 마스코트) 124, 숫자 배지 52(오른쪽 14·아래 6), 안쪽 빛은 원 안쪽 18부터(#145) */
  finishFigure: { box: 170, flame: 124, badge: 52, badgeRight: 14, badgeBottom: 6, glowInset: 18 },
  /** 완료 화면 제목(시안 27, #145) */
  finishTitle: 27,
  textField: 48,
  listRow: 52,
  weekDay: 44,
  /** 끝낸 표시 원(초록 ✓)·진행 고리 — 결정 20의 작은 초록 원, 고리 두께 3 */
  doneMark: { size: 26, stroke: 3 },
  /** 휴식 막대 고리(시안 44, 가운데 시계)·끝난 뒤 주황 원 — PLAN v2.9 8절 운동 중 ⑦ */
  restRing: { size: 44, stroke: 5 },
  /** 휴식 패널(애슬로직): ± 원 48, 시간 28, 위 진행선 2 */
  restPanel: { button: 48, time: 28, line: 2 },
} as const

/** 움직임(PLAN v2.9 3.5). 곡선 EASE_OUT은 react-native가 필요해 motion.ts에 있다 */
export const motion = {
  press: { duration: 120, scale: 0.97 },
  quick: { duration: 200 },
  settle: { duration: 400, friction: 6, tension: 80 },
  celebrate: { maxDuration: 1600 },
} as const
