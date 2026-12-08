import { nextSetOf } from '../core/focusNavigation'
import { exerciseLabel } from '../core/readModel'
import { parseRecordKey, type Exercise, type Session } from '../core/types'
import { formatWeight } from '../core/weightScale'

/** 다음에 할 세트를 탭 바 위 줄·다이나믹 아일랜드·휴식 끝 알림에 같은 말로 적는다 */
export function describeNextSet(session: Session, catalog: Map<string, Exercise>) {
  const next = nextSetOf(session.entries)
  if (!next) return { done: true, title: '모든 세트 완료', detail: '운동 화면에서 마치기', text: '모든 세트 완료 · 운동 화면에서 마치기' }
  const title = exerciseLabel(catalog, parseRecordKey(next.recordKey).exerciseId)
  const detail = next.cardio ? `유산소 ${next.cardio.minutes}분`
    : `${next.set.warmup ? '워밍업' : '세트'} ${next.ordinal} · ${formatWeight(next.set.weight)}kg × ${next.set.reps}회`
  return { done: false, title, detail, text: `${title} · ${detail}` }
}

/** 휴식 끝 알림 본문 — 다 끝났으면 '다음 ·'을 붙이지 않는다 */
export function restNotice(session: Session, catalog: Map<string, Exercise>) {
  const next = describeNextSet(session, catalog)
  return next.done ? next.text : `다음 · ${next.text}`
}
