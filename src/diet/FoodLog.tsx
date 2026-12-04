import { useState } from 'react'
import { Alert, View } from 'react-native'
import { logEntryText, sortedLog } from '../core/diet'
import { mealsWithChange } from '../core/dietMeals'
import { applyAddLog, applyRemoveLog, applyUpdateLog } from '../core/dietOps'
import { applyAddFood, applyRemoveFood, applyUpdateFood, foodCatalog, foodKey, validateFood } from '../core/foods'
import type { DietDay, DietMeal, Food, FoodLogEntry } from '../core/types'
import { newId } from '../platform/id'
import { saveSetting } from '../state/store'
import { Button, Collapsible, ListRow, Panel, Section, Text, useTheme } from '../ui'
import { LabeledField, NumberField } from '../ui/Fields'

const hhmm = () => new Date().toTimeString().slice(0, 5)
const validTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const optionalNumber = (v: string) => v.trim() === '' ? undefined : Number(v.replace(',', '.'))
const emptyFood = { name: '', qty: '', kcal: '', proteinG: '' }

type ChangeDay = (change: (day: DietDay) => DietDay) => boolean

export function FoodLog({ day, meals, history, foods, mutate }: {
  day: DietDay
  meals: DietMeal[]
  history: DietDay[]
  foods: Food[]
  mutate: ChangeDay
}) {
  const t = useTheme()
  const [openMeal, setOpenMeal] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [entry, setEntry] = useState<FoodLogEntry | null>(null)
  const [mealDraft, setMealDraft] = useState<DietMeal | null>(null)
  const log = sortedLog(day.log)
  const mealIds = new Set(meals.map(({ id }) => id))
  const unassigned = log.filter((item) => !item.mealId || !mealIds.has(item.mealId))
  const query = search.trim().toLowerCase()
  const choices = foodCatalog([], foods, history).filter((food) => `${food.name} ${food.qty}`.toLowerCase().includes(query))
  const visibleChoices = choices.slice(0, 30)

  function saveEntry(value: FoodLogEntry) {
    return mutate((current) => current.log?.some(({ id }) => id === value.id)
      ? applyUpdateLog(current, value.id, { time: value.time, count: value.count })
      : applyAddLog(current, { ...value, name: value.name.trim(), qty: value.qty.trim() }))
  }

  function entryRows(items: FoodLogEntry[]) {
    return items.map((item) => <View key={item.id}>
      <ListRow title={logEntryText(item)} onPress={() => { setOpenMeal(null); setEntry(item) }} />
      {entry?.id === item.id && <EntryForm entry={entry} onChange={setEntry} cancel={() => setEntry(null)}
        save={(value) => { if (saveEntry(value)) setEntry(null) }}
        remove={() => { if (mutate((d) => applyRemoveLog(d, item.id))) setEntry(null) }} />}
    </View>)
  }

  return <>
    {meals.map((meal) => {
      const entries = log.filter((item) => item.mealId === meal.id)
      const open = openMeal === meal.id
      const newEntry = entry?.mealId === meal.id && !log.some(({ id }) => id === entry.id) ? entry : null
      return <Section key={meal.id}><Panel>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space[2] }}>
          <Text strong style={{ flex: 1 }}>{meal.name}</Text>
          <Text variant="footnote" tone="secondary" numeric>{meal.time}</Text>
          <Button title={open ? `${meal.name} 음식 선택 닫기` : `${meal.name} 음식 추가`} icon={open ? 'close' : 'add'} iconOnly variant="secondary"
            onPress={() => { setOpenMeal(open ? null : meal.id); setEntry(null); setSearch('') }} />
        </View>
        {entryRows(entries)}
        {open && <>
          <LabeledField label="내 음식 검색" value={search} onChange={setSearch} />
          {visibleChoices.map((food) => <ListRow key={foodKey(food.name, food.qty)} title={food.name} description={food.qty}
            onPress={() => {
              const value = { id: newId(), mealId: meal.id, time: meal.time, name: food.name, qty: food.qty, kcal: food.kcal, proteinG: food.proteinG, count: 1 }
              if (saveEntry(value)) { setEntry(null); setOpenMeal(null) }
            }} />)}
          {choices.length > visibleChoices.length && <Text variant="footnote" tone="secondary">검색으로 다른 음식을 찾을 수 있어요.</Text>}
          {visibleChoices.length === 0 && <Text tone="secondary" variant="footnote">{search.trim() ? '일치하는 음식이 없어요.' : '내 음식 목록에 등록한 음식이 여기에 표시돼요.'}</Text>}
          {newEntry ? <EntryForm entry={newEntry} onChange={setEntry} cancel={() => setEntry(null)} save={(value) => {
            if (saveEntry(value)) { setEntry(null); setOpenMeal(null) }
          }} /> : <Button title="직접 입력" variant="plain" onPress={() => setEntry({ id: newId(), mealId: meal.id, time: meal.time, name: '', qty: '', count: 1 })} />}
        </>}
      </Panel></Section>
    })}
    {unassigned.length > 0 && <Section title="기타 음식"><Panel>{entryRows(unassigned)}</Panel></Section>}
    <Section><Collapsible title="시간대 편집" defaultOpen={meals.length === 0}><Panel>
      <Text tone="secondary" variant="footnote">{day.date} 기록에 적용됩니다.</Text>
      {meals.map((meal) => <ListRow key={meal.id} title={meal.name} value={meal.time} onPress={() => setMealDraft(meal)} />)}
      <Button title="시간대 추가" icon="add" variant="secondary" onPress={() => setMealDraft({ id: newId(), name: '', time: hhmm() })} />
      {mealDraft && <>
        <LabeledField label="시간대 이름" value={mealDraft.name} onChange={(name) => setMealDraft({ ...mealDraft, name })} />
        <LabeledField label="시간(HH:MM)" value={mealDraft.time} onChange={(time) => setMealDraft({ ...mealDraft, time })} />
        <Button title="시간대 저장" onPress={() => {
          const changed = mealsWithChange(meals, mealDraft)
          if (!changed) { Alert.alert('시간대를 확인해 주세요.', '이름과 24시간제 시각을 입력해 주세요.'); return }
          if (mutate((current) => ({ ...current, meals: mealsWithChange(current.meals ?? meals, mealDraft) ?? changed }))) setMealDraft(null)
        }} />
        {meals.some(({ id }) => id === mealDraft.id) && <Button title="이 시간대 삭제" variant="destructive" onPress={() => {
          Alert.alert('시간대를 삭제할까요?', '이미 기록한 음식은 기타 음식에 남아요.', [
            { text: '취소', style: 'cancel' },
            { text: '삭제', style: 'destructive', onPress: () => {
              if (mutate((current) => ({ ...current, meals: current.meals?.filter(({ id }) => id !== mealDraft.id) }))) setMealDraft(null)
            } },
          ])
        }} />}
        <Button title="취소" variant="plain" onPress={() => setMealDraft(null)} />
      </>}
      <Button title="이 구성을 기본 시간대로 저장" variant="plain" onPress={() => {
        try { saveSetting('dietMealSchedule', meals); Alert.alert('기본 시간대를 저장했어요.') }
        catch { Alert.alert('기본 시간대를 저장하지 못했습니다.') }
      }} />
    </Panel></Collapsible></Section>
    <FoodCatalogEditor foods={foods} />
  </>
}

