import { useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { achievementLabel, achievements, achievementTiers, MEDAL_GROUP, medalName, tierText, type Achievement, type MedalGroup } from '../core/achievements'
import { calendarDayLabel, todayLocal } from '../core/dates'
import { completedCount, LEVEL_ART_KEY, levelOf, readLevelArt, type LevelArtKind } from '../core/level'
import { buildDietData, settingValue } from '../core/readModel'
import { RETURN_GAP_DAYS } from '../core/suggestNextDay'
import { isInverseKey } from '../core/weightScale'
import type { useRecords } from '../state/store'
import { Button, Collapsible, Flame, HelpSheet, PageSheet, Panel, ProgressBar, Section, Text, useTheme } from '../ui'
import { LevelArt, LevelDots } from './LevelArt'
import { levelHelp, myLevelText } from './levelText'
import { Medal, ribbonColor } from './Medal'
import { earnedText, medalCaption, medalLabel, medalLines, metalName, nextText, remainText, representative, shelfRest, streakText, upcomingMedals } from './medalText'

type Tables = NonNullable<ReturnType<typeof useRecords>['tables']>

/** 묶음 = Section(PLAN v2.9 DS11). 안에는 종류마다 대표 메달 하나(지휘자 결정 B — 시안 compare-medals) */
const GROUP_TITLE: Record<MedalGroup, string> = { steady: '꾸준함', strength: '힘', body: '몸', diet: '식단' }
const GROUPS = Object.keys(GROUP_TITLE) as MedalGroup[]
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
/** 칸 셋이 한 줄(시안) — 33.33%라 칸을 까는 줄에 가로 gap이 있으면 안 된다(곧 받을 메달 Panel은 columnGap: 0) */
const COLUMN = '33.33%'

type Chosen = { a: Achievement; tier: number }

/**
 * 메달 한 칸 = 버튼 하나: 메달 + 이름 + 조건(이름과 같으면 생략) + 받은 날·등급("11월 28일 · 동", 시안처럼 초록 success 글자). 잠금은 셋째 줄 대신 진행 막대 + 남은 양.
 * width를 주지 않으면 글자 폭만큼(부위 줄의 진열)
 */
function Cell({ a, tier, date, onPress, width }: { a: Achievement; tier: number; date: string | null; onPress: () => void; width?: typeof COLUMN }) {
  const t = useTheme()
  const size = t.space[12] * 1.5
  const earned = date !== null
  const name = medalName(a.kind, tier, a.muscle)
  const condition = achievementLabel(a, tier)
  return <Pressable accessibilityRole="button" accessibilityLabel={medalLabel(a, tier, date)} onPress={onPress}
    style={({ pressed }) => ({ width: width ?? size + t.space[6], alignItems: 'center', gap: t.space[0.5], paddingVertical: t.space[1],
      borderRadius: t.radius.element, backgroundColor: pressed ? t.colors.overlayPressed : 'transparent' })}>
    <Medal kind={a.kind} muscle={a.muscle} tier={tier} earned={earned} size={size} />
    <Text variant="footnote" tone={earned ? 'primary' : 'secondary'} strong style={{ textAlign: 'center' }}>{name}</Text>
    {condition !== name && <Text variant="caption" tone="secondary" numeric style={{ textAlign: 'center' }}>{condition}</Text>}
    {earned
      ? <Text variant="caption" tone="success" strong numeric style={{ textAlign: 'center' }}>{earnedText(a.kind, tier, date)}</Text>
      // 막대는 같은 값을 글자로 같이 둔다(UI-STANDARD 막대 하한 2.5) — 곧 받을 메달 칸과 같은 "2주 남았어요"
      : <>
        <View style={{ alignSelf: 'stretch', paddingHorizontal: t.space[3], paddingTop: t.space[1] }}><ProgressBar value={a.value / tier} thin /></View>
        <Text variant="caption" tone="secondary" numeric style={{ textAlign: 'center' }}>{remainText(a)}</Text>
      </>}
  </Pressable>
}

/** 부위 한 줄(지금처럼 접기 안): 받은 메달 전부 + 다음 단계 하나(잠금) + "+n개" */
function Shelf({ a, open }: { a: Achievement; open: (pick: Chosen) => void }) {
  const t = useTheme()
  const rest = shelfRest(a)
  return <>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2] }}>
      {a.earned.map(({ tier, date }) => <Cell key={tier} a={a} tier={tier} date={date} onPress={() => open({ a, tier })} />)}
      {a.next !== null && <Cell a={a} tier={a.next} date={null} onPress={() => open({ a, tier: a.next! })} />}
      {rest > 0 && <Text variant="footnote" tone="secondary" numeric accessibilityLabel={`그다음 메달 ${rest}개`}>+{rest}개</Text>}
    </View>
    <Text variant="footnote" tone="secondary" numeric>{nextText(a)}</Text>
  </>
}

