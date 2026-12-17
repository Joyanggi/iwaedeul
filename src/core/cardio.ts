import type { CardioRecord, Exercise, Session, SessionEntry } from './types'

/**
 * 카탈로그용 종목과 이전 유산소 이름의 대응표. 강도 예시는 중립 문구다(v2.7 사람 결정 6 — 개인 기구 설정값을 뺐다).
 * met: 소모 칼로리 어림(`burn.ts`, #162) — Compendium of Physical Activities 보통 강도 값(계단 9·자전거 7·걷기 3.5·달리기 8·로잉 7·기타 5, 트레드밀은 6km/h 빠른 걷기 5)
 */
const legacyTypes = [
  { name: '마이마운틴', id: 'my-mountain', intensityHint: '속도 또는 강도', met: 9 },
  { name: '천국의 계단', id: 'stairs', intensityHint: '속도 또는 강도', met: 9 },
  { name: '자전거', id: 'bike', intensityHint: '속도 또는 강도', met: 7 },
  { name: '트레드밀', id: 'treadmill', intensityHint: '6km/h', met: 5 },
  { name: '기타', id: 'other', intensityHint: '강도', met: 5 },
] as const

const cardioCatalog = [
  ...legacyTypes,
  { name: '걷기', id: 'walking', intensityHint: '속도 또는 강도', met: 3.5 },
  { name: '러닝', id: 'running', intensityHint: '속도 또는 강도', met: 8 },
  { name: '로잉', id: 'rowing', intensityHint: '속도 또는 강도', met: 7 },
] as const

export const CARDIO_TYPES = legacyTypes.map(({ name, intensityHint }) => ({ name, intensityHint }))

/** 최근 세션에서 쓴 유산소 종류 최대 3개(최신순, 중복 없음) (PLAN v2.7 5.3 — 옛 짐박스 버튼을 기록에서 파생) */
export function recentCardioTypes(sessions: Session[]): string[] {
  const out: string[] = []
  const latest = [...sessions].sort((a, b) => b.date.localeCompare(a.date) || b.startedAt.localeCompare(a.startedAt))
  for (const session of latest) {
    for (const type of [session.cardio?.type, ...session.entries.map((entry) => entry.cardio?.type)]) {
      const name = type?.trim()
      if (name && !out.includes(name)) out.push(name)
      if (out.length === 3) return out
    }
  }
  return out
}

/** 유산소 버튼 줄: 최근 종류 다음에 기본 종류의 나머지 */
export function cardioOptions(sessions: Session[]): string[] {
  const recent = recentCardioTypes(sessions)
  return [...recent, ...CARDIO_TYPES.map((x) => x.name).filter((name) => !recent.includes(name))]
}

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
  cardioType: name, cueTip: '', catalog: { primary: ['유산소'] },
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

function cardioCatalogOf(type: string) {
  return cardioCatalog.find((option) => option.name === type.trim() ||
    (type.trim() === '달리기' && option.id === 'running') || (type.trim() === '스텝밀' && option.id === 'stairs'))
}

export function legacyCardioExerciseId(type: string) {
  return `cardio-${cardioCatalogOf(type)?.id ?? 'other'}`
}

/** 유산소 종류의 MET. 목록에 없는 이름(직접 적은 종류)은 기타 5 */
export function cardioMet(type: string): number {
  return cardioCatalogOf(type)?.met ?? 5
}
