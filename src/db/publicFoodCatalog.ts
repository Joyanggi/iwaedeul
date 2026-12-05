import { importDatabaseFromAssetAsync, openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite'
import { publicFoodQuery, type PublicFood } from '../core/publicFood'
import catalogAsset from '../../assets/public-foods-2026-12-packaged.db'

const databaseName = 'public-foods-2026-12-packaged.db'
let catalog: Promise<SQLiteDatabase> | undefined

export async function searchPublicFoods(input: string, packagedOnly = false): Promise<PublicFood[]> {
  const query = publicFoodQuery(input, packagedOnly)
  if (!query) return []
  catalog ??= importDatabaseFromAssetAsync(databaseName, { assetId: catalogAsset })
    .then(async () => {
      const db = await openDatabaseAsync(databaseName)
      try {
        await db.execAsync('PRAGMA query_only = ON')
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
  return (await catalog).getAllAsync<PublicFood>(query.sql, query.params)
}
