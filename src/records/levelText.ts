import { barbellPlates, kettlebellStage, levelOf, levelRise, type LevelArtKind } from '../core/level'

// 내 레벨 글자(PLAN v2.9 DS10). 레벨 숫자·완료 화면 한 줄·보이스오버는 세 그림이 같고 그림 말만 다르다(R18).
// 웨이트 스택은 시안 문구(⑪ 지휘자 결정), 케틀벨·바벨은 PLAN 문구 + ⑪b 지휘자 결정 2·3(PLAN에 없던 레벨)

/** 숫자 뒤 주격 조사 — 끝자리를 읽은 소리(2 이·4 사·5 오·9 구는 받침 없음, 0으로 끝나면 십·백·천 받침 있음) */
const subject = (n: number) => [2, 4, 5, 9].includes(n % 10) ? '가' : '이'

/** 굵게 쓸 가운데 조각이 있는 한 줄 [앞, 굵게, 뒤] */
type Parts = [string, string, string]

/** 카드 부제 뒤쪽 — 그림이 지금 무엇을 보여 주나 */
function artDetail(art: LevelArtKind, level: number) {
  if (art === 'kettlebell') {
    const { done } = kettlebellStage(level)
    return done === 0 ? `${level}번 케틀벨을 들고 있어요` : `${level}번 케틀벨 · 다 키운 케틀벨 ${done}개`
  }
  if (art === 'barbell') {
    const count = barbellPlates(level).length
    return count === 0 ? '아직 빈 봉이에요' : `한쪽에 원판 ${count}장을 끼웠어요`
  }
  return `핀을 ${level}번 판에 꽂았어요`
}

/** 분석 › 메달 '내 레벨' 카드(시안 compare-medals). remain이 null이면 웨이트 스택의 기록 0 — 그 자리에 first */
export function myLevelText(count: number, art: LevelArtKind) {
  const { level, toNext } = levelOf(count)
  const stack = art === 'stack'
  return {
    title: `레벨 ${level}`,
    detail: `운동 ${count}번 · ${artDetail(art, level)}`,
    next: stack ? `${level + 1}번 판까지` : `레벨 ${level + 1}까지`,
    remain: stack && count === 0 ? null : ['운동 ', `${toNext}번`, stack ? ' 더 하면 핀이 내려가요' : ` 더 하면 레벨 ${level + 1}`] as Parts,
    first: '첫 운동을 마치면 판이 차기 시작해요',
    label: `내 레벨 ${level}, 운동 ${count}번, 다음 레벨까지 운동 ${toNext}번`,
  }
}

/** 레벨이 오른 날 카드 둘째 줄 — 그림에서 바뀐 것(levelRise) */
const riseText = (art: LevelArtKind, level: number) => ({
  pin: `${level}번 판을 다 채워서 핀이 한 칸 내려갔어요`,
  grow: '케틀벨이 한 단계 커졌어요',
  done: '케틀벨 하나를 다 키웠어요',
  number: '케틀벨 숫자가 바뀌었어요',
  more: '원판을 더 끼웠어요',
  full: '봉이 가득 차서 숫자만 올라요',
})[levelRise(art, level)]

/**
 * 완료 화면(막 마친 운동, total = 이 운동까지 마친 운동 수). up = 이 운동을 뺀 계산보다 레벨이 올랐다(GR4 newlyEarned 방식).
 * 평범한 날은 한 줄 + 7칸 점, 오른 날은 카드 글자
 */
export function finishLevel(total: number, art: LevelArtKind) {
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
    upDetail: riseText(art, now.level),
  }
}

/** 설정 › 화면 › 레벨 그림 고르는 화면의 세 줄(PLAN DS10 표) */
export const LEVEL_ART_CHOICES: { value: LevelArtKind; name: string; description: string }[] = [
  { value: 'stack', name: '웨이트 스택', description: '판 번호가 레벨이에요. 핀이 지금 판에 꽂혀 있어요' },
  { value: 'kettlebell', name: '케틀벨', description: '레벨마다 케틀벨이 커지고, 12레벨마다 하나를 다 키워요' },
  { value: 'barbell', name: '바벨', description: '레벨마다 원판을 조금씩 더 끼워요' },
]

const HELP_ART: Record<LevelArtKind, string> = {
  stack: '다음 판을 다 채우면 핀이 한 칸 아래 판으로 내려가요.',
  kettlebell: '레벨이 오를 때마다 케틀벨이 한 단계 커지고, 12레벨마다 하나를 다 키워요.',
  barbell: '레벨이 오를 때마다 원판을 조금씩 더 끼워요.',
}

/** ⓘ "어떻게 오르나요?"(DS10): 규칙 + 그림별 한 문장 + 그림을 바꾸는 곳 */
export const levelHelp = (art: LevelArtKind) => ({
  title: '어떻게 오르나요?',
  lines: [
    '운동을 마칠 때마다 7칸 중 한 칸이 차요. 7칸이 다 차면 레벨이 1 올라요. 쉬어도 줄지 않아요.',
    HELP_ART[art],
    '그림은 설정 › 화면 › 레벨 그림에서 바꿀 수 있어요.',
  ],
})
