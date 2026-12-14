// PLAN v2.9 DS10 — 내 레벨 글자(화면은 RTL이 없어 순수 함수로 잠근다)
import { describe, expect, it } from 'vitest'
import { finishLevel, LEVEL_HELP, myLevelText } from './levelText'

describe('내 레벨 글자 (DS10, 시안 compare-medals)', () => {
  it('카드: 운동 45번 → "레벨 7" / "운동 45번 · 핀을 7번 판에 꽂았어요" / "8번 판까지" / "운동 4번 더 하면 핀이 내려가요"', () => {
    const text = myLevelText(45)
    expect([text.title, text.detail, text.next, text.remain?.join('')]).toEqual(['레벨 7', '운동 45번 · 핀을 7번 판에 꽂았어요', '8번 판까지', '운동 4번 더 하면 핀이 내려가요'])
    expect(text.remain?.[1]).toBe('4번')
  })
  it('카드: 기록 0 → 레벨 1, 1번 판, 마지막 줄 대신 "첫 운동을 마치면 판이 차기 시작해요"', () => {
    const text = myLevelText(0)
    expect([text.title, text.detail, text.next, text.remain]).toEqual(['레벨 1', '운동 0번 · 핀을 1번 판에 꽂았어요', '2번 판까지', null])
    expect(text.first).toBe('첫 운동을 마치면 판이 차기 시작해요')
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
  it('레벨 오름: 7번째 운동을 마치면 "레벨 2가 됐어요", 49번째는 "레벨 8이 됐어요" + "8번 판을 다 채워서 핀이 한 칸 내려갔어요"', () => {
    expect([finishLevel(7).up, finishLevel(7).upTitle]).toEqual([true, '레벨 2가 됐어요'])
    const f = finishLevel(49)
    expect([f.up, f.chip, f.upTitle, f.upDetail]).toEqual([true, '레벨 8', '레벨 8이 됐어요', '8번 판을 다 채워서 핀이 한 칸 내려갔어요'])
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
  it('ⓘ: 7칸 규칙·쉬어도 줄지 않음 + 웨이트 스택 한 문장, 없는 설정 화면을 말하지 않는다(⑪b가 더함)', () => {
    expect(LEVEL_HELP.title).toBe('어떻게 오르나요?')
    expect(LEVEL_HELP.lines[0]).toBe('운동을 마칠 때마다 7칸 중 한 칸이 차요. 7칸이 다 차면 레벨이 1 올라요. 쉬어도 줄지 않아요.')
    expect(LEVEL_HELP.lines.join(' ')).not.toMatch(/설정/)
  })
})
