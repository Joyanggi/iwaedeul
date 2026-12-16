import { describe, expect, it } from 'vitest'
import { directionParticle, nativeNumber } from './korean'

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

describe('고유어 수사(반복수 카운트 목소리)', () => {
  it.each([
    [1, '하나'], [2, '둘'], [3, '셋'], [4, '넷'], [5, '다섯'], [6, '여섯'], [7, '일곱'], [8, '여덟'], [9, '아홉'],
    [10, '열'], [11, '열하나'], [14, '열넷'], [20, '스물'], [21, '스물하나'], [30, '서른'], [40, '마흔'], [50, '쉰'],
    [60, '예순'], [70, '일흔'], [80, '여든'], [90, '아흔'], [99, '아흔아홉'],
  ] as const)('%i → %s', (n, word) => {
    expect(nativeNumber(n)).toBe(word)
  })
  it('1~99 모두 한글이고 서로 다르다', () => {
    const words = Array.from({ length: 99 }, (_, i) => nativeNumber(i + 1))
    expect(words.every((w) => /^[가-힣]+$/.test(w))).toBe(true)
    expect(new Set(words).size).toBe(99)
  })
  it('범위 밖·정수 아님은 숫자 그대로', () => {
    expect([nativeNumber(0), nativeNumber(100), nativeNumber(2.5)]).toEqual(['0', '100', '2.5'])
  })
})