function EntryForm({ entry, onChange, save, cancel, remove }: {
  entry: FoodLogEntry
  onChange: (entry: FoodLogEntry) => void
  save: (entry: FoodLogEntry) => void
  cancel: () => void
  remove?: () => void
}) {
  const [kcal, setKcal] = useState('')
  const [protein, setProtein] = useState('')
  const nutrition = { kcal: optionalNumber(kcal), proteinG: optionalNumber(protein) }
  const invalid = Object.values(nutrition).some((value) => value !== undefined && (!Number.isFinite(value) || value < 0))
  return <Panel>
    {!remove && <>
      <LabeledField label="음식 이름" value={entry.name} onChange={(name) => onChange({ ...entry, name })} />
      <LabeledField label="한 분량" value={entry.qty} onChange={(qty) => onChange({ ...entry, qty })} />
      <LabeledField numeric label="한 분량 칼로리(kcal)" value={kcal} onChange={setKcal} />
      <LabeledField numeric label="한 분량 단백질(g)" value={protein} onChange={setProtein} />
    </>}
    <LabeledField label="먹은 시간(HH:MM)" value={entry.time} onChange={(time) => onChange({ ...entry, time })} />
    <Text variant="footnote" tone="secondary">먹은 분량 수</Text>
    <NumberField label="먹은 분량 수" value={entry.count} onChange={(count) => onChange({ ...entry, count })} />
    <Button title="음식 기록 저장" disabled={!validTime.test(entry.time) || !entry.name.trim() || entry.count < 0.5 || entry.count % 0.5 !== 0 || invalid}
      onPress={() => save(remove ? entry : { ...entry, ...nutrition })} />
    {remove && <Button title="음식 기록 삭제" icon="trash" variant="destructive" onPress={remove} />}
    <Button title="취소" variant="plain" onPress={cancel} />
  </Panel>
}

