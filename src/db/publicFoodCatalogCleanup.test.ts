import { beforeEach, describe, expect, it, vi } from 'vitest'

const deleted: string[] = []
const state = { failDelete: false, failOpen: false }
const fakeDb = {
  withExclusiveTransactionAsync: async (run: (tx: unknown) => Promise<void>) => run({
    execAsync: async () => undefined,
    getAllAsync: async () => [{ name: 'delivery' }],
  }),
  getAllAsync: async () => [],
  closeAsync: async () => undefined,
}

vi.mock('expo-sqlite', () => ({
  importDatabaseFromAssetAsync: async () => undefined,
  openDatabaseAsync: async () => {
    if (state.failOpen) throw new Error('corrupt')
    return fakeDb
  },
  deleteDatabaseAsync: async (name: string) => {
    deleted.push(name)
    if (state.failDelete) throw new Error('busy')
  },
}))
vi.mock('../../assets/public-foods-2026-12-brands.db', () => ({ default: 1 }))

describe('옛 번들 카탈로그 DB 정리', () => {
  beforeEach(() => { deleted.length = 0; state.failDelete = false; state.failOpen = false; vi.resetModules() })

  it('새 카탈로그를 연 뒤 고정 목록의 옛 파일만 지우고 사용자 기록 DB 이름은 목록에 없다', async () => {
    const { searchPublicFoods, OLD_CATALOG_DATABASES } = await import('./publicFoodCatalog')
    await expect(searchPublicFoods('사과')).resolves.toEqual([])
    expect(deleted).toEqual(['public-foods-2026-12-packaged.db'])
    expect(OLD_CATALOG_DATABASES.every((name) => name.startsWith('public-foods-'))).toBe(true)
  })

  it('옛 파일을 못 지워도 검색은 그대로 된다', async () => {
    state.failDelete = true
    const { searchPublicFoods } = await import('./publicFoodCatalog')
    await expect(searchPublicFoods('사과')).resolves.toEqual([])
    expect(deleted).toHaveLength(1)
  })

  it('새 카탈로그를 못 열면 옛 파일을 지우지 않는다', async () => {
    state.failOpen = true
    const { searchPublicFoods } = await import('./publicFoodCatalog')
    await expect(searchPublicFoods('사과')).rejects.toThrow('corrupt')
    expect(deleted).toEqual([])
  })
})
