import { describe, expect, it } from 'vitest'
import { directionParticle } from './korean'

/** 지휘자 결정(2026-12-15, #155): 기록의 Day 바꾸기 시트 설명 "{Day}로 시작했지만"의 조사를 받침으로 고른다 */
describe('directionParticle — 으로/로', () => {
  it.each([
    ['자유 운동', '으로'],
    ['Day 1 — Push', '로'],
    ['Push 축소', '로'],
    ['하체 + 코어', '로'],
    ['Day 3 — 하체', '로'],
    ['상체 집중', '으로'],
    ['기본 루틴 서울', '로'],
    ['', '로'],
    ['Day 3', '으로'],
    ['Day 10', '으로'],
    ['Day 6', '으로'],
    ['Day 1', '로'],
    ['Day 2', '로'],
    ['Day 7', '로'],
  ] as const)('%s → %s', (word, particle) => {
    expect(directionParticle(word)).toBe(particle)
  })
})
