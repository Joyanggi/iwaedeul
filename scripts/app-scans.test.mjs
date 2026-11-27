// 앱 쪽 소스 스캔을 모으는 곳(RTL이 없어 화면 규칙은 소스로 잠근다). VV6·VV7·VV8이 줄을 더한다.
import { existsSync, readdirSync } from 'node:fs'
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
