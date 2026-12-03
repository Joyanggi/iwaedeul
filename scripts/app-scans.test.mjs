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
    const parts = listFiles('src/ui/').filter((f) => !/palette\.(?:generated|ios)\.ts$|\.test\./.test(f.path))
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

// ── VV7: 토큰은 Keychain·gist 클라이언트 밖으로 새지 않는다 ──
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
  it('api.github.com은 src/core/gist.ts에만 있다', () => {
    expect(strayUses(SRC_FILES, 'api.github.com', 'src/core/gist.ts')).toEqual([])
  })
  it('expo-secure-store는 src/platform/secureToken.ts에만 있다', () => {
    expect(strayUses(SRC_FILES, 'expo-secure-store', 'src/platform/secureToken.ts')).toEqual([])
  })
  it('src/app/import.tsx의 JSX 안에 token 식별자가 없다', () => {
    expect(tokenInJsx(readFileSync(new URL('src/app/import.tsx', ROOT), 'utf8'))).toEqual([])
  })
  it('토큰 값을 console로 보내는 곳이 없다', () => {
    expect(tokenToConsole(SRC_FILES)).toEqual([])
  })
  it('스캔이 실제로 위반을 잡는다 (헛도는 스캔 막이)', () => {
    expect(strayUses([{ path: 'src/home/x.ts', text: "fetch('https://api.github.com/x')" }], 'api.github.com', 'src/core/gist.ts')).toEqual(['src/home/x.ts'])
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

describe('app-scans: 가져오기 화면 입력·닫기 (VV7 반려)', () => {
  const read = (f) => readFileSync(new URL(f, ROOT), 'utf8')
  it('토큰 입력칸에 접근성 라벨이 있고 iOS 자동완성 속성(textContentType)을 안 쓴다', () => {
    const src = stripComments(read('src/app/import.tsx'))
    expect(src).toMatch(/<TextField[\s\S]*?accessibilityLabel=/)
    expect(src).not.toMatch(/textContentType/)
  })
  it('Screen의 ScrollView는 키보드가 열려도 탭을 통과시킨다', () => {
    expect(read('src/ui/Screen.tsx')).toMatch(/keyboardShouldPersistTaps="handled"/)
  })
  it('닫기 머리글은 _layout에 정적으로 있다 (화면 안에서 headerShown을 켜지 않는다)', () => {
    const layout = stripComments(read('src/app/_layout.tsx'))
    expect(layout).toMatch(/name="import"[\s\S]*?headerShown: true[\s\S]*?headerLeft/)
    expect(stripComments(read('src/app/import.tsx'))).not.toMatch(/Stack\.Screen/)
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
