import { useMemo, useState, type ReactNode } from 'react'
import { Alert, Keyboard, Modal, ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { nutritionText, sortedLog } from '../core/diet'
import { mealsWithChange } from '../core/dietMeals'
import { applyAddLog, applyRemoveLog, applyUpdateLog } from '../core/dietOps'
import { applyAddFood, applyRemoveFood, applyUpdateFood, foodCatalog, foodKey, recentLoggedFoods, validateFood } from '../core/foods'
import type { DietDay, DietMeal, Food, FoodLogEntry } from '../core/types'
import { newId } from '../platform/id'
import { saveSetting } from '../state/store'
import { Button, Collapsible, Divider, LabeledField, ListRow, NumberField, Panel, Section, Segmented, Text, TextField, useTheme } from '../ui'

const hhmm = () => new Date().toTimeString().slice(0, 5)
const validTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const optionalNumber = (value: string) => value.trim() === '' ? undefined : Number(value.replace(',', '.'))
const numberText = (value?: number) => value === undefined ? '' : String(value)
const emptyFood = { name: '', qty: '', kcal: '', proteinG: '' }

type ChangeDay = (change: (day: DietDay) => DietDay) => boolean
type SheetKind = { kind: 'entry'; meal?: DietMeal; entry?: FoodLogEntry } | { kind: 'meals' } | { kind: 'foods' }
type FoodSnapshot = Pick<Food, 'name' | 'qty' | 'kcal' | 'proteinG'>

export function FoodLog({ day, meals, history, foods, mutate }: {
  day: DietDay
  meals: DietMeal[]
  history: DietDay[]
  foods: Food[]
  mutate: ChangeDay
}) {
  const t = useTheme()
  const [sheet, setSheet] = useState<SheetKind | null>(null)
  const log = sortedLog(day.log)
  const mealIds = new Set(meals.map(({ id }) => id))
  const unassigned = log.filter((item) => !item.mealId || !mealIds.has(item.mealId))
  const close = () => setSheet(null)

  function saveEntry(value: FoodLogEntry, existing: boolean) {
    const { name, qty, time, count, kcal, proteinG } = value
    if (mutate((current) => existing
      ? applyUpdateLog(current, value.id, { name, qty, time, count, kcal, proteinG })
      : applyAddLog(current, value))) close()
  }

  function entryRows(items: FoodLogEntry[], meal?: DietMeal) {
    return items.map((item, index) => <ListRow key={item.id} title={item.name}
      description={[item.qty, item.count !== 1 ? `×${item.count}` : '', meal?.time !== item.time ? item.time : ''].filter(Boolean).join(' · ') || undefined}
      value={item.kcal === undefined ? undefined : `${Math.round(item.kcal * item.count)} kcal`}
      divider={index < items.length - 1} onPress={() => setSheet({ kind: 'entry', entry: item, meal })} />)
  }

  return <>
    <Section title="끼니">
      <Panel style={{ padding: 0, gap: 0 }}>
        {meals.map((meal, index) => {
          const entries = log.filter((item) => item.mealId === meal.id)
          return <View key={meal.id}>
            <ListRow title={meal.name} description={meal.time} icon="food" divider={false}
              control={<Button title={`${meal.name} 음식 추가`} icon="add" iconOnly variant="secondary" onPress={() => setSheet({ kind: 'entry', meal })} />} />
            {entries.length > 0 && <View style={{ paddingLeft: t.space[5], paddingBottom: t.space[2] }}>{entryRows(entries, meal)}</View>}
            {(index < meals.length - 1 || unassigned.length > 0) && <Divider />}
          </View>
        })}
        {unassigned.length > 0 && <>
          <ListRow title="기타 음식" icon="food" divider={false} />
          <View style={{ paddingLeft: t.space[5], paddingBottom: t.space[2] }}>{entryRows(unassigned)}</View>
        </>}
        {meals.length === 0 && <ListRow title="식사 시간 추가" icon="add" divider={false} onPress={() => setSheet({ kind: 'meals' })} />}
      </Panel>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: t.space[1] }}>
        <Button title="식사 시간" icon="timer" variant="plain" onPress={() => setSheet({ kind: 'meals' })} />
        <Button title="내 음식 관리" icon="food" variant="plain" onPress={() => setSheet({ kind: 'foods' })} />
      </View>
    </Section>
    {sheet?.kind === 'entry' && <DietSheet title={sheet.entry ? '음식 수정' : `${sheet.meal?.name ?? ''} 음식 추가`.trim()} close={close}>
      <EntryForm entry={sheet.entry} meal={sheet.meal} history={history} foods={foods} save={saveEntry}
        remove={sheet.entry && (() => {
          const entry = sheet.entry
          if (entry) Alert.alert('이 음식 기록을 삭제할까요?', entry.name, [
            { text: '취소', style: 'cancel' },
            { text: '삭제', style: 'destructive', onPress: () => { if (mutate((current) => applyRemoveLog(current, entry.id))) close() } },
          ])
        })} />
    </DietSheet>}
    {sheet?.kind === 'meals' && <DietSheet title="식사 시간" close={close}><MealEditor meals={meals} mutate={mutate} /></DietSheet>}
    {sheet?.kind === 'foods' && <DietSheet title="내 음식 관리" close={close}><FoodCatalogEditor foods={foods} /></DietSheet>}
  </>
}

function DietSheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const t = useTheme()
  return <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={{ flex: 1, backgroundColor: t.colors.bgBody }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], paddingHorizontal: t.space[4], paddingVertical: t.space[2] }}>
        <Button title="닫기" icon="close" iconOnly variant="plain" onPress={close} />
        <Text variant="title3" strong accessibilityRole="header" style={{ flex: 1 }}>{title}</Text>
      </View>
      <Divider />
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        contentContainerStyle={{ padding: t.space[5], gap: t.space[4] }}>
        {children}
      </ScrollView>
    </SafeAreaView>
  </Modal>
}

function EntryForm({ entry, meal, history, foods, save, remove }: {
  entry?: FoodLogEntry
  meal?: DietMeal
  history: DietDay[]
  foods: Food[]
  save: (entry: FoodLogEntry, existing: boolean) => void
  remove?: () => void
}) {
  const t = useTheme()
  const recent = useMemo(() => entry ? [] : recentLoggedFoods(history), [entry, history])
  const [source, setSource] = useState(recent.length ? 1 : 0)
  const [query, setQuery] = useState('')
  const [form, setForm] = useState(() => entry ?? { id: newId(), time: meal?.time ?? hhmm(), mealId: meal?.id, name: '', qty: '', count: 1 })
  const [kcal, setKcal] = useState(numberText(entry?.kcal))
  const [protein, setProtein] = useState(numberText(entry?.proteinG))
  const nutrition = { kcal: optionalNumber(kcal), proteinG: optionalNumber(protein) }
  const invalid = Object.values(nutrition).some((value) => value !== undefined && (!Number.isFinite(value) || value < 0))
  const saved = useMemo(() => foodCatalog([], foods, history), [foods, history])
  const choices = (source === 1 ? recent : saved).filter((food) => foodKey(food.name, food.qty).toLowerCase().includes(query.trim().toLowerCase()))

  function select(food: FoodSnapshot) {
    Keyboard.dismiss()
    setForm((current) => ({ ...current, name: food.name, qty: food.qty }))
    setKcal(numberText(food.kcal))
    setProtein(numberText(food.proteinG))
    setSource(0)
  }

  return <>
    {!entry && <Segmented label="음식 선택 방법" values={['직접 입력', '최근 음식', '내 음식']} selectedIndex={source}
      onChange={(index) => { setQuery(''); setSource(index) }} />}
    {source === 0 ? <>
      <Panel>
        <LabeledField label="음식 이름" value={form.name} onChange={(name) => setForm({ ...form, name })} />
        <View style={{ flexDirection: 'row', gap: t.space[3], alignItems: 'flex-end' }}>
          <View style={{ flex: 2 }}>
            <LabeledField label="한 분량" placeholder="예시 100g" value={form.qty} onChange={(qty) => setForm({ ...form, qty })} />
          </View>
          <View style={{ flex: 1, gap: t.space[1] }}>
            <Text variant="footnote" tone="secondary">먹은 분량 수</Text>
            <NumberField label="먹은 분량 수" value={form.count} onChange={(count) => setForm({ ...form, count })} />
          </View>
        </View>
      </Panel>
      <Collapsible title="영양과 시간" action={!invalid && (nutrition.kcal !== undefined || nutrition.proteinG !== undefined)
        ? <Text variant="footnote" tone="secondary">{nutritionText(nutrition.kcal, nutrition.proteinG)}</Text> : undefined}>
        <Panel>
          <View style={{ flexDirection: 'row', gap: t.space[3] }}>
            <View style={{ flex: 1 }}><LabeledField numeric label="한 분량 kcal" value={kcal} onChange={setKcal} /></View>
            <View style={{ flex: 1 }}><LabeledField numeric label="한 분량 단백질(g)" value={protein} onChange={setProtein} /></View>
          </View>
          <LabeledField label="먹은 시간" placeholder="13:00" value={form.time} onChange={(time) => setForm({ ...form, time })} />
        </Panel>
      </Collapsible>
      {(!validTime.test(form.time) || invalid || (form.count > 0 && form.count % 0.5 !== 0)) && <Text variant="footnote" tone="secondary">
        {!validTime.test(form.time) ? '시간을 24시간 형식으로 입력해 주세요.' : invalid ? '영양 정보에는 0 이상의 숫자를 입력해 주세요.' : '분량 수는 0.5 단위로 입력해 주세요.'}
      </Text>}
      <Button title={entry ? '변경 저장' : '기록하기'}
        disabled={!validTime.test(form.time) || !form.name.trim() || form.count < 0.5 || form.count % 0.5 !== 0 || invalid}
        onPress={() => { Keyboard.dismiss(); save({ ...form, name: form.name.trim(), qty: form.qty.trim(), ...nutrition }, Boolean(entry)) }} />
      {remove && <Button title="음식 기록 삭제" icon="trash" variant="destructive" onPress={remove} />}
    </> : <>
      <TextField accessibilityLabel="음식 검색" placeholder="음식 검색" value={query} onChangeText={setQuery} clearButtonMode="while-editing" />
      {choices.length > 0 ? <Panel style={{ padding: 0, gap: 0 }}>
        {choices.slice(0, 40).map((food, index) => <ListRow key={food.id} title={food.name} description={food.qty || undefined}
          value={food.kcal === undefined ? undefined : `${food.kcal} kcal`} divider={index < Math.min(choices.length, 40) - 1}
          onPress={() => select(food)} />)}
      </Panel> : <Text tone="secondary">{query.trim() ? '찾은 음식이 없어요.' : source === 1 ? '최근 기록한 음식이 없어요.' : '등록한 음식이 없어요.'}</Text>}
    </>}
  </>
}

