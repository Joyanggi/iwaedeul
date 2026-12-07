export function normalizeCatalogSearch(value: string): string {
  return value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
}

/** 초성만 친 검색어인지(예: ㅅㅋㅌ). 정규화(NFKC)가 호환 자모를 첫소리 자모(U+1100~)로 바꾼다 */
export function isInitialsQuery(compacted: string): boolean {
  return /^[\u1100-\u1112]+$/.test(compacted)
}

/** 정규화한 이름의 한글 음절을 첫소리 자모로 바꾼다(그 밖의 글자는 그대로) — 초성 검색용 */
export function initialsOf(compacted: string): string {
  return compacted.replace(/[\uAC00-\uD7A3]/g, (ch) => String.fromCharCode(0x1100 + Math.floor((ch.charCodeAt(0) - 0xac00) / 588)))
}