function FoodCatalogEditor({ foods }: { foods: Food[] }) {
  const [food, setFood] = useState<Food | 'new' | null>(null)
  const [draft, setDraft] = useState(emptyFood)
  function edit(value: Food | 'new') {
    setFood(value)
    setDraft(value === 'new' ? emptyFood : { name: value.name, qty: value.qty,
      kcal: value.kcal === undefined ? '' : String(value.kcal),
      proteinG: value.proteinG === undefined ? '' : String(value.proteinG) })
  }

  function save() {
    const input = { name: draft.name.trim(), qty: draft.qty.trim(), kcal: optionalNumber(draft.kcal), proteinG: optionalNumber(draft.proteinG) }
    const existing = food && food !== 'new' ? food.id : undefined
    const errors = validateFood(input, [], foods, existing)
    if (errors.length) { Alert.alert('음식을 확인해 주세요.', errors.join('\n')); return }
    const next = existing ? applyUpdateFood(foods, existing, input)
      : applyAddFood(foods, { ...input, id: newId(), createdAt: new Date().toISOString() })
    try { saveSetting('userFoods', next); setFood(null) } catch { Alert.alert('음식을 저장하지 못했습니다.') }
  }

  return <Section><Collapsible title="내 음식 목록"><Panel>
    {foods.map((item) => <ListRow key={item.id} title={item.name} description={item.qty} onPress={() => edit(item)} />)}
    <Button title="내 음식 등록" icon="add" variant="secondary" onPress={() => edit('new')} />
    {food && <>
      <LabeledField label="음식 이름" value={draft.name} onChange={(name) => setDraft({ ...draft, name })} />
      <LabeledField label="한 분량" value={draft.qty} onChange={(qty) => setDraft({ ...draft, qty })} />
      <LabeledField numeric label="한 분량 칼로리(kcal)" value={draft.kcal} onChange={(kcal) => setDraft({ ...draft, kcal })} />
      <LabeledField numeric label="한 분량 단백질(g)" value={draft.proteinG} onChange={(proteinG) => setDraft({ ...draft, proteinG })} />
      <Button title="내 음식 저장" onPress={save} />
      {food !== 'new' && <Button title="목록에서 삭제" variant="destructive" onPress={() => Alert.alert(`${food.name}을(를) 목록에서 삭제할까요?`, '이미 기록한 음식에는 영향을 주지 않아요.', [
        { text: '취소', style: 'cancel' },
        { text: '삭제', style: 'destructive', onPress: () => {
          try { saveSetting('userFoods', applyRemoveFood(foods, food.id)); setFood(null) } catch { Alert.alert('음식을 삭제하지 못했습니다.') }
        } },
      ])} />}
      <Button title="취소" variant="plain" onPress={() => setFood(null)} />
    </>}
  </Panel></Collapsible></Section>
}
