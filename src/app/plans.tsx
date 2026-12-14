import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, View } from 'react-native'
import {
  browseAnswers, buildPlan, DEFAULT_PLAN_ANSWERS, PLAN_CAUTIONS, PLAN_GOALS, PLAN_LEVELS, PLAN_PLACES, PLAN_TEMPLATES, planToRoutine,
  type PlanAnswers, type PlanCaution, type PlanResult, type PlanTemplateId,
} from '../core/plans'
import { pickOpenSession } from '../core/readModel'
import { newId } from '../platform/id'
import { blankRoutine, DEFAULT_ROUTINE_RULES, finalizeRoutine, takenDayIds, uniqueId, uniqueRoutineName, usedKeys, USER_ROUTINE_PREFIX } from '../core/routineEdit'
import { validateRoutine } from '../core/validateRoutine'
import { PlanFaq } from '../onboarding/PlanFaq'
import { currentRecords, saveRoutine, useRecords } from '../state/store'
import { Button, Icon, ListRow, Panel, ProgressBar, Screen, Section, Segmented, Text, useTheme } from '../ui'

type Step = 'goal' | 'level' | 'days' | 'minutes' | 'place' | 'cautions'
const steps: Step[] = ['goal', 'level', 'days', 'minutes', 'place', 'cautions']
const dayChoices = [2, 3, 4, 5, 6]
const minuteChoices = [30, 45, 60, 90]
const placeLabel = Object.fromEntries(PLAN_PLACES.map((p) => [p.id, p.title]))
const levelShort = { new: '처음', some: '해 봤어요', experienced: '1년 이상' } as const

/**
 * 플랜 카드 칩 "약 45분"(PLAN v2.9 7절) — 누르면 쓰는 답(`browseAnswers`)으로 만든 플랜(`buildPlan`)의 가장 긴 하루라 결과 화면의 시간 칸과 어긋나지 않는다.
 * 7절의 "주 3번"과 "처음이라면 좋아요"는 뺐다: 빈도는 템플릿의 성질이 아니라 사용자의 답(`answers.daysPerWeek`)이라 모든 카드에 같은 값이 붙고,
 * 난이도는 `PlanTemplate`에 자료가 없다(`buildPlan().level`도 답 그대로다).
 */
function planChips(template: (typeof PLAN_TEMPLATES)[number], answers: PlanAnswers, names: (id: string) => string): string[] {
  return [`약 ${buildPlan(browseAnswers(template, answers), names, template.id).minutes}분`]
}

function repText(repMin: number, repMax: number) {
  return repMin === repMax ? `${repMin}회` : `${repMin}~${repMax}회`
}

