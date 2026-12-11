import { deleteDatabaseAsync, importDatabaseFromAssetAsync, openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite'
import catalogAsset from '../../assets/public-foods-2026-12-brands.db'
import { normalizeCatalogSearch } from '../core/catalogSearch'
import { searchDeliveryFoods } from '../core/deliveryCatalog'
import { managedFood, type CatalogChange, type ManagedFood } from '../core/managedCatalog'
import { publicFoodQuery, type PublicFood } from '../core/publicFood'

const databaseName = 'public-foods-2026-12-brands.db'
// 이전 번들 카탈로그 파일. 사용자 기록 DB는 절대 넣지 않는다 — 이름을 고정 목록으로만 지운다.
export const OLD_CATALOG_DATABASES = ['public-foods-2026-12-packaged.db']
let catalog: Promise<SQLiteDatabase> | undefined

function openCatalog() {
  catalog ??= importDatabaseFromAssetAsync(databaseName, { assetId: catalogAsset })
    .then(async () => {
      const db = await openDatabaseAsync(databaseName)
      try {
        await db.withExclusiveTransactionAsync(async (tx) => {
          await tx.execAsync('CREATE TABLE IF NOT EXISTS catalog_sync (id INTEGER PRIMARY KEY, revision INTEGER NOT NULL)')
          const columns = await tx.getAllAsync<{ name: string }>('PRAGMA table_info(catalog_foods)')
          if (!columns.some(({ name }) => name === 'delivery')) {
            await tx.execAsync('ALTER TABLE catalog_foods ADD COLUMN delivery INTEGER NOT NULL DEFAULT 0')
            for (const food of searchDeliveryFoods('')) {
              await writeFood(tx, { ...food, delivery: true, searchText: food.brand === 'BBQ' ? '비비큐 치킨' : '' })
            }
          }
        })
        void removeOldCatalogs() // 첫 검색을 기다리게 하지 않는다. 안에서 실패를 삼키므로 거부되지 않는다.
        return db
      } catch (error) {
        await db.closeAsync()
        throw error
      }
    })
    .catch((error: unknown) => {
      catalog = undefined
      throw error
    })
  return catalog
}

async function removeOldCatalogs() {
  for (const name of OLD_CATALOG_DATABASES) {
    try {
      await deleteDatabaseAsync(name)
    } catch {
      // 지우지 못해도 검색은 막지 않는다. 다음에 앱을 열 때 다시 시도한다.
    }
  }
}

async function writeFood(db: SQLiteDatabase, food: ManagedFood) {
  const name = normalizeCatalogSearch(food.name)
  const brand = normalizeCatalogSearch(food.brand)
  const aliases = (food.searchText ?? '').split(/\s+/).map(normalizeCatalogSearch).filter(Boolean).join(' ')
  const search = [brand + name, name, brand, aliases].filter(Boolean).join(' ')
  await db.runAsync(`INSERT OR REPLACE INTO catalog_foods
    (id, name, brand, basis, unit, kcal, proteinG, carbsG, fatG, source, packaged, packageSize, serving, sourceUrl, search_name, search_text, delivery)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  food.id, food.name, food.brand, food.basis, food.unit, food.kcal, food.proteinG, food.carbsG, food.fatG, food.source,
  food.packaged, food.packageSize, food.serving, food.sourceUrl, name, search, food.delivery ? 1 : 0)
}

export async function searchPublicFoods(input: string, packagedOnly = false, deliveryOnly = false): Promise<PublicFood[]> {
  const query = publicFoodQuery(input, packagedOnly, deliveryOnly)
  if (!query) return []
  return (await openCatalog()).getAllAsync<PublicFood>(query.sql, query.params)
}

export async function foodCatalogRevision() {
  const row = await (await openCatalog()).getFirstAsync<{ revision: number }>('SELECT revision FROM catalog_sync WHERE id = 1')
  return row?.revision ?? 0
}

export async function applyFoodCatalogChanges(rows: CatalogChange[]) {
  if (!rows.length) return
  await (await openCatalog()).withExclusiveTransactionAsync(async (tx) => {
    for (const change of rows) {
      if (!change.active) await tx.runAsync('DELETE FROM catalog_foods WHERE id = ?', change.id)
      else {
        const food = managedFood(change)
        if (food) await writeFood(tx, food)
      }
    }
    await tx.runAsync('INSERT OR REPLACE INTO catalog_sync(id, revision) VALUES (1, ?)', rows[rows.length - 1].revision)
  })
}
