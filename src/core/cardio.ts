import type { CardioRecord, Exercise, Session, SessionEntry } from './types'

/** 카탈로그용 종목과 이전 유산소 이름의 대응표 */
const legacyTypes = [
  { name: '마이마운틴', id: 'my-mountain', intensityHint: '25/3.8' },
  { name: '천국의 계단', id: 'stairs', intensityHint: '4단계' },
  { name: '자전거', id: 'bike', intensityHint: '레벨 8' },
  { name: '트레드밀', id: 'treadmill', intensityHint: '6km/h' },
  { name: '기타', id: 'other', intensityHint: '강도' },
] as const

const cardioCatalog = [
  ...legacyTypes,
  { name: '걷기', id: 'walking', intensityHint: '속도 또는 강도' },
  { name: '러닝', id: 'running', intensityHint: '속도 또는 강도' },
  { name: '로잉', id: 'rowing', intensityHint: '속도 또는 강도' },
] as const

export const CARDIO_TYPES = legacyTypes.map(({ name, intensityHint }) => ({ name, intensityHint }))

/** 목록에 없는 종류(옛 기록·가져오기)는 '강도' */
export function intensityHintFor(type: string): string {
  return legacyTypes.find((t) => t.name === type)?.intensityHint ?? '강도'
}

/** 유산소 한 줄 — 내보내기·기록 탭·요약이 같이 쓴다 */
export function cardioText(c: CardioRecord): string {
  const intensity = c.note?.trim()
  const time = intensity ? `${c.type} · 강도 ${intensity} · ${c.minutes}분` : `${c.type} ${c.minutes}분`
  return c.distanceKm ? `${time} · ${c.distanceKm}km` : time
}

export const CARDIO_EXERCISES: Exercise[] = cardioCatalog.map(({ name, id }) => ({
  id: `cardio-${id}`, name: id === 'other' ? '기타 유산소' : name, shortName: id === 'other' ? '기타 유산소' : name,
  cardioType: name, cueTip: '', compensationSigns: [], catalog: { primary: ['유산소'] },
}))

export function completedEntryCardio(entry: SessionEntry) {
  const cardio = entry.cardio
  return !entry.skipped && cardio?.done && Number.isFinite(cardio.minutes) && cardio.minutes > 0 ? cardio : undefined
}

export function completedCardio(session: Session): CardioRecord[] {
  const records: CardioRecord[] = session.entries.flatMap((entry) => completedEntryCardio(entry) ?? [])
  if (session.cardio && Number.isFinite(session.cardio.minutes) && session.cardio.minutes > 0) records.push(session.cardio)
  return records
}

export function legacyCardioExerciseId(type: string) {
  const matched = cardioCatalog.find((option) => option.name === type.trim() ||
    (type.trim() === '달리기' && option.id === 'running') || (type.trim() === '스텝밀' && option.id === 'stairs'))
  return `cardio-${matched?.id ?? 'other'}`
}
