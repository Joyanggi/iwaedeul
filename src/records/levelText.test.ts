// PLAN v2.9 DS10 — 내 레벨 글자(화면은 RTL이 없어 순수 함수로 잠근다)
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { LevelArtKind } from '../core/level'
import { finishLevel, LEVEL_ART_CHOICES, levelHelp, myLevelText } from './levelText'

describe('내 레벨 글자 (DS10, 시안 compare-medals)', () => {
  it('카드: 운동 45번 → "레벨 7" / "운동 45번 · 핀을 7번 판에 꽂았어요" / "8번 판까지" / "운동 4번 더 하면 핀이 내려가요"', () => {
    const text = myLevelText(45, 'stack')
    expect([text.title, text.detail, text.next, text.remain?.join('')]).toEqual(['레벨 7', '운동 45번 · 핀을 7번 판에 꽂았어요', '8번 판까지', '운동 4번 더 하면 핀이 내려가요'])
    expect(text.remain?.[1]).toBe('4번')
  })
  it('카드: 기록 0 → 레벨 1, 1번 판, 마지막 줄 대신 "첫 운동을 마치면 판이 차기 시작해요"', () => {
    const text = myLevelText(0, 'stack')
    expect([text.title, text.detail, text.next, text.remain]).toEqual(['레벨 1', '운동 0번 · 핀을 1번 판에 꽂았어요', '2번 판까지', null])
    expect(text.first).toBe('첫 운동을 마치면 판이 차기 시작해요')
  })
  it('보이스오버: "내 레벨 7, 운동 45번, 다음 레벨까지 운동 4번"', () => {
    expect(myLevelText(45, 'stack').label).toBe('내 레벨 7, 운동 45번, 다음 레벨까지 운동 4번')
  })

  it('완료 화면: 6번째 운동은 오르지 않고 점 6칸 + "레벨 2까지 운동 1번 남았어요"', () => {
    const f = finishLevel(6, 'stack')
    expect([f.up, f.level, f.inLevel, f.line.join('')]).toEqual([false, 1, 6, '레벨 1 · 오늘 한 칸 채웠어요 · 레벨 2까지 운동 1번 남았어요'])
  })
  it('완료 화면: 45번째 → "레벨 7 · 오늘 한 칸 채웠어요 · 레벨 8까지 운동 4번"', () => {
    expect(finishLevel(45, 'stack').line.join('')).toBe('레벨 7 · 오늘 한 칸 채웠어요 · 레벨 8까지 운동 4번')
  })
  it('레벨 오름: 7번째 운동을 마치면 "레벨 2가 됐어요", 49번째는 "레벨 8이 됐어요" + "8번 판을 다 채워서 핀이 한 칸 내려갔어요"', () => {
    expect([finishLevel(7, 'stack').up, finishLevel(7, 'stack').upTitle]).toEqual([true, '레벨 2가 됐어요'])
    const f = finishLevel(49, 'stack')
    expect([f.up, f.chip, f.upTitle, f.upDetail]).toEqual([true, '레벨 8', '레벨 8이 됐어요', '8번 판을 다 채워서 핀이 한 칸 내려갔어요'])
  })
  it('레벨 오름은 7의 배수 번째 운동에서만(첫 운동은 아니다)', () => {
    const ups = Array.from({ length: 50 }, (_, i) => i + 1).filter((n) => finishLevel(n, 'stack').up)
    expect(ups).toEqual([7, 14, 21, 28, 35, 42, 49])
    // 0번째(있을 수 없는 입력)도 오르지 않는다 — levelOf가 음수를 0으로 본다
    expect(finishLevel(0, 'stack').up).toBe(false)
  })
  it('주격 조사: 레벨 4·5·9·12 → 가, 3·6·10·11 → 이', () => {
    expect([4, 5, 9, 12].map((n) => finishLevel(n * 7 - 7, 'stack').upTitle.replace(/^레벨 \d+(.) 됐어요$/, '$1'))).toEqual(['가', '가', '가', '가'])
    expect([3, 6, 10, 11].map((n) => finishLevel(n * 7 - 7, 'stack').upTitle.replace(/^레벨 \d+(.) 됐어요$/, '$1'))).toEqual(['이', '이', '이', '이'])
  })
})

