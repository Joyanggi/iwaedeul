import { setOrdinal } from '../core/focusNavigation'
import type { Session, SetRecord } from '../core/types'

/** 지금 할 세트의 완료 버튼 글자 — SetInputs `doneTitle`과 같다("3세트 완료"·"워밍업 1 완료"). 할 세트가 없으면(유산소·다 끝난 종목) null */
export function doneButtonLabel(sets: SetRecord[]): string | null {
  const index = sets.findIndex((set) => !set.done)
  if (index < 0) return null
  return sets[index].warmup ? `워밍업 ${setOrdinal(sets, index)} 완료` : `${setOrdinal(sets, index)}세트 완료`
}

/** 첫 운동 팁(PLAN v2.9 7절). ①은 "무게와 횟수를 맞추고"로 시작해 ②③으로 이어지는 한 흐름이다. PLAN 글의 'n세트 완료'는 자리표라 실제 버튼 글자로 보여 준다(지휘자 결정) */
export function firstWorkoutTips(doneLabel: string | null): readonly string[] {
  return ['무게와 횟수를 맞추고', doneLabel ? `'${doneLabel}'를 누르면 세트 끝, 쉬는 시간이 시작돼요` : '세트를 끝낼 때마다 완료를 누르면 쉬는 시간이 시작돼요', "다 하면 오른쪽 위 '마치기'"]
}

/** 파생 — 끝낸 운동이 하나도 없는 동안 하는 열린 운동일 때만. 저장하는 값이 없다(두 번째 운동부터는 저절로 사라진다) */
export function isFirstWorkout(sessions: Session[], current: Session): boolean {
  return !current.endedAt && sessions.every((session) => session.id === current.id || !session.endedAt)
}

/** 누르면 다음 팁, 마지막이면 닫힘(null) */
export function nextTipIndex(index: number, count: number): number | null {
  return index + 1 < count ? index + 1 : null
}
