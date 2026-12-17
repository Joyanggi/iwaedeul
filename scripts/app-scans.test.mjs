// 앱 쪽 소스 스캔을 모으는 곳(RTL이 없어 화면 규칙은 소스로 잠근다). VV6·VV7·VV8이 줄을 더한다.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('app-scans: 앱 뿌리 (VV4)', () => {
  it('src/app에는 라우트 파일만 있다 — 테스트 파일이 없다', () => {
    const files = readdirSync(new URL('../src/app/', import.meta.url), { recursive: true })
    expect(files.filter((f) => /\.test\./.test(String(f)))).toEqual([])
  })
  it('첫 화면 src/app/(tabs)/index.tsx가 있다', () => {
    expect(existsSync(new URL('../src/app/(tabs)/index.tsx', import.meta.url))).toBe(true)
  })
})

// ── VV6: 화면 파일에 색·크기를 값으로 적지 않는다 ──
const ROOT = new URL('../', import.meta.url)
const listFiles = (dir) =>
  existsSync(new URL(dir, ROOT))
    ? readdirSync(new URL(dir, ROOT), { recursive: true })
        .map(String)
        .filter((f) => /\.[jt]sx?$/.test(f))
        .map((f) => ({ path: `${dir}${f}`, text: readFileSync(new URL(`${dir}${f}`, ROOT), 'utf8') }))
    : []

