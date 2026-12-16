// PLAN v2.9 DS5 — 완료 화면 축하 연출(RTL이 없어 소스 스캔으로 잠근다. 계산은 src/ui/celebrate.test.ts·src/records/medalText.test.ts)
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const strip = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
const read = (file: string) => strip(readFileSync(file, 'utf8'))
const finish = read('src/session/FinishReport.tsx')

describe('DS5 완료 화면 연출', () => {
  it('연출은 막 마친 운동 + 설정 축하 연출 켬일 때만 — 기록 탭 다시 보기(onDone 없음)·설정 끔은 처음부터 마지막 장면', () => {
    expect(finish).toMatch(/const animate = finish && settingValue\(tables\?\.settings \?\? \[\], 'celebrations', true\)/)
    expect(finish).toMatch(/new Animated\.Value\(animate \? 0 : 1\)/)
    expect(finish).toMatch(/useState<boolean \| null>\(animate \? null : false\)/)
  })

  it('동작 줄이기 값이 온 뒤에 시작한다(useReduceMotion 첫 값 true를 쓰지 않는다), 동작 줄이기면 마지막 장면 + 200ms 페이드', () => {
    expect(finish).toMatch(/AccessibilityInfo\.isReduceMotionEnabled\(\)/)
    expect(finish).not.toMatch(/useReduceMotion/)
    expect(finish).toMatch(/const run = !reduced && !skipped\.current/)
    expect(finish).toMatch(/duration: celebrateMotion\.maxDuration/)
    expect(finish).toMatch(/fade\.setValue\(0\); Animated\.timing\(fade, \{ toValue: 1, duration: quick\.duration/)
  })

  it('색종이는 특별한 순간(cheer)에 연출이 켜졌을 때만, 숫자 세기는 연출 시계를 따른다', () => {
    expect(finish).toMatch(/\{cheer && play === true && <Confetti progress=\{scene\}/)
    expect(finish).toMatch(/<CountUp value=\{hero\.amount\}[^\n]*progress=\{scene\} range=\{SCENE\.count\} play=\{play\}/)
  })

  it('화면 어디를 눌러도 바로 마지막 장면 — 누른 버튼(완료)은 그대로 눌린다(onTouchStart는 응답자를 가로채지 않는다)', () => {
    expect(finish).toMatch(/onTouchStart=\{finish \? skip : undefined\}/)
    // 리뷰 Important: 멈춘 네이티브 애니메이션이 중간 값을 늦게 돌려줘도 숫자는 최종 값(play false)
    // 리뷰 Important(2차): 멈춘 네이티브 값이 돌아온 뒤에 1로 — 늦게 온 중간 값이 JS에 남지 않게
    expect(finish).toMatch(/const skip = \(\) => \{ skipped\.current = true; setPlay\(false\); scene\.stopAnimation\(\(\) => scene\.setValue\(1\)\); fade\.stopAnimation\(\(\) => fade\.setValue\(1\)\) \}/)
    // #145: 완료 버튼은 화면 아래 고정(Screen footer) — 보고 안에는 없다
    expect(read('src/app/workout.tsx')).toMatch(/<Button size="large" title="완료" onPress=\{\(\) => router\.back\(\)\} \/>/)
    expect(finish).not.toMatch(/title="완료"/)
  })

  it('평범한 날 제목은 "n번째 운동을 마쳤어요"(숫자만 강조색)이고 그날은 칩 "누적 n번째"가 없다', () => {
    // 평범한 날 = 제목 사슬(새 기록 > 이정표 > 주 목표 > 연속 주)이 아무것도 고르지 않은 날 — 판단은 사슬 한 곳(리뷰 Nit)
    expect(finish).toMatch(/: streak >= 2 \? `\$\{streak\}주째 이어 가고 있어요!` : null/)
    expect(finish).toMatch(/const plainOrdinal = headline === null \? total : null/)
    expect(finish).toMatch(/\{headline \?\? \(plainOrdinal === null \? '오늘 운동 완료!' : <><Text variant="title2" strong tone="accent" style=\{\{ fontSize: t\.size\.finishTitle \}\}>\{plainOrdinal\}<\/Text>번째 운동을 마쳤어요<\/>\)\}/)
    expect(finish).toMatch(/!milestone && plainOrdinal === null && `누적 \$\{total\}번째`/)
  })

  it('숫자 이름은 "이 운동에서 들어 올린 무게", 비유는 "이 운동으로 …"', () => {
    expect(finish).toMatch(/label: '이 운동에서 들어 올린 무게'/)
    expect(finish).toMatch(/이 운동으로 \{analogy\}/)
  })

  it('새 메달은 연출 시계로 튄다 — PopIn(동작 줄이기만 아는 부품)을 쓰지 않아 설정 끔이면 제자리(리뷰 Important)', () => {
    expect(finish).not.toMatch(/PopIn/)
    expect(finish).toMatch(/const medalPop = \{ transform: \[\{ scale: at\(SCENE\.medal, /)
  })

  it('마운트 뒤 설정이 꺼져도 마지막 장면으로(투명한 채 남지 않는다)', () => {
    expect(finish).toMatch(/const play = animate \? moving : false/)
    expect(finish).toMatch(/if \(!animate\) \{ scene\.setValue\(1\); return \}/)
  })

  // 사람 결정 Q1 A·B: 마스코트 등장 → (불꽃 날) 사라짐 → 같은 자리에 불꽃이 커지며 일렁이다 멈춤 + 숫자 배지
  it('맨 위 그림: 불꽃 날(finishFigure)만 마스코트가 사라지고 같은 자리에 불꽃 + 연속 주 숫자 배지, 아니면 마스코트가 남는다', () => {
    // ⑪(DS10): 레벨이 오른 날은 마스코트(힘자랑)가 남는다
    expect(finish).toMatch(/const flame = finishFigure\(\{ streak, levelUp \}\) === 'flame'/)
    expect(finish).toMatch(/style=\{\[\{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' \}, flame \? mascotInOut : mascotIn\]\}/)
    expect(finish).toMatch(/opacity: at\(\[\.\.\.SCENE\.mascot\.slice\(0, 2\), \.\.\.SCENE\.mascotOut\], \[0, 1, 1, 0\]\)/)
    expect(finish).toMatch(/\{flame && <Animated\.View style=\{\[\{ position: 'absolute', width: figure, height: figure,[^\n]*flameIn\]\}>/)
    expect(finish).toMatch(/<Text variant="title1" numeric style=\{\{ color: t\.colors\.bgBody, fontWeight: t\.weight\.heavy \}\}>\{streak\}<\/Text>/)
    expect(finish).toMatch(/accessibilityLabel=\{flame \? `\$\{streak\}주 연속` : undefined\}/)
  })

  it('불꽃은 시계로 2~3번 일렁이고 멈춘다 — SF 심볼 반복 효과(bounce)를 쓰지 않는다', () => {
    expect(finish).toMatch(/scaleY: at\(SCENE\.flicker, \[1, 1\.07, 0\.97, 1\.05, 0\.98, 1\.03, 1\]\)/)
    expect(finish).not.toMatch(/bounce/)
  })

  it('공유 카드 서명 줄은 앱 이름 글자만 — 마스코트는 맨 위 그림 한 곳(⑫ 리뷰: 파란 카드 위 24pt는 묻힌다, 4.1 44pt 하한)', () => {
    expect(finish.match(/<Mascot /g)).toHaveLength(1)
    expect(finish).toMatch(/<Mascot size=\{t\.size\.finishFigure\.flame\} /)
  })

  it('"n주 연속" 칩은 숫자 배지와 겹쳐 없다(공유 카드 머리 글자에는 남는다)', () => {
    expect(finish).not.toMatch(/<Badge label=\{`\$\{streak\}주 연속`\}/)
    expect(finish).toMatch(/streak >= 2 && `\$\{streak\}주 연속`\]\.filter\(Boolean\)\.join\(' · '\)/)
  })

  it('증량·감량 제안은 완료 화면에 없다(20절 H3 가)', () => {
    expect(finish).not.toMatch(/progression|verdictText|judgeProgression|무게 올리기/)
  })

  it('운동 화면에는 전체 화면 움직임(색종이)이 없다', () => {
    expect(read('src/app/workout.tsx')).not.toMatch(/Confetti/)
  })

  it('마이 › 앱 설정 묶음에 "축하 연출" 스위치(기본 켬, 기기 설정 celebrations)', () => {
    const settings = read('src/app/(tabs)/settings.tsx')
    // #162 4차: 화면 묶음은 마이 "앱 설정"으로 합쳤다(레벨 그림 행을 지워 축하 연출 하나가 남았다)
    expect(settings).toMatch(/<Section title="앱 설정">[\s\S]*toggle\('축하 연출', settingValue\(settings, 'celebrations', true\), \(v\) => set\('celebrations', v\)[\s\S]*<\/Section>/)
  })
})

describe('DS10 완료 화면 내 레벨', () => {
  it('막 마친 운동에서만(다시 보기 onDone 없음에는 없다) — 분석 카드와 같은 completedCount로 finishLevel(시작 시각 순 workoutOrdinal을 쓰지 않는다, 리뷰 Important)', () => {
    expect(finish).toMatch(/const level = finish && total !== null \? finishLevel\(completedCount\(sessions\)\) : null/)
    expect(finish).toMatch(/const levelUp = level\?\.up \?\? false/)
  })
  it('평범한 날은 한 줄 + 7칸 점(오늘 칸이 연출 시계로 찬다), 오른 날은 바벨 그림 카드(원판이 끼워지는 연출이 연출 시계로)', () => {
    expect(finish).toMatch(/<LevelDots filled=\{level\.inLevel\} fill=\{along\(SCENE\.levelDot, \[0, 1\]\)\} \/>/)
    expect(finish).toMatch(/<LevelArt level=\{level\.level\} rise=\{along\(SCENE\.levelPin, \[0, 1\]\)\} \/>/)
    expect(finish).toMatch(/accessibilityLabel=\{`\$\{level\.upTitle\}\. \$\{level\.upDetail\}`\}/)
  })
  it('레벨 오른 날 맨 위 마스코트는 힘자랑 포즈(지휘자 결정: 카드 안에는 두지 않는다)', () => {
    expect(finish).toMatch(/pose=\{levelUp \? 'level' : cheer \|\| streak >= 2 \? 'best' : 'base'\}/)
    expect(finish.match(/<Mascot /g)).toHaveLength(1)
  })
})

describe('DS10 내 레벨 카드 (마이 머리 — 분석 › 메달에서 옮김, 사람 결정 2026-12-16)', () => {
  const shelf = read('src/records/MyLevel.tsx')
  const art = read('src/records/LevelArt.tsx')
  it('마이 맨 위에 마친 운동 수로 센 카드(바벨 그림), 메달 진열장에는 없다. ⓘ "어떻게 오르나요?"는 글자 버튼 → HelpSheet', () => {
    expect(read('src/app/(tabs)/settings.tsx')).toMatch(/const count = completedCount\(tables\.sessions\)[\s\S]*<Screen title="마이">[^<]*<MyLevel count=\{count\} \/>/)
    expect(read('src/records/Achievements.tsx')).not.toContain('MyLevel')
    expect(shelf).toMatch(/const text = myLevelText\(count\)\s*const help = levelHelp\(\)/)
    expect(shelf).toMatch(/<LevelArt level=\{level\} \/>/)
    expect(shelf).toMatch(/<Button size="small" variant="plain" icon="info" title=\{help\.title\}/)
    expect(shelf).toMatch(/<HelpSheet \{\.\.\.help\}/)
  })
  it('보이스오버는 글 묶음 하나(text.label), 그림·점은 읽지 않는다', () => {
    expect(shelf).toMatch(/accessible accessibilityLabel=\{text\.label\}/)
    expect(art.match(/importantForAccessibility="no-hide-descendants" accessibilityElementsHidden/g)).toHaveLength(2)
  })
  it('R18: 카드·그림은 아무것도 저장하지 않는다 — 레벨 숫자는 기록에서 센다', () => {
    expect(shelf + art).not.toMatch(/writeSetting|saveSetting/)
  })
})

describe('레벨 그림은 바벨 하나 (#162 4차 사람 결정 — 웨이트 스택·케틀벨·고르는 화면을 지웠다)', () => {
  const settings = read('src/app/(tabs)/settings.tsx')
  const art = read('src/records/LevelArt.tsx')
  it('설정에 "레벨 그림" 행이 없고 고르는 화면(level-art)·levelArt 읽기가 없다', () => {
    expect(settings).not.toMatch(/레벨 그림"|level-art|LEVEL_ART/)
    expect(readdirSync('src/app')).not.toContain('level-art.tsx')
    expect(art).not.toMatch(/StackArt|KettlebellArt|LevelArtPreview|art ===/)
  })
  it('LevelArt는 바벨 하나를 그린다(그림 파일 없이 View)', () => {
    expect(art).toMatch(/export function LevelArt\(props: Art\) \{[\s\S]*<BarbellArt \{\.\.\.props\} \/>/)
    expect(art).not.toMatch(/require\(|\.png/)
  })
  it('바벨: 국제 원판 색(levelBarbell, BARBELL_KG 순), 0.88배(132/150, 결정 6), kg 글자 없음, 새 판은 제자리에서 커지고(미끄러짐 없음) 사라지는 판은 흐려진다', () => {
    const bar = art.slice(art.indexOf('const BAR_LENGTH'), art.indexOf('export function LevelDots'))
    expect(bar).toMatch(/backgroundColor: c\.levelBarbell\.plates\[slot\.kind\]/)
    expect(bar).toMatch(/const BARBELL_SCALE = 132 \/ BAR_LENGTH/)
    // 봉이 차는 레벨(25kg 8장)은 판을 얇게 줄여 끼울 길이 안에 — 봉 끝을 넘지 않는다
    expect(bar).toMatch(/const squeeze = Math\.min\(1, \(SLEEVE - SLEEVE_END\) \/ total\)/)
    // 오름 장면은 앞뒤 중 두꺼운 쪽으로 같이 줄여 남는 판이 첫 장면에서 튀지 않는다(리뷰 Nit)
    expect(bar).toMatch(/const total = Math\.max\(thickness\(scene\.now\), thickness\(prev\)\)/)
    expect(bar).toMatch(/rise && i >= scene\.kept \? \{ opacity: rise, transform: \[\{ scale: rise \}\] \}/)
    expect(bar).toMatch(/plate\(slot, right, `o\$\{i\}`, \{ opacity: fade \}\)/)
    expect(bar).not.toMatch(/translateX|kg['`]|>\s*kg|킬로/)
  })
})

// #145 시안 맞추기 — 완료 화면(시안 compare-celebrate-frames, 사람 결정: 화면 카드 = 흰 카드, 공유 카드 = 파란 카드 그대로)
describe('#145 완료 화면 화면 카드와 공유 카드', () => {
  const screen = read('src/app/workout.tsx')
  it('화면 카드는 막 마친 운동에서만 흰 카드(bgCard): 주인공 숫자(44 굵게) + 비유·비교 한 줄 + 회색 칸 셋(bgSurface) + 노란 "새 기록" 칸(warning.soft)', () => {
    expect(finish).toMatch(/\{finish \? <View style=\{\{ padding: t\.space\[5\], gap: t\.space\[4\], borderRadius: t\.radius\.card, backgroundColor: t\.colors\.bgCard \}\}>/)
    expect(finish).toContain('style={{ fontSize: t.type.display, fontWeight: t.weight.heavy, letterSpacing: -1 }}')
    expect(finish).toContain("[analogy && `이 운동으로 ${analogy}`, compare].filter(Boolean).join(' · ')")
    expect(finish).toContain('borderRadius: t.radius.tile, backgroundColor: t.colors.bgSurface }}>')
    expect(finish).toMatch(/\{hasPr && <View accessible style=\{\{[^}]*backgroundColor: t\.colors\.warning\.soft \}\}>/)
    expect(finish).toContain('<Text variant="subhead" strong>새 기록 {prs.length}개</Text>')
  })
  it('공유 카드는 ShareCard 하나를 두 경로가 같이 쓴다 — 막 마친 운동은 화면 밖(보이스오버·누름에서 빠짐), 기록 탭 시트는 그대로 보임', () => {
    expect(finish.match(/<ShareCard cardRef=\{card\} /g)).toHaveLength(2)
    expect(finish).toMatch(/\{finish && <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"\s+style=\{\{ position: 'absolute', top: 0, left: -2 \* window\.width,/)
    expect(finish).toMatch(/: <ShareCard cardRef=\{card\} /)
    expect(finish).toMatch(/<View ref=\{cardRef\} collapsable=\{false\} style=\{\{[^}]*backgroundColor: t\.colors\.accent\.fill \}\}>/)
    expect(finish).toMatch(/await captureRef\(card, /)
  })
  it('날짜 줄·Day 이름·종목별 줄·"이왜들" 서명은 공유 카드에만 있다', () => {
    const shareCard = finish.slice(finish.indexOf('function ShareCard('), finish.indexOf('export function FinishReport('))
    const report = finish.slice(finish.indexOf('export function FinishReport('))
    for (const piece of ['>이왜들</Text>', '{date}{badges ?', 'numberOfLines={2}>{title}</Text>', 'shownRows.map((row)']) {
      expect(shareCard).toContain(piece)
      expect(report).not.toContain(piece)
    }
  })
  it('맨 위 그림: 칸 170·불꽃 124·배지 52, 안쪽 주황 빛(streakGlow), 마스코트는 불꽃과 같은 124로 같은 자리, 제목 27', () => {
    expect(finish).toContain('const figure = t.size.finishFigure.box')
    expect(finish).toContain('<Flame size={t.size.finishFigure.flame} />')
    expect(finish).toContain('backgroundImage: t.colors.streakGlow')
    expect(finish).toContain('minWidth: t.size.finishFigure.badge')
    expect(finish).toContain("fontSize: t.size.finishTitle }}")
  })
  it('머리줄은 가운데 제목 "운동 완료"만(뒤로 버튼·닫기 없음), 나가는 길은 아래 고정 "완료" 하나(사람 결정)', () => {
    expect(screen).toContain("title: '운동 완료'")
    expect(screen).toContain('headerBackVisible: false, headerLeft: () => null, unstable_headerLeftItems: () => [], headerRight: () => null, unstable_headerRightItems: () => []')
    expect(screen).toMatch(/return <Screen footer=\{<SafeAreaView edges=\{\['bottom', 'left', 'right'\]\}[^>]*>\s+<Button size="large" title="완료" onPress=\{\(\) => router\.back\(\)\} \/>/)
  })
})
