import { useLocalSearchParams, useRouter } from 'expo-router'
import { Alert, View } from 'react-native'
import { addDays, calendarDayLabel, parseDateStr, todayLocal, toDateStr } from '../../core/dates'
import { additionNote, itemVariant, logTotals, slotsFor, substitutionNote, summarizeDietDay } from '../../core/diet'
import { mealSchedule, PERSONAL_DIET_PLAN } from '../../core/dietMeals'
import { mealPresets } from '../../core/mealPresets'
import { applyNote, emptyDietDay } from '../../core/dietOps'
import { buildDietData, settingValue } from '../../core/readModel'
import type { DietDay, DietMeal } from '../../core/types'
import { FoodLog } from '../../diet/FoodLog'
import { changeDietDay, removeDietDay, useRecords } from '../../state/store'
import { Button, Collapsible, DateStrip, ListRow, Panel, Screen, Section, Text, useTheme } from '../../ui'
import { LabeledField } from '../../ui/Fields'

export default function DietScreen() {
  const router = useRouter()
  const t = useTheme()
  const { date: requested } = useLocalSearchParams<{ date?: string }>()
  const date = typeof requested === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(requested) && toDateStr(parseDateStr(requested)) === requested ? requested : todayLocal()
  const { tables } = useRecords()
  if (!tables) return <Screen title="식단"><Text>식단을 여는 중입니다.</Text></Screen>

  const diet = buildDietData({ plans: tables.dietPlans, rawDays: tables.dietDays, settings: tables.settings, sessions: tables.sessions })
  const previous = diet.days.find((day) => day.date === date)
  const day = previous ?? emptyDietDay(date, PERSONAL_DIET_PLAN.id, diet.trainedDates.has(date))
  const defaults = settingValue<DietMeal[] | undefined>(tables.settings, 'dietMealSchedule', undefined)
  const meals = mealSchedule(day, defaults)
  const plan = diet.plans.find((p) => p.id === day.planId)
  const priorSlots = plan ? slotsFor(plan, day.isTrainingDay).filter((slot) => day.slots[slot.id]) : []
  const summary = summarizeDietDay(plan ?? PERSONAL_DIET_PLAN, day)
  const hasCalories = priorSlots.length > 0 || day.log?.some((entry) => entry.kcal !== undefined)
  const hasProtein = priorSlots.length > 0 || day.log?.some((entry) => entry.proteinG !== undefined)
  const { carbsG, fatG } = logTotals(day.log)
  const presets = mealPresets(tables.settings)

  function mutate(change: (current: DietDay) => DietDay) {
    try {
      changeDietDay(date, (stored) => {
        const current = stored ?? day
        return change({ ...current, meals: mealSchedule(current, defaults) })
      })
      return true
    } catch {
      Alert.alert('식단을 저장하지 못했습니다.')
      return false
    }
  }

  return <Screen title="식단">
    <Section><DateStrip label={calendarDayLabel(date)} previousLabel="이전 날" nextLabel="다음 날" resetLabel="오늘"
      onPrevious={() => router.setParams({ date: addDays(date, -1) })}
      onNext={() => router.setParams({ date: addDays(date, 1) })}
      onReset={() => router.setParams({ date: todayLocal() })} /></Section>
    <Section title="하루 합계"><Panel>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[4] }}>
        {[{ label: '칼로리', value: hasCalories ? summary.kcal : undefined, unit: 'kcal' },
          { label: '단백질', value: hasProtein ? summary.proteinG : undefined, unit: 'g' }].map(({ label, value, unit }) =>
          <View key={label} style={{ flex: 1, minWidth: 90, borderRadius: t.radius.element, backgroundColor: t.colors.fillNeutral, padding: t.space[3], gap: t.space[1] }}>
            <Text variant="footnote" tone="secondary">{label}</Text>
            <Text variant="title2" numeric strong tone={value === undefined ? 'secondary' : 'accent'}
              accessibilityLabel={value === undefined ? `${label} 미입력` : `${label} ${value} ${unit}`}>
              {value === undefined ? '–' : value.toLocaleString()} <Text variant="footnote" tone="secondary">{unit}</Text>
            </Text>
          </View>)}
      </View>
      {(carbsG !== undefined || fatG !== undefined) && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[3], paddingHorizontal: t.space[3] }}>
        {carbsG !== undefined && <Text variant="footnote" numeric>탄수화물 {carbsG.toLocaleString()} g</Text>}
        {fatG !== undefined && <Text variant="footnote" numeric>지방 {fatG.toLocaleString()} g</Text>}
      </View>}
      {summary.logUnknown > 0 && <Text tone="secondary" variant="footnote">영양 정보 미입력 {summary.logUnknown}개</Text>}
    </Panel></Section>
    <FoodLog key={date} day={day} meals={meals} history={diet.days} foods={diet.userFoods} presets={presets} mutate={mutate} />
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
