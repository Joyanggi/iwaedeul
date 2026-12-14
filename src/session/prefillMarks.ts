import type { SetRecord } from '../core/types'

type Field = 'weight' | 'reps'
/**
 * 손댄 칸(PLAN v2.9 DS4 "미리 채운 값"): 종목 기록 키 → 세트 번째 → 칸. 손대지 않은 미리 채운 값은 흐리게 보인다.
 * 화면 상태로만 든다(저장하지 않는다) — 앱을 다시 열면 다시 흐려지지만 기록 값은 같다
 */
export type PrefillMarks = Readonly<Record<string, readonly (Partial<Record<Field, true>> | undefined)[]>>

/** 편집 앞뒤를 견줘 값이 바뀐 세트의 칸을 '만짐'으로 표시한다 — ±·입력·'지난번' 채우기와, 뒤 세트로 따라간 값까지 */
export function markEdited(marks: PrefillMarks, key: string, before: readonly SetRecord[], after: readonly SetRecord[]): PrefillMarks {
  if (before.length !== after.length) return marks
  const row = Array.from({ length: after.length }, (_, i) => marks[key]?.[i])
  let changed = false
  after.forEach((set, i) => {
    for (const field of ['weight', 'reps'] as const) {
      if (set[field] === before[i][field] || row[i]?.[field]) continue
      row[i] = { ...row[i], [field]: true }
      changed = true
    }
  })
  return changed ? { ...marks, [key]: row } : marks
}

/** 세트를 지우거나 앞에 워밍업을 넣으면 번째가 밀린다 — 표시가 옆 세트로 옮겨 가지 않게 같이 민다 */
export function shiftMarks(marks: PrefillMarks, key: string, change: { removed: number } | 'prepended'): PrefillMarks {
  const row = marks[key]
  if (!row) return marks
  return { ...marks, [key]: change === 'prepended' ? [undefined, ...row] : row.filter((_, i) => i !== change.removed) }
}

/** 대체 운동으로 바꾸면 그 기록 키의 세트를 새로 채운다 — 예전 표시를 버린다 */
export function dropMarks(marks: PrefillMarks, key: string): PrefillMarks {
  return key in marks ? Object.fromEntries(Object.entries(marks).filter(([k]) => k !== key)) : marks
}

export const touchedOf = (marks: PrefillMarks, key: string, index: number) => ({
  weight: Boolean(marks[key]?.[index]?.weight),
  reps: Boolean(marks[key]?.[index]?.reps),
})
