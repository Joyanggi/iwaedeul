import Database from 'better-sqlite3'
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createServer } from 'vite'

const args = process.argv.slice(2)
const output = args.find((arg) => !arg.startsWith('--'))
// --update: 같은 id 행도 번들 값으로 맞춘다(없으면 넣기만). --kind=food|exercise: 한 종류만 만든다.
const update = args.includes('--update')
const only = args.find((arg) => arg.startsWith('--kind='))?.slice(7)
const flags = args.filter((arg) => arg.startsWith('--'))
if (!output || flags.some((flag) => flag !== '--update' && flag !== '--kind=food' && flag !== '--kind=exercise')) {
  throw new Error('Usage: node scripts/export-catalog-baseline.mjs <output-directory> [--update] [--kind=food|exercise]')
}
mkdirSync(output, { recursive: true })
// 옛 실행의 파일이 남으면 문서의 baseline-*.sql 반복이 그것까지 서버에 실행한다.
if (readdirSync(output).some((name) => /^baseline-\d+\.sql$/.test(name))) throw new Error('Output directory already has baseline-*.sql; use an empty directory')
const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null } })
const quote = (text) => "'" + text.replaceAll("'", "''") + "'"
let file = 0
function exportRows(kind, rows) {
  let batch = []
  let bytes = 0
  function flush() {
    if (!batch.length) return
    const name = 'baseline-' + String(file++).padStart(3, '0') + '.sql'
    // 운동은 숨김(active=false, 같은 운동 중복 합치기)도 서버에 맞춘다. 식품의 active는 운영자 몫이라 건드리지 않는다.
    const withActive = update && kind === 'exercise'
    const sql = 'insert into catalog.items as item (kind,id,data,' + (withActive ? 'active,' : '') + 'revision) values\n' + batch.join(',\n') +
      (withActive ? '\non conflict (kind,id) do update set data = excluded.data, active = excluded.active where item.data is distinct from excluded.data or item.active is distinct from excluded.active;\n'
        : update ? '\non conflict (kind,id) do update set data = excluded.data where item.data is distinct from excluded.data;\n'
        : '\non conflict (kind,id) do nothing;\n')
    writeFileSync(join(output, name), sql)
    batch = []
    bytes = 0
  }
  let count = 0
  const seen = new Set()
  for (const row of rows) {
    // do update는 한 문장에 같은 id가 둘이면 실패하고 파일이 반쯤 적용된다.
    if (seen.has(row.id)) throw new Error('Duplicate ' + kind + ' id ' + row.id)
    seen.add(row.id)
    const active = update && kind === 'exercise' ? (row.catalogHidden ? 'false' : 'true') + ',' : ''
    const value = '(' + quote(kind) + ',' + quote(row.id) + ',' + quote(JSON.stringify(row)) + '::jsonb,' + active + '0)'
    if (bytes + Buffer.byteLength(value) > 700_000) flush()
    batch.push(value)
    bytes += Buffer.byteLength(value) + 2
    count += 1
  }
  flush()
  console.log(kind + ': ' + count)
}

try {
  const { BUNDLED_EXERCISES } = await vite.ssrLoadModule('/src/core/seed.ts')
  const { searchDeliveryFoods } = await vite.ssrLoadModule('/src/core/deliveryCatalog.ts')
  const db = new Database('assets/public-foods-2026-12-packaged.db', { readonly: true })
  try {
    const foods = db.prepare(`select id,name,brand,basis,unit,kcal,proteinG,carbsG,fatG,source,
      packaged,packageSize,serving,sourceUrl,search_text as searchText from catalog_foods`)
    if (only !== 'food') exportRows('exercise', BUNDLED_EXERCISES)
    if (only !== 'exercise') exportRows('food', (function* () {
      yield* foods.iterate()
      for (const food of searchDeliveryFoods('')) {
        yield { ...food, delivery: true, searchText: food.brand === 'BBQ' ? '비비큐 치킨' : '' }
      }
    })())
  } finally {
    db.close()
  }
} finally {
  await vite.close()
}
