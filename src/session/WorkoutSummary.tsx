import { compensationEntriesOf } from '../core/compensationWatch'
import { orderDeviations, weeklyVolume } from '../core/derive'
import { PR_LABEL, detectPrs, topPrPerRecord } from '../core/pr'
import { entryJudgesByRir, holdReasonText, progressionVerdicts } from '../core/progression'
import { exerciseLabel } from '../core/readModel'
import { parseRecordKey, type Exercise, type Phase, type RoutineTemplate, type Session } from '../core/types'
import { formatProgression, isInverseKey, type WeightScaleMap } from '../core/weightScale'
import { Collapsible, ListRow, Section } from '../ui'
import { Panel } from '../ui/Panel'
import { RankedBars } from '../records/Charts'

export function WorkoutSummary({ session, sessions, routine, catalog, phase, scales }: {
  session: Session
  sessions: Session[]
  routine: RoutineTemplate
  catalog: Map<string, Exercise>
  phase: Phase
  scales: WeightScaleMap
}) {
  const name = (key: string) => exerciseLabel(catalog, parseRecordKey(key).exerciseId)
  const inverse = (key: string) => isInverseKey(catalog, key)
  const milestones = topPrPerRecord(detectPrs(sessions, session, inverse))
  const verdicts = progressionVerdicts(session, routine, phase, scales, catalog)
  const changes = orderDeviations(session).filter((item) => item.shift !== 0)
  const order = session.entries.filter((e) => e.performedOrder !== null).sort((a, b) => (a.performedOrder ?? 0) - (b.performedOrder ?? 0))

  const areas = Object.entries(weeklyVolume([session], routine, session.date).sets)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'))
    .map(([label, value]) => ({ id: label, label, value }))

  return <>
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
          divider={index < order.length - 1} />
      })}
    </Collapsible></Section>}
    {verdicts.size > 0 && <Section><Collapsible title="다음 운동 참고">
      {[...verdicts].map(([key, verdict]) => <ListRow key={key} title={name(key)}
        description={verdict.kind === 'hold' ? holdReasonText(verdict.reason) : entryJudgesByRir(routine, session, key)
          ? '반복수·RIR 조건 충족 · 기구 최소 단위로 증량 검토'
          : formatProgression(verdict.from, verdict.to, inverse(key))} />)}
    </Collapsible></Section>}
    {compensationEntriesOf(session).length > 0 && <Section title="보상작용">
      {compensationEntriesOf(session).map((entry) => <ListRow key={entry.recordKey} title={name(entry.recordKey)} description={entry.note} />)}
    </Section>}
  </>
}
