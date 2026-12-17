import { orderDeviations, weeklyVolume } from '../core/derive'
import { PR_LABEL, detectPrs, topPrPerRecord } from '../core/pr'
import { progressionVerdicts, verdictText, type ProgressionVerdict } from '../core/progression'
import { exerciseLabel } from '../core/readModel'
import { parseRecordKey, type Exercise, type RoutineTemplate, type Session } from '../core/types'
import { isInverseKey, type WeightScaleMap } from '../core/weightScale'
import { Collapsible, ListRow, Section } from '../ui'
import { Panel } from '../ui/Panel'
import { RankedBars } from '../records/Charts'
import { BurnLine } from './BurnLine'
import { VerdictMark } from './VerdictLine'

export function WorkoutSummary({ session, sessions, routine, catalog, scales, hints }: {
  session: Session
  sessions: Session[]
  routine: RoutineTemplate
  catalog: Map<string, Exercise>
  scales: WeightScaleMap
  /** 설정 "증량·감량 제안"(v2.9 ⓪c). 끄면 다음 운동 참고(판정)를 보이지 않는다 */
  hints: boolean
}) {
  const name = (key: string) => exerciseLabel(catalog, parseRecordKey(key).exerciseId)
  const inverse = (key: string) => isInverseKey(catalog, key)
  const milestones = topPrPerRecord(detectPrs(sessions, session, inverse))
  const verdicts = hints ? progressionVerdicts(session, routine, sessions, scales, catalog) : new Map<string, ProgressionVerdict>()
  const changes = orderDeviations(session).filter((item) => item.shift !== 0)
  const order = session.entries.filter((e) => e.performedOrder !== null).sort((a, b) => (a.performedOrder ?? 0) - (b.performedOrder ?? 0))

  const areas = Object.entries(weeklyVolume([session], routine, session.date).sets)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'))
    .map(([label, value]) => ({ id: label, label, value }))

  return <>
    <Section><Panel><BurnLine session={session} /></Panel></Section>
    {areas.length > 0 && <Section title="이 운동의 부위별 세트"><Panel>
      <RankedBars rows={areas} unit="세트" />
    </Panel></Section>}
    {milestones.length > 0 && <Section title="개인 최고 기록">
      {milestones.map((row) => <ListRow key={row.recordKey} title={name(row.recordKey)} icon="chart" value={PR_LABEL[row.kind]} />)}
    </Section>}
    {order.length > 0 && <Section><Collapsible title="수행 순서">
      {order.map((entry, index) => {
        const change = changes.find(({ entry: changed }) => changed.recordKey === entry.recordKey)
        return <ListRow key={entry.recordKey} title={name(entry.recordKey)} value={`${index + 1}번째`}
          description={change && `계획보다 ${Math.abs(change.shift)}칸 ${change.shift < 0 ? '앞' : '뒤'}`}
          />
      })}
    </Collapsible></Section>}
    {verdicts.size > 0 && <Section><Collapsible title="다음 운동 참고">
      {/* 줄마다 운동 중 안내 줄과 같은 표시(↑ 초록 원·↓ 회색 원·보류 ○) — PLAN v2.9 B12. 표시는 보이스오버가 앞말(증량 제안·감량 제안·참고)로 읽는다 */}
      {[...verdicts].map(([key, verdict]) => <ListRow key={key} title={name(key)} leading={<VerdictMark kind={verdict.kind} spoken />}
        description={verdictText(verdict, inverse(key))} />)}
    </Collapsible></Section>}
  </>
}
