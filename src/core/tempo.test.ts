import { describe, expect, it } from 'vitest'
import { clampTempo, readTempoOverrides, recommendTempo, tempoText, withTempoOverride } from './tempo'
import type { Exercise } from './types'

const ex = (mechanic: 'compound' | 'isolation' | undefined, equipment?: string): Exercise =>
  ({ id: 'x', name: 'x', catalog: { primary: ['가슴'], ...(mechanic ? { mechanic } : {}), ...(equipment ? { equipment } : {}) } }) as Exercise
const line = (repMin: number, repMax: number) => ({ repMin, repMax })

describe('템포 자동 추천', () => {
  it('무거운 바벨 복합(목표 6회 이하) 2-0-1-0 = 3초, 그 밖 복합 3-0-1-0 = 4초, 고립 3-1-1-0 = 5초', () => {
    expect(recommendTempo(ex('compound', '바벨'), line(3, 5))).toMatchObject({ phases: [2, 0, 1, 0], perRepSec: 3 })
    expect(recommendTempo(ex('compound', '바벨'), line(8, 12))).toMatchObject({ phases: [3, 0, 1, 0], perRepSec: 4 })
    expect(recommendTempo(ex('compound', '머신'), line(3, 5))).toMatchObject({ phases: [3, 0, 1, 0], perRepSec: 4 })
    expect(recommendTempo(ex('isolation', '덤벨'), line(10, 15))).toMatchObject({ phases: [3, 1, 1, 0], perRepSec: 5 })
  })
  it('장비가 "바벨·덤벨"처럼 섞여 있어도 바벨로 본다', () => {
    expect(recommendTempo(ex('compound', '바벨·덤벨'), line(4, 6)).perRepSec).toBe(3)
  })
  it('15회 이상이면 내리기를 1초 줄인다(2초 밑으로는 안 내린다)', () => {
    expect(recommendTempo(ex('isolation'), line(15, 20))).toMatchObject({ phases: [2, 1, 1, 0], perRepSec: 4 })
    expect(recommendTempo(ex('compound'), line(15, 20))).toMatchObject({ phases: [2, 0, 1, 0], perRepSec: 3 })
  })
  it('카탈로그 값이 없는 내 종목·줄 없음은 고립으로 본다(isCompound와 같은 보수적 쪽)', () => {
    expect(recommendTempo(undefined, undefined)).toMatchObject({ phases: [3, 1, 1, 0], perRepSec: 5 })
    expect(recommendTempo(ex(undefined, '바벨'), line(3, 5)).perRepSec).toBe(5)
  })
  it('표기는 하이픈 네 자리, 이유 문장이 붙는다', () => {
    const advice = recommendTempo(ex('isolation'), line(15, 20))
    expect(tempoText(advice.phases)).toBe('2-1-1-0')
    expect(advice.reason).toContain('15회 이상')
  })
})

describe('종목별로 직접 정한 템포', () => {
  it('0.5초 단위 · 1~6초로 자른다, 이상한 값은 버린다', () => {
    expect([clampTempo(2.3), clampTempo(0), clampTempo(9)]).toEqual([2.5, 1, 6])
    expect(readTempoOverrides({ a: 3.2, b: 'x', c: Number.NaN })).toEqual({ a: 3 })
    expect([readTempoOverrides(null), readTempoOverrides([1])]).toEqual([{}, {}])
  })
  it('자동으로 돌리면 지우고 직접이면 바꾼다', () => {
    expect(withTempoOverride({ a: 3, b: 4 }, 'a', null)).toEqual({ b: 4 })
    expect(withTempoOverride({ b: 4 }, 'a', 2.4)).toEqual({ b: 4, a: 2.5 })
  })
})
