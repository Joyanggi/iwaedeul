import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, Keyboard, View } from 'react-native'
import { addDays, calendarDayLabel, parseDateStr, todayLocal, toDateStr } from '../../core/dates'
import { maintenanceKcal, readBodyLog } from '../../core/bodyLog'
import { dayBurnKcal } from '../../core/burn'
import { newDietTier, medalName } from '../../core/achievements'
import { additionNote, dietDayKnown, itemVariant, substitutionNote, summarizeDietDay } from '../../core/diet'
import { ACTIVITY_LEVELS, BODY_GOALS, DIET_GOALS_KEY, dietGoalProgress, parseDietGoal, readDietGoals, suggestDietGoals, type DietGoals } from '../../core/dietGoals'
import { mealSchedule, PERSONAL_DIET_PLAN } from '../../core/dietMeals'
import { mealPresets } from '../../core/mealPresets'
import { applyNote, emptyDietDay } from '../../core/dietOps'
import { buildDietData, settingValue } from '../../core/readModel'
import type { DietDay, DietMeal } from '../../core/types'
import { FoodLog } from '../../diet/FoodLog'
import { changeDietDay, removeDietDay, saveSetting, useRecords } from '../../state/store'
import { MACRO_LABEL, macroShares } from '../../diet/mealLook'
import { Medal } from '../../records/Medal'
import { Button, Collapsible, DateStrip, Icon, ListRow, Mascot, PageSheet, Panel, ProgressArc, ProgressBar, Screen, Section, Text, Toast, useTheme } from '../../ui'
import { LabeledField, LabeledSegmented } from '../../ui/Fields'
import { weightChange } from '../../records/analysisModel'

// 미저장 계산기 값은 탭에서만 기억한다. 직접 바꾸지 않은 몸무게는 최신 기록을 따른다.
type CalculatorDraft = { male: number; age: string; height: string; weight?: string; activity: number; goal: number }

function GoalCalculator({ draft, update, weightKg, focusCalculator, apply }: {
  draft: CalculatorDraft; update: (next: CalculatorDraft) => void; weightKg?: number
  focusCalculator: () => void; apply: (next: { kcal: number; proteinG: number }) => void
}) {
  const t = useTheme()
  const { male, age, height, weight = weightKg ? String(weightKg) : '', activity, goal } = draft
  const num = (text: string) => Number(text.trim().replace(',', '.'))
  const result = age && height && weight ? suggestDietGoals({ male: male === 0, age: num(age), heightCm: num(height), weightKg: num(weight), activity, goal }) : null
  const fill = () => { if (result) { Keyboard.dismiss(); apply(result) } }
  return <Section title="목표 계산기"><Panel>
    <LabeledSegmented label="성별" values={['남성', '여성']} selectedIndex={male} onChange={(male) => update({ ...draft, male })} />
    <LabeledSegmented label="주 운동 횟수" hint="평소 근력 운동과 유산소 운동을 합쳐서 골라 주세요."
      values={ACTIVITY_LEVELS.map((level) => level.label)} selectedIndex={activity} onChange={(activity) => update({ ...draft, activity })} />
    <LabeledSegmented label="목표" values={BODY_GOALS.map((item) => item.label)} selectedIndex={goal} onChange={(goal) => update({ ...draft, goal })} />
    <View style={{ flexDirection: 'row', gap: t.space[2] }}>
      <View style={{ flex: 1 }}><LabeledField numeric label="나이" placeholder="30" value={age} onFocus={focusCalculator} onChange={(age) => update({ ...draft, age })} maxLength={3} /></View>
      <View style={{ flex: 1 }}><LabeledField numeric label="키 (cm)" placeholder="175" value={height} onFocus={focusCalculator} onChange={(height) => update({ ...draft, height })} maxLength={5} /></View>
      <View style={{ flex: 1 }}><LabeledField numeric label="몸무게 (kg)" placeholder="70" value={weight} onFocus={focusCalculator} onChange={(weight) => update({ ...draft, weight })} maxLength={5} /></View>
    </View>
    {result ? <>
      <Text variant="subhead" numeric>하루 {result.kcal.toLocaleString()} kcal · 단백질 {result.proteinG} g</Text>
      <Text variant="footnote" tone="secondary" numeric>예상 유지 열량은 하루 {result.maintenance.toLocaleString()} kcal예요.</Text>
    </> : <Text variant="footnote" tone="secondary">{age && height && weight ? '나이 14~100, 키 100~250cm, 몸무게 30~300kg 사이로 적어 주세요.' : '나이·키·몸무게를 적으면 추천 값을 계산해요.'}</Text>}
    <Button variant="secondary" title="이 값으로 채우기" disabled={!result} onPress={fill} />
  </Panel></Section>
}

