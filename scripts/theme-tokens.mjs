#!/usr/bin/env node
/**
 * 테마 토큰 생성 — Astryx(고정 0.7.13)의 값을 RN이 읽는 TS 한 파일로 푼다(PLAN v2.1 VV6 1).
 * 라이트·다크 한 벌을 같이 만든다. 다크는 카드·보조 버튼 면·테두리를 팔레트 단계로 올린 처방(v2.0 7절)으로 시작한다.
 * 패키지 진입점을 import한다(`src/*.ts`는 Node가 node_modules 안에서 거부한다). 쓰는 파일: src/ui/palette.generated.ts
 *
 * 사용: node scripts/theme-tokens.mjs [--check]   --check이면 커밋된 파일이 생성 결과와 다를 때 종료 코드 1
 *   `npm run check`에는 넣지 않는다(Astryx는 고정) — theme-tokens.test.mjs가 같은지 본다.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { neutralPalettes, neutralTheme } from '@astryxdesign/theme-neutral'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
export const OUT = join(ROOT, 'src/ui/palette.generated.ts')
const HEADER = '// 생성물: node scripts/theme-tokens.mjs — 손으로 고치지 않는다\n'

// 패키지의 exports 표에 없는 dist 파일이라 경로로 연다
const coreFile = (rel) => import(pathToFileURL(join(ROOT, 'node_modules/@astryxdesign/core/dist/theme', rel)).href)

const lower = (hex) => hex.toLowerCase()
const remToPt = (rem) => Math.round(Number.parseFloat(rem) * 16 * 100) / 100

/** `light-dark(#a, #b)` 또는 단일 값 토큰을 [라이트, 다크]로 푼다 */
function pair(name) {
  const raw = neutralTheme.tokens[name]
  if (raw === undefined) throw new Error(`neutralTheme에 ${name} 토큰이 없다`)
  const m = /^light-dark\(\s*(#[0-9a-fA-F]+)\s*,\s*(#[0-9a-fA-F]+)\s*\)$/.exec(raw)
  if (m) return [lower(m[1]), lower(m[2])]
  if (/^#[0-9a-fA-F]+$/.test(raw)) return [lower(raw), lower(raw)]
  throw new Error(`${name} = ${raw} — 색 한 쌍이 아니다`)
}

const { neutral, blue } = neutralPalettes
// 앱 강조색 — 웹 src/ax/theme.ts(WEB_FINAL)의 단계 그대로
const APP_ACCENT = {
  accent: [blue.light[50], blue.dark[65]],
  accentMuted: [blue.light[90], blue.dark[25]],
  textAccent: [blue.light[45], blue.dark[80]],
  onAccent: [neutral.light[100], neutral.dark[5]],
}
// 다크 처방(v2.0 7절) — 라이트는 Astryx 값 그대로
const DARK_FIX = {
  bgCard: neutral.dark[15],
  fillNeutral: neutral.dark[30],
  border: neutral.dark[35],
}

const ASTRYX_COLORS = {
  bgBody: '--color-background-body',
  bgCard: '--color-background-card',
  bgSurface: '--color-background-surface',
  fillNeutral: '--color-neutral',
  border: '--color-border',
  borderEmphasized: '--color-border-emphasized',
  textPrimary: '--color-text-primary',
  textSecondary: '--color-text-secondary',
  textDisabled: '--color-text-disabled',
  overlayPressed: '--color-overlay-pressed',
}
const STATUS = ['info', 'success', 'warning', 'error']

export function buildColors(mode) {
  const i = mode === 'light' ? 0 : 1
  const out = {}
  for (const [key, token] of Object.entries(ASTRYX_COLORS)) out[key] = pair(token)[i]
  for (const [key, steps] of Object.entries(APP_ACCENT)) out[key] = steps[i]
  if (mode === 'dark') Object.assign(out, DARK_FIX)
  for (const s of STATUS) {
    out[s] = { text: pair(`--color-text-${s}`)[i], muted: pair(`--color-${s}-muted`)[i], onMuted: pair(`--color-on-${s}-muted`)[i] }
  }
  return out
}

const LARGE = 3 // iOS 콘텐츠 크기 범주 Large(기본)의 자리

export async function buildTokens() {
  const { spacingDefaults, fontWeightDefaults } = await coreFile('tokens.stylex.js')
  const { typography } = await coreFile('uikitTypography.js')
  const space = {}
  for (const [k, v] of Object.entries(spacingDefaults)) space[k.replace('--spacing-', '').replace('-', '.')] = remToPt(v)
  const radius = {}
  for (const name of ['inner', 'element', 'container', 'page']) radius[name] = remToPt(neutralTheme.tokens[`--radius-${name}`])
  const type = {}
  for (const [name, sizes] of Object.entries(typography)) type[name] = sizes[LARGE]
  const weight = {}
  for (const [k, v] of Object.entries(fontWeightDefaults)) weight[k.replace('--font-weight-', '')] = String(v)
  const duration = {}
  for (const name of ['fast', 'medium']) duration[name] = Number.parseInt(neutralTheme.tokens[`--duration-${name}`], 10)
  return { space, radius, type, weight, duration }
}

const lit = (v) => JSON.stringify(v, null, 2).replace(/"([A-Za-z_$][\w$]*)":/g, '$1:').replace(/"(\d+(?:\.\d+)?)":/g, '$1:').replace(/"/g, "'")

export async function generate() {
  const t = await buildTokens()
  const colors = { light: buildColors('light'), dark: buildColors('dark') }
  return (
    HEADER +
    `export const colors = ${lit(colors)} as const\n\n` +
    `export const space = ${lit(t.space)} as const\n\n` +
    `export const radius = ${lit(t.radius)} as const\n\n` +
    `export const type = ${lit(t.type)} as const\n\n` +
    `export const weight = ${lit(t.weight)} as const\n\n` +
    `export const duration = ${lit(t.duration)} as const\n`
  )
}

async function main() {
  const text = await generate()
  if (process.argv.includes('--check')) {
    if (readFileSync(OUT, 'utf8') !== text) {
      console.error('src/ui/palette.generated.ts가 생성 결과와 다르다 — node scripts/theme-tokens.mjs')
      process.exit(1)
    }
    console.log('palette.generated.ts: 생성 결과와 같다')
    return
  }
  writeFileSync(OUT, text)
  console.log(`쓴 파일: ${OUT.slice(ROOT.length + 1)}`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main()
