/**
 * 한국어 조사 선택.
 *
 * 내보낸 Markdown은 사용자가 반복해서 읽고 LLM에게 붙여넣는 문서다(§1).
 * "레터럴 레이즈을"처럼 틀린 조사가 매 세션 반복되면 눈에 거슬린다.
 * (§6 예시의 "레터럴을"은 자음으로 끝나서 우연히 맞았을 뿐이다)
 */

const HANGUL_START = 0xac00
const HANGUL_END = 0xd7a3
const JONGSEONG_COUNT = 28

/** 마지막 글자에 종성(받침)이 있는가. 한글이 아니면 null */
export function hasFinalConsonant(word: string): boolean | null {
  const last = word.trim().slice(-1)
  if (!last) return null
  const code = last.charCodeAt(0)
  if (code < HANGUL_START || code > HANGUL_END) return null
  return (code - HANGUL_START) % JONGSEONG_COUNT !== 0
}

/**
 * 목적격 조사. 받침 있으면 "을", 없으면 "를".
 * 한글이 아닌 경우(영문 종목명 등)는 "를"로 둔다 — 한국어에서 외래어 뒤 기본형에 가깝다.
 */
export function objectParticle(word: string): '을' | '를' {
  return hasFinalConsonant(word) === true ? '을' : '를'
}

/** 주격 조사. 받침 있으면 "이", 없으면 "가". */
export function subjectParticle(word: string): '이' | '가' {
  return hasFinalConsonant(word) === true ? '이' : '가'
}

export function withObjectParticle(word: string): string {
  return `${word}${objectParticle(word)}`
}

/** 방향 조사. 받침 있으면 "으로", 받침 없거나 ㄹ 받침이면 "로". 숫자는 읽는 소리로(영·삼·육 → "으로", 일·칠·팔은 ㄹ), 그 밖의 글자(영문 Day 이름 등)는 "로" */
export function directionParticle(word: string): '으로' | '로' {
  const last = word.trim().slice(-1)
  if (/[0-9]/.test(last)) return '036'.includes(last) ? '으로' : '로'
  if (hasFinalConsonant(word) !== true) return '로'
  // ㄹ 받침(종성 번호 8)은 "로" — "서울로"
  return (word.trim().slice(-1).charCodeAt(0) - HANGUL_START) % JONGSEONG_COUNT === 8 ? '로' : '으로'
}

const ONES = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉']
const TENS = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔']

/**
 * 고유어 수사(반복수 카운트 목소리, #162 5차 4절): 1 하나 · 11 열하나 · 20 스물 · 99 아흔아홉.
 * 셀 때 말하는 꼴이라 "한·두·세·네·스무"(단위 앞 꼴)가 아니라 "하나·둘·셋·넷·스물"이다. 1~99 밖·정수 아님은 아라비아 숫자 그대로
 */
export function nativeNumber(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 99) return String(n)
  return TENS[Math.floor(n / 10)] + ONES[n % 10]
}