/** 하루 목표 편집(B15): 합계 카드의 "목표"를 눌러 여는 시트. 닫기는 시트 머리의 ✕ */
function DietGoalsSheet({ goals, maintenance, weightKg, draft, close }: {
  goals: DietGoals; maintenance?: number; weightKg?: number; draft: CalculatorDraft; close: (draft: CalculatorDraft) => void
}) {
  const [input, setInput] = useState(draft)
  const [keyboardScroll, setKeyboardScroll] = useState<'start' | 'end'>('start')
  const focusCalculator = () => setKeyboardScroll('end')
  const focusGoals = () => setKeyboardScroll('start')
  const [kcal, setKcal] = useState(goals.kcal ? String(goals.kcal) : '')
  const [protein, setProtein] = useState(goals.proteinG ? String(goals.proteinG) : '')
  const next = { kcal: parseDietGoal(kcal, 'kcal'), proteinG: parseDietGoal(protein, 'proteinG') }
  const invalid = next.kcal === undefined || next.proteinG === undefined
  return <PageSheet title={goals.kcal || goals.proteinG ? '하루 목표 바꾸기' : '하루 목표 정하기'} close={() => close(input)} keyboardScroll={keyboardScroll}
    footer={<Button size="large" title="목표 저장" disabled={invalid} onPress={() => {
      Keyboard.dismiss()
      try { saveSetting(DIET_GOALS_KEY, next); close(input) } catch { Alert.alert('목표를 저장하지 못했습니다.') }
    }} />}>
    <LabeledField numeric label="하루 열량 목표 (kcal)" placeholder="예: 2000" value={kcal} onFocus={focusGoals} onChange={setKcal} maxLength={5} />
    {maintenance !== undefined && <Text variant="footnote" tone="secondary" numeric>내 기록으로 본 유지 열량 약 {maintenance.toLocaleString()} kcal (최근 3주)</Text>}
    <LabeledField numeric label="하루 단백질 목표 (g)" placeholder="예: 140" value={protein} onFocus={focusGoals} onChange={setProtein} maxLength={3} />
    {/* 범위 안내는 틀렸을 때만(직접 고칠 수 있는 오류 — 문구 덜어내기, #162 3차) */}
    {invalid && <Text variant="footnote" tone="warning">열량 500~8000, 단백질 10~500 사이로 적어 주세요.</Text>}
    <GoalCalculator draft={input} update={setInput} focusCalculator={focusCalculator} weightKg={weightKg} apply={(next) => { setKcal(String(next.kcal)); setProtein(String(next.proteinG)) }} />
  </PageSheet>
}

