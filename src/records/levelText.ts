import { levelOf } from '../core/level'

// 내 레벨 글자(PLAN v2.9 DS10). 웨이트 스택(기본 그림)의 말 — 케틀벨·바벨 말은 ⑪b가 그림별로 더한다(지휘자 결정 2026-12-14: 시안 문구)

/** 숫자 뒤 주격 조사 — 끝자리를 읽은 소리(2 이·4 사·5 오·9 구는 받침 없음, 0으로 끝나면 십·백·천 받침 있음) */
const subject = (n: number) => [2, 4, 5, 9].includes(n % 10) ? '가' : '이'

/** 굵게 쓸 가운데 조각이 있는 한 줄 [앞, 굵게, 뒤] */
type Parts = [string, string, string]

/** 분석 › 메달 '내 레벨' 카드(시안 compare-medals). remain이 null이면 기록 0 — 그 자리에 first */
export function myLevelText(count: number) {
  const { level, toNext } = levelOf(count)
  return {
    title: `레벨 ${level}`,
    detail: `운동 ${count}번 · 핀을 ${level}번 판에 꽂았어요`,
    next: `${level + 1}번 판까지`,
    remain: count === 0 ? null : ['운동 ', `${toNext}번`, ' 더 하면 핀이 내려가요'] as Parts,
    first: '첫 운동을 마치면 판이 차기 시작해요',
    label: `내 레벨 ${level}, 운동 ${count}번, 다음 레벨까지 운동 ${toNext}번`,
  }
}

/**
 * 완료 화면(막 마친 운동, total = 이 운동까지 마친 운동 수). up = 이 운동을 뺀 계산보다 레벨이 올랐다(GR4 newlyEarned 방식).
 * 평범한 날은 한 줄 + 7칸 점, 오른 날은 카드 글자
 */
export function finishLevel(total: number) {
  const now = levelOf(total)
  const up = total > 0 && now.level > levelOf(total - 1).level
  const next = now.level + 1
  return {
    ...now,
    up,
    line: (now.toNext === 1
      ? [`레벨 ${now.level} · 오늘 한 칸 채웠어요 · 레벨 ${next}까지 `, '운동 1번', ' 남았어요']
      : [`레벨 ${now.level} · 오늘 한 칸 채웠어요 · 레벨 ${next}까지 `, `운동 ${now.toNext}번`, '']) as Parts,
    chip: `레벨 ${now.level}`,
    upTitle: `레벨 ${now.level}${subject(now.level)} 됐어요`,
    upDetail: `${now.level}번 판을 다 채워서 핀이 한 칸 내려갔어요`,
  }
}

/**
 * ⓘ "어떻게 오르나요?"(DS10). 셋째 문장 "그림은 설정 › 화면 › 레벨 그림에서 바꿀 수 있어요."는 그 행이 생기는 ⑪b가 더한다 — 없는 화면을 말하지 않는다
 */
export const LEVEL_HELP = {
  title: '어떻게 오르나요?',
  lines: [
    '운동을 마칠 때마다 7칸 중 한 칸이 차요. 7칸이 다 차면 레벨이 1 올라요. 쉬어도 줄지 않아요.',
    '다음 판을 다 채우면 핀이 한 칸 아래 판으로 내려가요.',
  ],
}
