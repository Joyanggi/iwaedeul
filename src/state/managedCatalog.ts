import { addNetworkStateListener } from 'expo-network'
import { useEffect, useSyncExternalStore } from 'react'
import { AppState } from 'react-native'
import { db, dbReady } from '../db/client'
import { applyExerciseCatalogChanges, exerciseCatalogRevision } from '../db/managedExercises'
import { applyFoodCatalogChanges, foodCatalogRevision } from '../db/publicFoodCatalog'
import { refreshRecords } from './store'
import { cloudApi } from './cloudClient'

let syncing = false
let freshUntil = 0
let foodRevision = 0
const foodCatalogListeners = new Set<() => void>()

function subscribeFoodCatalog(listener: () => void) {
  foodCatalogListeners.add(listener)
  return () => { foodCatalogListeners.delete(listener) }
}

export function usePublicFoodRevision() {
  return useSyncExternalStore(subscribeFoodCatalog, () => foodRevision)
}

async function updateCatalog() {
  if (!cloudApi || syncing || Date.now() < freshUntil) return
  syncing = true
  try {
    await dbReady
    let exerciseAfter = exerciseCatalogRevision(db)
    for (;;) {
      const rows = await cloudApi.catalogChanges('exercise', exerciseAfter)
      if (!rows.length) break
      applyExerciseCatalogChanges(db, rows)
      exerciseAfter = rows[rows.length - 1].revision
      refreshRecords()
    }
    let foodAfter = await foodCatalogRevision()
    for (;;) {
      const rows = await cloudApi.catalogChanges('food', foodAfter)
      if (!rows.length) break
      await applyFoodCatalogChanges(rows)
      foodAfter = rows[rows.length - 1].revision
      foodRevision += 1
      for (const listener of foodCatalogListeners) listener()
    }
    freshUntil = Date.now() + 15 * 60_000
  } catch {
    // Existing device copies remain searchable. A reconnect or foreground event retries the pending page.
  } finally {
    syncing = false
  }
}

export function useManagedCatalogSync() {
  useEffect(() => {
    void updateCatalog()
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') void updateCatalog()
    })
    const network = addNetworkStateListener((state) => {
      if (state.isConnected && state.isInternetReachable !== false) void updateCatalog()
    })
    return () => { app.remove(); network.remove() }
  }, [])
}
