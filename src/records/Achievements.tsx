import { useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { ACHIEVEMENT_UNIT, achievementLabel, achievements, type Achievement } from '../core/achievements'
import { calendarDayLabel, todayLocal } from '../core/dates'
import { buildDietData } from '../core/readModel'
import { isInverseKey } from '../core/weightScale'
import type { useRecords } from '../state/store'
import { Collapsible, PageSheet, Panel, ProgressBar, Section, Text, useTheme } from '../ui'
import { Medal } from './Medal'
import { medalCaption, medalLabel, metalName, nextText, shelfRest } from './medalText'

type Tables = NonNullable<ReturnType<typeof useRecords>['tables']>

const TITLE = { workouts: '운동 횟수', streak: '주 연속', steadyWeeks: '꾸준한 주', comeback: '다시 시작', prs: '새 기록', volume: '누적 무게', cardio: '유산소 시간', diet: '식단 기록한 날' } as const
/** 줄마다 있던 뜻 설명은 메달 상세로 옮겼다 */
const MEANING: Partial<Record<Achievement['kind'], string>> = {
  streak: '주 연속은 한 주에 한 번이라도 운동을 마치면 이어져요.',
  prs: '새 기록은 운동을 마칠 때 보여 준 최고 무게·반복 기록이에요.',
}

type Chosen = { a: Achievement; tier: number }

/** 진열장 한 칸 = 버튼 하나. 잠금(다음 단계)은 메달 밑에 진행 막대 */
function Cell({ a, tier, date, onPress }: { a: Achievement; tier: number; date: string | null; onPress: () => void }) {
  const t = useTheme()
  const size = t.space[12] * 1.5
  const earned = date !== null
  return <Pressable accessibilityRole="button" accessibilityLabel={medalLabel(a, tier, date)} onPress={onPress}
    style={({ pressed }) => ({ width: size + t.space[6], alignItems: 'center', gap: t.space[1], paddingVertical: t.space[1],
      borderRadius: t.radius.element, backgroundColor: pressed ? t.colors.overlayPressed : 'transparent' })}>
    <Medal kind={a.kind} tier={tier} earned={earned} size={size} />
    <Text variant="footnote" tone={earned ? 'primary' : 'secondary'} strong={earned} numeric style={{ textAlign: 'center' }}>{medalCaption(a.kind, tier, earned)}</Text>
    {!earned && <View style={{ alignSelf: 'stretch', paddingHorizontal: t.space[2] }}><ProgressBar value={a.value / tier} thin /></View>}
  </Pressable>
}

/** 받은 메달 전부(받은 날과 함께) + 다음 단계 하나(잠금). 그다음 단계들은 "+n개" */
function Shelf({ a, open, value }: { a: Achievement; open: (pick: Chosen) => void; value?: boolean }) {
  const t = useTheme()
  const rest = shelfRest(a)
  return <>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2] }}>
      {a.earned.map(({ tier, date }) => <Cell key={tier} a={a} tier={tier} date={date} onPress={() => open({ a, tier })} />)}
      {a.next !== null && <Cell a={a} tier={a.next} date={null} onPress={() => open({ a, tier: a.next! })} />}
      {rest > 0 && <Text variant="footnote" tone="secondary" numeric accessibilityLabel={`그다음 메달 ${rest}개`}>+{rest}개</Text>}
    </View>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: t.space[2] }}>
      <Text variant="footnote" tone="secondary" numeric style={{ flexShrink: 1 }}>{nextText(a)}</Text>
      {/* 지금 값(주 연속은 지금 이어지는 주) — 모든 단계를 받아도 누적이 보이게. 부위는 줄 머리에 있다 */}
      {value && <Text numeric strong>{a.value.toLocaleString()}{ACHIEVEMENT_UNIT[a.kind]}</Text>}
    </View>
  </>
}

function Detail({ pick: { a, tier }, close }: { pick: Chosen; close: () => void }) {
  const t = useTheme()
  const got = a.earned.find((e) => e.tier === tier)
  return <PageSheet title={achievementLabel(a, tier)} close={close}>
    <View style={{ alignItems: 'center', gap: t.space[2] }}>
      <Medal kind={a.kind} tier={tier} earned={got !== undefined} size={t.space[12] * 4} />
      <Text variant="title3" strong numeric>{got ? metalName(a.kind, tier) : '아직 못 받았어요'}</Text>
      {got && <Text tone="secondary" numeric>{calendarDayLabel(got.date)}에 받았어요</Text>}
    </View>
    {!got && <View style={{ gap: t.space[2] }}>
      <ProgressBar value={a.value / tier} label={nextText(a)} />
      <Text tone="secondary" numeric>{nextText(a)}</Text>
    </View>}
    {MEANING[a.kind] && <Text variant="footnote" tone="secondary">{MEANING[a.kind]}</Text>}
  </PageSheet>
}

/** 분석 탭 '업적' = 메달 진열장 — 모든 루틴의 기록으로 센다(지운 루틴 기록 포함, PLAN v2.8 GR4) */
export function Achievements({ tables }: { tables: Tables }) {
  const t = useTheme()
  const [pick, setPick] = useState<Chosen | null>(null)
  const list = useMemo(() => {
    const catalog = new Map(tables.exercises.map((e) => [e.id, e]))
    // 식단은 캘린더와 같은 정규화된 날 — 이미 읽은 tables에서 만든다(새 조회 없음, R17)
    const diet = buildDietData({ plans: tables.dietPlans, rawDays: tables.dietDays, settings: tables.settings, sessions: tables.sessions })
    return achievements(tables.sessions, catalog, todayLocal(), (key) => isInverseKey(catalog, key), { plans: diet.plans, days: diet.days })
  }, [tables.sessions, tables.exercises, tables.dietPlans, tables.dietDays, tables.settings])
  const main = list.filter((a) => a.kind !== 'muscle')
  const muscles = list.filter((a) => a.kind === 'muscle')
  return <>
    {main.map((a) => <Section key={a.kind} title={TITLE[a.kind as keyof typeof TITLE]}><Panel>
      <Shelf a={a} open={setPick} value />
    </Panel></Section>)}
    {muscles.length > 0 && <Section><Collapsible title={`부위별 누적 세트 ${muscles.length}곳`}><Panel>
      {muscles.map((a) => <View key={a.muscle} style={{ gap: t.space[1] }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text>{a.muscle}</Text>
          <Text numeric strong>{a.value.toLocaleString()}{ACHIEVEMENT_UNIT[a.kind]}</Text>
        </View>
        <Shelf a={a} open={setPick} />
      </View>)}
    </Panel></Collapsible></Section>}
    {pick && <Detail pick={pick} close={() => setPick(null)} />}
  </>
}
