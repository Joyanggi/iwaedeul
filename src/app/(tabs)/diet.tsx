import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, Keyboard, View } from 'react-native'
import { addDays, calendarDayLabel, parseDateStr, todayLocal, toDateStr } from '../../core/dates'
import { maintenanceKcal, readBodyLog } from '../../core/bodyLog'
import { newDietTier, medalName } from '../../core/achievements'
import { additionNote, dietDayKnown, itemVariant, substitutionNote, summarizeDietDay } from '../../core/diet'
import { DIET_GOALS_KEY, dietGoalProgress, parseDietGoal, readDietGoals, type DietGoals } from '../../core/dietGoals'
import { mealSchedule, PERSONAL_DIET_PLAN } from '../../core/dietMeals'
import { mealPresets } from '../../core/mealPresets'
import { applyNote, emptyDietDay } from '../../core/dietOps'
import { buildDietData, settingValue } from '../../core/readModel'
import type { DietDay, DietMeal } from '../../core/types'
import { FoodLog } from '../../diet/FoodLog'
import { changeDietDay, removeDietDay, saveSetting, useRecords } from '../../state/store'
import { MACRO_LABEL, macroShares } from '../../diet/mealLook'
import { Medal } from '../../records/Medal'
import { Button, Collapsible, DateStrip, ListRow, Mascot, PageSheet, Panel, ProgressBar, Screen, Section, Text, Toast, useTheme } from '../../ui'
import { LabeledField } from '../../ui/Fields'

function GoalProgress({ progress, label }: { progress: ReturnType<typeof dietGoalProgress>; label: string }) {
  return <>
    <ProgressBar value={progress.ratio} tone={progress.over ? 'warning' : 'accent'} thin label={label} />
    <Text variant="footnote" tone={progress.over ? 'warning' : 'secondary'}>{progress.text}</Text>
  </>
}

/** 하루 목표 편집(B15): 합계 카드의 "목표"를 눌러 여는 시트. 닫기는 시트 머리의 ✕ */
function DietGoalsSheet({ goals, maintenance, close }: { goals: DietGoals; maintenance?: number; close: () => void }) {
  const [kcal, setKcal] = useState(goals.kcal ? String(goals.kcal) : '')
  const [protein, setProtein] = useState(goals.proteinG ? String(goals.proteinG) : '')
  const next = { kcal: parseDietGoal(kcal, 'kcal'), proteinG: parseDietGoal(protein, 'proteinG') }
  const invalid = next.kcal === undefined || next.proteinG === undefined
  return <PageSheet title={goals.kcal || goals.proteinG ? '하루 목표 바꾸기' : '하루 목표 정하기'} close={close}
    footer={<Button size="large" title="목표 저장" disabled={invalid} onPress={() => {
      Keyboard.dismiss()
      try { saveSetting(DIET_GOALS_KEY, next); close() } catch { Alert.alert('목표를 저장하지 못했습니다.') }
    }} />}>
    <LabeledField numeric label="하루 열량 목표 (kcal)" placeholder="예: 2000" value={kcal} onChange={setKcal} maxLength={5} />
    {maintenance !== undefined && <Text variant="footnote" tone="secondary" numeric>유지 열량 약 {maintenance.toLocaleString()} kcal (최근 3주)</Text>}
    <LabeledField numeric label="하루 단백질 목표 (g)" placeholder="예: 140" value={protein} onChange={setProtein} maxLength={3} />
    {/* 범위 안내는 틀렸을 때만(직접 고칠 수 있는 오류 — 문구 덜어내기, #162 3차) */}
    {invalid && <Text variant="footnote" tone="warning">열량 500~8000, 단백질 10~500 사이로 적어 주세요.</Text>}
  </PageSheet>
}

