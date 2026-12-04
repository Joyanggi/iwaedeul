import { describe, expect, it } from 'vitest'
import { makeBackup, parseBackup, toTables, type BackupTables } from './backup'
import { logEntryText, logTotals } from './diet'
import { applyAddLog, applyAddLogs, emptyDietDay } from './dietOps'
import { mealFood, mealLogEntries, mealPresetKey, mealPresets } from './mealPresets'
import { isSyncedRow } from './syncPlan'
import type { FoodLogEntry } from './types'

const day = emptyDietDay('2026-12-04', 'personal-diet', false)
const rice: FoodLogEntry = {
  id: 'old-id', mealId: 'dinner', time: '19:00', name: '밥', qty: '100g', count: 1.5, carbsG: 30, kcal: 160,
}
const eggs: FoodLogEntry = {
  id: 'other-id', mealId: 'dinner', time: '19:20', name: '달걀', qty: '1개', count: 2, proteinG: 6, fatG: 0,
}

describe('식사 세트와 여러 음식 기록', () => {
  it('원래 기록과 별개인 스냅샷을 새 끼니에 한 번에 기록한다', () => {
    const presetFoods = [rice, eggs].map(mealFood)
    expect(presetFoods[0]).toEqual({ name: '밥', qty: '100g', count: 1.5, carbsG: 30, kcal: 160 })
    const ids = ['fresh-1', 'fresh-2']
    const copies = mealLogEntries(presetFoods, { id: 'breakfast', time: '08:00' }, () => ids.shift()!)
    const original = applyAddLog(day, rice)
    const updated = applyAddLogs(original, copies)
    expect(updated.log?.map(({ id, mealId, time }) => [id, mealId, time])).toEqual([
      ['old-id', 'dinner', '19:00'], ['fresh-1', 'breakfast', '08:00'], ['fresh-2', 'breakfast', '08:00'],
    ])
    expect(original.log).toEqual([rice])
    expect(applyAddLogs(updated, copies)).toBe(updated)
    expect(applyAddLogs(original, [copies[0], { ...copies[1], time: '99:00' }])).toBe(original)
  })

  it('이전 기록의 미입력값과 새 영양소의 0을 구분한다', () => {
    expect(logTotals([{ ...rice, carbsG: undefined }])).toEqual({ count: 1, kcal: 240, proteinG: 0, unknown: 0 })
    expect(logTotals([rice, eggs])).toEqual({ count: 2, kcal: 240, proteinG: 12, carbsG: 45, fatG: 0, unknown: 0 })
    expect(logEntryText({ ...rice, kcal: undefined })).toContain('— 탄수화물 45g')
  })

  it('백업으로 세트를 왕복하고 동기화 가능한 세트를 각각 보존한다', () => {
    const saved = { key: mealPresetKey('first'), value: { name: '점심', foods: [mealFood(rice)] } }
    const deleted = { key: mealPresetKey('deleted'), value: null }
    const broken = { key: mealPresetKey('broken'), value: { name: '간식', foods: [rice, null] } }
    const tables: BackupTables = {
      routines: [], exercises: [], sessions: [], exerciseNotes: [], dietPlans: [], dietDays: [],
      settings: [saved, deleted, broken],
    }
    const result = parseBackup(JSON.stringify(makeBackup(tables)))
    if ('problems' in result) throw new Error(result.problems.join(', '))
    expect(mealPresets(toTables(result.file).settings)).toEqual([{ key: saved.key, name: '점심', foods: [mealFood(rice)] }])
    expect(isSyncedRow('settings', saved)).toBe(true)
    expect(isSyncedRow('settings', deleted)).toBe(true)
  })
})