// 주석은 규칙을 설명하느라 값을 적을 수 있다 — 줄 주석과 블록 주석을 지우고 본다
const stripComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
const SCREEN_RULES = [
  { name: '# hex 색', re: /['"`]#[0-9a-fA-F]{3,8}['"`]/ },
  { name: 'rgb( 색', re: /\brgba?\s*\(/ },
  { name: '숫자 fontSize 리터럴', re: /\bfontSize\s*:\s*\d/ },
]

/** 화면 파일 목록에서 값으로 박은 색·크기를 찾는다 */
export function screenViolations(files) {
  const out = []
  for (const f of files) {
    const text = stripComments(f.text)
    for (const rule of SCREEN_RULES) if (rule.re.test(text)) out.push(`${f.path}: ${rule.name}`)
  }
  return out
}

describe('app-scans: 화면에 색·크기 값 없음 (VV6)', () => {
  it('src/app·src/home에 # hex 색, rgb(, 숫자 fontSize 리터럴이 없다', () => {
    expect(screenViolations([...listFiles('src/app/'), ...listFiles('src/home/')])).toEqual([])
  })
  it('src/ui 부품도 hex·rgb(를 쓰지 않는다 — 값은 팔레트에서만 온다', () => {
    const parts = listFiles('src/ui/').filter((f) => !/tokens\.ts$|\.test\./.test(f.path))
    expect(screenViolations(parts).filter((v) => !v.endsWith('숫자 fontSize 리터럴'))).toEqual([])
  })
  it('스캔이 실제로 위반을 잡는다 (헛도는 스캔 막이)', () => {
    const bad = (text) => screenViolations([{ path: 'src/home/x.tsx', text }])
    expect(bad("const s = { color: '#ffffff' }")).toHaveLength(1)
    expect(bad("const s = { color: 'rgb(0, 0, 0)' }")).toHaveLength(1)
    expect(bad('const s = { fontSize: 17 }')).toHaveLength(1)
    expect(bad('const s = { fontSize: t.type.body } // fontSize: 17 은 쓰지 않는다')).toEqual([])
  })
  it('src/ui의 부품이 index.ts에서 모두 나온다 (쓰이지 않는 부품이 knip에 안 걸리게 한 곳으로 모은다)', () => {
    const index = readFileSync(new URL('src/ui/index.ts', ROOT), 'utf8')
    const parts = readdirSync(new URL('src/ui/', ROOT)).filter((f) => /^[A-Z]\w*\.tsx$/.test(f))
    expect(parts.length).toBeGreaterThanOrEqual(12)
    expect(parts.filter((f) => !index.includes(`./${f.replace('.tsx', '')}'`))).toEqual([])
  })
})

// ── 비밀값 경계와 폐기한 GitHub 연결 ──
const nonTest = (dir) => listFiles(dir).filter((f) => !/\.test\.[jt]sx?$/.test(f.path))
const SRC_FILES = nonTest('src/')

/** 파일 목록에서 `needle`이 (주석 밖에) 있는 파일 중 허용 경로가 아닌 것 */
export function strayUses(files, needle, allowedPath) {
  return files.filter((f) => f.path !== allowedPath && stripComments(f.text).includes(needle)).map((f) => f.path)
}

/** 화면 JSX 안(마지막 `return (` 이후)에 token 식별자가 있으면 그 줄 */
export function tokenInJsx(text) {
  const jsx = stripComments(text.slice(text.lastIndexOf('return (')))
  return jsx.split('\n').filter((l) => /\btoken\w*/i.test(l))
}

/** console.*( … ) 호출에 token·secret이 든 줄 */
export function tokenToConsole(files) {
  return files.flatMap((f) => stripComments(f.text).split('\n').filter((l) => /console\.\w+\(.*(token|secret)/i.test(l)).map((l) => `${f.path}: ${l.trim()}`))
}

describe('app-scans: 토큰 (VV7)', () => {
  it('앱에서 GitHub Gist API를 호출하지 않는다', () => {
    expect(strayUses(SRC_FILES, 'api.github.com')).toEqual([])
  })
  it('expo-secure-store는 src/platform/secureToken.ts에만 있다', () => {
    expect(strayUses(SRC_FILES, 'expo-secure-store', 'src/platform/secureToken.ts')).toEqual([])
  })
  it('계정 화면의 JSX 안에 token 식별자가 없다', () => {
    expect(tokenInJsx(readFileSync(new URL('src/settings/AccountPanel.tsx', ROOT), 'utf8'))).toEqual([])
  })
  it('토큰 값을 console로 보내는 곳이 없다', () => {
    expect(tokenToConsole(SRC_FILES)).toEqual([])
  })
  it('스캔이 실제로 위반을 잡는다 (헛도는 스캔 막이)', () => {
    expect(strayUses([{ path: 'src/home/x.ts', text: "fetch('https://api.github.com/x')" }], 'api.github.com')).toEqual(['src/home/x.ts'])
    expect(strayUses([{ path: 'src/db/x.ts', text: "import 'expo-secure-store'" }], 'expo-secure-store', 'src/platform/secureToken.ts')).toEqual(['src/db/x.ts'])
    expect(tokenInJsx('function A() {\n  return (\n    <Text>{token}</Text>\n  )\n}')).toHaveLength(1)
    expect(tokenInJsx('function A() {\n  return (\n    <Text>토큰 저장됨</Text>\n  )\n}')).toEqual([])
    expect(tokenToConsole([{ path: 'src/x.ts', text: 'console.log(token)' }])).toHaveLength(1)
  })
})

// ── VV8: 홈 조립은 순수하다 ──
/** `import … from '<spec>'`·`export … from '<spec>'`의 spec 목록 (주석 밖) */
export function importSpecs(text) {
  return [...stripComments(text).matchAll(/\bfrom\s+['"]([^'"]+)['"]|\bimport\s+['"]([^'"]+)['"]/g)].map((m) => m[1] ?? m[2])
}

describe('app-scans: 계정 로그인 화면과 키보드', () => {
  const read = (file) => readFileSync(new URL(file, ROOT), 'utf8')
  it('계정 화면에 Google 로그인만 제공하고 이메일·비밀번호 폼을 제공하지 않는다', () => {
    const src = stripComments(read('src/settings/AccountPanel.tsx'))
    // 로그인 전에 민감정보 동의(개인정보 보호법 제23조)를 받고 나서 Google 로그인
    expect(src).toMatch(/<Button title="Google로 로그인"[^\n]*Alert\.alert\('개인정보 수집·이용 동의', SIGN_IN_CONSENT[\s\S]*'만 14세 이상, 동의하고 로그인', onPress: \(\) => \{ void authenticateWithGoogle\(\) \}/)
    expect(src).not.toMatch(/<TextField|이메일로 로그인|재전송|비밀번호/)
  })
  it('Screen의 ScrollView는 키보드가 열려도 탭을 통과시킨다', () => {
    expect(read('src/ui/Screen.tsx')).toMatch(/keyboardShouldPersistTaps="handled"/)
  })
})

describe('app-scans: 홈 (VV8)', () => {
  it('src/home/homeModel.ts는 ../core/…만 import한다 (순수 TS — RN·DB·ui가 없다)', () => {
    const spec = importSpecs(readFileSync(new URL('src/home/homeModel.ts', ROOT), 'utf8'))
    expect(spec.length).toBeGreaterThan(10)
    expect(spec.filter((s) => !s.startsWith('../core/'))).toEqual([])
  })
  it('스캔이 실제로 위반을 잡는다 (헛도는 스캔 막이)', () => {
    expect(importSpecs("import { a } from '../core/x'\nimport b from 'react-native'\nimport '../ui'")).toEqual(['../core/x', 'react-native', '../ui'])
    expect(importSpecs("// import x from 'expo-sqlite'\nconst s = 1")).toEqual([])
  })
})

// ── PLAN v2.8 GR1: 루틴 카드 — 밀어서 삭제 부품을 세트 칸과 같이 쓴다 ──
describe('app-scans: 루틴 카드 (v2.8 GR1)', () => {
  const read = (file) => stripComments(readFileSync(new URL(file, ROOT), 'utf8'))
  it('밀기 코드는 src/ui/SwipeToDelete.tsx 한 곳에만 있다 — 세트 칸은 부품을 쓴다', () => {
    expect(strayUses(SRC_FILES, 'TRASH_WIDTH', 'src/ui/SwipeToDelete.tsx')).toEqual([])
    expect(read('src/session/SetInputs.tsx')).toMatch(/<SwipeToDelete enabled=\{!!remove\} label=\{`\$\{label\} 삭제`\}/)
  })
  it('SwipeToDelete는 enabled가 꺼져도 같은 트리를 그린다 — 일찍 return하지 않고 휴지통 층만 뺀다(안쪽 펼침 상태 보존)', () => {
    const src = read('src/ui/SwipeToDelete.tsx')
    expect(src).not.toMatch(/if \(!enabled\) return/)
    expect(src).toMatch(/\{enabled && <Animated\.View/)
    expect(src).toMatch(/enabled && Math\.abs\(g\.dx\) > 12 && Math\.abs\(g\.dx\) > Math\.abs\(g\.dy\) \* 1\.5/)
    expect(src).toMatch(/accessibilityLabel=\{label\}/)
  })
  it('운동 탭 내 루틴 카드는 SwipeToDelete(지울 수 있을 때만)로 지우고, 누르면 루틴 상세로 간다 — 옛 루틴 관리 화면은 없다(사람 결정 2026-12-16)', () => {
    const src = read('src/app/(tabs)/history.tsx')
    expect(src).toMatch(/<SwipeToDelete key=\{r\.id\} enabled=\{deletable\.has\(r\.id\)\} label=\{`\$\{r\.name\} 삭제`\}/)
    expect(src).toContain("router.push({ pathname: '/routine', params: { id: r.id } })")
    expect(existsSync(new URL('src/app/routines.tsx', ROOT))).toBe(false)
    const detail = read('src/app/routine.tsx')
    expect(detail).toContain('{blocked && <Text tone="warning" variant="footnote">진행 중인 운동을 마치거나 버리면 루틴을 바꿀 수 있어요.</Text>}')
    expect(detail).toContain('운동일이 없어요.')
  })
  it('Collapsible은 description을 제목과 같은 누름 영역 안에 그린다', () => {
    expect(read('src/ui/Collapsible.tsx')).toMatch(/<Text strong style=\{\{ minWidth: 0 \}\}>\{title\}<\/Text>\s+\{description\}\s+<\/Pressable>/)
  })
})

// ── PLAN v2.8 GR5: 운동 방식 표기 — 화면은 주력·감각·코어, 데이터 값은 A·B·core ──
describe('app-scans: 운동 방식 표기 (v2.8 GR5)', () => {
  const read = (file) => stripComments(readFileSync(new URL(file, ROOT), 'utf8'))
  it('화면 글자에 "A그룹·B그룹·운동 그룹"이 남지 않는다 (주석·src/core·테스트 제외)', () => {
    const screens = ['src/app/', 'src/session/', 'src/routine/', 'src/records/', 'src/home/', 'src/settings/'].flatMap((dir) => nonTest(dir))
    expect(screens.filter((f) => /A그룹|B그룹|운동 그룹/.test(stripComments(f.text))).map((f) => f.path)).toEqual([])
  })
  it('편집 시트: 접기 제목 "운동 방식과 메모"(유산소는 "운동 메모"), Segmented 이름 "운동 방식", 고른 방식의 뜻 줄', () => {
    const src = read('src/routine/RoutineExerciseSheet.tsx')
    expect(src).toContain("line.cardio ? '운동 메모' : '운동 방식과 메모'")
    expect(src).toMatch(/<Segmented label="운동 방식" values=\{groups\.map\(\(group\) => EXERCISE_STYLE\[group\]\.label\)\}/)
    expect(src).toMatch(/\{EXERCISE_STYLE\[line\.group\]\.hint\}/)
    expect(src).toMatch(/\{!line\.cardio && <>/)
    // 감각(두 번째)을 고르면 저장되는 값은 'B' — 칸 순서와 데이터 값 순서가 같다
    expect(src).toContain("const groups = ['A', 'B', 'core'] as const")
    expect(src).toMatch(/patch\(\{ group: groups\[index\] \}\)/)
  })
  it('옛 템포 가이드는 없다 — 옛 설정 키·세트 줄 가이드 버튼이 다시 붙지 않는다 (v2.9 PR ⓪, 저장된 옛 설정 값이 되살아나지 않게). #162 4차 반복수 카운트는 새 키로 아래 줄에만', () => {
    for (const file of ['src/app/(tabs)/settings.tsx', 'src/session/SetInputs.tsx', 'src/app/workout.tsx', 'src/session/RepCounter.tsx']) {
      expect(read(file), file).not.toMatch(/tempoGuide|aEccentricSec|tempoCountInSec|TempoGuide/)
    }
    expect(read('src/session/SetInputs.tsx')).not.toMatch(/icon="tempo"/)
    expect(read('src/core/restSettings.ts')).toContain("export const REP_COUNTER_KEY = 'repCounter'")
  })
  it('운동 화면: 방식 배지는 섞인 운동(hasMixedStyles)에서만 목표 배지 줄 맨 앞에 붙는다', () => {
    const src = read('src/app/workout.tsx')
    expect(src).toMatch(/const mixedStyles = hasMixedStyles\(/)
    // v2.9 ⑤c: 방식 칩은 카드 머리 칩 줄(부위 칩 다음)로 옮겼다 — 섞인 운동에서만은 그대로
    expect(src).toContain('mixedStyles && line && <Badge key="style" icon={EXERCISE_STYLE[line.group].icon} label={EXERCISE_STYLE[line.group].label} />')
  })
  it('Badge의 아이콘은 글자 크기·글자 색이고 Icon이 보이스오버에서 빠져 있다(label만 읽힌다)', () => {
    // v2.9 PR ②: 칩 글자가 footnote(3.3 "라벨·칩")로, 색 이름이 onMuted → text로 바뀌었다. 규칙(아이콘 = 글자 크기·색)은 그대로
    // v2.9 DS3: 글자 색은 badgeLook(look.ink)이 고른다 — hero 위 칩은 흰 면 + accent.fill 글자
    expect(read('src/ui/Badge.tsx')).toMatch(/<Icon name=\{icon\} size=\{t\.type\.footnote\} color=\{look\.ink\} \/>/)
    // #145: large(오늘 "n주 연속" 칩)만 subhead 굵게 — 기본 칩은 footnote 그대로
    expect(read('src/ui/Badge.tsx')).toMatch(/<Text variant=\{large \? 'subhead' : 'footnote'\} strong style=\{\[\{ color: look\.ink,/)
    expect(read('src/ui/Icon.tsx')).toMatch(/accessible=\{false\}/)
  })
})

// ── PLAN v2.8 GR3: 글자로 전하던 것 중 그림이 나은 것 ──
describe('app-scans: 글자→그림 (v2.8 GR3)', () => {
  const read = (file) => stripComments(readFileSync(new URL(file, ROOT), 'utf8'))
  it('선택은 ✓ 글자 대신 채움 색과 접근성 선택 상태로 — ButtonRow selected는 primary, Button은 accessibilityState.selected를 알린다', () => {
    const fields = read('src/ui/Fields.tsx')
    expect(fields).toMatch(/variant=\{selected \? 'primary' : 'secondary'\} selected=\{selected\}/)
    const button = read('src/ui/Button.tsx')
    expect(button).toMatch(/accessibilityState=\{\{ disabled: !!disabled, selected \}\}/)
    // 고르면 높이가 바뀌면 줄이 흔들린다 — v2.9 PR ②부터 높이는 variant가 아니라 size(3.4)로만 정해진다
    expect(button).toMatch(/const height = t\.size\.button\[size\]/)
    expect(button).toMatch(/minHeight: height,/)
    expect(button).not.toMatch(/variant === 'primary' && selected/)
  })
  it('운동 화면에 ✓ 글자가 없다', () => {
    expect(read('src/app/workout.tsx')).not.toContain('✓')
  })
  it('휴식은 더보기 안 timer 칩 "휴식 타이머: 자동 / m:ss(직접) / 꺼짐" — 누르면 휴식 타이머 시트', () => {
    // #162 4차: 목표 글 줄의 "⏱ 쉬기 1:30"이 애슬로직 더보기 칩(휴식 타이머)으로 — 시계 아이콘은 그대로.
    // #162 5차: 칩은 설정만(애슬로직 '휴식 타이머: 자동') — 자동이면 시간을 쓰지 않아 아래 휴식 패널 시계와 겹쳐 보이지 않는다
    expect(read('src/app/workout.tsx')).toContain("const restChip = !restTimerOn ? '꺼짐' : restOverrides[key] === undefined ? '자동' : mmss(restSec)")
    expect(read('src/app/workout.tsx')).toContain('icon="timer" title={`휴식 타이머: ${restChip}`}')
    expect(read('src/app/workout.tsx')).toContain('onPress={() => setRestKey(key)}')
  })
  it('플랜 카드 세 칸 머리에 calendar·timer·strength 아이콘이 있다', () => {
    const src = read('src/app/plans.tsx')
    expect(src).toMatch(/'운동 빈도'.*'calendar'\].*'한 번에'.*'timer'\].*'경험'.*'strength'\]/)
    expect(src).toContain('<Icon name={icon} size={t.type.footnote} />')
  })
})

describe('app-scans: 근육 지도 (v2.8 GR2)', () => {
  const map = readFileSync(new URL('src/home/MuscleMap.tsx', ROOT), 'utf8')
  const home = readFileSync(new URL('src/app/(tabs)/index.tsx', ROOT), 'utf8')
  it('#141 MM1: 근육 지도에 Segmented가 없고 MuscleMap이 bars를 받지 않는다 — 회복 보기 하나, 저장하지 않는다', () => {
    expect(map).toContain('<Section title="근육 지도" trailing={<HelpButton topic="recovery" inline />}>')
    expect(map).not.toMatch(/Segmented|VolumeView|bars/)
    expect(map).toContain('export function MuscleMap({ recovery, everWorked }: { recovery: MuscleRecovery[]; everWorked: boolean })')
    expect(map).not.toMatch(/AsyncStorage|writeSetting|SecureStore/)
  })
  it('회복 보기는 recoveryLevel·recovery 색·regionLevels를 쓴다', () => {
    expect(map).toMatch(/recoveryLevel\(stage\)/)
    expect(map).toContain('colors={t.colors.recovery}')
    expect(map).toContain('regionLevels(')
  })
  it('문구가 10.1 확정 원문 그대로다 — 회복 단계에 "(추정)"을 붙이지 않는다(#141 사람 결정 2026-12-14, 추정이라는 말은 한 곳 — #162 3차부터 각주 대신 제목 옆 ⓘ)', () => {
    // v2.9 ⓪d: 회복 %·남은 시간 대신 단계, 빈도 미달 대신 이번 주 N회 (사람 결정 2026-12-11)
    for (const text of ['{RECOVERY_STAGE_LABEL[active.stage]} · 세트 수와 지난 시간으로 어림했어요', '모든 부위가 회복됐어요.',
      '아직 기록이 없어요.', '>회복</Text>', "['recovered', 'recovering', 'just']"]) expect(map).toContain(text)
    // 지도 아래 각주는 ⓘ 시트(helpTopics recovery)로 옮겼다 — 문구 덜어내기(#162 3차)
    expect(map).not.toContain('실제 회복은 사람마다 달라요')
    expect(readFileSync(new URL('src/help/helpTopics.ts', ROOT), 'utf8')).toContain("lines: ['세트 수와 지난 시간으로 어림한 추정이에요.', '실제 회복은 사람마다 달라요.']")
    expect(map).not.toContain('(추정)')
    expect(map).not.toMatch(/빈도 미달|percent|hoursLeft|지침/) // v2.9 DS3: 범례는 그라데이션("회복됨 … 지침")이 아니라 세 단계 칸
  })
  it('보이스오버: 그림은 묶음 하나의 label로, 비면 "모든 부위가 회복됐습니다"', () => {
    expect(map).toContain("`${muscle} ${RECOVERY_STAGE_LABEL[stage]}`")
    expect(map).toContain("`${muscle} ${RECOVERY_STAGE_LABEL[stage]}, 설명 보기`")
    expect(map).toContain('`회복 범례: ${')
    expect(map).toContain('모든 부위가 회복됐습니다')
    expect(map).toContain('accessibilityElementsHidden')
  })
  it('근육 지도는 분석 탭 한 주 요약 맨 아래(#162 — 오늘 탭은 말풍선·오늘의 운동·식단·2열 타일만), 오늘 탭에 옛 "근육 회복" 섹션이 없다', () => {
    expect(stripComments(home)).not.toMatch(/근육 회복|MuscleMap/)
    // 빈 문구는 완료한 운동만 센다 — 진행 중 세션만 있으면 "아직 기록이 없어요"(#162 리뷰 고칠 것 2)
    expect(readFileSync(new URL('src/app/(tabs)/analysis.tsx', ROOT), 'utf8')).toContain("<MuscleMap recovery={muscleRecovery(sessions, routine, new Date()).filter((r) => r.stage !== 'recovered')} everWorked={completedSessions(sessions).length > 0} />")
  })
  it('#141 MM2: PartIcon·MuscleMap이 shade·light를 쓰지 않고, 지도는 glow·부위 미니 그림은 regions를 쓴다', () => {
    const icon = readFileSync(new URL('src/ui/PartIcon.tsx', ROOT), 'utf8')
    for (const src of [map, icon]) expect(src).not.toMatch(/\bshade\b|\blight\b/)
    expect(map).toContain("const { body, glow } = muscleMap[back ? 'back' : 'front']")
    expect(map).toContain('const drawn = drawOrder(Object.keys(glow) as (keyof typeof glow)[], level)')
    expect(map).not.toContain('regions')
    expect(icon).toContain('muscleMap.front.regions[r]')
    expect(icon).not.toContain('glow')
  })
  it('#141 MM3: Chip이 accentMuted·textAccent·accent.fill을 쓰지 않고 recoveryTone을 쓴다(고른 칩 = text 면 + bgCard 글)', () => {
    expect(map).not.toMatch(/accentMuted|textAccent|accent\.fill|onAccent/)
    expect(map).toContain("const tone = t.colors.recoveryTone[stage === 'just' ? 'just' : 'recovering']")
    expect(map).toContain('backgroundColor: selected ? tone.text : tone.soft')
    expect(map).toContain('color: selected ? t.colors.bgCard : tone.text')
  })
  it('영역 규칙(bodyRegion)은 bodyRegions.ts 한 곳에만 있다', () => {
    expect(map).not.toMatch(/function bodyRegion|상부가슴/)
  })
})

// ── PLAN v2.9 DS3: 오늘 화면 (판정·문장은 homeModel.test·dayPlanParts.test·tones.test가 순수 함수로 잰다) ──
describe('app-scans: 오늘 화면 (v2.9 DS3)', () => {
  const read = (file) => stripComments(readFileSync(new URL(file, ROOT), 'utf8'))
  const home = read('src/app/(tabs)/index.tsx')
  it('오늘의 운동은 회색 카드(제목 줄 Section) 하나 — 파란 hero 카드는 뺐다(#162 사람 결정 2026-12-15). 부위 칩(이름만, 점 없음 — #141 MM4)·계획 줄을 그린다 — 옛 Collapsible·Segmented·배너 카드 큐가 없다', () => {
    expect(home).not.toMatch(/tone="hero"/)
    // #162 3차: 제목은 카드 안 제목 줄(식단 카드와 같은 틀 — 애슬로직)
    expect(home.match(/\{card\.resuming \? '하던 운동 이어 하기' : '오늘의 운동'\}<\/Text>/g)).toHaveLength(1)
    expect(home).toContain('<Badge key={part} label={PART_LABEL[part]} />')
    expect(home).toContain('`${plan.exercises}가지 운동`, plan.sets > 0 && `${plan.sets}세트`, plan.minutes > 0 && `약 ${plan.minutes}분`')
    expect(home).not.toMatch(/Collapsible|Segmented|BannerCard|<Banner tone="accent"/)
  })
  it('오늘의 운동 카드(애슬로직, 장식 원 없음): 카드 안 제목 줄(아이콘 + 이름) 오른쪽에 루틴 칩 끝 ›, Day 이름 title1, 식단 카드 머리에는 + 버튼이 없다(끼니 타일이 바로 추가, 사람 결정 2026-12-16)', () => {
    expect(home).not.toMatch(/heroDecor/)
    expect(home).toMatch(/'오늘의 운동'\}<\/Text>\s+<View style=\{\{ flexShrink: 1, maxWidth: '62%' \}\}>\s+<Button size="small" variant="secondary" chevron title=\{header\.routineName\}/)
    expect(home).toContain('<Text variant="title1" accessibilityRole="header">{card.dayName}</Text>')
    expect(home).not.toContain('title="음식 기록"')
  })
  it('말풍선은 늘 한 장(애슬로직 코치 말풍선) — 복귀 선택이 있으면 그것, 아니면 첫째, 판정 알림이 없으면 오늘 상황 한 줄(켤 때 한 번 뽑은 COACH_SEED로 고름, 누르면 그 화면), 그것도 없으면 숨김. 복귀 선택은 동작 버튼 둘이고 고른 쪽이 선택 상태(R11)', () => {
    expect(home).toContain("const bubble = bubbles.find((b) => b.kind === 'return') ?? bubbles[0]")
    expect(home).toContain('{bubble ? <Bubble key={bubble.kind}>')
    expect(home).toContain(': coach && <Bubble key="coach" accessibilityLabel={coach.text} onPress={coachPress || undefined}>')
    expect(home).toContain('const COACH_SEED = Math.random()')
    expect(home).not.toMatch(/const nudge/)
    expect(home).not.toMatch(/다른 알림/)
    expect(home).toContain("variant={choice.on ? 'primary' : 'secondary'} selected={choice.on} onPress={() => setApplyReturn(choice.value)}")
  })
  it('제안 표시(UI-STANDARD 7-2): 증량 success.soft + ↑, 감량 bgSurface + ↓ — 받아들이기 버튼이 없다', () => {
    expect(home).toContain('backgroundColor: line.down ? t.colors.bgSurface : t.colors.success.soft')
    expect(home).toContain("<Icon name={line.down ? 'down' : 'up'}")
  })
  it('오늘 화면 순서(애슬로직): 말풍선 → 오늘의 운동 → 식단 카드(끼니 타일) → 2열 타일(몸무게 · 이번 주). 백업 줄·요일 점 카드는 없다(설정·기록 탭에 있다)', () => {
    expect(home).toMatch(/\{bubble \? <Bubble [\s\S]*\{card\.resuming \? '하던 운동 이어 하기'[\s\S]*\{m\.diet\.meals\.map\([\s\S]*\{tile\('weight', '몸무게'[\s\S]*\{tile\('calendar', '이번 주'/)
    expect(home).not.toMatch(/WeekDots|backup|openAccount/)
    expect(existsSync(new URL('src/home/WeekDots.tsx', ROOT))).toBe(false)
  })
  it('제목 줄: 동기화 표시 다음에 불꽃 칩(Flame + Badge streak, 누르면 기록) — 날짜 줄은 뺐다(애슬로직 오늘 제목은 한 줄, #162 3차)', () => {
    expect(home).toMatch(/<SyncNotice \/>\s+(\{\}\s+)?\{streak >= 2 && <Pressable accessibilityRole="button"/) // 사이의 {/* 주석 */}은 {}로 남는다
    expect(home).toContain('<Badge large tone="streak" label={stackedActions ? `${streak}주` : `${streak}주 연속`} leading={<Flame size={t.size.streakBadge.flame} />} />')
    expect(home).toContain('<Screen title="오늘" headerAction={<>')
    expect(home).not.toMatch(/subtitle=|weekdayKo/)
  })
  it('식단 카드 끼니 타일: 오늘 끼니마다 하나(그날 일정), 높이 mealTile, + 원과 끼니 아이콘, 누르면 그 끼니 음식 추가 시트(식단 탭) — "(추정)" 줄·회복 타일 없음', () => {
    // 끼니는 오늘 그날 일정(homeModel diet.meals = mealSchedule(그날, 기본값)) — 식단 탭이 같은 일정에서 id로 찾는다(리뷰: 이름 바꾼 날 안 열림)
    expect(home).toContain('{m.diet.meals.map(({ id, name }) => <Pressable key={id} accessibilityRole="button" accessibilityLabel={`${name} 음식 추가`} onPress={() => openDiet(id)}')
    expect(home).toContain("params: meal ? { date: today, meal, at: String(Date.now()) } : { date: today }")
    expect(home).toContain('minHeight: t.size.mealTile')
    expect(home).toContain('<Icon name={mealIcon(name)} color={t.colors.textSecondary} />')
    expect(home).not.toMatch(/recoveryTile|>\(추정\)<\/Text>/)
  })
  it('"왜 이 운동이에요?" 버튼·시트가 없다(#162 — 애슬로직에 없음, 근거는 말풍선·기록이 말한다)', () => {
    expect(home).not.toMatch(/왜 이 운동이에요|openWhy|model\.scores/)
  })
  it('2열 타일: 몸무게(마지막 bodyLog, 누르면 분석 › 몸무게)와 이번 주(근력 n / 목표번, 누르면 기록) — 제목 subhead + 값 title2', () => {
    // 최근 7개를 넘기고 타일은 마지막 값 + 막대(빈 칸 채우기, 사람 검토 2026-12-16)
    expect(home).toContain('weights={bodyLog.slice(-7)}')
    expect(home).toContain('const weightKg = last?.kg ?? null')
    // 분석 탭이 이미 떠 있어도 몸무게로 — 누를 때마다 at이 바뀐다(#162 마무리 리뷰)
    expect(home).toContain("openWeight={() => router.navigate({ pathname: '/analysis', params: { view: 'weight', at: String(Date.now()) } })}")
    expect(home).toContain("{tile('calendar', '이번 주', `${week.strengthCount} / ${week.target}번`")
    expect(home).toContain('<Text variant="title2" strong numeric>{value}</Text>')
    // #162 분석 애슬로직 틀: 몸무게는 Segmented 보기가 아니라 분석 › 몸무게 흐름 카드의 시트
    expect(read('src/app/(tabs)/analysis.tsx')).toContain("useState<'weight' | 'medal' | null>(params.view === 'weight' ? 'weight' : null)")
    expect(read('src/app/(tabs)/analysis.tsx')).toMatch(/if \(params\.at !== arrived\) \{\n\s+setArrived\(params\.at\)\n\s+if \(params\.view === 'weight'\) setSheet\('weight'\)/)
  })
  it('오늘 식단 타일: 식단 탭과 같은 탄단지 막대(열량 비율 칸)와 같은 값의 글자(점 + 이름 + g) — 이름은 한 곳(MACRO_LABEL)', () => {
    expect(home).toContain('const macros = diet.macros ? macroShares(diet.macros) : []')
    expect(home).toContain('<ProgressBar segments={macros.map(({ macro, kcal }) => ({ value: 1, tone: { macro }, share: kcal }))}')
    expect(home).toContain('backgroundColor: t.colors.macro[macro].fill')
    expect(read('src/app/(tabs)/diet.tsx')).not.toContain("carb: '탄수화물'")
  })
})

// ── PLAN v2.9 DS1: 부품을 새 모양으로 (색·글자 규칙은 src/ui/tones.test.ts가 순수 함수로 잰다) ──
describe('app-scans: 부품 새 모양 (v2.9 DS1)', () => {
  const read = (file) => stripComments(readFileSync(new URL(file, ROOT), 'utf8'))
  it('아이콘만 있는 버튼은 IconButton이다 — Button iconOnly와 outline 변형이 어디에도 없다', () => {
    expect(SRC_FILES.filter((f) => /\biconOnly\b|variant="outline"|'outline'/.test(stripComments(f.text))).map((f) => f.path)).toEqual([])
  })
  it('IconButton은 44 원(size.iconButton·radius.pill)이고 bgCard 면, hero 안에서는 보조 버튼 모양(16% 흰 면, 테두리 없음 — #145). small은 보이는 28 + 누름 44(hitSlop) + accent.soft 면', () => {
    const src = read('src/ui/IconButton.tsx')
    expect(src).toContain('const box = small ? t.size.iconButtonSmall : muted ? t.size.button.small : t.size.iconButton')
    expect(src).toContain('const slop = (t.size.iconButton - box) / 2')
    expect(src).toMatch(/hitSlop=\{slop \|\| undefined\}/)
    expect(src).toMatch(/width: box, height: box, borderRadius: t\.radius\.pill/)
    expect(src).toMatch(/surface === 'hero' \? buttonLook\(t\.colors, 'secondary', \{ surface, disabled \}\)/)
    expect(src).toMatch(/backgroundColor: hero\?\.face \?\? \(small \? t\.colors\.accent\.soft : muted \? t\.colors\.fillNeutral : t\.colors\.bgCard\)/)
    // 시트 머리: 큰 제목 왼쪽 + 닫기 ✕ 회색 원 오른쪽(#162 사람 결정 2026-12-17 — iOS 기본 시트 머리를 걷어냄)
    const sheet = read('src/ui/PageSheet.tsx')
    expect(sheet).toMatch(/<Text variant="title1" accessibilityRole="header"[^>]*>\{title\}<\/Text>\s*<IconButton muted title=\{`\$\{title\} 닫기`\} icon="close"/)
    expect(sheet).not.toContain('<Divider')
    for (const own of ['src/routine/RoutineExerciseSheet.tsx', 'src/routine/RoutineOrderSheet.tsx']) expect(read(own), own).toMatch(/<IconButton muted title=/)
  })
  it('Button small은 보이는 36에 누름 44(hitSlop), 반경은 알약', () => {
    const src = read('src/ui/Button.tsx')
    expect(src).toMatch(/const slop = Math\.max\(0, \(MIN_TOUCH - height\) \/ 2\)/)
    expect(src).toMatch(/hitSlop=\{slop \? \{ top: slop, bottom: slop \} : undefined\}/)
    expect(src).toMatch(/borderRadius: t\.radius\.pill/)
  })
  it('Section은 자기 톤을 면 문맥(SurfaceContext)으로 알리고(hero면 안의 Text·Icon·Button이 흰 글자), 반경 hero(28)·card(22)를 쓴다', () => {
    const src = read('src/ui/Section.tsx')
    expect(src).toMatch(/<SurfaceContext\.Provider value=\{tone\}>/)
    expect(src).toMatch(/borderRadius: hero \? t\.radius\.hero : t\.radius\.card/)
    for (const part of ['Text', 'Icon', 'Button', 'IconButton']) expect(read(`src/ui/${part}.tsx`), part).toMatch(/useSurface\(\)/)
  })
  it('설정 앱 모양을 걷어낸 공용 부품(#162 사람 결정 2026-12-17): ListRow는 줄 사이 구분선이 없고(divider 없음), Section 제목은 title1(시트 안·분석 묶음 이름 아래 title2)', () => {
    const row = read('src/ui/ListRow.tsx')
    expect(row).not.toMatch(/hairlineWidth|divider/)
    expect(SRC_FILES.filter((f) => /<ListRow[^>]*\bdivider=/.test(f.text)).map((f) => f.path)).toEqual([])
    const section = read('src/ui/Section.tsx')
    expect(section).toContain("variant={nested ? 'title2' : 'title1'}")
    // 분석 탭 묶음 이름(운동·식단·습관)은 title1, 그 아래 Section 제목은 한 단계 작게(사람 지적 — 위계 뒤집힘)
    const analysis = read('src/app/(tabs)/analysis.tsx')
    expect(analysis).toContain('<Text variant="title1" accessibilityRole="header"')
    expect(analysis).toMatch(/<Screen title="분석">\s*<SubSectionContext\.Provider value>/)
    expect(read('src/ui/PageSheet.tsx').match(/<SubSectionContext\.Provider value>/g)).toHaveLength(2)
  })
  it('시트는 새 면이다 — PageSheet가 면 문맥을 끊는다(hero 안에서 연 시트의 글자가 흰색이 되지 않게)', () => {
    const src = read('src/ui/PageSheet.tsx')
    // 두 시트 모두 화면 바탕 면(bgBody) — 안의 Section이 마이 탭과 같은 카드(테두리 없음 + 아이콘 칸)로 보인다(사람 지적 2026-12-17)
    expect(src.match(/<SurfaceContext\.Provider value="body">/g)).toHaveLength(2)
    expect(src).toContain("style={{ backgroundColor: t.colors.bgBody, borderTopLeftRadius: t.radius.card")
    expect(src).not.toMatch(/t\.colors\.bgCard/)
    // 시트마다 따로 칠한 테두리 판(sheetInner)이 없다
    expect(SRC_FILES.filter((f) => /sheetInner|borderColor: t\.colors\.border \}/.test(f.text) && f.path.startsWith('src/session/')).map((f) => f.path)).toEqual([])
  })
  // SetInputs는 ⑤b(결정 20 — 완료 버튼을 칸 아래로)부터 이 칸을 쓴다(아래 '운동 중 ②')
  it('NumberField는 시스템 숫자 키보드 글 칸 하나(main 방식, #162 사람 결정 2026-12-15) — 증감 칸·앱 키패드가 없고, 도구 줄은 accessoryId로 붙인다', () => {
    const src = read('src/ui/Fields.tsx')
    expect(src).not.toMatch(/onStep|setField|Keypad/)
    expect(src).toContain('inputAccessoryViewID={accessoryId}')
    expect(existsSync(new URL('src/session/Keypad.tsx', ROOT))).toBe(false)
  })
  it('Flame: 켜짐 = flame.fill 여러 색, 꺼짐 = flame 외곽선 textDisabled, 튀기는 동작 줄이기면 끈다, 보이스오버에서 빠진다', () => {
    const src = read('src/ui/Flame.tsx')
    expect(src).toMatch(/name=\{lit \? 'flame\.fill' : 'flame'\} type=\{lit \? 'multicolor' : 'monochrome'\}/)
    expect(src).toMatch(/tintColor=\{lit \? t\.colors\.streak\.fill : t\.colors\.textDisabled\} accessible=\{false\}/)
    expect(src).toMatch(/lit && bounce && !reduced \? \{ effect: \{ type: 'bounce'/)
  })
  it('PartIcon: 근육 지도 층(몸·단단한 부위 층)에 부위 층 tint ?? recovery[2], 칸 bgSurface, 유산소 기호 recoveryTone.just.text, chartPart 없음 (#141 MM4)', () => {
    const src = read('src/ui/PartIcon.tsx')
    expect(src).toMatch(/size\?: number/) // 운동 중 그림 칸(exerciseFigure.icon 160)까지 — #162
    expect(src).toMatch(/tintColor: t\.colors\.muscleBase/)
    expect(src).toMatch(/tintColor: tint \?\? t\.colors\.recovery\[2\]/) // v2.9 DS3: 오늘 회복 타일은 회복 단계 색(tint)
    expect(src).toContain("overflow: 'hidden' as const, backgroundColor: t.colors.bgSurface }")
    expect(src).toContain('<Icon name="cardio" size={size / 2} color={t.colors.recoveryTone.just.text} />')
    expect(src).not.toMatch(/chartPart|\.soft/)
    expect(src).toMatch(/accessible=\{false\} importantForAccessibility="no-hide-descendants"/)
  })
  it('Bubble: 마스코트 + 말풍선 카드, 안에 받아들이기·닫기 버튼이 없다(UI-STANDARD 7-1), onPress면 카드가 버튼', () => {
    const src = read('src/ui/Bubble.tsx')
    expect(src).toMatch(/<Mascot size=\{t\.size\.bubbleMascot\} \/>/)
    expect(src).toContain('borderRadius: t.radius.bubble, borderTopLeftRadius: t.radius.bubbleTail')
    expect(src).not.toMatch(/<(Icon)?Button\b/)
    expect(src).toMatch(/onPress\s+\? <Pressable accessibilityRole="button"/)
  })
  it('StatTile: 라벨·숫자·변화·작은 글을 한 덩어리로 읽고 숫자는 고정폭 title1(#152 — rounded 속성은 없어졌다), ⓘ는 묶음 밖 버튼(누름 44 — #145)', () => {
    const src = read('src/ui/StatTile.tsx')
    expect(src).toMatch(/accessible accessibilityLabel=\{\[label, `\$\{value\}\$\{unit \?\? ''\}`, change\?\.label, note\]/)
    expect(src).toContain('hitSlop={(MIN_TOUCH - t.type.footnote) / 2}')
    expect(src).toMatch(/\{info && <Pressable accessibilityRole="button" accessibilityLabel=\{info\.title\}/)
    expect(src).toMatch(/<Text variant="title1" numeric/)
  })
  it('HelpSheet: PageSheet 위 제목·공식 칩·문장·닫기(large)', () => {
    const src = read('src/ui/HelpSheet.tsx')
    expect(src).toMatch(/<PageSheet compact title=\{title\} close=\{close\} footer=\{\(dismiss\) => <Button size="large" variant="secondary" title="닫기" onPress=\{dismiss\} \/>\}>/)
    expect(src).toMatch(/<Badge key=\{chip\} label=\{chip\} tone="accent" \/>/)
  })
  it('부품은 옛 색·반경 이름(textAccent·accentMuted·muted·onMuted·error·inner·element·container·page·caption1·2)을 쓰지 않는다', () => {
    const parts = listFiles('src/ui/').filter((f) => /\.tsx$/.test(f.path))
    const old = /textAccent|accentMuted|\.muted\b|onMuted|colors\.error|radius\.(inner|element|container|page)\b|caption[12]/
    expect(parts.filter((f) => old.test(stripComments(f.text))).map((f) => f.path)).toEqual([])
  })
})

// ── PLAN v2.9 DS4 ①(PR ⑤a): 운동 중 진행 막대·헤더·종목 목록 시트·유산소 카드 ──
describe('app-scans: 운동 중 ① (v2.9 DS4 ⑤a)', () => {
  const read = (file) => stripComments(readFileSync(new URL(file, ROOT), 'utf8'))
  const src = read('src/app/workout.tsx')
  it('진행 막대·헤더 숫자·목록 시트가 같은 셈(workoutProgress) 하나에서 나온다 — 화면에서 세트를 따로 세지 않는다', () => {
    expect(src.match(/workoutProgress\(/g)).toHaveLength(1)
    expect(src).toContain('const { doneSets: completedWork, plannedSets: workSetCount, cardioDone: cardioCount, cardioTotal } = progress')
    // #162 3차: 진행 막대는 머리 가운데 종목 대시(애슬로직) — 칸 값은 같은 셈의 fillOf
    expect(src).toContain('segments={progress.rows.map(fillOf)}')
    expect(src).toContain("<ProgressBar thin segments={segments.map((value) => ({ value, tone: 'accent' }))} />")
    expect(src).toMatch(/const row = progress\.rows\[index\]/)
    // 목록 줄 상태 글은 값(n/m)이 없는 줄(유산소·건너뜀)만 — 세트 줄은 n/m 값과 고리가 말한다(문구 덜어내기)
    expect(src).toMatch(/description=\{row\.cardio \|\| row\.skipped \? statusOf\(row\) : undefined\}/)
    expect(src).toMatch(/<ProgressRing value=\{fillOf\(row\)\} done=\{isFinished\(row\)\} \/>/) // 고리는 기본 accent(#141 MM4)
    expect(src).not.toMatch(/toneOf/)
    expect(src).not.toMatch(/completedUnits|plannedUnits|cardioEntries/)
  })
  it('부위 칩은 주 부위(partOf, 대체 수행은 routineExerciseOfEntry로 원 종목) 이름만 — 점·부위 색 없음(#141 MM4)', () => {
    expect(src).toMatch(/const planned = shownRoutine && routineExerciseOfEntry\(shownRoutine, entry, workout\.dayId\)\n\s+return planned && !planned\.cardio \? partOf\(planned\.muscle\) : undefined/)
    expect(src).toMatch(/control=\{part && <View><Badge label=\{PART_LABEL\[part\]\} \/><\/View>\}/)
  })
  it('머리 가운데 종목 대시를 누르면 목록 시트 — 옛 보기 Segmented·"종목 목록 n/m" 큰 버튼·이전/다음 화살표·본문 진행 막대가 없다', () => {
    expect(src).toMatch(/<Pressable accessibilityRole="button" accessibilityLabel=\{`\$\{label \|\| title\}, 운동한 시간 \$\{elapsed\}, 종목 목록 열기`\}/)
    expect(src).toContain("label={['운동 진행', statusLine, position].filter(Boolean).join(', ')} onPress={() => setJumpOpen(true)} />")
    expect(src).not.toMatch(/<ProgressBar label="운동 진행"/)
    expect(src).not.toMatch(/label="운동 화면"|종목 목록 \$\{|title="이전 종목"|title="다음 종목"|운동할 종목 선택|'마지막 종목'/)
  })
  it('헤더: 휴식 직접 시작(근력 세트가 있을 때)·마치기(small primary), 가운데는 종목 대시 + 운동한 시간(종목이 없으면 Day 이름) — 보기 전환은 없다(하나씩 보기만, #162)', () => {
    expect(src).not.toMatch(/viewLabel|toggleView|setFocus\(/)
    expect(src).toMatch(/\{workSetCount > 0 && <IconButton title="휴식 직접 시작" icon="timer"/)
    expect(src).toMatch(/\.\.\.\(workSetCount > 0 \? \[\{ type: 'button' as const, label: '휴식 직접 시작'/)
    expect(src).toContain('<Button title="마치기" size="small" onPress={tryFinish} />')
    expect(src).toContain("label: '마치기', variant: 'prominent' as const, tintColor: t.colors.accent.fill, onPress: tryFinish }")
    // 남은 세트가 없으면 묻지 않고 바로 마친다(애슬로직), 남았으면 시트
    expect(src).toContain('if (missing.length + partial.length === 0 && canSaveWorkout(workout)) finish()')
    expect(src).toContain('headerTitle: editing ? undefined : () => <WorkoutTitle title={title} startedAt={workout.startedAt} segments={progress.rows.map(fillOf)}')
    // 마친 뒤·운동이 없을 때는 남은 제목(옵션은 합쳐진다)을 비운다 — 리뷰 지적
    expect(src).toContain("title: '운동 완료', headerTitle: undefined,")
    expect(src).toContain("title: '운동', headerTitle: undefined }")
  })
  it('종목 추가는 목록 시트 맨 아래 하나(+ #155 빈 상태·자유 운동 카드 아래 — 같은 시트의 추가 화면을 연다)이고, 추가 흐름은 같은 시트 안에서 열린다(시트를 겹쳐 띄우지 않는다)', () => {
    // PLAN v2.9 24.1 FW2가 빈 상태와 자유 운동 카드 아래에 둘을 더했다 — 둘 다 setJumpOpen(true); setAddKind(0)로 같은 시트를 연다
    // #162 4차: 자유 운동 카드 아래 버튼은 아래 줄 [+ 추가](이름 "종목 추가")로 바뀌었다 — 같은 시트를 연다
    expect(src.match(/title="종목 추가"/g)).toHaveLength(2)
    expect(src.match(/title="종목 추가" icon="add"[^\n]*onPress=\{\(\) => \{ setJumpOpen\(true\); setAddKind\(0\) \}\}/g)).toHaveLength(1)
    expect(src.match(/accessibilityLabel="종목 추가" onPress=\{\(\) => \{ setJumpOpen\(true\); setAddKind\(0\) \}\}/g)).toHaveLength(1)
    expect(src).toMatch(/\{addKind === null \? <>[\s\S]*<Button title="종목 추가" icon="add" variant="secondary" onPress=\{\(\) => setAddKind\(0\)\} \/>\n\s+<\/> : <>/)
    expect(src.match(/<PageSheet title=\{addKind === null/g)).toHaveLength(1)
    expect(src).not.toMatch(/addKind !== null && <PageSheet/)
  })
  it('목록 시트에서 줄을 누르면 하나씩 보기로 그 종목을 연다(지휘자 결정)', () => {
    expect(src).toContain('onPress={() => { setFocusIndex(index); setJumpOpen(false) }}')
  })
  it('유산소 카드(B11): 유산소 칩, 꽉 찬 large 완료, small 건너뛰기', () => {
    expect(src).toContain('<Badge label={PART_LABEL.cardio} />')
    expect(src).toMatch(/<Button size="large" title=\{cardio\.done \? '완료 취소' : '완료'\}/)
    expect(src).toMatch(/<Button size="small" title="건너뛰기" variant="secondary"/)
  })
  it('다음 운동 카드(8절 ⑥): 하나씩 보기에서만, 누르면 그 종목으로', () => {
    expect(src).toContain('const nextEntry = upcoming !== null ? workout.entries[upcoming] : undefined')
    // v2.9 ⑤c: 시안처럼 "다음 운동"이 위(overline), 이름이 아래
    expect(src).toMatch(/overline="다음 운동" title=\{exerciseName\(nextEntry\.recordKey\)\}\n\s+onPress=\{\(\) => \{ setFocusIndex\(upcoming\); setScrollReset/)
  })
  it('진행 고리는 꾸밈 그림(보이스오버에서 빠짐)이고 크기는 doneMark 토큰 하나에서 온다', () => {
    const ring = read('src/ui/ProgressRing.tsx')
    expect(ring.match(/accessible=\{false\}/g)).toHaveLength(2)
    // #162 5차: 휴식 막대 고리(rest·restRing)는 애슬로직 휴식 패널(4차)로 바뀌며 쓰지 않아 뺐다 — 크기는 doneMark 하나
    expect(ring).toContain('const { size: s, stroke } = t.size.doneMark')
    expect(ring).not.toMatch(/restRing|rest\b/)
  })
})

// ── PLAN v2.9 DS4 ②(PR ⑤b): 세트 줄(결정 20)·휴식 막대·키보드 도구 줄·원판·0kg·새 기록·미리 채운 값 ──
describe('app-scans: 운동 중 ② (v2.9 DS4 ⑤b)', () => {
  const read = (file) => stripComments(readFileSync(new URL(file, ROOT), 'utf8'))
  it('빈 고리(0)는 borderEmphasized — 보고 있는 줄(accent.soft) 위에서도 보인다, 채운 고리의 남은 바탕은 bgSurface(⑤a 실기기)', () => {
    expect(read('src/ui/ProgressRing.tsx')).toContain('const track = p > 0 ? t.colors.bgSurface : t.colors.borderEmphasized')
  })
  const set = read('src/session/SetInputs.tsx')
  const screen = read('src/app/workout.tsx')
  it('세트 칸은 NumberField(시스템 숫자 키보드, 40 알약 bgSurface, 끝낸 줄은 투명) — 앱 키패드·증감 칸이 없다(#162 main 방식)', () => {
    expect(set).not.toMatch(/Keypad|onStep|onFocus|width: 34|caption2 \{/)
    expect(set).toContain('<NumberField label={`${label} ${weight ? \'무게\' : \'횟수\'}`} value={weight ? set.weight : set.reps} whole={!weight}')
    expect(set).toContain("minHeight: t.size.setField.height, paddingVertical: 0, borderRadius: t.size.setField.radius, backgroundColor: done ? 'transparent' : t.colors.bgSurface")
  })
  it('끝낸 줄(애슬로직): accent.soft 면 + accent 번호 원 + accent 숫자, ✓는 44 원 체크박스(끝내면 accent 면, 아니면 회색 채움) — 안 끝낸 줄은 화면 바탕 위에서 옅은 알약(bgRow), 초록·ProgressRing 없음', () => {
    expect(set).toContain("backgroundColor: done ? t.colors.accent.soft : onBody && !view ? t.colors.bgRow : 'transparent'")
    expect(set).toContain('minHeight: t.size.setRow')
    expect(set).toContain('backgroundColor: done ? t.colors.accent.fill : t.colors.fillNeutral')
    expect(set).toContain('const ink = done ? t.colors.accent.text : t.colors.textPrimary')
    expect(set).not.toMatch(/success\.(soft|fill)|ProgressRing/)
    expect(set).toMatch(/accessibilityRole="checkbox" accessibilityLabel=\{`\$\{label\} 완료`\} accessibilityState=\{\{ checked: done \}\} onPress=\{finish\}/)
    expect(set).toMatch(/opacity: pressed \? 0\.6 : 1,\s+backgroundColor: done \? t\.colors\.accent\.fill : t\.colors\.fillNeutral \}\)\}>/)
  })
  it('세트 완료는 줄의 ✓와 키보드 도구 줄의 [세트 완료](키보드를 닫고 toggle) — 줄 아래 큰 완료 버튼은 없다. [다음 칸]은 무게 칸에서만 횟수 칸으로', () => {
    expect(set).toContain('const finish = () => { Keyboard.dismiss(); toggle() }')
    expect(set).toContain('<Button size="small" icon="done" title="세트 완료" accessibilityLabel={doneLabel} onPress={done} />')
    expect(set).toContain('{next && <Button size="small" variant="secondary" title="다음 칸" accessibilityLabel="다음 칸, 횟수" onPress={next} />}')
    expect(set).toContain('next={() => repsRef.current?.focus()}')
    expect(set).not.toMatch(/size="large"/)
    expect(screen).toContain('toggle={() => replaceSet(entry, i)}')
  })
  it('도구 줄은 iOS InputAccessoryView(KeyboardBar, main 방식)이고 지금 할 세트에만(keyboard) — 앱 키패드(Keypad.tsx)는 없다(#162 사람 결정 2026-12-15)', () => {
    expect(existsSync(new URL('src/session/Keypad.tsx', ROOT))).toBe(false)
    expect(read('src/ui/index.ts')).toContain('KeyboardBar')
    expect(read('src/ui/KeyboardBar.tsx')).toMatch(/<InputAccessoryView nativeID=\{id\}/)
    expect(screen).toContain('keyboard={i === nextSet ? { rest: activeRest } : undefined}')
    expect(screen).not.toMatch(/padView|setPad\(|commitPad/)
    expect(set).toContain('<KeyboardTools id={`${id}-weight`} rest={keyboard.rest} next={() => repsRef.current?.focus()} done={finish} doneLabel={doneTitle} />')
    expect(set).toContain('<KeyboardTools id={`${id}-reps`} rest={keyboard.rest} done={finish} doneLabel={doneTitle} />')
  })
  it('미리 채운 값: 손대지 않은 칸은 textSecondary + 보이스오버 "미리 채운 값", 끝낸 세트·보기는 진하다', () => {
    expect(set).toContain('const faint = (field: Field) => !done && !touched?.[field]')
    expect(set).toContain("note={faint(field) ? '미리 채운 값' : undefined}")
    expect(set).toContain('const color = dim ? t.colors.textSecondary : ink')
    // 손댄 칸은 편집 앞뒤를 견줘(뒤로 따라간 값 포함) 화면 상태로만 든다 — 세트를 지우거나 워밍업을 앞에 넣으면 같이 민다
    expect(screen).toContain('if (after && !editing) setMarks((m) => markEdited(m, key, entry.sets, after))')
    expect(screen).toContain('touched={touchedOf(marks, key, i)}')
    expect(screen).toContain('setMarks((m) => shiftMarks(m, key, { removed: i }))')
    expect(screen).toContain("setMarks((m) => shiftMarks(m, key, 'prepended'))")
    expect(screen).toContain('setMarks((m) => dropMarks(m, replacementKey))')
  })
  it('입력을 마칠 때(onCommit from→to) 뒤 세트 따라가기 — 칸이 사라져도 마친다(main 방식). 그새 세트 수가 바뀌었으면 버린다', () => {
    const fields = read('src/ui/Fields.tsx')
    expect(fields).toContain('useEffect(() => { unfinished.current = start !== null && start !== value && onCommit ? () => onCommit(start, value) : undefined })')
    expect(fields).toContain('useEffect(() => () => unfinished.current?.(), [])')
    expect(screen).toContain("s.entries.find((item) => item.recordKey === key)?.sets.length === entry.sets.length ? applyEditSet(s, key, i, field, from, to) : s)")
    expect(set).toContain('onCommit={follow && ((from, to) => follow(field, from, to))}')
  })
  it('세트 줄은 모두 같은 모양(row), 끝난 기록 보기만 view — 전체 보기·접기가 없다(#162 하나씩 보기만)', () => {
    // 끝난 기록 고치기는 edit(모양은 row와 같고 모든 세트에 RIR 줄 — #162 마무리 리뷰: 편집에서 RIR을 못 고치던 것)
    expect(screen).toContain("mode={viewing ? 'view' : editing ? 'edit' : 'row'}")
    expect(screen).not.toMatch(/Collapsible key=|const focused = /)
  })
  it('원판 줄(B8)은 더보기 안 안내 한 줄(지금 할 세트 기준), 0kg 경고는 그 세트 아래 warning, 새 기록은 streak 트로피 줄', () => {
    expect(screen).toMatch(/const plates = currentSet && barbell \? plateText\(/)
    expect(screen).toContain('{plates && <InfoLine icon="strength">{`원판 ${plates}`}</InfoLine>}')
    expect(screen).toContain('{zeroWeightHint(set, inverse, exercise?.allowZeroWeight) && <Text variant="footnote" tone="warning">무게가 0kg으로 기록됐어요</Text>}')
    // #162 4차: 새 기록은 칩이 아니라 더보기 안내 한 줄(트로피, streak 색) — 목표·통증·원판·메모와 같은 모양
    expect(screen).toContain('<InfoLine icon="trophy" tone="streak">{`새 기록 · ${PR_LABEL[prHit.kind]} ${prValue(prHit)}`}</InfoLine>')
  })
  it('새 기록 글(prValue 하나 — 운동 중 칩·완료 화면·공유 이미지): 무게 기록은 "71.5 → 74kg +2.5", 지난 기록이 없으면 "74kg", 횟수 기록은 그대로', () => {
    const report = read('src/session/FinishReport.tsx')
    expect(report).toContain('if (hit.previous === null) return `${formatWeight(hit.value)}kg`')
    expect(report).toContain('return `${formatWeight(hit.previous)} → ${formatWeight(hit.value)}kg +${formatWeight(Math.round((hit.value - hit.previous) * 10) / 10)}`')
    expect(report).toContain("if (hit.kind === 'reps') return `${hit.atWeight !== undefined ? `${formatWeight(hit.atWeight)}kg × ` : ''}${hit.value}회`")
    expect(report).toMatch(/\$\{PR_LABEL\[hit\.kind\]\} \$\{prValue\(hit\)\}/)
    expect(screen).toMatch(/\$\{PR_LABEL\[prHit\.kind\]\} \$\{prValue\(prHit\)\}/)
  })
  it('휴식 패널(애슬로직 형식 — #162 4차 사람 결정 2026-12-15, 알약 대신): 아래 붙은 판 + 위 막대, [−] 남은 시간(누르면 휴식 타이머 시트) [+], 끝낸 세트·무게, 큰 일시정지·그만 쉬기', () => {
    const panel = read('src/session/RestPanel.tsx')
    expect(panel).toContain('const clock = useRestClock(rest.at)')
    expect(panel).toContain('if (!clock && paused === undefined) return null')
    expect(panel).toContain('<IconButton title="휴식 10초 줄이기" icon="remove" disabled={paused !== undefined} onPress={() => adjust(-10)} />')
    expect(panel).toContain('<IconButton title="휴식 10초 늘리기" icon="add" disabled={paused !== undefined} onPress={() => adjust(10)} />')
    expect(panel).toContain("const time = resting ? mmss(remaining) : `+${mmss(over)}`")
    expect(panel).toContain("backgroundColor: resting ? t.colors.accent.fill : t.colors.warning.fill")
    // 일시정지·이어서는 오른쪽 끝 작은 아이콘이 아니라 글자 있는 보통 버튼(사람 지적: 애슬로직은 누르기 어렵다)
    expect(panel).toContain('<Button variant="secondary" icon="pause" title="일시정지" accessibilityLabel="휴식 일시정지" onPress={() => pauseRest(rest.sessionId)} />')
    expect(panel).toContain('<Button variant="secondary" icon="play" title="이어서" accessibilityLabel="휴식 이어서" onPress={() => resumeRest(rest.sessionId)} />')
    expect(panel).toContain('<Button title="그만 쉬기" onPress={() => stopRest(rest.sessionId, rest.id)} />')
    expect(panel).toContain('Math.max(next, (rest.seconds ?? remaining) + delta)')
    // 패널은 새 휴식마다 다시 만든다(시계가 새 종료 시각에서 시작) — 다음 세트를 완료하면 초과 표시가 사라진다
    expect(screen).toContain('{activeRest ? <RestDock key={activeRest.at} rest={activeRest} sets={totalDoneSets(workout)} volume={volume}')
    // 종료 시각에서만 파생한다 — 초과 시간을 따로 저장하지 않는다. 멈춘 동안만 남은 초(paused)를 든다
    const rest = read('src/session/rest.ts')
    expect(rest).toContain('return restClock(at, now)')
    expect(rest).toContain('restClock(end, clock.now)?.remaining ?? 0')
    expect(rest).toContain('seconds: total ?? seconds,')
    expect(rest).toContain('saveSetting(setting, { ...rest, paused: remaining })')
    expect(rest).toContain('startRest(rest.sessionId, rest.id, rest.paused, rest.label, rest.progress, undefined, rest.seconds)')
  })
  it('휴식 타이머 시트(애슬로직): 타이머 끄기 · 종료 알림 · 권장 자동/직접 5초 단위 · 적용하기 — 세트를 끝낼 때 직접 정한 값 → 권장 순', () => {
    const panel = read('src/session/RestPanel.tsx')
    expect(panel).toContain('<PageSheet compact title="휴식 타이머"')
    expect(panel).toContain("<ListRow icon=\"timer\" title=\"휴식 타이머\"")
    expect(panel).toContain("<ListRow icon=\"bell\" title=\"휴식 종료 알림\"")
    expect(panel).toContain('<ListRow title="권장 휴식 시간 자동"')
    expect(panel).toContain('title="휴식 시간 적용하기"')
    // 반복수 카운트 [세트 기록]은 '기록하면 휴식 시작'을 끄면 쉬지 않는다(#162 5차 5절) — 휴식 타이머가 켜 있어야 하는 것은 같다
    expect(screen).toContain('if (restTimerOn && counted?.rest !== false) startRest(workout.id, owner, restSecondsFor(restOverrides, key, line?.restSec)')
    // [세트 기록]은 따로 만들지 않고 세트 체크(replaceSet)를 그대로 탄다 — 진동·다음 종목으로 넘기기·휴식이 체크와 같다
    expect(screen).toContain('save: (reps, rest) => replaceSet(counterEntry, counter.index, { reps, rest }),')
    expect(read('src/session/rest.ts')).toContain('settingValue(currentRecords()?.settings ?? [], REST_ALERTS_KEY, true) && await scheduleRest(')
    // #162 마무리 리뷰: 예약이 끝나기 전에 멈추면 옛 rest로 덮어 다시 흐르지 않게 · 알림을 끄면 지금 휴식 알림도 거둔다(끄는 세 곳 모두)
    expect(read('src/session/rest.ts')).toContain('return now?.id === owner && now.at === rest.at && now.paused === undefined')
    expect(panel).toContain("(next) => { save(REST_ALERTS_KEY, next); if (!next) cancelRestAlert() }")
    expect(read('src/session/WorkoutSettingsSheet.tsx')).toContain("(next) => { set(REST_ALERTS_KEY, next); if (!next) cancelRestAlert() }")
    expect(read('src/app/(tabs)/settings.tsx')).toContain("onValueChange={(v) => { set(REST_ALERTS_KEY, v); if (!v) cancelRestAlert() }}")
    // 아래 시트는 가림막만 서서히, 판은 제 높이만큼 아래에서 올라오고 닫을 때 제 높이만큼 내려간다(compact 공통, 사람 결정 2026-12-16)
    const sheet = read('src/ui/PageSheet.tsx')
    expect(sheet).toContain('onLayout={(e) => open(e.nativeEvent.layout.height)}')
    expect(sheet).toContain('Animated.timing(offset, { toValue: 0, duration: motion.sheet.open, easing: SHEET_IN')
    expect(sheet).toContain('Animated.timing(offset, { toValue: sheetHeight || height, duration: motion.sheet.close, easing: SHEET_OUT')
    // 동작 줄이기 값은 앱을 켤 때 읽어 둔다 — 훅 첫 값 true 때문에 막 열린 시트가 움직이지 않았다
    expect(read('src/ui/useReduceMotion.ts')).toContain('useState(() => known ?? true)')
  })
  it('직접 시작한 휴식의 시간을 누르면 "지금 휴식 길이" — 지금 휴식만 바꾸고 보고 있는 종목 설정(restOverrides)을 남기지 않는다(#162 리뷰 고칠 것 1, 사람 결정 (가))', () => {
    // 세트 휴식이면 그 종목 시트, 아니면 보고 있는 종목으로 넘기지 않는다(옛 `?? restEntry?.recordKey`)
    expect(screen).toContain('openSettings={() => { const key = restKeyOf(workout.id, activeRest); if (key) setRestKey(key); else setRestNowOpen(activeRest.at) }} />')
    // 연 휴식(at)일 때만 — 시트 안에서 휴식 타이머를 끄거나 휴식이 끝난 뒤 다음 휴식에서 저절로 열리지 않는다(재리뷰 4)
    expect(screen).toContain('{!editing && activeRest && restNowOpen === activeRest.at && <RestSettingsSheet name="지금 휴식 길이" recommended={null} override={activeRest.seconds}')
    expect(screen).toContain('apply={(seconds) => { if (seconds !== null) retimeRest(workout.id, activeRest.id, seconds) }}')
    expect(read('src/session/RestPanel.tsx')).toContain('{recommended !== null && <ListRow title="권장 휴식 시간 자동"')
    // 멈춘 휴식도 멈춘 채 남은 초와 길이를 같이 고친다(retimedLeft — core 테스트)
    expect(read('src/session/rest.ts')).toContain('if (rest.paused !== undefined) saveSetting(setting, { ...rest, paused: next, seconds: total })')
  })
  it('여유 횟수는 지금 할 세트 아래 "힘이 n회 더 남았어요 ⓘ − +" 줄(main 방식, 목표 RIR이 있는 종목만) — 줄에는 번호 원 위 작은 배지, 직접 입력 칸이 없다', () => {
    // 운동 중에는 지금 할 세트만, 끝난 기록 고치기(edit)에서는 모든 세트(main의 edit 모드와 같다)
    expect(set).toContain("const rirRow = rir && !set.warmup && (mode === 'edit' || (keyboard && !done)) && <View")
    expect(set).toContain("힘이 <Text variant=\"subhead\" strong numeric>{set.rir === undefined ? '– ' : set.rir}회</Text> 더 남았어요")
    expect(set).toContain('onPress={() => patch({ rir: Math.min(10, Math.max(0, (set.rir ?? 0) + dir)) })}')
    expect(screen).toContain("rir={line?.targetRir !== undefined && line.group !== 'core'}")
    expect(set).toContain("{set.rir !== undefined && !set.warmup && <View style={{ position: 'absolute'")
    expect(set).toContain('backgroundColor: t.colors.streak.fill')
  })
})

describe('app-scans: 기록·식단 (v2.9 DS6·DS8)', () => {
  const read = (file) => stripComments(readFileSync(new URL(file, ROOT), 'utf8'))
  // v2.9 DS6: 범례 줄을 지우고(8절 "지우는 것") 부위 이름은 날 카드의 부위 칩(점 + 이름)이 말한다
  it('기록 달력(애슬로직 #162): 칸마다 작은 칩 둘까지(부위 accent, 식단 success, 넘치면 +n), 오늘은 파란 원 숫자, 고른 날은 accent.soft 칸 — 범례 줄·점 없음', () => {
    const src = read('src/app/(tabs)/history.tsx')
    expect(src).not.toMatch(/━|•|□|CalendarMark|\['diet', '식단'\]|<Dot /)
    expect(src).toContain('const parts = dayParts(cell.sessions, routineOf)')
    expect(src).toContain("const shown = chips.length > 2 ? [chips[0], { label: `+${chips.length - 1}`, tone: 'accent' as const }] : chips")
    expect(src).toContain("...(diet ? [{ label: '식단', tone: 'success' as const }] : [])")
    expect(src).toContain("backgroundColor: isToday ? t.colors.accent.fill : 'transparent'")
    expect(src).toContain("backgroundColor: chosen ? t.colors.accent.soft : pressed ? t.colors.overlayPressed : 'transparent'")
    expect(src).toContain('minHeight: t.size.calendarCell')
    expect(src).toMatch(/<Badge key=\{part\} label=\{PART_LABEL\[part\]\} \/>/)
    // 달력 아래 한 문장은 이미 있는 월 요약 값(운동한 날 수·끝낸 세트) — 날 수라 "n일"(지휘자 결정, "n번"이 아니다)
    expect(src).toContain('월엔 ${trainedDays.length}일 운동했어요`, monthSets > 0 && `${monthSets}세트`')
  })
  it('운동 탭(애슬로직 #162 4차): 내 루틴 카드 → 루틴 직접 만들기 → 프로그램 둘러보기 → 운동 기록 [캘린더|리스트], 캘린더는 위에서 내려온다', () => {
    const src = read('src/app/(tabs)/history.tsx')
    const at = (text) => { const i = src.indexOf(text); expect(i, text).toBeGreaterThan(-1); return i }
    expect(at('<Section title="내 루틴" card={false}>')).toBeLessThan(at('title="루틴 직접 만들기"'))
    expect(at('title="루틴 직접 만들기"')).toBeLessThan(at('<Section title="운동 프로그램" card={false}>'))
    expect(at('<Section title="운동 프로그램" card={false}>')).toBeLessThan(at('<Section title="운동 기록"'))
    expect(src).toContain("<Segmented label=\"운동 기록 보기\" values={['캘린더', '리스트']} selectedIndex={view} onChange={setView} />")
    expect(src).toContain('{view === 0 ? calendar : list}')
    // 리스트는 이 달에 끝낸 운동을 최근 것부터(completedSessions 순서) — 카드마다 부위 칩 + 날짜·시각 · 세트 · 시간
    expect(src).toContain('const monthDone = done.filter((s) => isSameMonth(s.date, month))')
    expect(src).toContain("const slide = useSlideIn(-t.size.calendarCell * 6)")
    expect(src).toContain("router.push({ pathname: '/plans', params: { start: 'browse' } })")
  })
  it('식단: 합계 카드가 날짜 줄 바로 아래(끼니 목록보다 위), 메모·이날 기록 삭제가 맨 아래(B15 ②)', () => {
    const src = read('src/app/(tabs)/diet.tsx')
    const at = (text) => { const i = src.indexOf(text); expect(i, text).toBeGreaterThan(-1); return i }
    expect(at('<Section title="영양 요약">')).toBeLessThan(at('<FoodLog key={date}'))
    expect(at('<FoodLog key={date}')).toBeLessThan(at('<Collapsible title="이전 식단 기록">'))
    expect(at('<Collapsible title="이전 식단 기록">')).toBeLessThan(at('<Collapsible title="메모 및 기록 관리">'))
    expect(src).toMatch(/<Button title="이날 식단 기록 삭제" variant="destructive" onPress=\{\(\) => Alert\.alert\('식단 기록을 삭제할까요\?'/)
  })
  it('식단: 하루 목표는 합계 카드의 "목표"(없으면 "목표 정하기") small 보조 버튼 → 시트, 오늘만(B15 ①)', () => {
    const src = read('src/app/(tabs)/diet.tsx')
    expect(src).toMatch(/\{isToday && <Button size="small" variant="secondary" icon="edit" title=\{goals\.kcal \|\| goals\.proteinG \? '목표' : '목표 정하기'\}/)
    expect(src).toContain('{isToday && editingGoals && <DietGoalsSheet ')
    expect(src).toMatch(/return <PageSheet title=\{goals\.kcal \|\| goals\.proteinG \? '하루 목표 바꾸기' : '하루 목표 정하기'\}/)
    expect(src).toContain('footer={<Button size="large" title="목표 저장"')
    // 목표는 오늘만 잰다 — 지난날엔 목표 값이 비어 목표 줄이 그려지지 않는다
    expect(src).toContain("const goals: DietGoals = isToday ? readDietGoals(")
  })
  it('식단 합계 카드의 탄단지(#162 인아웃, 사람 결정 2026-12-17): 칸 셋 하나로 — 동그라미 안 % · 아래 이름 · "n g"("n / 목표 g") · 목표 칸만 막대와 남은 양, 보이스오버는 칸마다 한 라벨. 이름을 두 번 보이지 않는다', () => {
    const src = read('src/app/(tabs)/diet.tsx')
    expect(src).toContain('const macros = macroGrams ? macroShares(macroGrams) : []')
    // 옛 식단표 칸이 있는 날·모르는 칸이 있는 날은 0%를 지어내지 않고 '–'(리뷰) — 장바구니 막대도 같은 판단
    expect(src).toContain('const sharesKnown = macroGrams !== null && (nothingLogged || (carbsG !== undefined && fatG !== undefined && hasProtein))')
    expect(src).toContain("{pct === null ? '–' : `${pct}%`}")
    expect(read('src/diet/FoodLog.tsx')).toContain('const macros = totals.carbsG !== undefined && totals.fatG !== undefined ? macroShares(')
    expect(src).toContain('width: t.size.macroCircle, height: t.size.macroCircle')
    expect(src).toContain('<View key={macro} accessible accessibilityLabel={spoken}')
    expect(src).toContain('{progress && <View')
    // 이름은 칸마다 한 번 — 옛 점 + 이름 줄과 동그라미 줄이 따로 있지 않다
    expect(src.match(/\{label\}<\/Text>/g)).toHaveLength(1)
    expect(src).not.toContain('backgroundColor: t.colors.macro[macro].fill')
    expect(src).not.toContain('<ProgressBar segments=')
  })
  it('식단 끼니(인아웃 "먹었어요", #162): 2칸씩 타일 — 끼니 아이콘 원 + ＋(적은 끼니는 초록 ✓) + 이름 + 시각·kcal. 누르면 적은 끼니는 장바구니, 빈 끼니는 음식 추가 — 오늘 탭 타일("음식 추가")은 늘 음식 추가', () => {
    const src = read('src/diet/FoodLog.tsx')
    expect(src).toContain("flexBasis: '45%', minHeight: t.size.mealTile")
    expect(src).toContain("const mealSheet = (meal: DietMeal): SheetKind => mealEntries(meal).length ? { kind: 'basket', meal } : { kind: 'entry', meal }")
    expect(src).toContain('onPress={() => setSheet(mealSheet(meal))}')
    expect(src).toContain("<Icon name={logged ? 'done' : 'add'}")
    expect(src).toContain('logged ? `${meal.name} 먹은 음식 ${entries.length}개` : `${meal.name} 음식 추가`')
    expect(src).toContain('<Icon name={mealIcon(name)} size={t.type.subhead} />')
    expect(src).not.toContain('아직 안 먹었어요')
  })
  it('끼니 장바구니(#162): 총 kcal · 탄단지 막대(같은 값 글자) · 음식 줄(누르면 수정) · 세트 저장 · 아래 [음식 추가], 안에서 연 시트를 닫으면 장바구니로 돌아온다. 삭제는 수정 시트의 확인(Alert)', () => {
    const src = read('src/diet/FoodLog.tsx')
    expect(src).toContain("footer={<Button size=\"large\" icon=\"add\" title=\"음식 추가\"")
    expect(src).toContain('<ProgressBar segments={macros.map(({ macro, kcal }) => ({ value: 1, tone: { macro }, share: kcal }))}')
    expect(src).toContain("rows={entryRows(mealEntries(sheet.meal), sheet.meal, sheet.meal)}")
    expect(src).toContain("const close = () => { setSheet(sheet && 'back' in sheet && sheet.back ? { kind: 'basket', meal: sheet.back } : null); opened?.() }")
    expect(src).toContain("Alert.alert('이 음식 기록을 삭제할까요?'")
    expect(read('src/ui/ProgressBar.tsx')).toContain('flex: cell.share ?? 1')
  })
  it('식단 합계 카드(인아웃 "나의 하루", #162): 빈 날도 0 kcal·탄단지 0 g, 목표가 있으면 "n kcal 더 먹을 수 있어요"/"n kcal 넘었어요", 마스코트를 감싼 반원 게이지(목표 없으면 비진행)', () => {
    const src = read('src/app/(tabs)/diet.tsx')
    expect(src).toContain('const kcal = nothingLogged ? 0 : hasCalories ? summary.kcal : null')
    expect(src).toContain('kcal 더 먹을 수 있어요`')
    expect(src).toContain('kcal 넘었어요`')
    expect(src).toContain("<ProgressArc value={kcalGoal?.ratio ?? 0} tone={kcalGoal?.over ? 'warning' : 'accent'} label={kcalGoal ? '열량 목표' : undefined}>")
    expect(src).toContain('<Mascot size={t.size.dietGauge.mascot} />')
    expect(src).not.toContain('<EmptyState')
  })
  it('식단 최근 몸무게 한 줄(#162): 기록이 있을 때만, 글은 weightChange(오늘 몸무게 타일과 같은 말), 누르면 분석 › 몸무게', () => {
    const src = read('src/app/(tabs)/diet.tsx')
    expect(src).toContain('const weight = weightChange(bodyLog)')
    expect(src).toContain('{weight && <Section>')
    // 값 칸은 짧게(한 줄 — 실기기에서 꺾였다), 보이스오버는 '지난번보다'까지(spoken)
    expect(src).toContain("value={[`${weight.last.kg} kg`, weight.short].filter(Boolean).join(' · ')}")
    expect(src).toContain('accessibilityLabel={`최근 몸무게 ${weight.last.kg} 킬로그램${weight.spoken}`}')
    expect(src).toContain("router.navigate({ pathname: '/analysis', params: { view: 'weight', at: String(Date.now()) } })")
  })
  it('음식 고르기 시트는 공용·최근·직접 세 칸이다 — 사용자 등록 칸이 없다(B15 ③, ⓪b)', () => {
    const src = read('src/diet/FoodLog.tsx')
    expect(src).toContain("const foodMethods = ['public', 'recent', 'direct'] as const")
    expect(src).toContain("<Segmented label=\"음식 선택 방법\" values={['검색', '보관함', '직접 입력']}")
    expect(src).not.toMatch(/사용자 등록|community/i)
  })
})

// ── PLAN v2.9 DS2: 화면 말은 쉬운 말 — 5절 표의 "지금" 말이 화면 글자에 남지 않는다(골든이 잠근 src/core 판정 글은 스캔 밖) ──
describe('app-scans: 쉬운 말 (v2.9 DS2)', () => {
  const read = (file) => stripComments(readFileSync(new URL(file, ROOT), 'utf8'))
  const screens = ['src/app/', 'src/session/', 'src/routine/', 'src/records/', 'src/home/', 'src/settings/', 'src/diet/', 'src/onboarding/', 'src/ui/'].flatMap((dir) => nonTest(dir))
  const OLD = /본세트|디로드|복귀 조정|추천 근거|완료 세트|무게×횟수|분석할|주간 요약|종목 추이|끼니별|한 종목씩|'전체 종목'|운동 공백|운동 주기|점선 · 주|운동량|볼륨|e1RM|(?<!E)1RM|\}종목|남은 반복수|목표 RIR|직전|체중|업적|운동 변경|가볍게 시작/
  // ⑤c: 상수 이름 E1RM_…(화면 글자가 아님)은 빼고 본다 — prSet.ts가 pr.ts와 같은 12회 규칙을 쓴다
  it('화면 글자에 옛 말(본세트·디로드·복귀 조정·운동량·볼륨·추정 1RM·n종목·직전·체중·업적 …)이 없다 (주석·src/core·테스트 제외)', () => {
    expect(screens.flatMap((f) => stripComments(f.text).split('\n').filter((l) => OLD.test(l)).map((l) => `${f.path}: ${l.trim()}`))).toEqual([])
  })
  it('화면 글자에 RIR이 없다 — 화면 말은 여유 횟수·힘 n회 남기기', () => {
    expect(screens.filter((f) => /RIR/.test(stripComments(f.text))).map((f) => f.path)).toEqual([])
  })
  it.each([
    // v2.9 DS3: 복귀 배너(title={MODE_SCREEN_NAME.return})는 말풍선이 됐다 — 제목은 homeModel이 MODE_SCREEN_NAME.return으로 만들고(homeModel.test), 화면은 동작 버튼 둘
    ['src/app/(tabs)/index.tsx', ["'하던 운동 이어 하기' : '오늘의 운동'", 'title="다른 Day"', '<Button title="가볍게 하기" icon="lighter"', 'title={MODE_SCREEN_NAME.deload}', "'평소대로 할게요'", "'가볍게 할게요'", "'몸무게'"]],
    ['src/app/workout.tsx', ['MODE_SCREEN_NAME[workout.mode],', '세트 끝 · ${workSetCount}세트 중', '<Badge tone="accent" label={MODE_SCREEN_NAME[workout.mode]} />', "stat('끝낸 세트'", "stat('들어 올린 무게'", '휴식 타이머: ${restChip}', "'꺼짐'", 'title="기록 분석"']],
    // #162 4차: 휴식 패널은 RestPanel.tsx로 옮겼다
    ['src/session/RestPanel.tsx', ['더 쉬는 중', '그만 쉬기', '휴식 종료 알림']],
    // v2.9 DS7: 운동별 지표 Segmented를 지워 추이 선은 '최대 무게(추정)' 하나(사람 결정 2026-12-14), '가장 잘한 세트'는 그 ⓘ 안으로 옮겼다
    // #162: 보기 Segmented를 지우고 애슬로직 절(운동·식단·습관) + 카드 → 시트
    ['src/app/(tabs)/analysis.tsx', ['<GroupTitle>운동</GroupTitle>', '<GroupTitle>식단</GroupTitle>', '<GroupTitle>습관</GroupTitle>', 'title="한 주 요약"', 'title="메달"', 'title={helpTitle}', 'HELP_TOPICS.e1rm.title', '가장 잘한 세트가 ${bestSetText(latest)}', 'title="볼 루틴"', 'title="볼 운동"']],
    // #162 3차: 설정 항목 아래 설명 줄("끄면 …")은 뺐다 — 항목은 이름 한 줄
    // #162 4차: 증량·감량 제안은 마이 › 운동 설정 시트(운동 중 ⚙와 같은 WorkoutSettingsSheet)로
    ['src/app/(tabs)/settings.tsx', ["entry('운동 설정'", "'2주 이상 쉬면 가볍게 추천'", "entry('알림 설정'"]],
    ['src/session/WorkoutSettingsSheet.tsx', ["'증량·감량 제안'"]],
    ['src/diet/FoodLog.tsx', ["day.date === todayLocal() ? '오늘 먹은 것' : '먹은 것'"]],
    ['src/settings/HabitRemindersPanel.tsx', ['<Segmented label="쉰 날"']],
    // ⑤b: 캡션 "여유 횟수"가 세트 칸 아래 줄 "힘이 n회 더 남았어요"(8절 ④)로 — 증감 이름은 "여유 횟수"
    // ⑤c: "지난번 …" 줄(자세와 지난번 세트 접기)은 현재 세트 머리 "지난번 60kg × 7회"(⑤b)가 대신 말한다
    // #162: 여유 횟수 줄 "힘이 n회 더 남았어요"는 지금 할 세트 아래(main 방식)
    ['src/session/SetInputs.tsx', ['힘 ${set.rir}회 남김', '미리 채운 값', '여유 횟수 ${dir > 0 ? \'올리기\' : \'줄이기\'}', '더 남았어요', 'title="세트 완료"']],
  ])('%s에 5절 표의 새 말이 있다', (file, words) => {
    const src = read(file)
    for (const word of words) expect(src).toContain(word)
  })
})

// ── PLAN v2.9 DS9: 첫 사용·도움말 — ⓘ 시트 6개는 HelpButton/HelpSheet로, 첫 운동 팁은 파생으로, 앱 사용법 시트는 되살리지 않는다 ──
describe('app-scans: 도움말 (v2.9 DS9)', () => {
  const read = (file) => stripComments(readFileSync(new URL(file, ROOT), 'utf8'))
  it.each([
    ['src/app/workout.tsx', ["workout.mode === 'return' ? 'return' : 'lighter'"]],
    // 시안(compare-workout.png)은 "힘이 2회 더 남았어요 ⓘ" — 카드 머리 칩·목표 줄에는 ⓘ가 없다
    ['src/session/SetInputs.tsx', ['<HelpButton topic="rir" inline />']],
    ['src/app/(tabs)/index.tsx', ['<HelpButton topic="return" />', '<HelpButton topic="lighter" />']],
    ['src/routine/RoutineExerciseSheet.tsx', ['<HelpButton topic="style" />']],
    ['src/app/(tabs)/analysis.tsx', ['{...HELP_TOPICS.volume}', 'HELP_TOPICS.e1rm.lines']],
  ])('%s에 ⓘ가 붙어 있다', (file, words) => {
    const src = read(file)
    for (const word of words) expect(src).toContain(word)
  })
  it('ⓘ 시트 6개가 모두 어느 화면에서 열린다 — 쓰이지 않는 글이 없다', () => {
    const screens = ['src/app/', 'src/routine/', 'src/session/'].flatMap((dir) => listFiles(dir).map((f) => stripComments(f.text))).join('\n')
    for (const topic of ['rir', 'lighter', 'return', 'e1rm', 'volume', 'style']) expect(screens).toMatch(new RegExp(`topic="${topic}"|HELP_TOPICS\\.${topic}\\b`))
  })
  it('첫 운동 팁은 열린 운동 화면에서만(고치는 화면 제외), 같은 자리에서 한 번 그린다', () => {
    const src = read('src/app/workout.tsx')
    expect(src.match(/<FirstWorkoutTips /g)).toHaveLength(1)
    expect(src).toContain('{!editing && <FirstWorkoutTips session={workout} sessions={tables.sessions} doneLabel={workout.entries.slice(')
  })
  it('첫 운동 팁은 저장소를 쓰지 않는다(파생 + 화면 상태) — 7절 "저장 없음"', () => {
    const src = read('src/session/FirstWorkoutTips.tsx') + read('src/session/firstTips.ts')
    expect(src).not.toMatch(/saveSetting|writeSetting|AsyncStorage|useRecords|state\/store/)
  })
  it('플랜 고르기 목록과 결과에 자주 묻는 질문 셋이 있다', () => {
    expect(read('src/app/plans.tsx').match(/<PlanFaq \/>/g)).toHaveLength(2)
    const faq = read('src/onboarding/PlanFaq.tsx')
    for (const q of ['못 지킨 날이 있어도 돼요', '플랜과 루틴은 뭐가 달라요', '무게는 어떻게 정해요']) expect(faq).toContain(q)
  })
  it('플랜 목록 카드에 칩 "약 n분"이 누른 뒤와 같은 답(browseAnswers)의 플랜 값으로 붙는다 — "주 n번"(답이라 모든 카드에 같은 값)·"처음이라면 좋아요"(자료 없음)는 없다', () => {
    const plans = read('src/app/plans.tsx')
    expect(plans).toContain('plan={buildPlan(browseAnswers(template, answers), names, template.id)}')
    expect(plans).toContain("['timer', `약 ${plan.minutes}분`]")
    expect(plans).toContain('setAnswers((a) => browseAnswers(template, a))')
    expect(plans).not.toMatch(/`주 \$\{plan\.daysPerWeek\}번`/)
    expect(plans).not.toContain('처음이라면 좋아요\'')
  })
  it('#150 PF2: 플랜 결과의 시작 버튼은 아래 고정(Screen footer)이고 본문에는 없다', () => {
    const plans = read('src/app/plans.tsx')
    expect(plans).toMatch(/return <Screen footer=\{<SafeAreaView edges=\{\['bottom', 'left', 'right'\]\}[^>]*>\s+\{blocked && <Text[^>]*>[^<]*<\/Text>\}\s+<Button size="large" title="이 플랜으로 시작"/)
    expect(plans.match(/title="이 플랜으로 시작"/g)).toHaveLength(1)
  })
  it('#150 PF1·PF2: 플랜 그림은 DayBodyPair이고 색은 강조 한 색 recovery[2] — 부위 색 chartPart 없음(22.7 MM4)', () => {
    const plans = read('src/app/plans.tsx')
    expect(plans.match(/<DayBodyPair /g)).toHaveLength(1)
    const map = read('src/home/MuscleMap.tsx')
    expect(map).toContain('const colors = [t.colors.recovery[2], t.colors.recovery[2], t.colors.recovery[2]]')
    expect(plans + map).not.toContain('chartPart')
  })
  it('#150 PF3: 질문은 줄(ⓘ·화살표) → 짧은 시트(HelpSheet)다 — 펼쳐 둔 문단이 아니다', () => {
    const faq = read('src/onboarding/PlanFaq.tsx')
    expect(faq).toContain('<ListRow key={item.q} icon="info" title={item.q}')
    expect(faq).toContain('<HelpSheet title={open.q} lines={[open.a]} close={() => setOpen(null)} />')
  })
  // #145: 완료 버튼이 화면 아래 고정(workout.tsx Screen footer)으로 옮겨 이 한 줄은 다음 운동 카드 바로 아래, 스크롤 끝 안내 위
  // #162 3차 문구 덜어내기: 완료 화면 안내 줄 둘과 제목 아래 응원 문장은 뺐다(애슬로직 축하는 제목 한 줄)
  it('완료 화면에 안내 줄("다음 운동은 오늘 탭에 있어요"·"기록을 고치려면 …")과 응원 문장(subline)이 없다', () => {
    const src = read('src/session/FinishReport.tsx')
    expect(src).not.toMatch(/다음 운동은 오늘 탭에 있어요|기록을 고치려면|subline/)
  })
  it('빈 상태는 다음 행동 하나(버튼)를 권한다 — 식단은 끼니 타일 ＋(합계 카드의 "아침부터 하나…"는 겹쳐서 뺐다), 기록은 오늘 탭으로', () => {
    const diet = read('src/app/(tabs)/diet.tsx')
    expect(diet).not.toContain('부터 하나 적어 볼까요?')
    expect(read('src/diet/FoodLog.tsx')).toContain("openMeal ? { kind: 'entry', meal: openMeal } : null")
    expect(read('src/app/(tabs)/history.tsx')).toContain("router.navigate('/')")
  })
  it('운동 방식 힌트 셋이 ⓘ 문장과 같은 말이다 — 코어 힌트는 "몸통 운동"', () => {
    expect(read('src/session/exerciseStyle.ts')).toContain("hint: '몸통 운동'")
  })
  it('앱 사용법 시트를 되살리지 않는다 — ⓪b A5', () => {
    const screens = ['src/app/', 'src/onboarding/', 'src/settings/', 'src/session/', 'src/help/'].flatMap((dir) => listFiles(dir).map((f) => stripComments(f.text))).join('\n')
    expect(screens).not.toMatch(/앱 사용법|HowToUse|UsageSheet/)
  })
})

// ── PLAN v2.9 DS4 ③(PR ⑤c): 카드 머리·목표 줄·안내 줄·⋯ 종목 시트·기록 상세 "다음 운동 참고" + ⑤b 시안 차이 ──
describe('app-scans: 운동 중 ③ (v2.9 DS4 ⑤c)', () => {
  const read = (file) => stripComments(readFileSync(new URL(file, ROOT), 'utf8'))
  const screen = read('src/app/workout.tsx')
  const card = screen.slice(screen.indexOf('function renderEntry('), screen.indexOf('const sessionDetails'))
  it('머리(애슬로직 크기): 이름 title2 + ⋯(이름 바로 옆) → 그림 칸 223(bgCard, 부위 그림 160) → 조작 칩 셋 48 줄 나눠 채움 [기록 분석][메모][더보기] — 휴식·대체·워밍업·건너뛰기·칩·안내는 더보기 안(#162 4차)', () => {
    // 기록 분석(애슬로직)은 이 종목 지난 기록 시트 — ⋯ 종목 시트에 있던 '지난 기록'을 옮겼다
    expect(card).toContain('<Button variant="secondary" icon="chart" title="기록 분석" accessibilityLabel={`${name} 기록 분석`} onPress={() => setHistoryKey(key)} />')
    expect(card).toContain('<PageSheet title={`${name} 기록`} close={() => setHistoryKey(null)}>')
    expect(card).toContain("<View accessible={false} style={{ height: t.size.exerciseFigure.height, borderRadius: t.radius.card, backgroundColor: t.colors.bgCard")
    expect(card).toContain('{part ? <PartIcon part={part} size={t.size.exerciseFigure.icon} /> : <Icon name="routine"')
    expect(card).toContain("<Text variant={editing ? 'title2' : 'largeTitle'} strong accessibilityRole=\"header\" style={{ flexShrink: 1, minWidth: 0 }}>{name}</Text>")
    expect(card).toContain("<View style={{ flex: 1 }}><Button variant=\"secondary\" title={more ? '접기' : '더보기'} icon={more ? 'up' : 'down'}")
    expect(card).toContain('const moreView = more && !viewing && <View')
    expect(card).toMatch(/<Button variant="secondary" icon="edit" title="메모" accessibilityLabel=\{`\$\{name\} 종목 메모와 설정`\} onPress=\{\(\) => setSheetKey\(key\)\} \/>/)
    expect(card).toContain('{replacements.length > 0 && <View style={{ flex: 1 }}><Button variant="secondary" icon="swap" title="대체" accessibilityLabel="대체 운동 선택" onPress={() => setSwapKey(key)} /></View>}')
    expect(card).toContain('<IconButton title={`${name} 종목 메모와 설정`} icon="more" onPress={() => setSheetKey(key)} />')
  })
  it('더보기 칩 순서: 방식(섞였을 때) → "○○ 대체" → "추가 종목" → 오늘 통증(danger "통증 있음") — 부위 칩은 없다(그림이 말한다, #162 4차)', () => {
    expect(card).not.toContain('<Badge key="part"')
    expect(card).toMatch(/mixedStyles && line && <Badge key="style"[\s\S]*<Badge key="sub" label=\{`\$\{origin\.shortName\} 대체`\} \/>[\s\S]*<Badge key="extra" label="추가 종목" \/>[\s\S]*hasPain\(entry\) && <Badge key="pain" tone="danger" label="통증 있음" \/>/)
  })
  it('이번 메모는 더보기 안 안내 한 줄(연필 아이콘) — 카드에 메모 입력칸이 없다(#162 4차)', () => {
    expect(card).toContain('const memo = entry.sensoryNote || null')
    expect(card).toContain('{memo && <InfoLine icon="edit">{memo}</InfoLine>}')
    expect(card).not.toMatch(/label="종목 메모"|LabeledField/)
  })
  it('목표 줄: 반복 아이콘 + "목표 a~b회 · 힘 n회 남기기" 한 줄 — 배지 줄이 아니라 숫자만 굵은 글(쉬기는 휴식 칩으로, #162 4차)', () => {
    expect(card).toContain("const goal = line && [line.openReps ? '횟수 자유' : `목표 ${line.repMin}~${line.repMax}회`, line.targetRir && targetRirText(line.targetRir)].filter(Boolean)")
    expect(card).toContain("{goal && <InfoLine icon=\"repeat\" label={goal.join(', ')}><GoalText text={goal.join(' · ')} /></InfoLine>}")
    expect(card).not.toMatch(/<Badge label=\{line\.openReps|label=\{`휴식 \$\{mmss/)
  })
  it('안내 줄(③-1, B7) 순서: 통증 다음 날(warning ⚠︎) → 증량·감량 제안 → 복귀 여유 횟수 → 주차 처방 근거', () => {
    expect(card).toMatch(/!editing && pain && <InfoLine key="pain" icon="warning" tone="warning"[\s\S]*verdict && <VerdictLine key="verdict"[\s\S]*returnRir && <Text key="return"[\s\S]*!editing && entry\.weekShift && <Text key="week"/)
    expect(card).not.toMatch(/tone="error"/)
    // 조건: 기록 편집이 아니고 주차 처방 근거가 없고(설정이 꺼지면 lastVerdict가 없다) 보통 세션일 때 — 가볍게 하는 날·오랜만이라 가볍게는 칸과 어긋나 숨긴다(지휘자 결정 ⑤c-1)
    expect(card).toContain("const shown = !editing && !entry.weekShift && workout.mode === 'normal' ? prefill?.lastVerdict : undefined")
    // 통증 다음 날 경고가 보일 때 보류 이유가 통증인 제안 줄("○ 통증 있음")은 같은 말이라 숨긴다(실기기 build98)
    expect(card).toContain("const verdict = !editing && pain && shown?.kind === 'hold' && shown.reason.kind === 'pain' ? undefined : shown")
  })
  it('증량·감량 제안 줄(20절 H2 A): 증량 success.soft 칸, 감량 bgSurface 칸, 보류 면 없이 textSecondary — 글은 verdictText 그대로, 자르지 않고, 보이스오버 앞말', () => {
    const line = read('src/session/VerdictLine.tsx')
    expect(line).toContain("backgroundColor: verdict.kind === 'up' ? t.colors.success.soft : t.colors.bgSurface")
    expect(line).toContain("const text = verdictText(verdict, inverse)")
    expect(line).toContain("{ up: '증량 제안', down: '감량 제안', hold: '참고' }")
    expect(line).toContain('accessibilityLabel={`${VERDICT_PREFIX[verdict.kind]}, ${text}`}')
    expect(line).not.toContain('numberOfLines')
    // 받아들이기 버튼이 없다(앱은 제안만)
    expect(line).not.toMatch(/<Button|onPress/)
  })
  it('카드 안 접기 넷(자세와 지난번 세트·컨디션·지난 기록·기구 설정)이 없다 — ⋯ 종목 시트로 옮겼다', () => {
    expect(card).not.toMatch(/<Collapsible title="(자세와|지난 기록)|<Collapsible title=\{`(컨디션|기구 설정)/)
    expect(card).toContain('const sheet = sheetKey === key && <ExerciseSheet')
  })
  it('⋯ 종목 시트: 메모 시트 + 더보기 칩(애슬로직, #162 사람 결정 2026-12-17) — 메모 → 칩 줄 [통증][기구 설정][자세 팁] → 펼친 칸, 자극 점수·자세 흔들림 칸이 없다 — 지난 기록은 기록 분석 시트로(#162 4차)', () => {
    const sheet = read('src/session/ExerciseSheet.tsx')
    expect(sheet).not.toContain('<Section title="지난 기록">')
    expect(sheet).toMatch(/<Section title="메모">[\s\S]*<ChipRow>[\s\S]*<ChoiceChip label=\{hasPain\(entry\) \? '통증 있음' : '통증'\} selected=\{more === 'pain'\} onPress=\{\(\) => flip\('pain'\)\}[\s\S]*<ChoiceChip label="기구 설정"[\s\S]*\{more === 'gear' && <Section title=\{gear\.title\}>[\s\S]*\{more === 'tip' && <Section title=\{tipTitle\}>/)
    expect(sheet).toContain('maxLength={200}')
    expect(sheet).toContain('이 운동에서 {entry.performedOrder}번째로 했어요')
    expect(sheet).not.toMatch(/자극 점수|stimulus|흔들림/)
  })
  it('새 기록 칩은 더보기 안(#162 정보 줄이기) — 세트 줄 아래 끼우지 않는다', () => {
    expect(card).not.toMatch(/prSetIndex|below=/)
    expect(card).toContain('{prChip}')
  })
  it('세트 줄 숫자는 title3 굵은 고정폭(끝낸 줄은 accent.text), kg·회는 칸 옆 footnote textSecondary(#162 애슬로직)', () => {
    const set = read('src/session/SetInputs.tsx')
    expect(set).toContain("fontSize: t.type.title3, fontFamily: faceFor(t.weight.bold, bold), fontVariant: ['tabular-nums'], color }} />")
    expect(set).toContain('<Text variant="title3" numeric style={{ color }}>{value}</Text>')
    expect(set).toContain("<Text variant=\"footnote\" tone=\"secondary\">{weight ? 'kg' : '회'}</Text>")
  })
  it('세트 줄 아래 [− 마지막 세트 삭제][+ 세트 추가] 둘(small secondary 반반), 워밍업·건너뛰기는 머리 칩 줄(#162 애슬로직)', () => {
    expect(card).toContain('icon="remove" title="마지막 세트 삭제" disabled={entry.sets.length <= 1} onPress={() => removeAt(entry.sets.length - 1)}')
    expect(card).toContain('icon="add" title="세트 추가" onPress={() => save((s) => applyAddSet(s, key))}')
    expect(card).toContain('title="워밍업" accessibilityLabel="워밍업 추가"')
    expect(card).toContain("title={entry.skipped ? '건너뛰기 해제' : '건너뛰기'} disabled={entry.sets.some((s) => s.done)}")
    expect(card).not.toMatch(/ButtonRow/)
  })
  it('기록 상세 "다음 운동 참고"(B12): 줄마다 안내 줄과 같은 표시(↑·↓·○)를 앞에, 글은 같은 verdictText', () => {
    const summary = read('src/session/WorkoutSummary.tsx')
    expect(summary).toContain('leading={<VerdictMark kind={verdict.kind} spoken />}')
    expect(summary).toContain('description={verdictText(verdict, inverse(key))}')
  })
})

// PLAN v2.9 22.7 MM4: 부위 색(chartPart)은 부위끼리 견주는 그림(분석 › 부위 균형, 메달 리본)과 완료 꽃가루에만
describe('app-scans: 부위 색 자리 (#141 MM4)', () => {
  const using = (dir) => nonTest(dir).filter((f) => f.text.includes('chartPart')).map((f) => f.path).sort()
  it('src/app에서 chartPart가 나오는 파일은 analysis.tsx 하나, src/ui에서는 tokens.ts·tones.ts·Confetti.tsx와 테스트뿐이다(PartIcon·Badge에 없다)', () => {
    expect(using('src/app/')).toEqual(['src/app/(tabs)/analysis.tsx'])
    expect(using('src/ui/')).toEqual(['src/ui/Confetti.tsx', 'src/ui/tokens.ts', 'src/ui/tones.ts'])
  })
  it('Badge에 dot이 없다(부위 칩은 글자만)', () => {
    expect(readFileSync(new URL('src/ui/Badge.tsx', ROOT), 'utf8')).not.toMatch(/\bdot\b/)
  })
})

// PLAN v2.9 23.1 LS1: 가볍게 하는 날 시트는 내용 높이 시트이고 숫자는 세션을 만들 때와 같은 계산에서 온다(R7·R9)
describe('app-scans: 가볍게 시트 (#149 LS1)', () => {
  const src = stripComments(readFileSync(new URL('src/app/(tabs)/index.tsx', ROOT), 'utf8'))
  const sheet = src.slice(src.indexOf("sheet === 'deload'"), src.indexOf("sheet === 'why'"))
  it('가볍게 시트는 PageSheet compact다', () => {
    expect(sheet).toContain('<PageSheet compact title={MODE_SCREEN_NAME.deload}')
  })
  it('숫자는 dayPlanSummary(카드 Day, DELOAD_SET_PCT)에서 온다 — 평소 세트는 0%로 같은 계산', () => {
    expect(src).toMatch(/const lighter = heroDay && dayPlanSummary\(heroDay, DELOAD_SET_PCT\)/)
    expect(src).toMatch(/const usual = heroDay && dayPlanSummary\(heroDay, 0\)/)
    expect(sheet).toContain('{lighter.sets}세트 · 약 {lighter.minutes}분')
  })
  it('시트에서 Day를 고르지 않는다 — Section·Panel·WorkoutDayPicker 없이 카드 Day 이름만', () => {
    expect(sheet).not.toMatch(/<Section|<Panel|WorkoutDayPicker/)
    expect(sheet).toContain('{model.card.dayName}')
  })
  it('compact 시트 본문은 최대 높이 안의 ScrollView라 글자 최대에서도 footer 버튼이 밀리지 않는다(23.6)', () => {
    const page = stripComments(readFileSync(new URL('src/ui/PageSheet.tsx', ROOT), 'utf8'))
    expect(page).toMatch(/<ScrollView keyboardShouldPersistTaps="handled" style=\{\{ maxHeight: keyboard \? \(height - keyboard\) \* 0\.5 : height \* 0\.6, flexGrow: 0 \}\}[^>]*>\{children\}<\/ScrollView>\s*\{foot/)
  })
})

// PLAN v2.9 23.3 RF1~RF3: 글꼴은 나눔스퀘어라운드 하나(R·B·EB). 라이선스 전문을 같이 넣는다
describe('app-scans: 둥근 글꼴 (#152 RF)', () => {
  const FACES = ['NanumSquareRoundOTFR', 'NanumSquareRoundOTFB', 'NanumSquareRoundOTFEB']
  it('assets/fonts에 OTF 셋(R·B·EB, Light 없음)과 LICENSE-NanumFont.txt가 있다', () => {
    const files = readdirSync(new URL('assets/fonts/', ROOT)).sort()
    expect(files).toEqual(['LICENSE-NanumFont.txt', ...FACES.map((face) => `${face}.otf`)].sort())
  })
  it('app.config.ts에 expo-font 플러그인과 세 파일(양쪽 공통 fonts — 파일 이름 = PostScript 이름)', () => {
    const config = stripComments(readFileSync(new URL('app.config.ts', ROOT), 'utf8'))
    expect(config).toContain(`['expo-font', { fonts: [${FACES.map((face) => `'./assets/fonts/${face}.otf'`).join(', ')}] }]`)
  })
  it('font.face의 네 굵기(400·600·700·800)가 모두 있고 값마다 assets/fonts/<값>.otf가 app.config.ts에 있다', async () => {
    const { font } = await import('../src/ui/tokens.ts')
    expect(Object.keys(font.face).sort()).toEqual(['400', '600', '700', '800'])
    const config = readFileSync(new URL('app.config.ts', ROOT), 'utf8')
    for (const face of Object.values(font.face)) expect(config).toContain(`'./assets/fonts/${face}.otf'`)
  })
  const sources = listFiles('src/').filter((f) => !/\.test\./.test(f.path)).map((f) => ({ ...f, text: stripComments(f.text) }))
  it('src에 ui-rounded·font.rounded·rounded 속성이 없다', () => {
    expect(sources.filter((f) => /ui-rounded|font\.rounded/.test(f.text)).map((f) => f.path)).toEqual([])
    expect(sources.filter((f) => f.path.endsWith('.tsx') && /(^|\s)rounded(\s|>|=|\?|:)/m.test(f.text)).map((f) => f.path)).toEqual([])
  })
  it('src에서 fontFamily는 tones(withFace)·Text·TextField·Fields·세트 칸·탭 바·Segmented·뿌리 Stack에만, 값은 faceFor(굵기, 볼드체 텍스트)', () => {
    const allowed = ['src/ui/tones.ts', 'src/ui/Text.tsx', 'src/ui/TextField.tsx', 'src/ui/Fields.tsx', 'src/session/SetInputs.tsx', 'src/app/(tabs)/_layout.tsx', 'src/app/_layout.tsx']
    const users = sources.filter((f) => /fontFamily/.test(f.text))
    expect(users.map((f) => f.path).filter((path) => !allowed.includes(path))).toEqual([])
    // 모든 fontFamily가 faceFor(앱 굵기, 볼드체 텍스트)·그 결과(label)·withFace 안의 것 중 하나다
    const ok = /fontFamily: (faceFor\(t\.weight\.(normal|semibold|bold), bold\)|label\b|string\b|faceFor\(fontWeight \?\? base, bold\))/g
    for (const f of users) expect(f.text.match(ok)?.length, f.path).toBe(f.text.match(/fontFamily/g)?.length)
  })
  it('Text는 굵기를 withFace로 글꼴 한 벌로 바꾸고 fontWeight를 직접 넣지 않는다(가짜 굵게 없음)', () => {
    const text = stripComments(readFileSync(new URL('src/ui/Text.tsx', ROOT), 'utf8'))
    expect(text).toContain('withFace(StyleSheet.flatten(style), theme.weight[look.weight], bold)')
    expect(text).toContain('const bold = useBoldText()')
    expect(text).not.toMatch(/fontWeight/)
    const tones = stripComments(readFileSync(new URL('src/ui/tones.ts', ROOT), 'utf8'))
    expect(tones).toContain("const { fontWeight, ...rest } = style ?? ({} as S)")
  })
  it('입력 칸: TextField는 R(400)이고 볼드체 텍스트를 따른다, 세트 칸 숫자는 Text title3(글꼴은 Text가 고른다) — fontWeight·fontFamily 직접 지정 없음', () => {
    expect(stripComments(readFileSync(new URL('src/ui/TextField.tsx', ROOT), 'utf8'))).toContain("fontSize: t.type.body, fontFamily: faceFor(t.weight.normal, bold)")
    const fields = stripComments(readFileSync(new URL('src/ui/Fields.tsx', ROOT), 'utf8'))
    expect(fields).not.toMatch(/fontWeight|fontFamily/)
    expect(stripComments(readFileSync(new URL('src/session/SetInputs.tsx', ROOT), 'utf8'))).toContain('<Text variant="title3" numeric')
  })
  it('탭 바 라벨은 고른 탭·안 고른 탭 모두 B(600)·iOS 기본 10pt(크기를 안 주면 RN이 14로 그린다), 색은 그대로', () => {
    const tabs = stripComments(readFileSync(new URL('src/app/(tabs)/_layout.tsx', ROOT), 'utf8'))
    expect(tabs).toContain('const label = faceFor(weight.semibold, useBoldText())')
    expect(tabs).toContain("labelStyle={{ default: { color: colors.textSecondary, fontFamily: label, fontSize: size.tabLabel }, selected: { color: colors.textAccent, fontFamily: label, fontSize: size.tabLabel } }}")
  })
  it("'운동 중' 막대가 떠 있을 때만 탭 화면 맨 아래를 그만큼 더 띄운다(마지막 카드가 막대에 가리지 않게, #162 5차)", () => {
    const tabs = stripComments(readFileSync(new URL('src/app/(tabs)/_layout.tsx', ROOT), 'utf8'))
    expect(tabs).toContain('<BottomInsetContext.Provider value={open ? size.accessoryInset : 0}>')
    expect(tabs).toContain('{open && <NativeTabs.BottomAccessory>')
    const screen = stripComments(readFileSync(new URL('src/ui/Screen.tsx', ROOT), 'utf8'))
    expect(screen).toContain('paddingBottom: t.space[8] + bottomInset')
  })
  it('Segmented는 알약 칩 줄(고른 칩 = accent.fill 채움, 글자 굵기는 늘 같음) — iOS 분할 버튼(라이브러리)을 쓰지 않고, 칩마다 선택 상태를 알린다(#162 사람 결정 2026-12-17)', () => {
    const seg = stripComments(readFileSync(new URL('src/ui/Segmented.tsx', ROOT), 'utf8'))
    expect(seg).not.toMatch(/segmented-control/)
    expect(readFileSync(new URL('package.json', ROOT), 'utf8')).not.toMatch(/segmented-control/)
    expect(seg).toContain('accessibilityRole="radio" accessibilityLabel={value} accessibilityState={{ checked: on }}')
    // 넷 이상은 글자 폭 칩이 흐른다(같은 폭이면 잘림, 리뷰)
    expect(seg).toContain('const even = values.length <= 3')
    expect(seg).toContain('backgroundColor: on ? t.colors.accent.fill : pressed ? t.colors.overlayPressed : t.colors.fillNeutral')
    expect(seg).toContain('<Text variant="subhead" strong numberOfLines={1}')
  })
  it('휴식 위젯: 글자(Text)는 .custom("NanumSquareRoundOTF…)만 쓰고 시스템 글 모양 굵기(.weight·.headline·.caption)가 남지 않는다, 아이콘 .font는 그대로', () => {
    const swift = readFileSync(new URL('native/rest-widget/WorkoutRestWidget.swift', ROOT), 'utf8')
    const fonts = [...swift.matchAll(/\.font\((\.custom\([^)]*\)|[^)]*)\)/g)].map((m) => m[1])
    const named = fonts.filter((f) => f.startsWith('.custom("'))
    expect(named.length).toBe(7)
    for (const f of named) expect(f).toMatch(/^\.custom\("NanumSquareRoundOTFB", size: \d+, relativeTo: \.\w+\)$/)
    // R 자리는 볼드체 텍스트면 B(legibilityWeight — 지휘자 결정)
    expect(fonts).toContain('.custom(legibility == .bold ? "NanumSquareRoundOTFB" : "NanumSquareRoundOTFR", size: size, relativeTo: style)')
    expect(swift).toContain('@Environment(\\.legibilityWeight) private var legibility')
    expect(swift).toContain('.modifier(RegularFace(size: 12, style: .caption))')
    expect(fonts.filter((f) => !f.startsWith('.custom('))).toEqual(['.title2', '.title3'])
    expect(swift).not.toMatch(/\.(caption2?|headline|title[23])\.weight|\.font\(\.(caption2?|headline)\)/)
  })
  it('위젯 플러그인이 R·B 두 파일을 확장에 복사해 리소스 단계에 넣고, 위젯 Info.plist UIAppFonts가 같은 두 파일', () => {
    const plugin = readFileSync(new URL('plugins/with-rest-widget.cjs', ROOT), 'utf8')
    expect(plugin).toContain("const fonts = ['NanumSquareRoundOTFR.otf', 'NanumSquareRoundOTFB.otf']")
    expect(plugin).toContain("for (const file of fonts) fs.copyFileSync(path.join(root, 'assets/fonts', file), path.join(directory, file))")
    expect(plugin).toContain("project.addBuildPhase(fonts.map((file) => name + '/' + file), 'PBXResourcesBuildPhase', 'Resources', uuid)")
    const plist = readFileSync(new URL('native/rest-widget/WorkoutRest-Info.plist', ROOT), 'utf8')
    expect(plist).toMatch(/<key>UIAppFonts<\/key>\s*<array>\s*<string>NanumSquareRoundOTFR\.otf<\/string>\s*<string>NanumSquareRoundOTFB\.otf<\/string>\s*<\/array>/)
  })
  it('마이(애슬로직 #162 4차): 머리 카드(내 레벨 — 분석 › 메달에서 옮김) → 운동 [운동 설정·원판 설정] → 앱 설정 [알림 설정·축하 연출], 줄 앞은 둥근 네모 아이콘', () => {
    const settings = stripComments(readFileSync(new URL('src/app/(tabs)/settings.tsx', ROOT), 'utf8'))
    const at = (text) => { const i = settings.indexOf(text); expect(i, text).toBeGreaterThan(-1); return i }
    expect(at('<MyLevel count={count} />')).toBeLessThan(at('<Section title="운동">'))
    // 루틴 관리 줄은 뺐다 — 루틴은 운동 탭(사람 결정 2026-12-16)
    expect(settings).not.toContain("entry('루틴 관리'")
    expect(at('<Section title="운동">')).toBeLessThan(at("entry('운동 설정'"))
    expect(at("entry('원판 설정'")).toBeLessThan(at('<Section title="앱 설정">'))
    // 둥근 네모 아이콘 칸은 ListRow icon이 그린다(#162 공용 부품 — 모든 줄이 같은 칸)
    expect(settings).toContain('<ListRow title={label} icon={icon}')
    expect(readFileSync(new URL('src/settings/HealthPanel.tsx', ROOT), 'utf8')).toContain('icon="health"')
    expect(readFileSync(new URL('src/ui/ListRow.tsx', ROOT), 'utf8')).toContain("borderRadius: t.radius.tile, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.bgRow")
    // 운동 설정은 운동 중 ⚙와 같은 시트, 알림 설정 안에 운동 휴식 종료 알림(애슬로직 알림 설정 첫 줄)
    expect(settings).toContain("{sheet === 'workout' && <WorkoutSettingsSheet close={close}")
    expect(settings).toMatch(/<PageSheet compact title="알림 설정" close=\{close\}>[\s\S]*운동 휴식 종료 알림[\s\S]*<HabitRemindersPanel \/>/)
  })
  it('설정 맨 아래 "앱 정보" › 이용약관·개인정보 처리방침·운영자 정보·글꼴 라이선스(마지막) — 전문은 전체 높이 시트', () => {
    const settings = stripComments(readFileSync(new URL('src/app/(tabs)/settings.tsx', ROOT), 'utf8'))
    expect(settings).toMatch(/<AccountDeletion \/>\s*<Section title="앱 정보">\s*\{entry\('서비스 이용약관', 'info', \(\) => setSheet\('terms'\)\)\}\s*\{entry\('개인정보 처리방침', 'lock', \(\) => setSheet\('privacy'\)\)\}\s*\{entry\('운영자 정보', 'info', \(\) => setSheet\('operator'\)\)\}\s*\{entry\('글꼴 라이선스', 'info', \(\) => setSheet\('license'\)\)\}\s*<\/Section>/)
    expect(settings).toContain("{sheet === 'license' && <PageSheet title=\"글꼴 라이선스\" close={close}><Text variant=\"footnote\" selectable>{FONT_LICENSE}</Text></PageSheet>}")
    expect(settings).toContain("{sheet === 'privacy' && <PageSheet title=\"개인정보 처리방침\" close={close}><Text variant=\"footnote\" selectable>{PRIVACY}</Text></PageSheet>}")
  })
  it('뿌리 Stack 머리 제목은 B(600) — 머리를 켠 화면(루틴·플랜 찾기·운동 완료 등, 지휘자 결정)', () => {
    const root = stripComments(readFileSync(new URL('src/app/_layout.tsx', ROOT), 'utf8'))
    expect(root).toContain("headerTitleStyle: { fontFamily: faceFor(t.weight.semibold, bold) }")
    expect(root).toContain('const bold = useBoldText()')
    const screens = listFiles('src/app/').filter((f) => /headerTitleStyle|headerLargeTitle/.test(stripComments(f.text)) && f.path !== 'src/app/_layout.tsx')
    expect(screens.map((f) => f.path)).toEqual([])
  })
})

// ── PLAN v2.9 24.2 HV1(#156): 끝난 기록은 보기가 기본, 머리줄 "편집"을 누르면 같은 카드에서 칸이 열린다 ──
describe('app-scans: 지난 기록 보기·편집 HV1 (#156)', () => {
  const read = (file) => stripComments(readFileSync(new URL(file, ROOT), 'utf8'))
  const screen = read('src/app/workout.tsx')
  const set = read('src/session/SetInputs.tsx')
  const card = screen.slice(screen.indexOf('function renderEntry('), screen.indexOf('const sessionDetails'))
  const body = screen.slice(screen.indexOf('const sessionDetails'))
  it('편집 상태는 화면 상태 하나(저장 안 함) — 보기 = 끝난 기록이고 편집이 아닐 때', () => {
    expect(screen).toContain('const [edit, setEdit] = useState(false)')
    expect(screen).toContain('const viewing = editing && !edit')
    expect(screen.match(/setEdit\(true\)/g)).toHaveLength(2) // 편집(iOS·안드로이드) 둘 — 다른 곳에서 켜지 않는다
    expect(screen.match(/setEdit\(/g)).toHaveLength(3) // + 편집 완료(stopEdit) 하나
    // 편집 완료는 열어 둔 Day 바꾸기 시트도 닫는다(리뷰 지적 — 다음 편집에서 시트가 저절로 열리던 것)
    expect(screen).toContain('const stopEdit = () => { setEdit(false); setRemap(false) }')
  })
  it('끝난 기록 보기는 SetInputs mode \'view\' — 보기에서는 밀어 지우기도 없다', () => {
    // 끝난 기록 고치기는 edit(모양은 row와 같고 모든 세트에 RIR 줄 — #162 마무리 리뷰: 편집에서 RIR을 못 고치던 것)
    expect(screen).toContain("mode={viewing ? 'view' : editing ? 'edit' : 'row'}")
    expect(screen).toContain('remove={viewing || entry.sets.length <= 1 ? undefined : () => removeAt(i)}')
  })
  it('보기 세트 줄: 끝낸 세트는 누를 수 없는 ✓(Icon done, accent), 안 한 세트는 흐린 값, 보이스오버는 줄 하나("…, 끝냄"·"…, 안 함")', () => {
    expect(set).toContain("mode: 'row' | 'edit' | 'view'")
    expect(set).toContain('{done && <Icon name="done" color={t.colors.accent.text} />}')
    expect(set).toContain('const dim = faint(field) || (view && !done)')
    expect(set).toContain("done ? '끝냄' : '안 함'].filter(Boolean).join(', ') : undefined")
    expect(set).toContain('<View accessible={view} accessibilityLabel={spoken}')
    expect(set).toContain('{view ? <View style={{ flex: 1, minHeight: t.size.setField.height')
  })
  it('머리줄: 운동 중 = 보기 전환·휴식·마치기 그대로, 끝난 기록 보기 = 공유·편집, 편집 = 편집 완료(주 캡슐)', () => {
    expect(screen).toMatch(/headerRight: !editing \? \(\) => <View[\s\S]*?<Button title="마치기"[\s\S]*?<\/View> : viewing \? \(\) => <View[\s\S]*?<IconButton title="이 운동 공유" icon="share"[\s\S]*?<Button title="편집" size="small" variant="secondary" onPress=\{\(\) => setEdit\(true\)\} \/>[\s\S]*?: \(\) => <Button title="편집 완료" size="small" onPress=\{stopEdit\} \/>,/)
    expect(screen).toMatch(/unstable_headerRightItems: !editing \? \(\) => \[[\s\S]*?label: '마치기'[\s\S]*?\] : viewing \? \(\) => \[\{ type: 'button' as const, label: '이 운동 공유'[\s\S]*?\{ type: 'button' as const, label: '편집', onPress: \(\) => setEdit\(true\) \}\]\n\s+: \(\) => \[\{ type: 'button' as const, label: '편집 완료', variant: 'prominent' as const, tintColor: t\.colors\.accent\.fill, onPress: stopEdit \}\],/)
    // 공유 시트는 보기에서만 연다
    expect(screen).toContain('{viewing && sharing && <PageSheet title="기록 공유"')
  })
  it('종목 카드는 운동 중·끝난 기록 모두 접지 않는다 — 하나씩 보기 카드 머리(근력·유산소 둘 다), 접기는 ⋯ 시트의 지난 기록뿐', () => {
    expect(screen.match(/<Collapsible /g)).toHaveLength(1)
    expect(screen).not.toMatch(/const focused = /)
  })
  it('조작 칩 줄·목표 줄·세트 추가 줄은 viewing이 아닐 때만', () => {
    expect(card).toContain('const tools = !viewing && <View')
    expect(card).toContain('const moreView = more && !viewing && <View')
    expect(card).toContain("{!viewing && <View style={{ flexDirection: 'row', gap: t.space[2] }}>")
  })
  it('건너뛴 근력 종목은 끝난 기록에서만 "건너뜀" 칩(지휘자 결정 — 유산소 카드와 같은 칩)', () => {
    expect(card).toContain('editing && entry.skipped && <Badge key="skipped" label="건너뜀" />')
  })
  it('끝난 기록 분기에 router.back() 완료 버튼이 없다(운동 완료 화면 footer의 완료는 남는다)', () => {
    expect(body).not.toMatch(/title="완료"/)
    expect(screen.match(/<Button size="large" title="완료" onPress=\{\(\) => router\.back\(\)\} \/>/g)).toHaveLength(1)
  })
  it('끝난 기록 순서: 종목 카드 → 부위별 세트·다음 운동 참고(WorkoutSummary) → 운동 메모 → 기록의 Day 바꾸기 → 삭제', () => {
    const at = (needle) => { const i = body.indexOf(needle); expect(i, needle).toBeGreaterThan(-1); return i }
    const order = [at('workout.entries.map(renderEntry)'), at('<WorkoutSummary '), at('<CardioFields cardio={workout.cardio}'), at('기록의 Day'), at('title="이 운동 기록 삭제"')]
    expect([...order].sort((a, b) => a - b)).toEqual(order)
  })
})

// ── PLAN v2.9 24.2 HV2(#156): 유산소 ✓(가)·운동 메모·기록의 Day 바꾸기(D1)·삭제 — 문구는 24.8 원문 ──
describe('app-scans: 지난 기록 보기·편집 HV2 (#156)', () => {
  const read = (file) => stripComments(readFileSync(new URL(file, ROOT), 'utf8'))
  const screen = read('src/app/workout.tsx')
  const cardio = screen.slice(screen.indexOf('function renderCardio('), screen.indexOf('function renderEntry('))
  const body = screen.slice(screen.indexOf('const sessionDetails'))
  it('유산소 큰 "완료 / 완료 취소"·"건너뛰기"는 운동 중(!editing)에만', () => {
    expect(cardio).toContain("{!editing && <Button size=\"large\" title={cardio.done ? '완료 취소' : '완료'}")
    expect(cardio).toContain("{!editing && !cardio.done && <View style={{ flexDirection: 'row' }}>")
  })
  it('유산소 편집 체크박스 이름 \'유산소 했음\' — 세트 줄 ✓와 같은 체크박스 + ProgressRing, 아래 "했어요", 편집에서만', () => {
    expect(cardio).toMatch(/\{editing && !viewing && !entry\.skipped && <View[\s\S]*?<Pressable accessibilityRole="checkbox" accessibilityLabel="유산소 했음" accessibilityState=\{\{ checked: cardio\.done \}\} onPress=\{\(\) => patch\(\{ done: !cardio\.done \}\)\}\n\s+hitSlop=\{\(MIN_TOUCH - t\.size\.doneMark\.size\) \/ 2\}[\s\S]*?<ProgressRing value=\{0\} done=\{cardio\.done\} \/>[\s\S]*?<Text variant="caption" tone="secondary">했어요<\/Text>/)
  })
  it('유산소 보기: 칸 없이 "{분}분 · {km}km"(거리 없으면 분만) 한 줄 + 강도 한 줄, 지난 기록 접기 없음', () => {
    expect(cardio).toContain('const body = viewing ? !entry.skipped && <Panel')
    expect(cardio).toContain("<Text variant=\"title3\" strong={cardio.done} numeric tone={cardio.done ? 'primary' : 'secondary'}>{cardio.minutes}</Text><Text variant=\"footnote\" tone=\"secondary\"> 분</Text>")
    expect(cardio).toContain("<Text variant=\"title3\" strong={cardio.done} numeric tone={cardio.done ? 'primary' : 'secondary'}>{cardio.distanceKm}</Text>")
    // 안 한 유산소(끝내지도 건너뛰지도 않음)는 한 것처럼 보이지 않는다 — 흐린 숫자 + 보이스오버 "안 함"(리뷰 지적)
    expect(cardio).toContain("!cardio.done && '안 함'].filter(Boolean).join(', ')")
    expect(cardio).toContain('{cardio.note?.trim() && <Text variant="footnote" tone="secondary">강도 · {cardio.note}</Text>}')
    const view = cardio.slice(cardio.indexOf('const body = viewing ?'), cardio.indexOf('</Panel> : <Panel'))
    expect(view).not.toMatch(/NumberField|Collapsible|<Button/)
  })
  it('운동 메모: 보기는 적어 둔 글·조정 문구만(없으면 칸 없음), 편집은 접기 없이 칸 + 옛 유산소 칸', () => {
    expect(body).toContain('{viewing && (workout.sessionNote?.trim() || adjustment) && <Section><Panel>')
    expect(body).toMatch(/\{editing && !viewing && <Section><Panel>\n\s+\{adjustment && [^\n]*\n\s+\{sessionDetails\}\n\s+\{workout\.cardio && <CardioFields/)
    expect(body).not.toMatch(/<Collapsible title=\{workout\.cardio/)
  })
  // #162 3차 문구 덜어내기: 줄 설명·시트 안내 문단은 뺐다 — 무엇이 옮겨지는지는 확인 창(되돌리기 어려운 동작의 경고)이 말한다
  it('기록의 Day 바꾸기(D1): 편집에서만 줄(이름 + 지금 Day 값) → 시트(같은 주차 + 짧은 운동일, 라디오) → 확인 창, 확인 창 문구 원문', () => {
    expect(body).toContain('{editing && !viewing && shownRoutine && <Section>\n      <ListRow title="기록의 Day 바꾸기" value={title}')
    expect(body).toContain('{editing && !viewing && shownRoutine && remap && <PageSheet compact title="기록의 Day 바꾸기" close={() => setRemap(false)}>')
    expect(body).not.toMatch(/다른 Day 운동을 했다면/)
    expect(body).toContain('radio selected={candidate.id === workout.dayId}')
    expect(body).toContain('Alert.alert(`${candidate.name}(으)로 바꿀까요?`, `${candidate.name} 기록으로 옮기는 종목 ${plan.remapped.length}개 · 지금 기록에 그대로 두는 종목 ${plan.kept.length + plan.unchanged.length}개`')
    expect(body).toContain("{ text: '바꾸기', onPress: () => {")
    // 판정·저장은 그대로(planDayChange·겹침 거절·applyDayChange), 바꾸면 시트를 닫는다
    expect(body).toMatch(/const plan = planDayChange\(workout, shownRoutine, candidate\.id\)[\s\S]*if \(new Set\(keys\)\.size !== keys\.length\)[\s\S]*const next = save\(\(s\) => applyDayChange\(s, shownRoutine, candidate\.id\)\)\n\s+if \(next\) setRemap\(false\)/)
    expect(screen).toContain('const dayChoices = shownRoutine ? dayChangeChoices(shownRoutine, day) : []')
    // 종목 추가 시트와 같은 WK1 거르기 하나
    expect(screen).toContain('const addChoices = shownRoutine?.days.filter(sameWeek(day)).flatMap(')
    expect(screen).not.toMatch(/기록의 Day 변경|Day 선택 닫기/)
  })
  it('삭제는 편집 맨 아래에서만', () => {
    expect(body).toContain('{editing && !viewing && <Button title="이 운동 기록 삭제" variant="destructive" onPress={discard} />}')
  })
  it('완료 화면 안내 줄(기록 탭에서 열고 편집)은 뺐다 — #162 3차 문구 덜어내기', () => {
    expect(read('src/session/FinishReport.tsx')).not.toContain('기록을 고치려면')
  })
})

describe('app-scans: 자유 운동 FW2 (#155)', () => {
  const read = (file) => stripComments(readFileSync(new URL(file, ROOT), 'utf8'))
  const screen = read('src/app/workout.tsx')
  const today = read('src/app/(tabs)/index.tsx')
  it('다른 Day 시트 맨 아래(짧은 운동일 다음) "루틴 없이" 묶음에 FREE_DAY_ID 줄 — 고른 표시·진행 중 표시', () => {
    const picker = read('src/home/WorkoutDayPicker.tsx')
    expect(picker).toMatch(/<Section title="짧은 운동일">[^\n]*\n\s+\{\}\n\s+<Section title="루틴 없이">\n\s+<ListRow title=\{FREE_DAY\.name\} description=\{FREE_DAY\.subtitle\} radio selected=\{currentDayId === FREE_DAY_ID\}\n\s+value=\{openDayId === FREE_DAY_ID \? '진행 중' : undefined\}[^\n]*onPress=\{\(\) => select\(FREE_DAY_ID\)\} \/>\n\s+<\/Section>\n\s+<\/PageSheet>/)
  })
  it('자유 운동 카드에서 가볍게 하기 숨김("왜 이 운동이에요?"는 #162에서 없어졌다)', () => {
    expect(today).toContain('{!model.card.programDone && model.card.dayId !== FREE_DAY_ID && <View style={stackedActions ? undefined : { flex: 1 }}><Button title="가볍게 하기"')
  })
  it('빈 세션은 진행 막대 대신 EmptyState + 종목 추가(바로 추가 화면), 종목이 있으면 아래 줄 [+ 추가] 하나(#162 4차 — 자유 운동 카드 아래 버튼을 대신한다)', () => {
    expect(screen).toMatch(/: workout\.entries\.length === 0 \? <Section><Panel>\n\s+\{\}\n\s+<EmptyState title="어떤 운동을 할까요\?"\n\s+action=\{<Button title="종목 추가" icon="add" onPress=\{\(\) => \{ setJumpOpen\(true\); setAddKind\(0\) \}\} \/>\} \/>\n\s+<\/Panel><\/Section> : workout\.mode !== 'normal' \? <Badge tone="accent" label=\{MODE_SCREEN_NAME\[workout\.mode\]\} \/> : null\}/)
    expect(screen).not.toContain('{!editing && free && workout.entries.length > 0 && <Button title="종목 추가"')
    expect(screen).toContain('<Button icon="add" title="추가" accessibilityLabel="종목 추가" onPress={() => { setJumpOpen(true); setAddKind(0) }} />')
    expect(screen).toContain('<IconButton title="운동 설정" icon="settings" onPress={() => setSettingsOpen(true)} />')
    // 열 때 첫 미완료 세트를 잡아 둔다(셀 동안 [N세트 기록], #162 5차 5절)
    expect(screen).toContain('<IconButton title="반복수 카운트" icon="tempo" onPress={() => {')
    expect(screen).toContain('setCounter(restEntry && index >= 0 ? { key: restEntry.recordKey, index } : null)')
  })
  it('addChoices가 키로 한 번만(자유 운동은 주차가 없어 모든 주차가 나온다), 자유 운동에는 "추가 종목" 칩 없음', () => {
    expect(screen).toMatch(/if \(addKeys\.has\(key\) \|\| workout\.entries\.some\(\(entry\) => entry\.recordKey === key\)\) return \[\]\n\s+addKeys\.add\(key\)/)
    expect(screen).toContain('entry.extra && !free && <Badge key="extra" label="추가 종목" />')
  })
  it('운동 화면 Day = sessionDayOf, 제목 = sessionDayName — 머리줄·마치기 시트·완료 화면이 "자유 운동"', () => {
    expect(screen).toContain('const day = shownRoutine && sessionDayOf(shownRoutine, workout.dayId)')
    expect(screen).toContain('const title = sessionDayName(shownRoutine, workout.dayId)')
  })
  // 지휘자 결정(2026-12-15): 세션 dayId를 글자로 보이는 곳은 모두 sessionDayName/sessionDayOf — 날 글자 "free"가 화면에 나오지 않는다
  it('화면 코드는 dayId를 글자로 쓰지 않는다 — findDayForRecord 직접 조회·`?? dayId` 대체 글자 없음', () => {
    const files = ['src/app/', 'src/home/', 'src/session/', 'src/records/'].flatMap(listFiles).filter((f) => !/\.test\./.test(f.path))
    const bad = []
    for (const f of files) {
      stripComments(f.text).split('\n').forEach((line, i) => {
        const at = `${f.path}:${i + 1}`
        if (/\bfindDayForRecord\b/.test(line)) bad.push(`${at} findDayForRecord`)
        if (/\?\?\s*(\w+\.)?dayId\b/.test(line) && !line.includes('sessionDayOf(')) bad.push(`${at} ?? dayId`)
        if (/\b(dayName|title)\b\s*[:=]([^\n]*[:?])?\s*(\w+\.)?dayId\b/.test(line)) bad.push(`${at} 제목에 dayId`)
      })
    }
    expect(bad).toEqual([])
  })
})

describe('app-scans: 종목 0개 자유 운동은 저장하지 않는다 (사람 결정 2026-12-15, PR #166)', () => {
  const read = (file) => stripComments(readFileSync(new URL(file, ROOT), 'utf8'))
  it('저장 길(finishSession)이 canSaveWorkout으로 막는다 — 마치지 않고 undefined', () => {
    expect(read('src/state/store.ts')).toMatch(/if \(current\.endedAt\) return current\n\s+if \(!canSaveWorkout\(current\)\) \{ blocked = true; return current \}[\s\S]*return blocked \? undefined : session/)
  })
  it('운동 마치기 시트: 운동 저장을 끄고 이유 한 줄, 메모 칸 없음(버리면 사라진다), 운동 버리기는 그대로', () => {
    const screen = read('src/app/workout.tsx')
    expect(screen).toMatch(/\{canSaveWorkout\(workout\) && <Section><Panel>\{sessionDetails\}<\/Panel><\/Section>\}\n\s+<Button title="운동 버리기"/)
    expect(screen).toMatch(/\{!canSaveWorkout\(workout\) && <Text variant="footnote" tone="secondary">\{EMPTY_FREE_WORKOUT_NOTE\}<\/Text>\}\n\s+<Button size="large" title="운동 저장" onPress=\{finish\} disabled=\{!canSaveWorkout\(workout\)\} \/>/)
    expect(screen).toContain('<Button title="운동 버리기" variant="destructive" onPress={discard} />')
  })
  it('오늘 탭 "마치고 시작"은 저장할 수 있는 운동에만', () => {
    expect(read('src/app/(tabs)/index.tsx')).toMatch(/\.\.\.\(canSaveWorkout\(open\) \? \[\{ text: '마치고 시작', onPress: \(\) => \{\n\s+try \{\n\s+finishSession\(open\.id\)\n\s+stopRest\(open\.id\)/)
  })
})
