// src/ui/tokens.ts 값을 그대로 CSS 변수로 옮긴다(시안이 앱 값을 손으로 베끼지 않게). render.sh가 먼저 돌린다.
import { writeFileSync } from 'node:fs'
import { colors, radius, space, type } from '../../../../src/ui/tokens'

const flat = (obj: object, prefix = ''): [string, string][] => Object.entries(obj).flatMap(([k, v]) =>
  typeof v === 'object' ? flat(v, `${prefix}${k}-`) : [[`--${prefix}${k}`, String(v)]])
const block = (sel: string, vars: [string, string][]) => `${sel} {\n${vars.map(([k, v]) => `  ${k}: ${v};`).join('\n')}\n}\n`
const px = (o: object, p: string) => Object.entries(o).map(([k, v]): [string, string] => [`--${p}-${String(k).replace('.', '_')}`, `${v}px`])
writeFileSync(new URL('./tokens.css', import.meta.url), [
  '/* 자동 생성: npx tsx tokens.ts — 손으로 고치지 않는다 */\n',
  block('.light', flat(colors.light)),
  block('.dark', flat(colors.dark)),
  block(':root', [...px(space, 'sp'), ...px(radius, 'r'), ...px(type, 't')]),
].join('\n'))
