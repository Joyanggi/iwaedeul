import { useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { achievements, MEDAL_GROUP, tierText, type Achievement, type MedalGroup } from '../core/achievements'
import { calendarDayLabel, todayLocal } from '../core/dates'
import { buildDietData } from '../core/readModel'
import { RETURN_GAP_DAYS } from '../core/suggestNextDay'
import { isInverseKey } from '../core/weightScale'
import type { useRecords } from '../state/store'
import { Collapsible, Flame, PageSheet, Panel, ProgressBar, Section, Text, useTheme } from '../ui'
import { Medal } from './Medal'
import { medalCaption, medalLabel, medalLines, metalName, nextText, remainText, shelfRest, streakText, upcomingMedals } from './medalText'

type Tables = NonNullable<ReturnType<typeof useRecords>['tables']>

/** 묶음 = Section(PLAN v2.9 DS11). 안에서 종류마다 한 줄 */
const GROUP_TITLE: Record<MedalGroup, string> = { steady: '꾸준함', strength: '힘', body: '몸', diet: '식단' }
const GROUPS = Object.keys(GROUP_TITLE) as MedalGroup[]
const TITLE: Record<Exclude<Achievement['kind'], 'muscle'>, string> = {
  workouts: '운동 횟수', streak: '주 연속', steadyWeeks: '꾸준한 주', comeback: '다시 시작',
  prs: '새 기록', volume: '누적 무게', cardio: '유산소 시간', diet: '식단 기록한 날',
}
/** 줄마다 있던 뜻 설명은 메달 상세로 옮겼다 */
const MEANING: Partial<Record<Achievement['kind'], string>> = {
  streak: '주 연속은 한 주에 한 번이라도 운동을 마치면 이어져요.',
  steadyWeeks: '꾸준한 주는 월요일부터 일요일까지 운동을 두 번 이상 마친 주예요. 한 주를 쉬어도 줄지 않아요.',
  comeback: `근력 운동을 ${RETURN_GAP_DAYS}일 이상 쉬었다가 다시 하면 받아요.`,
  prs: '새 기록은 운동을 마칠 때 보여 준 최고 무게·반복 기록이에요.',
  volume: '누적 무게는 운동을 마칠 때 보여 준 들어 올린 무게를 모두 더한 값이에요.',
  cardio: '유산소 시간은 마친 유산소 운동의 시간을 모두 더한 값이에요.',
  diet: '식단 기록한 날은 음식이나 끼니를 하나라도 적은 날이에요.',
}

type Chosen = { a: Achievement; tier: number }

/** 진열장 한 칸 = 버튼 하나: 메달 + 이름 + "30번 · 동". 잠금(다음 단계)은 밑에 진행 막대 */
function Cell({ a, tier, date, onPress }: { a: Achievement; tier: number; date: string | null; onPress: () => void }) {
  const t = useTheme()
  const size = t.space[12] * 1.5
  const earned = date !== null
  return <Pressable accessibilityRole="button" accessibilityLabel={medalLabel(a, tier, date)} onPress={onPress}
    style={({ pressed }) => ({ width: size + t.space[6], alignItems: 'center', gap: t.space[1], paddingVertical: t.space[1],
      borderRadius: t.radius.element, backgroundColor: pressed ? t.colors.overlayPressed : 'transparent' })}>
    <Medal kind={a.kind} muscle={a.muscle} tier={tier} earned={earned} size={size} />
    <Text variant="footnote" tone={earned ? 'primary' : 'secondary'} strong={earned} style={{ textAlign: 'center' }}>{medalLines(a, tier).name}</Text>
    <Text variant="caption" tone="secondary" numeric style={{ textAlign: 'center' }}>{medalCaption(a.kind, tier, earned)}</Text>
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
      {value && <Text numeric strong>{tierText(a.kind, a.value)}</Text>}
    </View>
  </>
}

/** 곧 받을 메달 한 줄: 잠금 메달 + 이름·조건 + 진행 막대 + "2주 남았어요". 누르면 상세 */
function Upcoming({ a, open }: { a: Achievement; open: (pick: Chosen) => void }) {
  const t = useTheme()
  const tier = a.next!
  const { name, detail } = medalLines(a, tier)
  return <Pressable accessibilityRole="button" accessibilityLabel={medalLabel(a, tier, null)} onPress={() => open({ a, tier })}
    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.space[3], borderRadius: t.radius.element,
      backgroundColor: pressed ? t.colors.overlayPressed : 'transparent' })}>
    <Medal kind={a.kind} muscle={a.muscle} tier={tier} earned={false} size={t.space[12]} />
    <View style={{ flex: 1, gap: t.space[1] }}>
      <Text strong>{name}</Text>
      {detail !== null && <Text variant="footnote" tone="secondary" numeric>{detail}</Text>}
      <ProgressBar value={a.value / tier} thin />
      <Text variant="footnote" tone="secondary" numeric>{remainText(a)}</Text>
    </View>
  </Pressable>
}

