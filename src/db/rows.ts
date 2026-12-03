import type { DietDay, DietPlan, Exercise, ExerciseSetting, RoutineTemplate, Session, SettingRow } from '../core/types'

// 유일한 쓰기 변환. 승격 열은 여기서만 body(원래 객체)에서 만든다.
export const routineRow = (r: RoutineTemplate) => ({ id: r.id, body: r })
export const exerciseRow = (e: Exercise) => ({ id: e.id, body: e })
export const sessionRow = (s: Session) => ({
  id: s.id,
  date: s.date,
  dayId: s.dayId,
  routineId: s.routineId,
  mode: s.mode,
  startedAt: s.startedAt,
  endedAt: s.endedAt ?? null,
  body: s,
})
export const settingsRow = (r: SettingRow) => ({ key: r.key, body: r })
export const exerciseNoteRow = (n: ExerciseSetting) => ({ recordKey: n.recordKey, body: n })
export const dietPlanRow = (p: DietPlan) => ({ id: p.id, body: p })
export const dietDayRow = (d: DietDay) => ({ date: d.date, body: d })
