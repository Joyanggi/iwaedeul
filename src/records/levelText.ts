import { barbellPlates, levelOf, levelRise } from '../core/level'

// 내 레벨 글자(PLAN v2.9 DS10). 그림은 바벨 하나(#162 4차 — 웨이트 스택·케틀벨·고르기를 지웠다), 문구는 PLAN 문구 + ⑪b 지휘자 결정 2·3

/** 숫자 뒤 주격 조사 — 끝자리를 읽은 소리(2 이·4 사·5 오·9 구는 받침 없음, 0으로 끝나면 십·백·천 받침 있음) */
const subject = (n: number) => [2, 4, 5, 9].includes(n % 10) ? '가' : '이'

/** 굵게 쓸 가운데 조각이 있는 한 줄 [앞, 굵게, 뒤] */
type Parts = [string, string, string]

/** 카드 부제 뒤쪽 — 바벨 그림이 지금 무엇을 보여 주나 */
function artDetail(level: number) {
  const count = barbellPlates(level).length
  return count === 0 ? '아직 빈 봉이에요' : `한쪽에 원판 ${count}장을 끼웠어요`
}

/** 분석 › 메달 '내 레벨' 카드(시안 compare-medals) */
export function myLevelText(count: number) {
  const { level, toNext } = levelOf(count)
  return {
    title: `레벨 ${level}`,
    detail: `운동 ${count}번 · ${artDetail(level)}`,
    next: `레벨 ${level + 1}까지`,
    remain: ['운동 ', `${toNext}번`, ` 더 하면 레벨 ${level + 1}`] as Parts,
    label: `내 레벨 ${level}, 운동 ${count}번, 다음 레벨까지 운동 ${toNext}번`,
  }
}

/** 레벨이 오른 날 카드 둘째 줄 — 그림에서 바뀐 것(levelRise) */
const riseText = (level: number) => ({
  more: '원판을 더 끼웠어요',
  full: '봉이 가득 차서 숫자만 올라요',
})[levelRise(level)]

/**
 * 완료 화면(막 마친 운동, total = 이 운동까지 마친 운동 수). up = 이 운동을 뺀 계산보다 레벨이 올랐다(GR4 newlyEarned 방식).
 * 평범한 날은 한 줄 + 7칸 점, 오른 날은 카드 글자
 */
export function finishLevel(total: number) {
  const now = levelOf(total)
  const up = now.level > levelOf(total - 1).level
  const next = now.level + 1
  return {
    ...now,
    up,
    line: (now.toNext === 1
      ? [`레벨 ${now.level} · 오늘 한 칸 채웠어요 · 레벨 ${next}까지 `, '운동 1번', ' 남았어요']
      : [`레벨 ${now.level} · 오늘 한 칸 채웠어요 · 레벨 ${next}까지 `, `운동 ${now.toNext}번`, '']) as Parts,
    chip: `레벨 ${now.level}`,
    upTitle: `레벨 ${now.level}${subject(now.level)} 됐어요`,
    upDetail: riseText(now.level),
  }
}

/** ⓘ "어떻게 오르나요?"(DS10): 규칙 + 바벨 한 문장 */
export const levelHelp = () => ({
  title: '어떻게 오르나요?',
  lines: [
    '운동을 마칠 때마다 7칸 중 한 칸이 차요. 7칸이 다 차면 레벨이 1 올라요. 쉬어도 줄지 않아요.',
    '레벨이 오를 때마다 원판을 조금씩 더 끼워요.',
  ],
})
