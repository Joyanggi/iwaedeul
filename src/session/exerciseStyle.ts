import type { RoutineExercise } from '../core/types'
import type { IconName } from '../ui/Icon'

/**
 * 운동 방식의 화면 이름·그림·뜻(PLAN v2.8 GR5). 데이터 값은 `'A' | 'B' | 'core'` 그대로이고 내보내기도 A·B 글자를 쓴다.
 * "A그룹·B그룹"은 묶음(슈퍼세트)이 아니라 종목의 방식이다 — 템포·감각 점수·조기 디로드·회복 가이드가 이 값으로 갈린다.
 */
export const EXERCISE_STYLE: Record<RoutineExercise['group'], { label: string; icon: IconName; hint: string }> = {
  A: { label: '주력', icon: 'strength', hint: '무게를 올려 가는 주 종목' },
  B: { label: '감각', icon: 'target', hint: '감각 점수로 보는 고립 종목' },
  core: { label: '코어', icon: 'core', hint: '코어 보조 종목' },
}

/**
 * 이 세션 종목들의 방식이 두 가지 이상인가 — 그때만 카드에 방식 배지를 붙인다(전부 같으면 모든 카드에 같은 배지가 붙는 소음).
 * 유산소 줄의 `group`은 쓰지 않는 기본값 `'A'`라 세지 않고, 계획 줄을 못 찾은 종목(`undefined`)도 세지 않는다.
 */
export function hasMixedStyles(lines: (RoutineExercise | undefined)[]): boolean {
  return new Set(lines.flatMap((line) => (line && !line.cardio ? [line.group] : []))).size >= 2
}
