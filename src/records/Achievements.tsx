import { useMemo } from 'react'
import { View } from 'react-native'
import { ACHIEVEMENT_UNIT, achievementLabel, achievements, type Achievement } from '../core/achievements'
import { calendarDayLabel, todayLocal } from '../core/dates'
import { isInverseKey } from '../core/weightScale'
import type { useRecords } from '../state/store'
import { Collapsible, Panel, ProgressBar, Section, Text, useTheme } from '../ui'

type Tables = NonNullable<ReturnType<typeof useRecords>['tables']>

const TITLE = { workouts: '운동 횟수', streak: '주 연속', prs: '새 기록' } as const

function Row({ a }: { a: Achievement }) {
  const t = useTheme()
  const unit = ACHIEVEMENT_UNIT[a.kind]
  const title = a.kind === 'muscle' ? a.muscle : TITLE[a.kind]
  const left = a.next === null ? '모든 단계를 받았어요'
    : `${a.kind === 'muscle' ? `${a.next}${unit}` : achievementLabel(a, a.next)}까지 ${(a.next - a.value).toLocaleString()}${unit}`
  return <View style={{ gap: t.space[1] }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text>{title}</Text>
      <Text numeric strong>{a.value.toLocaleString()}{unit}</Text>
    </View>
    {a.next !== null && <ProgressBar value={a.value / a.next} thin label={left} />}
    <Text variant="footnote" tone="secondary" numeric>{left}</Text>
    {a.reached && <Text variant="footnote" tone="success" numeric>{achievementLabel(a, a.reached.tier)} · {calendarDayLabel(a.reached.date)}</Text>}
  </View>
}

/** 분석 탭 '업적' — 모든 루틴의 기록으로 센다(지운 루틴 기록 포함) */
export function Achievements({ tables }: { tables: Tables }) {
  const list = useMemo(() => {
    const catalog = new Map(tables.exercises.map((e) => [e.id, e]))
    return achievements(tables.sessions, catalog, todayLocal(), (key) => isInverseKey(catalog, key))
  }, [tables.sessions, tables.exercises])
  const main = list.filter((a) => a.kind !== 'muscle')
  const muscles = list.filter((a) => a.kind === 'muscle')
  return <>
    <Section title="업적"><Panel>
      {main.map((a) => <Row key={a.kind} a={a} />)}
      <Text variant="footnote" tone="secondary">주 연속은 한 주에 한 번이라도 운동을 마치면 이어져요. 새 기록은 운동을 마칠 때 보여 준 최고 무게·반복 기록이에요.</Text>
    </Panel></Section>
    {muscles.length > 0 && <Section><Collapsible title={`부위별 누적 세트 ${muscles.length}곳`}><Panel>
      {muscles.map((a) => <Row key={a.muscle} a={a} />)}
    </Panel></Collapsible></Section>}
  </>
}