/** 곧 받을 메달 한 칸(시안): 잠금 메달 + 이름 + 리본 색 막대 + "2주 남았어요". 누르면 상세 */
function Upcoming({ a, open }: { a: Achievement; open: (pick: Chosen) => void }) {
  const t = useTheme()
  const tier = a.next!
  return <Pressable accessibilityRole="button" accessibilityLabel={medalLabel(a, tier, null)} onPress={() => open({ a, tier })}
    style={({ pressed }) => ({ width: COLUMN, alignItems: 'center', gap: t.space[1], paddingVertical: t.space[1], borderRadius: t.radius.element,
      backgroundColor: pressed ? t.colors.overlayPressed : 'transparent' })}>
    <Medal kind={a.kind} muscle={a.muscle} tier={tier} earned={false} size={t.space[12] + t.space[2]} />
    <Text variant="footnote" strong style={{ textAlign: 'center' }}>{medalName(a.kind, tier, a.muscle)}</Text>
    <View style={{ alignSelf: 'stretch', paddingHorizontal: t.space[3] }}><ProgressBar value={a.value / tier} color={ribbonColor(t.colors, a.kind, a.muscle)} thin /></View>
    <Text variant="caption" tone="secondary" numeric style={{ textAlign: 'center' }}>{remainText(a)}</Text>
  </Pressable>
}

/** 메달 상세: 고른 단계 크게 + 그 종류의 단계 전부(작은 메달 줄 — GR4의 '받은 것 전부'를 여기로 옮겼다, 지휘자 결정 B) */
function Detail({ pick, close }: { pick: Chosen; close: () => void }) {
  const t = useTheme()
  const { a } = pick
  const [tier, setTier] = useState(pick.tier)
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
      <ProgressBar value={a.value / tier} label={nextText(a, tier)} />
      <Text tone="secondary" numeric>{nextText(a, tier)}</Text>
    </View>}
    <View style={{ gap: t.space[2] }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: t.space[2] }}>
        <Text variant="footnote" strong tone="secondary">모든 단계</Text>
        {/* 지금 값(주 연속은 지금 이어지는 주) — 모든 단계를 받아도 누적이 보이게 */}
        <Text variant="footnote" tone="secondary" numeric>지금 {tierText(a.kind, a.value)}</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[1] }}>
        {achievementTiers(a.kind).map((step) => {
          const date = a.earned.find((e) => e.tier === step)?.date ?? null
          return <Pressable key={step} accessibilityRole="button" accessibilityState={{ selected: step === tier }} accessibilityLabel={medalLabel(a, step, date)}
            onPress={() => setTier(step)} style={({ pressed }) => ({ alignItems: 'center', gap: t.space[0.5], padding: t.space[1], borderRadius: t.radius.element,
              borderWidth: 1, borderColor: step === tier ? t.colors.accent.fill : 'transparent', backgroundColor: pressed ? t.colors.overlayPressed : 'transparent' })}>
            <Medal kind={a.kind} muscle={a.muscle} tier={step} earned={date !== null} size={t.space[10]} />
            <Text variant="caption" tone={date !== null ? 'primary' : 'secondary'} numeric>{medalCaption(a.kind, step, date !== null)}</Text>
          </Pressable>
        })}
      </View>
    </View>
    {MEANING[a.kind] && <Text variant="footnote" tone="secondary">{MEANING[a.kind]}</Text>}
  </PageSheet>
}

/**
 * 내 레벨 카드(PLAN v2.9 DS10, 시안 compare-medals): 고른 레벨 그림(기본 웨이트 스택) + 큰 숫자 + 다음 레벨까지 7칸 점. 저장 없이 마친 운동 수에서 센다.
 * 글은 한 묶음으로 읽는다(보이스오버 "내 레벨 7, 운동 45번, 다음 레벨까지 운동 4번"), ⓘ는 따로 누른다
 */
