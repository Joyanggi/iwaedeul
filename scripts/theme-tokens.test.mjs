// 테마 토큰 생성물 검사 — palette.generated.ts가 생성 결과와 같고, 라이트는 Astryx 값 그대로다.
import { readFileSync } from 'node:fs'
import { neutralTheme } from '@astryxdesign/theme-neutral'
import { describe, expect, it } from 'vitest'
import { OUT, buildColors, generate } from './theme-tokens.mjs'

const lightOf = (name) => /^light-dark\(\s*(#[0-9a-fA-F]+)/.exec(neutralTheme.tokens[name])[1].toLowerCase()

describe('theme-tokens (VV6)', () => {
  it('palette.generated.ts가 생성 결과와 같다 (Astryx 고정 — 손으로 고친 흔적이 없다)', async () => {
    expect(readFileSync(OUT, 'utf8')).toBe(await generate())
  })
  it('생성물 맨 위에 손으로 고치지 않는다는 머리 주석이 있다', () => {
    expect(readFileSync(OUT, 'utf8').startsWith('// 생성물: node scripts/theme-tokens.mjs — 손으로 고치지 않는다\n')).toBe(true)
  })
  it('라이트 bgCard·fillNeutral·border가 neutralTheme 라이트 값 그대로다', () => {
    const light = buildColors('light')
    expect(light.bgCard).toBe(lightOf('--color-background-card'))
    expect(light.fillNeutral).toBe(lightOf('--color-neutral'))
    expect(light.border).toBe(lightOf('--color-border'))
  })
  it('다크는 처방한 세 값만 Astryx 다크 값과 다르다', () => {
    const dark = buildColors('dark')
    const astryx = (name) => /,\s*(#[0-9a-fA-F]+)\s*\)$/.exec(neutralTheme.tokens[name])[1].toLowerCase()
    expect(dark.bgCard).not.toBe(astryx('--color-background-card'))
    expect(dark.fillNeutral).not.toBe(astryx('--color-neutral'))
    expect(dark.border).not.toBe(astryx('--color-border'))
    expect(dark.bgBody).toBe(astryx('--color-background-body'))
  })
})