describe('레벨 그림 옵션 글자 (DS10, 사람 결정 11 · ⑪b 지휘자 결정)', () => {
  const ARTS: LevelArtKind[] = ['stack', 'kettlebell', 'barbell']
  it('R18: 레벨 그림을 바꿔도 레벨 숫자·큰 숫자·보이스오버·완료 화면 한 줄·오름 판정·칩·오름 제목이 같다', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 3000 }), (n) => {
      const cards = ARTS.map((art) => myLevelText(n, art))
      const finishes = ARTS.map((art) => finishLevel(n, art))
      for (const card of cards) expect([card.title, card.label]).toEqual([cards[0].title, cards[0].label])
      for (const f of finishes) {
        expect([f.level, f.inLevel, f.toNext, f.up, f.line, f.chip, f.upTitle])
          .toEqual([finishes[0].level, finishes[0].inLevel, finishes[0].toNext, finishes[0].up, finishes[0].line, finishes[0].chip, finishes[0].upTitle])
      }
    }))
  })
  it('케틀벨 카드: 45번 → "운동 45번 · 7번 케틀벨을 들고 있어요" / "레벨 8까지" / "운동 4번 더 하면 레벨 8", 84번(레벨 13) → "13번 케틀벨 · 다 키운 케틀벨 1개"', () => {
    const text = myLevelText(45, 'kettlebell')
    expect([text.detail, text.next, text.remain?.join('')]).toEqual(['운동 45번 · 7번 케틀벨을 들고 있어요', '레벨 8까지', '운동 4번 더 하면 레벨 8'])
    expect(myLevelText(84, 'kettlebell').detail).toBe('운동 84번 · 13번 케틀벨 · 다 키운 케틀벨 1개')
  })
  it('바벨 카드: 45번(레벨 7) → "한쪽에 원판 2장을 끼웠어요", 레벨 1 → "아직 빈 봉이에요"(지휘자 결정 3a), kg 글자가 없다', () => {
    expect(myLevelText(45, 'barbell').detail).toBe('운동 45번 · 한쪽에 원판 2장을 끼웠어요')
    expect(myLevelText(3, 'barbell').detail).toBe('운동 3번 · 아직 빈 봉이에요')
    const all = [0, 3, 45, 273, 693, 1200].flatMap((n) => [...Object.values(myLevelText(n, 'barbell')), ...Object.values(finishLevel(n, 'barbell'))]).join(' ')
    expect(all).not.toMatch(/kg|킬로/)
  })
  it('기록 0: 웨이트 스택만 "첫 운동을 마치면 판이 차기 시작해요", 케틀벨·바벨은 "운동 7번 더 하면 레벨 2"', () => {
    expect(myLevelText(0, 'kettlebell').remain?.join('')).toBe('운동 7번 더 하면 레벨 2')
    expect(myLevelText(0, 'barbell').remain?.join('')).toBe('운동 7번 더 하면 레벨 2')
  })
  it('오름 둘째 줄: 케틀벨 2~12 "한 단계 커졌어요", 13 "하나를 다 키웠어요", 14 "숫자가 바뀌었어요"(결정 2) · 바벨 "원판을 더 끼웠어요", 162 "봉이 가득 차서 숫자만 올라요"(결정 3b)', () => {
    const up = (level: number, art: LevelArtKind) => finishLevel((level - 1) * 7, art)
    expect([2, 13, 14].map((lv) => up(lv, 'kettlebell').upDetail)).toEqual(['케틀벨이 한 단계 커졌어요', '케틀벨 하나를 다 키웠어요', '케틀벨 숫자가 바뀌었어요'])
    expect([5, 161, 162].map((lv) => up(lv, 'barbell').upDetail)).toEqual(['원판을 더 끼웠어요', '원판을 더 끼웠어요', '봉이 가득 차서 숫자만 올라요'])
    expect(up(8, 'stack').upDetail).toBe('8번 판을 다 채워서 핀이 한 칸 내려갔어요')
  })
  it('ⓘ: 7칸 규칙 + 그림별 한 문장 + "그림은 설정 › 화면 › 레벨 그림에서 바꿀 수 있어요."(⑪이 미룬 셋째 문장)', () => {
    for (const art of ARTS) {
      const help = levelHelp(art)
      expect(help.title).toBe('어떻게 오르나요?')
      expect(help.lines[0]).toBe('운동을 마칠 때마다 7칸 중 한 칸이 차요. 7칸이 다 차면 레벨이 1 올라요. 쉬어도 줄지 않아요.')
      expect(help.lines[2]).toBe('그림은 설정 › 화면 › 레벨 그림에서 바꿀 수 있어요.')
    }
    expect(ARTS.map((art) => levelHelp(art).lines[1])).toEqual([
      '다음 판을 다 채우면 핀이 한 칸 아래 판으로 내려가요.',
      '레벨이 오를 때마다 케틀벨이 한 단계 커지고, 12레벨마다 하나를 다 키워요.',
      '레벨이 오를 때마다 원판을 조금씩 더 끼워요.',
    ])
  })
  it('고르는 화면 세 줄: 이름·한 줄 설명은 PLAN DS10 표 그대로, 첫 줄이 기본 웨이트 스택', () => {
    expect(LEVEL_ART_CHOICES).toEqual([
      { value: 'stack', name: '웨이트 스택', description: '판 번호가 레벨이에요. 핀이 지금 판에 꽂혀 있어요' },
      { value: 'kettlebell', name: '케틀벨', description: '레벨마다 케틀벨이 커지고, 12레벨마다 하나를 다 키워요' },
      { value: 'barbell', name: '바벨', description: '레벨마다 원판을 조금씩 더 끼워요' },
    ])
  })
})