export default function DietScreen() {
  const router = useRouter()
  const t = useTheme()
  // meal(끼니 id): 오늘 탭 끼니 타일이 그 끼니 음식 추가 시트를 바로 열어 달라고 할 때. at은 같은 끼니를 다시 눌러도 다시 열리게(#162)
  const { date: requested, meal: requestedMeal, at } = useLocalSearchParams<{ date?: string; meal?: string; at?: string }>()
  const date = typeof requested === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(requested) && toDateStr(parseDateStr(requested)) === requested ? requested : todayLocal()
  const { tables } = useRecords()
  const [draft, setDraft] = useState<CalculatorDraft>({ male: 0, age: '', height: '', activity: 1, goal: 1 })
  const [editingGoals, setEditingGoals] = useState(false)
  // 빈 상태 버튼 → 첫 끼니 음식 추가 시트(FoodLog가 열고 비운다)
  const [addMeal, setAddMeal] = useState<DietMeal | null>(null)
  // 이미 열었다 닫은 요청(at)은 다시 열지 않는다
  const [handledAt, setHandledAt] = useState<string | undefined>(undefined)
  const askedMeal = typeof requestedMeal === 'string' && at !== handledAt ? requestedMeal : null
  // 저장 동작 직후에만 정한다(화면 상태로 다시 계산하지 않는다 — 다시 열면 안 나온다, DS11)
  const [newMedal, setNewMedal] = useState<number | null>(null)
  if (!tables) return <Screen title="식단"><Text>식단을 여는 중입니다.</Text></Screen>

  const dietArgs = { plans: tables.dietPlans, rawDays: tables.dietDays, settings: tables.settings, sessions: tables.sessions }
  const diet = buildDietData(dietArgs)
  const previous = diet.days.find((day) => day.date === date)
  const day = previous ?? emptyDietDay(date, PERSONAL_DIET_PLAN.id, diet.trainedDates.has(date))
  const defaults = settingValue<DietMeal[] | undefined>(tables.settings, 'dietMealSchedule', undefined)
  const meals = mealSchedule(day, defaults)
  const plan = diet.plans.find((p) => p.id === day.planId)
  const summary = summarizeDietDay(plan ?? PERSONAL_DIET_PLAN, day)
  // 아는 값·막대 숨김(옛 식단표 칸이 있는 날)은 오늘 식단 타일과 같은 판단 — dietDayKnown 한 곳
  const { priorSlots, hasCalories, hasProtein, carbsG, fatG, macroGrams } = dietDayKnown(plan, day)
  const macros = macroGrams ? macroShares(macroGrams) : []
  // 단백질만 적은 음식도 기록이므로 열량이 아니라 기록 유무로 비었는지 판단한다
  const nothingLogged = !day.log?.length && priorSlots.length === 0
  // %는 탄수·지방·단백질을 다 알 때만(빈 날은 0%) — 모르는 칸을 0으로 쳐서 지어내지 않는다(리뷰)
  const sharesKnown = macroGrams !== null && (nothingLogged || (carbsG !== undefined && fatG !== undefined && hasProtein))
  // 빈 날은 0 kcal(먹은 것이 없다), 열량을 모르는 음식만 있으면 –
  const kcal = nothingLogged ? 0 : hasCalories ? summary.kcal : null
  const bodyLog = readBodyLog(tables.settings)
  const weight = weightChange(bodyLog)
  // 그날 끝낸 운동의 소모 kcal — 보기만 한다. 목표가 유지 열량 기반이라 남은 열량에 더하면 두 번 셈이다(#162 사람 결정 2026-12-17)
  const burn = dayBurnKcal(tables.sessions, date, bodyLog)
  const presets = mealPresets(tables.settings)
  // 목표는 지금 설정 하나뿐이라 지난날에 대면 목표를 바꿀 때마다 그날 판정이 뒤집힌다 — 오늘만 잰다
  const isToday = date === todayLocal()
  const goals: DietGoals = isToday ? readDietGoals(settingValue(tables.settings, DIET_GOALS_KEY, null)) : { kcal: null, proteinG: null }
  // 남은 열량(인아웃 '더 먹을 수 있어요')과 게이지는 목표·열량을 둘 다 알 때만
  const kcalGoal = goals.kcal && kcal !== null ? { ...dietGoalProgress(kcal, goals.kcal, 'kcal'), left: Math.round(goals.kcal - kcal) } : null

  function mutate(change: (current: DietDay) => DietDay) {
    try {
      const saved = changeDietDay(date, (stored) => {
        const current = stored ?? day
        return change({ ...current, meals: mealSchedule(current, defaults) })
      })
      // 저장 뒤 식단도 같은 읽기 경로(buildDietData)로 정규화해 진열장과 같은 판정으로 센다
      const after = buildDietData({ ...dietArgs, rawDays: [...dietArgs.rawDays.filter((d) => d.date !== date), saved] })
      const tier = newDietTier({ plans: diet.plans, days: diet.days }, { plans: after.plans, days: after.days })
      if (tier !== null) setNewMedal(tier)
      return true
    } catch {
      Alert.alert('식단을 저장하지 못했습니다.')
      return false
    }
  }

  return <Screen title="식단" footer={newMedal !== null && <Toast text={`새 메달 · ${medalName('diet', newMedal)}`}
    leading={<Medal kind="diet" tier={newMedal} earned size={t.space[10]} />} onDone={() => setNewMedal(null)} />}>
    <Section><DateStrip label={calendarDayLabel(date)} previousLabel="이전 날" nextLabel="다음 날" resetLabel="오늘"
      onPrevious={() => router.setParams({ date: addDays(date, -1) })}
      onNext={() => router.setParams({ date: addDays(date, 1) })}
      onReset={() => router.setParams({ date: todayLocal() })} /></Section>
    {/* 합계 카드(인아웃 "나의 하루" — #162): 가운데 큰 "먹은 / 목표 kcal" · 남은 열량 · 마스코트를 감싼 반원 게이지 · 탄단지 % 동그라미 · 세 칸 g.
        비어 있어도 0 kcal·탄단지 칸을 그대로 보이고, 목표가 없으면 게이지는 비진행(바탕 고리만) */}
    <Section title="영양 요약"><Panel>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
        <Text variant="footnote" tone="secondary" style={{ flex: 1 }}>하루 섭취 열량</Text>
        {/* 목표는 오늘만 잰다(아래 isToday) — 지난날엔 목표 줄도 고치는 자리도 없다 */}
        {/* 목표는 남은 열량·목표 막대를 여는 설정이라 면 있는 작은 버튼(오늘 탭 루틴 칩과 같은 모양, 사람 검토 2026-12-16) */}
        {isToday && <Button size="small" variant="secondary" icon="edit" title={goals.kcal || goals.proteinG ? '목표' : '목표 정하기'}
          accessibilityLabel={goals.kcal || goals.proteinG ? '하루 목표 바꾸기' : '하루 목표 정하기'} onPress={() => setEditingGoals(true)} />}
      </View>
      <View style={{ alignItems: 'center', gap: t.space[1] }}>
        <Text variant="display" strong numeric tone={kcal === null ? 'secondary' : 'primary'}
          accessibilityLabel={kcal === null ? '칼로리 미입력' : `칼로리 ${kcal} kcal${goals.kcal ? `, 목표 ${goals.kcal} kcal` : ''}`}>
          {kcal === null ? '–' : kcal.toLocaleString()}<Text variant="title3" tone="secondary">{goals.kcal ? ` / ${goals.kcal.toLocaleString()} kcal` : ' kcal'}</Text>
        </Text>
        {/* 인아웃 "1588kcal 더 먹을 수 있어요"(목표가 있을 때만)와 그날 소모 kcal(운동·체중이 있을 때만)을 한 줄에 나란히 */}
        {(kcalGoal || burn !== null) && <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', columnGap: t.space[3], rowGap: t.space[1] }}>
          {kcalGoal && <Text variant="subhead" tone={kcalGoal.over ? 'warning' : 'secondary'} numeric>
            {kcalGoal.over ? `${(-kcalGoal.left).toLocaleString()} kcal 넘었어요` : `${kcalGoal.left.toLocaleString()} kcal 더 먹을 수 있어요`}
          </Text>}
          {burn !== null && <View accessible accessibilityLabel={`운동으로 약 ${burn} 킬로칼로리 소모`} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
            <Icon name="flame" size={t.type.subhead} color={t.colors.streak.fill} />
            <Text variant="subhead" tone="secondary" numeric>{burn.toLocaleString()} kcal 소모</Text>
          </View>}
        </View>}
        <ProgressArc value={kcalGoal?.ratio ?? 0} tone={kcalGoal?.over ? 'warning' : 'accent'} label={kcalGoal ? '열량 목표' : undefined}>
          <Mascot size={t.size.dietGauge.mascot} />
        </ProgressArc>
      </View>
      {/* 탄단지 세 칸(인아웃 '나의 하루', 사람 결정 2026-12-17 — 동그라미 줄과 g 칸이 이름을 두 번 보여 하나로): 동그라미 안 %(열량 비율 g × 4·4·9) ·
          아래 이름 · "n g"(목표가 있으면 "n / 목표 g") · 목표가 있는 칸만 막대와 남은 양. 보이스오버는 칸마다 한 번에 읽는다.
          옛 식단표 칸이 있는 날, 탄수·지방·단백질 중 모르는 것이 있는 날은 %를 지어내지 않고 '–' */}
      <View style={{ flexDirection: 'row', gap: t.space[3] }}>
        {[{ macro: 'carb' as const, value: nothingLogged ? 0 : carbsG, goal: null }, { macro: 'protein' as const, value: nothingLogged ? 0 : hasProtein ? summary.proteinG : undefined, goal: goals.proteinG },
          { macro: 'fat' as const, value: nothingLogged ? 0 : fatG, goal: null }].map(({ macro, value, goal }) => {
          const label = MACRO_LABEL[macro]
          const pct = sharesKnown ? macros.find((m) => m.macro === macro)?.pct ?? 0 : null
          const progress = goal && value !== undefined ? dietGoalProgress(value, goal, 'proteinG') : null
          const spoken = [`${label} ${pct === null ? '비율 모름' : `${pct}%`}`, value === undefined ? '미입력' : `${value} g${goal ? `, 목표 ${goal} g` : ''}`, progress?.text].filter(Boolean).join(', ')
          return <View key={macro} accessible accessibilityLabel={spoken} style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: t.space[1] }}>
            <View style={{ width: t.size.macroCircle, height: t.size.macroCircle, borderRadius: t.radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.macro[macro].soft }}>
              <Text variant="subhead" strong numeric>{pct === null ? '–' : `${pct}%`}</Text>
            </View>
            <Text variant="caption" tone="secondary">{label}</Text>
            <Text strong numeric>{value === undefined ? '–' : `${value.toLocaleString()}${goal ? ` / ${goal}` : ''} g`}</Text>
            {progress && <View style={{ alignSelf: 'stretch', alignItems: 'center', gap: t.space[1] }}>
              <View style={{ alignSelf: 'stretch' }}><ProgressBar value={progress.ratio} tone={progress.over ? 'warning' : { macro }} thin /></View>
              <Text variant="caption" tone="secondary" numeric>{progress.text}</Text>
            </View>}
          </View>
        })}
      </View>
      {summary.logUnknown > 0 && <Text tone="secondary" variant="footnote">영양 정보 미입력 {summary.logUnknown}개</Text>}
      {/* '아침부터 하나 적어 볼까요?'는 뺐다 — 바로 아래 끼니 타일마다 ＋가 같은 일을 한다(사람 검토 2026-12-16) */}
    </Panel></Section>
    {/* 최근 몸무게 한 줄(인아웃 '나의 변화' 자리 — #162): 목표 열량의 근거. 글은 오늘 › 몸무게 타일과 같은 weightChange, 누르면 분석 › 몸무게 */}
    {weight && <Section><Panel style={{ padding: 0, gap: 0 }}>
      {/* 값 칸(폭 46%)에 '지난번보다 …'까지 넣으면 두 줄로 꺾여(실기기) 값은 짧게 "75.5 kg · +0.5 kg", 보이스오버는 '지난번보다'까지 */}
      <ListRow title="최근 몸무게" value={[`${weight.last.kg} kg`, weight.short].filter(Boolean).join(' · ')}
        accessibilityLabel={`최근 몸무게 ${weight.last.kg} 킬로그램${weight.spoken}`}
        onPress={() => router.navigate({ pathname: '/analysis', params: { view: 'weight', at: String(Date.now()) } })} />
    </Panel></Section>}
    {isToday && editingGoals && <DietGoalsSheet goals={goals} draft={draft} close={(input) => { setDraft(input); setEditingGoals(false) }}
      maintenance={maintenanceKcal(diet.days.map((d) => ({ date: d.date, kcal: summarizeDietDay(diet.plans.find((p) => p.id === d.planId) ?? PERSONAL_DIET_PLAN, d).kcal })), bodyLog, date)}
      weightKg={bodyLog.at(-1)?.kg} />}
    <FoodLog key={date} openMeal={addMeal ?? meals.find((meal) => meal.id === askedMeal) ?? null} opened={() => { setAddMeal(null); setHandledAt(at) }} day={day} meals={meals} history={diet.days} foods={diet.userFoods} presets={presets} mutate={mutate} />
    {priorSlots.length > 0 && <Section><Collapsible title="이전 식단 기록"><Panel>
      {priorSlots.map((slot) => {
        const record = day.slots[slot.id]
        const eaten = slot.items.filter((item) => record.checkedItemIds.includes(item.id))
          .map((item) => { const food = itemVariant(item, record.variantChoices?.[item.id]); return `${food.name} ${food.qty}` })
        return <ListRow key={slot.id} title={slot.name} value={slot.timeHint}
          description={record.skipped ? '건너뜀' : [
            ...eaten,
            record.substitution && substitutionNote(record.substitution),
            record.addition && additionNote(record.addition),
          ].filter(Boolean).join(' · ') || '선택한 음식 없음'} />
      })}
    </Panel></Collapsible></Section>}
    <Section><Collapsible title="메모 및 기록 관리"><Panel>
      <LabeledField label="식단 메모" value={day.note ?? ''} onChange={(note) => mutate((current) => applyNote(current, note))} multiline />
      {previous && <Button title="이날 식단 기록 삭제" variant="destructive" onPress={() => Alert.alert('식단 기록을 삭제할까요?', date, [
        { text: '취소', style: 'cancel' },
        { text: '삭제', style: 'destructive', onPress: () => { try { removeDietDay(date) } catch { Alert.alert('식단을 삭제하지 못했습니다.') } } },
      ])} />}
    </Panel></Collapsible></Section>
  </Screen>
}
