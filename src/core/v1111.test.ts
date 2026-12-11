import { describe, expect, it } from 'vitest'
import { formatWeight } from './weightScale'

/** v1.11.1 HH1 — 무게를 저장값(0.01 단위) 그대로 적는다. 내보내기 쪽 검사는 v2.9 ⓪b에서 Markdown 내보내기와 함께 지웠다 */

describe('HH1', () => {
  it('formatWeight: 정수·0.5·0.25·0.75 단위를 저장값 그대로 적는다', () => {
    expect(formatWeight(30)).toBe('30')
    expect(formatWeight(32.5)).toBe('32.5')
    expect(formatWeight(8.75)).toBe('8.75')
    expect(formatWeight(8.25)).toBe('8.25')
    expect(formatWeight(11.25)).toBe('11.25')
    expect(formatWeight(0)).toBe('0')
  })

  it('formatWeight: 부동소수 잡음을 감춘다', () => {
    expect(formatWeight(40.00000000000001)).toBe('40')
    expect(formatWeight(0.1 + 0.2)).toBe('0.3')
    expect(formatWeight(8.125)).toBe('8.13')
  })
})
