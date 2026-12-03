import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert } from 'react-native'
import { addDays, todayLocal } from '../../core/dates'
import { ADHERENCE_MARK, formatPlanLabel, isReducedPlan, LOW_KCAL_STREAK_WARN, planDiffText, planStreak, slotsFor, splitsByTrainingDay, summarizeDietDay, todayVariantChoices, variantChoicesFor, variantDefaultKey, visiblePlans } from '../../core/diet'
import { applyAddition, applyCheckAllItems, applyClearAddition, applyClearSlot, applyClearSubstitution, applyNote, applyPlan, applySkipSlot, applySubstitution, applyToggleItem, applyVariantChoice, seedVariantChoices } from '../../core/dietOps'
import { buildDietData, dietDayFor, findPlan } from '../../core/readModel'
import type { DietDay } from '../../core/types'
import { DietSlotCard } from '../../diet/DietSlotCard'
import { FoodLog } from '../../diet/FoodLog'
import { changeDietDay, removeDietDay, saveSetting, useRecords } from '../../state/store'
import { Button, Collapsible, DateStrip, ListRow, ProgressBar, Screen, Section, Segmented, Text } from '../../ui'
import { LabeledField } from '../../ui/Fields'
import { Panel } from '../../ui/Panel'

export default function DietScreen() {
  const router = useRouter()
  const { date: requested } = useLocalSearchParams<{ date?: string }>()
  const date = typeof requested === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(requested) ? requested : todayLocal()
  const [dateChoices, setDateChoices] = useState<Record<string, Record<string, number>>>({})
  const { tables } = useRecords()
  const diet = tables ? buildDietData({ plans: tables.dietPlans, rawDays: tables.dietDays, settings: tables.settings, sessions: tables.sessions }) : null
  const previous = diet?.days.find((d) => d.date === date)
  const plan = diet && findPlan(diet.plans, previous?.planId ?? diet.defaultPlanId)
  if (!tables || !diet || !plan) return <Screen title="식단"><Text>등록된 식단 플랜이 없습니다.</Text><Button title="식단 플랜 가져오기" onPress={() => router.navigate('/settings')} /></Screen>
  const trained = diet.trainedDates.has(date)
  const day = dietDayFor(diet.days, date, plan.id, trained)
  const slots = slotsFor(plan, day.isTrainingDay)
  const summary = summarizeDietDay(plan, day)
  const localChoices = dateChoices[date] ?? {}
  const defaults = { ...diet.variantDefaults, ...localChoices }
  const configured = visiblePlans(diet.plans)
  const lowStreak = isReducedPlan(plan, diet.plans) ? planStreak(diet.days, plan.id, date) : 0

  function mutate(fn: (d: DietDay) => DietDay) {
    try {
      const plans = diet?.plans ?? []
      const activePlan = plan
      changeDietDay(date, (current) => {
        let next = fn(current ?? day)
        for (const slot of slots) {
          if (!next.slots[slot.id]) continue
          for (const item of slot.items) {
            const selected = localChoices[variantDefaultKey(slot.id, item.id)]
            if (selected !== undefined && next.slots[slot.id].variantChoices?.[item.id] === undefined) {
              next = applyVariantChoice(next, slot.id, item.id, selected)
            }
          }
        }
        return seedVariantChoices(next, slotsFor(findPlan(plans, next.planId) ?? activePlan!, next.isTrainingDay || trained), defaults)
      })
    } catch { Alert.alert('식단을 저장하지 못했습니다.') }
  }

  return <Screen title="식단">
    <Section>
      <DateStrip label={date} previousLabel="이전 날" nextLabel="다음 날" resetLabel="오늘"
        onPrevious={() => router.setParams({ date: addDays(date, -1) })}
        onNext={() => router.setParams({ date: addDays(date, 1) })}
        onReset={() => router.setParams({ date: todayLocal() })} />
    </Section>
    <Section title="식단 플랜"><Panel>
      <Text strong>{plan.name} · {formatPlanLabel(plan)}</Text>
      <Text accessibilityLabel={`추정 단백질 ${summary.proteinG}, 목표 ${summary.targetProteinG}그램. 열량 ${summary.kcal}, 목표 ${summary.targetKcal}킬로칼로리`}>단백질 {summary.proteinG}/{summary.targetProteinG}g · {summary.kcal}/{summary.targetKcal}kcal</Text>
      <ProgressBar value={summary.targetProteinG > 0 ? summary.proteinG / summary.targetProteinG : 0} />
      <Text tone="secondary">{ADHERENCE_MARK[summary.adherence]} · {summary.loggedSlots}/{summary.totalSlots}끼니</Text>
      {lowStreak >= LOW_KCAL_STREAK_WARN && <Text tone="error">저열량 플랜 {lowStreak}일 연속</Text>}
      {splitsByTrainingDay(plan) && <Segmented values={['휴식일', '훈련일']} selectedIndex={day.isTrainingDay ? 1 : 0}
        onChange={(i) => {
          if (trained && i === 0) { Alert.alert('근력 운동 기록이 있는 날은 훈련일로 표시됩니다.'); return }
          mutate((d) => ({ ...d, isTrainingDay: i === 1 }))
        }} />}
      <Collapsible title="플랜 변경"><Panel>
        {configured.map((item) => <ListRow key={item.id} title={item.name} description={item.id === plan.id ? formatPlanLabel(item) : planDiffText(plan, item)}
          value={item.id === plan.id ? '✓' : undefined} onPress={() => {
            if (item.id === plan.id) return
            Alert.alert(`${item.name} 플랜으로 바꿀까요?`, undefined, [
              { text: '취소', style: 'cancel' },
              { text: '변경', onPress: () => mutate((d) => applyPlan(d, item.id)) },
            ])
          }} />)}
        <Button title="기본으로 설정" accessibilityLabel="이 식단 플랜을 기본으로 설정" variant="secondary" onPress={() => {
          try { saveSetting('defaultDietPlanId', plan.id) } catch { Alert.alert('기본 식단을 저장하지 못했습니다.') }
        }} />
      </Panel></Collapsible>
    </Panel></Section>
    {slots.map((slot) => <DietSlotCard key={`${date}/${plan.id}/${slot.id}`} slot={slot} record={day.slots[slot.id]}
      choices={variantChoicesFor(slot, day.slots[slot.id], defaults, todayVariantChoices(day))}
      onToggle={(itemId) => mutate((d) => applyToggleItem(d, slot.id, itemId))}
      onVariant={(itemId, index) => {
        const key = variantDefaultKey(slot.id, itemId)
        setDateChoices((previous) => ({ ...previous, [date]: { ...previous[date], [key]: index } }))
        if (day.slots[slot.id]) mutate((d) => applyVariantChoice(d, slot.id, itemId, index))
        if (date === todayLocal()) {
          try { saveSetting('variantDefaults', { ...diet.variantDefaults, [key]: index }) }
          catch { Alert.alert('선택한 음식을 저장하지 못했습니다.') }
        }
      }}
      onAll={() => mutate((d) => applyCheckAllItems(d, slot))}
      onSkip={() => mutate((d) => applySkipSlot(d, slot.id))}
      onClear={() => mutate((d) => applyClearSlot(d, slot.id))}
      onFlexible={(kind, e) => mutate((d) => kind === 'substitution' ? applySubstitution(d, slot.id, e) : applyAddition(d, slot.id, e))}
      onClearFlexible={(kind) => mutate((d) => kind === 'substitution' ? applyClearSubstitution(d, slot.id) : applyClearAddition(d, slot.id))} />)}
    <FoodLog key={date} day={day} history={diet.days} plans={diet.plans} foods={diet.userFoods} mutate={mutate} />
    <LabeledField label="식단 메모" value={day.note ?? ''} onChange={(note) => mutate((d) => applyNote(d, note))} multiline />
    {previous && <Button title="이 날짜의 식단 기록 삭제" variant="destructive" onPress={() => Alert.alert('식단 기록을 삭제할까요?', date, [
      { text: '취소', style: 'cancel' },
      { text: '삭제', style: 'destructive', onPress: () => { try { removeDietDay(date) } catch { Alert.alert('식단을 삭제하지 못했습니다.') } } },
    ])} />}
  </Screen>
}