function MyLevel({ count, art }: { count: number; art: LevelArtKind }) {
  const t = useTheme()
  const [helpOpen, setHelp] = useState(false)
  const { level, inLevel } = levelOf(count)
  const text = myLevelText(count, art)
  const help = levelHelp(art)
  return <Section><Panel>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space[2] }}>
      <Text variant="footnote" tone="secondary">내 레벨</Text>
      <Button size="small" variant="plain" icon="info" title={help.title} onPress={() => setHelp(true)} />
    </View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[4] }}>
      <LevelArt art={art} level={level} inLevel={inLevel} />
      <View accessible accessibilityLabel={text.label} style={{ flex: 1, minWidth: 0, gap: t.space[1] }}>
        <Text variant="display" strong rounded numeric numberOfLines={1} adjustsFontSizeToFit>{text.title}</Text>
        <Text variant="footnote" tone="secondary" numeric>{text.detail}</Text>
        <Text variant="footnote" tone="secondary" numeric style={{ paddingTop: t.space[2] }}>{text.next}</Text>
        <LevelDots filled={inLevel} />
        {text.remain
          ? <Text variant="footnote" tone="secondary" numeric>{text.remain[0]}<Text variant="footnote" strong numeric>{text.remain[1]}</Text>{text.remain[2]}</Text>
          : <Text variant="footnote" tone="secondary">{text.first}</Text>}
      </View>
    </View>
    {helpOpen && <HelpSheet {...help} close={() => setHelp(false)} />}
  </Panel></Section>
}

/**
 * 분석 탭 '메달' 진열장 — 모든 루틴의 기록으로 센다(지운 루틴 기록 포함, PLAN v2.8 GR4).
 * 맨 위 주 연속 문장 → 곧 받을 메달 3칸 → 묶음 넷(꾸준함·힘·몸·식단, PLAN v2.9 DS11). 내 레벨 카드(DS10)는 맨 위에 붙는다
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
  const upcoming = upcomingMedals(list)
  const muscles = list.filter((a) => a.kind === 'muscle')
  return <>
    <MyLevel count={completedCount(tables.sessions)} art={readLevelArt(settingValue(tables.settings, LEVEL_ART_KEY, null))} />
    {streak && <Section><Panel style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
      <Flame size={t.type.title2} />
      <Text style={{ flex: 1 }}><Text strong numeric>{streak}</Text><Text tone="secondary"> · 꾸준함이 쌓이고 있어요</Text></Text>
    </Panel></Section>}
    {upcoming.length > 0 && <Section title="곧 받을 메달"><Panel style={{ flexDirection: 'row', alignItems: 'flex-start', columnGap: 0 }}>
      {upcoming.map((a) => <Upcoming key={`${a.kind}${a.muscle ?? ''}`} a={a} open={setPick} />)}
    </Panel></Section>}
    {GROUPS.map((group) => {
      const inGroup = list.filter((a) => MEDAL_GROUP[a.kind] === group)
      const count = inGroup.reduce((n, a) => n + a.earned.length, 0)
      // 묶음은 카드 없이 화면 바탕 위(시안 — 카드는 곧 받을 메달만)
      return <Section key={group} card={false} title={GROUP_TITLE[group]} trailing={<Text variant="footnote" tone="secondary" numeric>받은 메달 {count}개</Text>}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', rowGap: t.space[3] }}>
          {inGroup.filter((a) => a.kind !== 'muscle').map((a) => {
            const { tier, date } = representative(a)
            return <Cell key={a.kind} a={a} tier={tier} date={date} width={COLUMN} onPress={() => setPick({ a, tier })} />
          })}
        </View>
        {/* 부위는 지금처럼 접는다 — 접기는 카드 안에 맞춘 부품(누름 면·안쪽 여백)이라 이것만 카드에 둔다 */}
        {group === 'body' && muscles.length > 0 && <Section><Collapsible title={`부위별 누적 세트 ${muscles.length}곳`}><Panel>
          {muscles.map((a) => <View key={a.muscle} style={{ gap: t.space[1] }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text>{a.muscle}</Text>
              <Text numeric strong>{tierText(a.kind, a.value)}</Text>
            </View>
            <Shelf a={a} open={setPick} />
          </View>)}
        </Panel></Collapsible></Section>}
      </Section>
    })}
    {pick && <Detail key={`${pick.a.kind}${pick.a.muscle ?? ''}${pick.tier}`} pick={pick} close={() => setPick(null)} />}
  </>
}