function MealEditor({ meals, mutate }: { meals: DietMeal[]; mutate: ChangeDay }) {
  const [draft, setDraft] = useState<DietMeal | null>(null)
  return <>
    {draft ? <Panel>
      <LabeledField label="끼니 이름" value={draft.name} onChange={(name) => setDraft({ ...draft, name })} />
      <LabeledField label="시간" placeholder="13:00" value={draft.time} onChange={(time) => setDraft({ ...draft, time })} />
      <Button title="식사 시간 저장" disabled={!mealsWithChange(meals, draft)} onPress={() => {
        if (mutate((current) => ({ ...current, meals: mealsWithChange(current.meals ?? meals, draft) ?? meals }))) setDraft(null)
      }} />
      {meals.some(({ id }) => id === draft.id) && <Button title="이 식사 시간 삭제" variant="destructive" onPress={() => {
        Alert.alert('식사 시간을 삭제할까요?', '이미 기록한 음식은 기타 음식에 남아요.', [
          { text: '취소', style: 'cancel' },
          { text: '삭제', style: 'destructive', onPress: () => {
            if (mutate((current) => ({ ...current, meals: (current.meals ?? meals).filter(({ id }) => id !== draft.id) }))) setDraft(null)
          } },
        ])
      }} />}
      <Button title="취소" variant="plain" onPress={() => setDraft(null)} />
    </Panel> : <>
      {meals.length > 0 && <Panel style={{ padding: 0, gap: 0 }}>{meals.map((meal, index) => <ListRow key={meal.id} title={meal.name}
        value={meal.time} divider={index < meals.length - 1} onPress={() => setDraft(meal)} />)}</Panel>}
      <Button title="식사 시간 추가" icon="add" variant="secondary" onPress={() => setDraft({ id: newId(), name: '', time: hhmm() })} />
      <Button title="기본 식사 시간으로 저장" variant="plain" onPress={() => {
        try { saveSetting('dietMealSchedule', meals); Alert.alert('기본 식사 시간을 저장했어요.') }
        catch { Alert.alert('기본 식사 시간을 저장하지 못했습니다.') }
      }} />
    </>}
  </>
}

function FoodCatalogEditor({ foods }: { foods: Food[] }) {
  const [food, setFood] = useState<Food | 'new' | null>(null)
  const [draft, setDraft] = useState(emptyFood)
  function edit(value: Food | 'new') {
    setFood(value)
    setDraft(value === 'new' ? emptyFood : { name: value.name, qty: value.qty, kcal: numberText(value.kcal), proteinG: numberText(value.proteinG) })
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

  return food ? <Panel>
    <LabeledField label="음식 이름" value={draft.name} onChange={(name) => setDraft({ ...draft, name })} />
    <LabeledField label="한 분량" value={draft.qty} onChange={(qty) => setDraft({ ...draft, qty })} />
    <LabeledField numeric label="한 분량 kcal" value={draft.kcal} onChange={(kcal) => setDraft({ ...draft, kcal })} />
    <LabeledField numeric label="한 분량 단백질(g)" value={draft.proteinG} onChange={(proteinG) => setDraft({ ...draft, proteinG })} />
    <Button title="내 음식 저장" onPress={save} />
    {food !== 'new' && <Button title="목록에서 삭제" variant="destructive" onPress={() => Alert.alert('목록에서 삭제할까요?', food.name, [
      { text: '취소', style: 'cancel' },
      { text: '삭제', style: 'destructive', onPress: () => {
        try { saveSetting('userFoods', applyRemoveFood(foods, food.id)); setFood(null) } catch { Alert.alert('음식을 삭제하지 못했습니다.') }
      } },
    ])} />}
    <Button title="취소" variant="plain" onPress={() => setFood(null)} />
  </Panel> : <>
    {foods.length > 0 && <Panel style={{ padding: 0, gap: 0 }}>{foods.map((item, index) => <ListRow
      key={item.id} title={item.name} description={item.qty || undefined} divider={index < foods.length - 1} onPress={() => edit(item)} />)}</Panel>}
    <Button title="내 음식 등록" icon="add" onPress={() => edit('new')} />
  </>
}