export default function DietScreen() {
  const router = useRouter()
  const t = useTheme()
  const { date: requested } = useLocalSearchParams<{ date?: string }>()
  const date = typeof requested === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(requested) && toDateStr(parseDateStr(requested)) === requested ? requested : todayLocal()
  const { tables } = useRecords()
  const [editingGoals, setEditingGoals] = useState(false)
  // 빈 상태 버튼 → 첫 끼니 음식 추가 시트(FoodLog가 열고 비운다)
  const [addMeal, setAddMeal] = useState<DietMeal | null>(null)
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
  // 빈 날은 0 kcal(먹은 것이 없다), 열량을 모르는 음식만 있으면 –
  const kcal = nothingLogged ? 0 : hasCalories ? summary.kcal : null
  const presets = mealPresets(tables.settings)
  // 목표는 지금 설정 하나뿐이라 지난날에 대면 목표를 바꿀 때마다 그날 판정이 뒤집힌다 — 오늘만 잰다
  const isToday = date === todayLocal()
  const goals: DietGoals = isToday ? readDietGoals(settingValue(tables.settings, DIET_GOALS_KEY, null)) : { kcal: null, proteinG: null }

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
    {/* 합계 카드(인아웃 "나의 하루" — #162 4차): 비어 있어도 0 kcal·남은 열량·탄단지 칸을 그대로 보여 주고, 마스코트가 옆에 선다 */}
    <Section title="영양 요약"><Panel>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
        <Text variant="footnote" tone="secondary" style={{ flex: 1 }}>하루 섭취 열량</Text>
        {/* 목표는 오늘만 잰다(아래 isToday) — 지난날엔 목표 줄도 고치는 자리도 없다 */}
        {isToday && <Button size="small" variant="plain" icon="edit" title={goals.kcal || goals.proteinG ? '목표' : '목표 정하기'}
          accessibilityLabel={goals.kcal || goals.proteinG ? '하루 목표 바꾸기' : '하루 목표 정하기'} onPress={() => setEditingGoals(true)} />}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
        <View style={{ flex: 1, minWidth: 0, gap: t.space[1] }}>
          <Text variant="largeTitle" strong numeric tone={kcal === null ? 'secondary' : 'accent'}
            accessibilityLabel={kcal === null ? '칼로리 미입력' : `칼로리 ${kcal} kcal${goals.kcal ? `, 목표 ${goals.kcal} kcal` : ''}`}>
            {kcal === null ? '–' : kcal.toLocaleString()} <Text tone="secondary">{goals.kcal ? `/ ${goals.kcal.toLocaleString()} kcal` : 'kcal'}</Text>
          </Text>
          {/* 인아웃 "1588kcal 더 먹을 수 있어요" — 목표가 있을 때만 */}
          {goals.kcal && kcal !== null && <Text variant="footnote" tone={kcal > goals.kcal ? 'warning' : 'secondary'} numeric>
            {kcal > goals.kcal ? `${(kcal - goals.kcal).toLocaleString()} kcal 넘었어요` : `${(goals.kcal - kcal).toLocaleString()} kcal 더 먹을 수 있어요`}
          </Text>}
        </View>
        <Mascot size={t.size.tile.mascot} />
      </View>
      {goals.kcal && kcal !== null && <GoalProgress progress={dietGoalProgress(kcal, goals.kcal, 'kcal')} label="열량 목표" />}
      {macros.length > 0 && <ProgressBar segments={macros.map(({ macro, kcal }) => ({ value: 1, tone: { macro }, share: kcal }))}
        label={macros.map(({ macro, pct }) => `${MACRO_LABEL[macro]} ${pct}%`).join(', ')} />}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[3] }}>
        {[{ macro: 'protein' as const, value: nothingLogged ? 0 : hasProtein ? summary.proteinG : undefined, goal: goals.proteinG },
          { macro: 'carb' as const, value: nothingLogged ? 0 : carbsG, goal: null }, { macro: 'fat' as const, value: nothingLogged ? 0 : fatG, goal: null }].map(({ macro, value, goal }) => {
          const label = MACRO_LABEL[macro]
          return <View key={macro} style={{ flex: 1, minWidth: 72, gap: t.space[1] }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1.5] }}>
              <View style={{ width: t.space[2], height: t.space[2], borderRadius: t.radius.pill, backgroundColor: t.colors.macro[macro].fill }} />
              <Text variant="footnote" tone="secondary">{label}</Text>
            </View>
            <Text strong numeric accessibilityLabel={value === undefined ? `${label} 미입력` : `${label} ${value} g${goal ? `, 목표 ${goal} g` : ''}`}>
              {value === undefined ? '–' : `${value.toLocaleString()}${goal ? ` / ${goal}` : ''} g`}
            </Text>
            {goal && value !== undefined && <GoalProgress progress={dietGoalProgress(value, goal, 'proteinG')} label={`${label} 목표`} />}
          </View>
        })}
      </View>
      {summary.logUnknown > 0 && <Text tone="secondary" variant="footnote">영양 정보 미입력 {summary.logUnknown}개</Text>}
      {/* 빈 날은 다음 행동 하나 — 첫 끼니 음식 추가 시트(끼니 타일과 같은 곳) */}
      {nothingLogged && meals[0] && <Button size="small" variant="plain" icon="add" title={`${meals[0].name}부터 하나 적어 볼까요?`} onPress={() => setAddMeal(meals[0])} />}
    </Panel></Section>
    {isToday && editingGoals && <DietGoalsSheet goals={goals} close={() => setEditingGoals(false)}
      maintenance={maintenanceKcal(diet.days.map((d) => ({ date: d.date, kcal: summarizeDietDay(diet.plans.find((p) => p.id === d.planId) ?? PERSONAL_DIET_PLAN, d).kcal })), readBodyLog(tables.settings), date)} />}
    <FoodLog key={date} openMeal={addMeal} opened={() => setAddMeal(null)} day={day} meals={meals} history={diet.days} foods={diet.userFoods} presets={presets} mutate={mutate} />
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
