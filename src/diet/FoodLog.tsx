import { useState } from 'react'
import { Alert } from 'react-native'
import { logEntryText, logTotals, sortedLog } from '../core/diet'
import { applyAddLog, applyRemoveLog, applyUpdateLog } from '../core/dietOps'
import { applyAddFood, applyRemoveFood, applyUpdateFood, foodCatalog, foodKey, validateFood } from '../core/foods'
import type { DietDay, DietPlan, Food, FoodLogEntry } from '../core/types'
import { newId } from '../platform/id'
import { saveSetting } from '../state/store'
import { Button, Collapsible, ListRow, Section, Text } from '../ui'
import { LabeledField, NumberField } from '../ui/Fields'
import { Panel } from '../ui/Panel'

const hhmm = () => new Date().toTimeString().slice(0, 5)
const validTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const optionalNumber = (v: string) => v.trim() === '' ? undefined : Number(v.replace(',', '.'))

export function FoodLog({ day, history, plans, foods, mutate }: {
  day: DietDay
  history: DietDay[]
  plans: DietPlan[]
  foods: Food[]
  mutate: (change: (d: DietDay) => DietDay) => void
}) {
  const [search, setSearch] = useState('')
  const [food, setFood] = useState<Food | 'new' | null>(null)
  const [entry, setEntry] = useState<FoodLogEntry | null>(null)
  const [foodName, setFoodName] = useState('')
  const [qty, setQty] = useState('')
  const [kcal, setKcal] = useState('')
  const [protein, setProtein] = useState('')
  const totals = logTotals(day.log)
  const query = search.trim().toLowerCase()
  const choices = foodCatalog(plans, foods, history).filter((f) => `${f.name} ${f.qty}`.toLowerCase().includes(query)).slice(0, 30)

  function editFood(value: Food | 'new') {
    setFood(value)
    setFoodName(value === 'new' ? '' : value.name)
    setQty(value === 'new' ? '' : value.qty)
    setKcal(value === 'new' || value.kcal === undefined ? '' : String(value.kcal))
    setProtein(value === 'new' || value.proteinG === undefined ? '' : String(value.proteinG))
  }

  function commitFood() {
    const input = { name: foodName.trim(), qty: qty.trim(), kcal: optionalNumber(kcal), proteinG: optionalNumber(protein) }
    const errors = validateFood(input, plans, foods, food && food !== 'new' ? food.id : undefined)
    if (errors.length) { Alert.alert('음식을 확인해 주세요.', errors.join('\n')); return }
    const next = food && food !== 'new'
      ? applyUpdateFood(foods, food.id, input)
      : applyAddFood(foods, { ...input, id: newId(), createdAt: new Date().toISOString() })
    try { saveSetting('userFoods', next); setFood(null) } catch { Alert.alert('음식을 저장하지 못했습니다.') }
  }

  return <>
    <Section title="시간별 먹은 것"><Panel>
      <Text tone="secondary">{totals.count}건 · {totals.kcal}kcal · 단백질 {totals.proteinG}g</Text>
      {sortedLog(day.log).map((item) => <ListRow key={item.id} title={logEntryText(item)} onPress={() => setEntry(item)} />)}
      <Collapsible title="음식 기록 추가"><Panel>
        <LabeledField label="음식 검색" value={search} onChange={setSearch} />
        {choices.map((choice) => <ListRow key={foodKey(choice.name, choice.qty)} title={choice.name} description={choice.qty}
          onPress={() => setEntry({ id: newId(), time: hhmm(), name: choice.name, qty: choice.qty, kcal: choice.kcal, proteinG: choice.proteinG, count: 1 })} />)}
        <Button title="직접 입력" icon="add" variant="secondary" onPress={() => setEntry({ id: newId(), time: hhmm(), name: '', qty: '', count: 1 })} />
      </Panel></Collapsible>
      {entry && <>
        {!day.log?.some((item) => item.id === entry.id) && <>
          <LabeledField label="음식 이름" value={entry.name} onChange={(name) => setEntry({ ...entry, name })} />
          <LabeledField label="한 분량" value={entry.qty} onChange={(q) => setEntry({ ...entry, qty: q })} />
        </>}
        <LabeledField label="시간(24시간제 HH:MM)" value={entry.time} onChange={(time) => setEntry({ ...entry, time })} />
        <NumberField label="먹은 분량 수" value={entry.count} onChange={(count) => setEntry({ ...entry, count })} />
        <Button title="먹은 것 저장" disabled={!validTime.test(entry.time) || !entry.name.trim() || entry.count < 0.5 || entry.count % 0.5 !== 0}
          onPress={() => {
            mutate((current) => current.log?.some((item) => item.id === entry.id)
              ? applyUpdateLog(current, entry.id, { time: entry.time, count: entry.count })
              : applyAddLog(current, { ...entry, name: entry.name.trim(), qty: entry.qty.trim() }))
            setEntry(null)
          }} />
        {day.log?.some((item) => item.id === entry.id) && <Button title="먹은 것 줄 삭제" icon="trash" iconOnly variant="plain" onPress={() => { mutate((d) => applyRemoveLog(d, entry.id)); setEntry(null) }} />}
        <Button title="취소" variant="plain" onPress={() => setEntry(null)} />
      </>}
    </Panel></Section>
    <Section><Collapsible title="내 음식 목록"><Panel>
      {foods.map((item) => <ListRow key={item.id} title={item.name} description={item.qty} onPress={() => editFood(item)} />)}
      <Button title="내 음식 등록" variant="secondary" onPress={() => editFood('new')} />
      {food && <>
        <LabeledField label="음식 이름" value={foodName} onChange={setFoodName} />
        <LabeledField label="분량" value={qty} onChange={setQty} />
        <LabeledField numeric label="한 분량 칼로리(kcal)" value={kcal} onChange={setKcal} />
        <LabeledField numeric label="한 분량 단백질(g)" value={protein} onChange={setProtein} />
        <Button title="내 음식 저장" onPress={commitFood} />
        {food !== 'new' && <Button title="내 음식 삭제" variant="plain" onPress={() => {
          Alert.alert(`${food.name}을(를) 목록에서 삭제할까요?`, undefined, [
            { text: '취소', style: 'cancel' },
            { text: '삭제', style: 'destructive', onPress: () => {
              try { saveSetting('userFoods', applyRemoveFood(foods, food.id)); setFood(null) } catch { Alert.alert('음식을 삭제하지 못했습니다.') }
            } },
          ])
        }} />}
        <Button title="취소" variant="plain" onPress={() => setFood(null)} />
      </>}
    </Panel></Collapsible></Section>
  </>
}
