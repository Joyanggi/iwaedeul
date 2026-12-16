// PLAN v2.9 DS10 — 내 레벨 글자(화면은 RTL이 없어 순수 함수로 잠근다). 그림은 바벨 하나(#162 4차 — 웨이트 스택·케틀벨·고르기를 지웠다)
import { describe, expect, it } from 'vitest'
import { finishLevel, levelHelp, myLevelText } from './levelText'

describe('내 레벨 글자 (DS10, 시안 compare-medals)', () => {
  it('카드: 운동 45번 → "레벨 7" / "운동 45번 · 한쪽에 원판 2장을 끼웠어요" / "레벨 8까지" / "운동 4번 더 하면 레벨 8"', () => {
    const text = myLevelText(45)
    expect([text.title, text.detail, text.next, text.remain.join('')]).toEqual(['레벨 7', '운동 45번 · 한쪽에 원판 2장을 끼웠어요', '레벨 8까지', '운동 4번 더 하면 레벨 8'])
    expect(text.remain[1]).toBe('4번')
  })
  it('카드: 기록 0·레벨 1 → "아직 빈 봉이에요"(지휘자 결정 3a), 마지막 줄 "운동 7번 더 하면 레벨 2"', () => {
    const text = myLevelText(0)
    expect([text.title, text.detail, text.next, text.remain.join('')]).toEqual(['레벨 1', '운동 0번 · 아직 빈 봉이에요', '레벨 2까지', '운동 7번 더 하면 레벨 2'])
    expect(myLevelText(3).detail).toBe('운동 3번 · 아직 빈 봉이에요')
  })
  it('kg 글자가 없다(PLAN 1.7 — 레벨이 무게로 읽히지 않게)', () => {
    const all = [0, 3, 45, 273, 693, 1200].flatMap((n) => [...Object.values(myLevelText(n)), ...Object.values(finishLevel(n))]).join(' ')
    expect(all).not.toMatch(/kg|킬로/)
  })
  it('보이스오버: "내 레벨 7, 운동 45번, 다음 레벨까지 운동 4번"', () => {
    expect(myLevelText(45).label).toBe('내 레벨 7, 운동 45번, 다음 레벨까지 운동 4번')
  })

  it('완료 화면: 6번째 운동은 오르지 않고 점 6칸 + "레벨 2까지 운동 1번 남았어요"', () => {
    const f = finishLevel(6)
    expect([f.up, f.level, f.inLevel, f.line.join('')]).toEqual([false, 1, 6, '레벨 1 · 오늘 한 칸 채웠어요 · 레벨 2까지 운동 1번 남았어요'])
  })
  it('완료 화면: 45번째 → "레벨 7 · 오늘 한 칸 채웠어요 · 레벨 8까지 운동 4번"', () => {
    expect(finishLevel(45).line.join('')).toBe('레벨 7 · 오늘 한 칸 채웠어요 · 레벨 8까지 운동 4번')
  })
  it('레벨 오름: 7번째 운동을 마치면 "레벨 2가 됐어요", 49번째는 "레벨 8이 됐어요" + "원판을 더 끼웠어요", 레벨 162는 "봉이 가득 차서 숫자만 올라요"(결정 3b)', () => {
    expect([finishLevel(7).up, finishLevel(7).upTitle]).toEqual([true, '레벨 2가 됐어요'])
    const f = finishLevel(49)
    expect([f.up, f.chip, f.upTitle, f.upDetail]).toEqual([true, '레벨 8', '레벨 8이 됐어요', '원판을 더 끼웠어요'])
    const up = (level: number) => finishLevel((level - 1) * 7)
    expect([5, 161, 162].map((lv) => up(lv).upDetail)).toEqual(['원판을 더 끼웠어요', '원판을 더 끼웠어요', '봉이 가득 차서 숫자만 올라요'])
  })
  it('레벨 오름은 7의 배수 번째 운동에서만(첫 운동은 아니다)', () => {
    const ups = Array.from({ length: 50 }, (_, i) => i + 1).filter((n) => finishLevel(n).up)
    expect(ups).toEqual([7, 14, 21, 28, 35, 42, 49])
    // 0번째(있을 수 없는 입력)도 오르지 않는다 — levelOf가 음수를 0으로 본다
    expect(finishLevel(0).up).toBe(false)
  })
  it('주격 조사: 레벨 4·5·9·12 → 가, 3·6·10·11 → 이', () => {
    expect([4, 5, 9, 12].map((n) => finishLevel(n * 7 - 7).upTitle.replace(/^레벨 \d+(.) 됐어요$/, '$1'))).toEqual(['가', '가', '가', '가'])
    expect([3, 6, 10, 11].map((n) => finishLevel(n * 7 - 7).upTitle.replace(/^레벨 \d+(.) 됐어요$/, '$1'))).toEqual(['이', '이', '이', '이'])
  })
  it('ⓘ: 7칸 규칙 + 바벨 한 문장 — 그림을 바꾸는 곳 안내는 없다(고르기를 지웠다)', () => {
    expect(levelHelp()).toEqual({
      title: '어떻게 오르나요?',
      lines: [
        '운동을 마칠 때마다 7칸 중 한 칸이 차요. 7칸이 다 차면 레벨이 1 올라요. 쉬어도 줄지 않아요.',
        '레벨이 오를 때마다 원판을 조금씩 더 끼워요.',
      ],
    })
  })
})
