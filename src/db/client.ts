import { inArray } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/expo-sqlite'
import { migrate } from 'drizzle-orm/expo-sqlite/migrator'
import { openDatabaseSync } from 'expo-sqlite'
import migrations from '../../drizzle/migrations'
import { LEGACY_GIST_SETTINGS } from '../core/secrets'
import * as schema from './schema'

// 앱의 DB 한 개. 기기 모듈(expo-sqlite)은 이 파일에서만 부른다
export const db = drizzle(openDatabaseSync('iwaedeul.db'), { schema })

/** 마이그레이션이 끝나면 풀린다. 화면은 이것을 기다린 뒤 읽는다 */
export const dbReady: Promise<void> = migrate(db, migrations).then(() => {
  db.delete(schema.settings).where(inArray(schema.settings.key, [...LEGACY_GIST_SETTINGS, 'gistToken'])).run()
})
