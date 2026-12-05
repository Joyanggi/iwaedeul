import Database from 'better-sqlite3'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createServer } from 'vite'

const output = process.argv[2]
if (!output) throw new Error('Usage: node scripts/export-catalog-baseline.mjs <output-directory>')
mkdirSync(output, { recursive: true })
const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null } })
const quote = (text) => "'" + text.replaceAll("'", "''") + "'"
let file = 0
function exportRows(kind, rows) {
  let batch = []
  let bytes = 0
  function flush() {
    if (!batch.length) return
    const name = 'baseline-' + String(file++).padStart(3, '0') + '.sql'
    const sql = 'insert into catalog.items as item (kind,id,data,revision) values\n' + batch.join(',\n') +
      '\non conflict (kind,id) do nothing;\n'
    writeFileSync(join(output, name), sql)
    batch = []
    bytes = 0
  }
  let count = 0
  for (const row of rows) {
    const value = '(' + quote(kind) + ',' + quote(row.id) + ',' + quote(JSON.stringify(row)) + '::jsonb,0)'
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
  const { GYMBOX_CATALOG } = await vite.ssrLoadModule('/src/core/gymbox.ts')
  const { searchDeliveryFoods } = await vite.ssrLoadModule('/src/core/deliveryCatalog.ts')
  const db = new Database('assets/public-foods-2026-12-packaged.db', { readonly: true })
  try {
    const foods = db.prepare(`select id,name,brand,basis,unit,kcal,proteinG,carbsG,fatG,source,
      packaged,packageSize,serving,sourceUrl,search_text as searchText from catalog_foods`)
    exportRows('exercise', [...BUNDLED_EXERCISES, ...GYMBOX_CATALOG])
    exportRows('food', (function* () {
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