function Detail({ pick: { a, tier }, close }: { pick: Chosen; close: () => void }) {
  const t = useTheme()
  const got = a.earned.find((e) => e.tier === tier)
  const { name, detail } = medalLines(a, tier)
  return <PageSheet title={name} close={close}>
    <View style={{ alignItems: 'center', gap: t.space[2] }}>
      <Medal kind={a.kind} muscle={a.muscle} tier={tier} earned={got !== undefined} size={t.space[12] * 4} />
      {detail !== null && <Text tone="secondary" numeric style={{ textAlign: 'center' }}>{detail}</Text>}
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

/**
 * 분석 탭 '메달' 진열장 — 모든 루틴의 기록으로 센다(지운 루틴 기록 포함, PLAN v2.8 GR4).
 * 맨 위 주 연속 문장 → 곧 받을 메달 3개 → 묶음 넷(꾸준함·힘·몸·식단, PLAN v2.9 DS11). 내 레벨 카드(DS10)는 맨 위에 붙는다
 */
export function Achievements({ tables }: { tables: Tables }) {
  const t = useTheme()
  const [pick, setPick] = useState<Chosen | null>(null)
  const list = useMemo(() => {
    const catalog = new Map(tables.exercises.map((e) => [e.id, e]))
    // 식단은 캘린더와 같은 정규화된 날 — 이미 읽은 tables에서 만든다(새 조회 없음, R17)
    const diet = buildDietData({ plans: tables.dietPlans, rawDays: tables.dietDays, settings: tables.settings, sessions: tables.sessions })
    return achievements(tables.sessions, catalog, todayLocal(), (key) => isInverseKey(catalog, key), { plans: diet.plans, days: diet.days })
  }, [tables.sessions, tables.exercises, tables.dietPlans, tables.dietDays, tables.settings])
  const streak = streakText(list.find((a) => a.kind === 'streak')?.value ?? 0)
  const muscles = list.filter((a) => a.kind === 'muscle')
  return <>
    {streak && <Section><Panel style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
      <Flame size={t.type.title2} />
      <Text style={{ flex: 1 }}><Text strong numeric>{streak}</Text><Text tone="secondary"> · 꾸준함이 쌓이고 있어요</Text></Text>
    </Panel></Section>}
    <Section title="곧 받을 메달"><Panel>
      {upcomingMedals(list).map((a) => <Upcoming key={`${a.kind}${a.muscle ?? ''}`} a={a} open={setPick} />)}
    </Panel></Section>
    {GROUPS.map((group) => <Section key={group} title={GROUP_TITLE[group]}>
      <Panel>
        {list.filter((a) => a.kind !== 'muscle' && MEDAL_GROUP[a.kind] === group).map((a) => <View key={a.kind} style={{ gap: t.space[2] }}>
          <Text variant="footnote" strong tone="secondary">{TITLE[a.kind as keyof typeof TITLE]}</Text>
          <Shelf a={a} open={setPick} value />
        </View>)}
      </Panel>
      {/* 부위는 지금처럼 접는다 — 몸 묶음 카드 아래쪽 */}
      {group === 'body' && muscles.length > 0 && <Collapsible title={`부위별 누적 세트 ${muscles.length}곳`}><Panel>
        {muscles.map((a) => <View key={a.muscle} style={{ gap: t.space[1] }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text>{a.muscle}</Text>
            <Text numeric strong>{tierText(a.kind, a.value)}</Text>
          </View>
          <Shelf a={a} open={setPick} />
        </View>)}
      </Panel></Collapsible>}
    </Section>)}
    {pick && <Detail pick={pick} close={() => setPick(null)} />}
  </>
}
