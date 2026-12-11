import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core'
import type * as schema from './schema'

// expo-sqlite·better-sqlite3 둘 다 'sync'
export type AppDb = BaseSQLiteDatabase<'sync', unknown, typeof schema>