export default function PlansScreen() {
  const t = useTheme()
  const router = useRouter()
  const { tables } = useRecords()
  const [answers, setAnswers] = useState<PlanAnswers>(DEFAULT_PLAN_ANSWERS)
  const [step, setStep] = useState(0)
  const { start: opening } = useLocalSearchParams<{ start?: string }>()
  const [view, setView] = useState<'ask' | 'result' | 'browse'>(opening === 'browse' ? 'browse' : 'ask')
  const [forced, setForced] = useState<PlanTemplateId | undefined>()
  const header = <Stack.Screen options={{ headerShown: true, title: '플랜 찾기', headerStyle: { backgroundColor: t.colors.bgBody }, headerTintColor: t.colors.textPrimary }} />
  if (!tables) return <Screen>{header}<Text>플랜을 여는 중입니다.</Text></Screen>

  const names = (id: string) => tables.exercises.find((e) => e.id === id)?.name ?? id
  const set = (patch: Partial<PlanAnswers>) => setAnswers((a) => ({ ...a, ...patch }))
  const blocked = Boolean(pickOpenSession(tables.sessions))

  function start(plan: PlanResult) {
    const latest = currentRecords() ?? tables
    if (!latest) return
    const now = new Date().toISOString()
    const id = uniqueId(USER_ROUTINE_PREFIX, new Set(latest.routines.map((r) => r.id)), newId)
    const taken = takenDayIds(latest.routines, latest.sessions, blankRoutine(id, now, DEFAULT_ROUTINE_RULES))
    const draft = planToRoutine(plan, id, now, taken, DEFAULT_ROUTINE_RULES)
    draft.name = uniqueRoutineName(draft.name, latest.routines)
    const routine = finalizeRoutine(draft, undefined, usedKeys(latest.sessions))
    const invalid = validateRoutine(routine, latest.exercises)
    if (invalid.length) { Alert.alert('플랜을 만들지 못했어요', invalid.join('\n')); return }
    try {
      saveRoutine(routine)
      router.dismissTo('/')
    } catch (cause) {
      Alert.alert('플랜을 저장하지 못했어요', cause instanceof Error ? cause.message : undefined)
    }
  }

  if (view === 'browse') return <Screen>
    {header}
    <Text tone="secondary">설문 없이 바로 고를 수 있어요. 목표와 경험은 다음 화면에서 바꿔요.</Text>
    <Section title="기본 플랜"><Panel style={{ padding: 0, gap: 0 }}>
      {PLAN_TEMPLATES.map((template, index) => <ListRow key={template.id} title={template.name} chips={planChips(template, answers, names)}
        description={`${placeLabel[template.place]} · ${template.days.map((d) => d.name).join(' / ')}\n${template.why}`}
        divider={index < PLAN_TEMPLATES.length - 1} onPress={() => {
          setForced(template.id)
          setAnswers((a) => browseAnswers(template, a))
          setView('result')
        }} />)}
    </Panel></Section>
    <PlanFaq />
    <Button title="질문에 답하고 찾기" variant="secondary" onPress={() => { setForced(undefined); setStep(0); setView('ask') }} />
  </Screen>

  if (view === 'result') {
    const plan = buildPlan(answers, names, forced)
    return <Screen>
      {header}
      <Section><Panel>
        <Text variant="title2" strong accessibilityRole="header">{plan.title}</Text>
        <Text tone="secondary">{plan.summary}</Text>
        <View style={{ flexDirection: 'row', gap: t.space[2] }}>
          {([['운동 빈도', `주 ${plan.daysPerWeek}회`, 'calendar'], ['한 번에', `약 ${plan.minutes}분`, 'timer'], ['경험', levelShort[plan.level], 'strength']] as const).map(([label, value, icon]) =>
            <View key={label} style={{ flex: 1, gap: t.space[1], padding: t.space[3], borderRadius: t.radius.inner, backgroundColor: t.colors.bgBody }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
                <Icon name={icon} size={t.type.footnote} />
                <Text variant="footnote" tone="secondary" style={{ flexShrink: 1 }}>{label}</Text>
              </View>
              <Text strong numeric>{value}</Text>
            </View>)}
        </View>
      </Panel></Section>
      <Section title="목표와 빈도 바꾸기"><Panel>
        <Segmented label="목표" values={PLAN_GOALS.map((g) => g.detail)} selectedIndex={PLAN_GOALS.findIndex((g) => g.id === answers.goal)}
          onChange={(i) => set({ goal: PLAN_GOALS[i]?.id ?? answers.goal })} />
        <Segmented label="경험" values={PLAN_LEVELS.map((l) => levelShort[l.id])} selectedIndex={PLAN_LEVELS.findIndex((l) => l.id === answers.level)}
          onChange={(i) => set({ level: PLAN_LEVELS[i]?.id ?? answers.level })} />
        <Segmented label="주 횟수" values={dayChoices.map((n) => `${n}회`)} selectedIndex={dayChoices.indexOf(answers.daysPerWeek)}
          onChange={(i) => set({ daysPerWeek: dayChoices[i] ?? answers.daysPerWeek })} />
      </Panel></Section>
      <Section title="이렇게 구성했어요"><Panel>
        {plan.reasons.map((reason) => <Text key={reason}>· {reason}</Text>)}
      </Panel></Section>
      {plan.days.map((day) => <Section key={day.name} title={`${day.name} · 약 ${day.minutes}분`}>
        <Panel style={{ padding: 0, gap: 0 }}>
          <View style={{ paddingHorizontal: t.space[4], paddingTop: t.space[3] }}><Text variant="footnote" tone="secondary">{day.subtitle}</Text></View>
          {day.lines.map((line, index) => <ListRow key={line.exerciseId} title={names(line.exerciseId)}
            description={line.cardio ? line.note : [`휴식 ${line.restSec}초`, line.note].filter(Boolean).join(' · ')}
            value={line.cardio ? `${line.cardio.minutes}분` : `${line.sets}세트 · ${repText(line.repMin, line.repMax)}`}
            divider={index < day.lines.length - 1} />)}
        </Panel>
      </Section>)}
      <PlanFaq />
      <Text variant="footnote" tone="secondary">첫 무게는 비워 두고 시작해요. 목표 횟수를 다 채우면 오늘 탭이 다음 무게를 제안해요. 날마다 할 운동일은 오늘 탭이 골라 줘요.</Text>
      {blocked && <Text tone="warning" variant="footnote">진행 중인 운동을 마치거나 버리면 플랜을 시작할 수 있어요.</Text>}
      <Button title="이 플랜으로 시작" icon="play" disabled={blocked} onPress={() => start(plan)} />
      <View style={{ flexDirection: 'row', gap: t.space[2] }}>
        <View style={{ flex: 1 }}><Button title="답 바꾸기" variant="secondary" onPress={() => { setForced(undefined); setStep(0); setView('ask') }} /></View>
        <View style={{ flex: 1 }}><Button title="다른 플랜 보기" variant="secondary" onPress={() => setView('browse')} /></View>
      </View>
    </Screen>
  }

  const current = steps[step]
  const radio = <T extends string>(items: { id: T; title: string; detail: string }[], value: T, pick: (id: T) => void) =>
    <Panel style={{ padding: 0, gap: 0 }}>
      {items.map((item, index) => <ListRow key={item.id} radio selected={item.id === value} title={item.title} description={item.detail}
        divider={index < items.length - 1} onPress={() => pick(item.id)} />)}
    </Panel>
  const toggle = (caution: PlanCaution) => set({ cautions: answers.cautions.includes(caution) ? answers.cautions.filter((c) => c !== caution) : [...answers.cautions, caution] })
  const question = {
    goal: { title: '어떤 몸을 원하세요?', hint: '목표에 따라 반복 횟수와 쉬는 시간이 달라져요.', body: radio(PLAN_GOALS, answers.goal, (goal) => set({ goal })) },
    level: { title: '웨이트 경험은요?', hint: '처음이면 세트를 적게, 쉬운 기구로 시작해요.', body: radio(PLAN_LEVELS, answers.level, (level) => set({ level })) },
    days: { title: '일주일에 몇 번 할 수 있어요?', hint: '현실적으로 가능한 횟수로 골라 주세요.', body: <Panel>
      <Segmented label="주 횟수" values={dayChoices.map((n) => `${n}회`)} selectedIndex={dayChoices.indexOf(answers.daysPerWeek)}
        onChange={(i) => set({ daysPerWeek: dayChoices[i] ?? answers.daysPerWeek })} />
    </Panel> },
    minutes: { title: '한 번에 얼마나요?', hint: '시간을 넘으면 작은 동작부터 줄여요.', body: <Panel>
      <Segmented label="운동 시간" values={minuteChoices.map((m) => `${m}분`)} selectedIndex={minuteChoices.indexOf(answers.minutes)}
        onChange={(i) => set({ minutes: minuteChoices[i] ?? answers.minutes })} />
    </Panel> },
    place: { title: '어디서 운동해요?', hint: '쓸 수 있는 기구에 맞춰 종목을 골라요.', body: radio(PLAN_PLACES, answers.place, (place) => set({ place })) },
    cautions: { title: '조심할 곳이 있나요?', hint: '여러 개 골라도 돼요. 무리가 가는 종목을 바꾸거나 빼요.', body: <Panel style={{ padding: 0, gap: 0 }}>
      {PLAN_CAUTIONS.map((c) => <ListRow key={c.id} checked={answers.cautions.includes(c.id)} title={c.title} onPress={() => toggle(c.id)} />)}
      <ListRow radio selected={answers.cautions.length === 0} title="없어요" divider={false} onPress={() => set({ cautions: [] })} />
    </Panel> },
  }[current]

  return <Screen>
    {header}
    <View style={{ gap: t.space[2] }}>
      <ProgressBar value={(step + 1) / steps.length} label={`질문 ${step + 1}/${steps.length}`} />
      <Text variant="footnote" tone="secondary" numeric>{step + 1} / {steps.length}</Text>
    </View>
    <View style={{ gap: t.space[1] }}>
      <Text variant="title2" strong accessibilityRole="header">{question.title}</Text>
      <Text tone="secondary">{question.hint}</Text>
    </View>
    {question.body}
    <Button title={step === steps.length - 1 ? '플랜 보기' : '다음'}
      onPress={() => { if (step === steps.length - 1) { setForced(undefined); setView('result') } else setStep(step + 1) }} />
    {step > 0 ? <Button title="이전 질문" variant="plain" onPress={() => setStep(step - 1)} />
      : <Button title="질문 없이 목록에서 고르기" variant="plain" onPress={() => setView('browse')} />}
  </Screen>
}
