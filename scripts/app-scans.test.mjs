// 앱 쪽 소스 스캔을 모으는 곳(RTL이 없어 화면 규칙은 소스로 잠근다). VV6·VV7·VV8이 줄을 더한다.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('app-scans: 앱 뿌리 (VV4)', () => {
  it('src/app에는 라우트 파일만 있다 — 테스트 파일이 없다', () => {
    const files = readdirSync(new URL('../src/app/', import.meta.url), { recursive: true })
    expect(files.filter((f) => /\.test\./.test(String(f)))).toEqual([])
  })
  it('첫 화면 src/app/index.tsx가 있다', () => {
    expect(existsSync(new URL('../src/app/index.tsx', import.meta.url))).toBe(true)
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
  it('src/ui 부품도 hex·rgb(를 쓰지 않는다 — 값은 palette.generated.ts에서만 온다', () => {
    const parts = listFiles('src/ui/').filter((f) => !/palette\.generated\.ts$|\.test\./.test(f.path))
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
