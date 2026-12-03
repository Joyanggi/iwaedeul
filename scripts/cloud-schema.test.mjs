import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'vitest'

test('계정 분리 SQL에 읽기·생성·수정 정책과 서버 시각 트리거가 있다', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261203064800_native_sync.sql', import.meta.url), 'utf8')
  assert.ok(sql.includes('enable row level security'))
  assert.equal(sql.match(/\(select auth\.uid\(\)\) = user_id/g)?.length, 4)
  assert.doesNotMatch(sql, /for delete to/i)
  assert.ok(sql.includes('revoke all on public.records from public, anon, authenticated'))
  assert.ok(sql.includes('new.updated_at := clock_timestamp()'))
  assert.ok(sql.includes("security definer set search_path = ''"))
})
