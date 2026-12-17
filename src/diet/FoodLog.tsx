import { useMemo, useState, type ReactNode } from 'react'
import { Alert, Keyboard, Pressable, View } from 'react-native'
import { todayLocal } from '../core/dates'
import { foodNutrientKeys, logTotals, sortedLog } from '../core/diet'
import { mealsWithChange } from '../core/dietMeals'
import { applyAddLogs, applyRemoveLog, applyUpdateLog } from '../core/dietOps'
import { applyAddFood, applyRemoveFood, applyUpdateFood, foodCatalog, foodKey, recentLoggedFoods, validateFood } from '../core/foods'
import { mealFood, mealLogEntries, mealPresetKey, type MealFood, type MealPreset } from '../core/mealPresets'
import type { PublicFood } from '../core/publicFood'
import type { DietDay, DietMeal, Food, FoodLogEntry, FoodNutrients } from '../core/types'
import { newId } from '../platform/id'
import { saveSetting } from '../state/store'
import { MACRO_LABEL, macroShares, mealIcon } from './mealLook'
import { PublicFoodPicker } from './PublicFoodPicker'
import { Button, Collapsible, Icon, IconButton, LabeledField, ListRow, NumberField, PageSheet, Panel, ProgressBar, Section, Segmented, Text, TextField, useTheme } from '../ui'

const hhmm = () => new Date().toTimeString().slice(0, 5)
const validTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const optionalNumber = (value: string) => value.trim() === '' ? undefined : Number(value.replace(',', '.'))
const numberText = (value?: number) => value === undefined ? '' : String(value)
const nutrientLabels = { kcal: '칼로리(kcal)', proteinG: '단백질(g)', carbsG: '탄수화물(g)', fatG: '지방(g)' }
const nutrientDraft = (food?: FoodNutrients) => ({
  kcal: numberText(food?.kcal), proteinG: numberText(food?.proteinG), carbsG: numberText(food?.carbsG), fatG: numberText(food?.fatG),
})
const readNutrients = (draft: ReturnType<typeof nutrientDraft>): FoodNutrients => ({
  kcal: optionalNumber(draft.kcal), proteinG: optionalNumber(draft.proteinG), carbsG: optionalNumber(draft.carbsG), fatG: optionalNumber(draft.fatG),
})

const foodMethods = ['public', 'recent', 'direct'] as const
const collections = ['recent', 'saved', 'presets'] as const
type FoodSource = typeof foodMethods[number] | typeof collections[number]

type ChangeDay = (change: (day: DietDay) => DietDay) => boolean
// back: 끼니 장바구니에서 연 시트 — 닫으면 그 장바구니로 돌아간다
type SheetKind = { kind: 'entry'; meal?: DietMeal; entry?: FoodLogEntry; back?: DietMeal } | { kind: 'meals' } | { kind: 'foods' }
  | { kind: 'preset'; meal: DietMeal; back?: DietMeal } | { kind: 'basket'; meal: DietMeal }

export function FoodLog({ day, meals, history, foods, presets, mutate, openMeal, opened }: {
  day: DietDay
  meals: DietMeal[]
  history: DietDay[]
  foods: Food[]
  presets: MealPreset[]
  mutate: ChangeDay
  /** 빈 상태 버튼이 첫 끼니의 음식 추가 시트를 열어 달라고 할 때(DS9) — 시트를 닫으면 opened로 알려 비운다 */
  openMeal?: DietMeal | null
  opened?: () => void
}) {
  const t = useTheme()
  const [own, setSheet] = useState<SheetKind | null>(null)
  const log = sortedLog(day.log)
  const mealEntries = (meal: DietMeal) => log.filter((item) => item.mealId === meal.id)
  // 끼니 카드(인아웃 '먹었어요', #162): 적은 음식이 있으면 그 끼니 장바구니, 없으면 바로 음식 추가
  const mealSheet = (meal: DietMeal): SheetKind => mealEntries(meal).length ? { kind: 'basket', meal } : { kind: 'entry', meal }
  // 오늘 탭 끼니 타일("○○ 음식 추가" ＋)의 요청은 늘 음식 추가 — 상태로 옮기지 않고 시트를 바로 그리고, 닫을 때 요청을 비운다(리뷰: 타일이 말한 대로)
  const sheet: SheetKind | null = own ?? (openMeal ? { kind: 'entry', meal: openMeal } : null)
  const mealIds = new Set(meals.map(({ id }) => id))
  const unassigned = log.filter((item) => !item.mealId || !mealIds.has(item.mealId))
  const close = () => { setSheet(sheet && 'back' in sheet && sheet.back ? { kind: 'basket', meal: sheet.back } : null); opened?.() }

  function saveEntry(value: FoodLogEntry, existing: boolean) {
    if (!existing) { saveBatch([value]); return }
    const { id, name, qty, time, count, kcal, proteinG, carbsG, fatG } = value
    if (mutate((current) => applyUpdateLog(current, id, { name, qty, time, count, kcal, proteinG, carbsG, fatG }))) close()
  }

  function saveBatch(values: FoodLogEntry[]) {
    if (mutate((current) => applyAddLogs(current, values))) close()
  }

  function entryRows(items: FoodLogEntry[], meal?: DietMeal, back?: DietMeal) {
    return items.map((item, index) => <ListRow key={item.id} title={item.name}
      description={[item.qty, item.count !== 1 ? `×${item.count}` : '', meal?.time !== item.time ? item.time : ''].filter(Boolean).join(' · ') || undefined}
      value={item.kcal === undefined ? undefined : `${Math.round(item.kcal * item.count)} kcal`}
      divider={index < items.length - 1} onPress={() => setSheet({ kind: 'entry', entry: item, meal, back })} />)
  }

  return <>
    <Section title={day.date === todayLocal() ? '오늘 먹은 것' : '먹은 것'} card={false} large>
      {/* 끼니 타일 2칸씩(인아웃 "먹었어요" — #162): 큰 아이콘 + ＋(적은 음식이 있으면 ✓) + 이름 + 시각·kcal. 누르면 mealSheet — 장바구니 또는 음식 추가 */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[3] }}>
        {meals.map((meal) => {
          const entries = mealEntries(meal)
          const logged = entries.length > 0
          const note = [meal.time, entries.some(({ kcal }) => kcal !== undefined) && `${logTotals(entries).kcal.toLocaleString()} kcal`].filter(Boolean).join(' · ')
          return <Pressable key={meal.id} accessibilityRole="button" accessibilityLabel={[logged ? `${meal.name} 먹은 음식 ${entries.length}개` : `${meal.name} 음식 추가`, note].filter(Boolean).join(', ')}
            onPress={() => setSheet(mealSheet(meal))}
            style={({ pressed }) => ({ flexGrow: 1, flexBasis: '45%', minHeight: t.size.mealTile, padding: t.space[4], gap: t.space[3], justifyContent: 'space-between',
              borderRadius: t.radius.card, backgroundColor: pressed ? t.colors.fillNeutral : t.colors.bgCard })}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <MealIcon name={meal.name} />
              {/* ＋는 오늘 탭 식단 카드 ＋와 같은 파란 원, 적은 끼니는 끝낸 표시와 같은 초록 원 ✓(꾸밈 — 누르는 것은 타일 전체, 상태는 라벨이 말한다) */}
              <View style={{ width: t.size.iconButtonSmall, height: t.size.iconButtonSmall, borderRadius: t.radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: logged ? t.colors.success.fill : t.colors.accent.soft }}>
                <Icon name={logged ? 'done' : 'add'} size={t.type.subhead} color={logged ? t.colors.onAccent : t.colors.accent.text} />
              </View>
            </View>
            <View style={{ gap: t.space[0.5] }}>
              <Text strong numberOfLines={1}>{meal.name}</Text>
              {note ? <Text variant="footnote" tone="secondary" numeric numberOfLines={1}>{note}</Text> : null}
            </View>
          </Pressable>
        })}
        {/* 끼니가 홀수면 마지막 타일도 반 칸(빈 자리) */}
        {meals.length % 2 === 1 && <View style={{ flexGrow: 1, flexBasis: '45%' }} />}
        {meals.length === 0 && <View style={{ flex: 1 }}><Button title="식사 시간 추가" icon="add" variant="secondary" onPress={() => setSheet({ kind: 'meals' })} /></View>}
      </View>
      {/* 끼니별 음식 목록은 끼니 장바구니로 옮겼다(#162) — 끼니가 지워진 음식만 여기 남는다 */}
      {unassigned.length > 0 && <Panel style={{ padding: 0, gap: 0 }}>
        <ListRow title="기타 음식" leading={<MealIcon name="기타 음식" />} divider={false} />
        <View style={{ paddingLeft: t.space[5], paddingBottom: t.space[2] }}>{entryRows(unassigned)}</View>
      </Panel>}
      {/* 글자 버튼이 바탕에 떠 보여 보조 버튼 둘로(사람 결정 2026-12-16) */}
      <View style={{ flexDirection: 'row', gap: t.space[2] }}>
        <View style={{ flex: 1 }}><Button title="식사 시간 편집" icon="timer" variant="secondary" onPress={() => setSheet({ kind: 'meals' })} /></View>
        <View style={{ flex: 1 }}><Button title="내 음식 관리" icon="food" variant="secondary" onPress={() => setSheet({ kind: 'foods' })} /></View>
      </View>
    </Section>
    {sheet?.kind === 'entry' && <EntryForm entry={sheet.entry} meal={sheet.meal}
      history={history} foods={foods} presets={presets} close={close} save={saveEntry} saveBatch={saveBatch}
      remove={sheet.entry && (() => {
        const entry = sheet.entry
        if (entry) Alert.alert('이 음식 기록을 삭제할까요?', entry.name, [
          { text: '취소', style: 'cancel' },
          { text: '삭제', style: 'destructive', onPress: () => { if (mutate((current) => applyRemoveLog(current, entry.id))) close() } },
        ])
      })} />}
    {sheet?.kind === 'basket' && <MealBasket meal={sheet.meal} entries={mealEntries(sheet.meal)} rows={entryRows(mealEntries(sheet.meal), sheet.meal, sheet.meal)} close={close}
      add={() => setSheet({ kind: 'entry', meal: sheet.meal, back: sheet.meal })} savePreset={() => setSheet({ kind: 'preset', meal: sheet.meal, back: sheet.meal })} />}
    {sheet?.kind === 'preset' && <PageSheet compact title="식사 세트 저장" close={close}>
      <SaveMeal name={sheet.meal.name} foods={log.filter((item) => item.mealId === sheet.meal.id)} close={close} />
    </PageSheet>}
    {sheet?.kind === 'meals' && <PageSheet title="식사 시간 편집" close={close}><MealEditor meals={meals} mutate={mutate} /></PageSheet>}
    {sheet?.kind === 'foods' && <PageSheet title="내 음식 관리" close={close}><FoodCatalogEditor foods={foods} /></PageSheet>}
  </>
}

/**
 * 끼니 장바구니(인아웃 끼니 화면, #162): 그 끼니의 총 kcal · 탄단지 막대(+ 같은 값 글자) · 음식 줄(누르면 수정 — 삭제는 수정 시트에서 확인 받고) ·
 * 식사 세트로 저장, 아래 고정 [음식 추가]. 수정·추가·세트 시트를 닫으면 여기로 돌아온다(back)
 */
function MealBasket({ meal, entries, rows, close, add, savePreset }: {
  meal: DietMeal; entries: FoodLogEntry[]; rows: ReactNode; close: () => void; add: () => void; savePreset: () => void
}) {
  const t = useTheme()
  const totals = logTotals(entries)
  // 탄수·지방을 모르는 음식만 있으면 0%로 지어내지 않고 막대를 그리지 않는다(합계 카드 동그라미와 같은 판단)
  const macros = totals.carbsG !== undefined && totals.fatG !== undefined ? macroShares({ carb: totals.carbsG, protein: totals.proteinG, fat: totals.fatG }) : []
  return <PageSheet title={meal.name} close={close} footer={<Button size="large" icon="add" title="음식 추가" accessibilityLabel={`${meal.name} 음식 추가`} onPress={add} />}>
    <View style={{ alignItems: 'center', gap: t.space[1] }}>
      <MealIcon name={meal.name} />
      <Text variant="title1" numeric>{!entries.length || entries.some(({ kcal }) => kcal !== undefined) ? `${totals.kcal.toLocaleString()} kcal` : '– kcal'}</Text>
    </View>
    {macros.length > 0 && <View style={{ gap: t.space[1.5] }}>
      <ProgressBar segments={macros.map(({ macro, kcal }) => ({ value: 1, tone: { macro }, share: kcal }))}
        label={macros.map(({ macro, pct }) => `${MACRO_LABEL[macro]} ${pct}%`).join(', ')} />
      <Text variant="footnote" tone="secondary" numeric accessible={false}>
        {macros.map(({ macro, pct }) => `${MACRO_LABEL[macro]} ${pct}%`).join(' · ')}
      </Text>
    </View>}
    {entries.length > 0 ? <Panel style={{ padding: 0, gap: 0 }}>{rows}</Panel> : <Text tone="secondary">아직 기록이 없어요.</Text>}
    {entries.length > 0 && <Button title="식사 세트로 저장" accessibilityLabel={`${meal.name} 식사 세트로 저장`} icon="add" variant="plain" onPress={savePreset} />}
  </PageSheet>
}

/** 끼니 아이콘(PLAN v2.9 4절): bgSurface 원 안 — 의미색을 쓰지 않는다(원칙 2, 지휘자 결정) */
function MealIcon({ name }: { name: string }) {
  const t = useTheme()
  return <View style={{ width: t.space[8], height: t.space[8], borderRadius: t.radius.pill, backgroundColor: t.colors.bgSurface, alignItems: 'center', justifyContent: 'center' }}>
    <Icon name={mealIcon(name)} size={t.type.subhead} />
  </View>
}

function NutrientFields({ draft, change }: {
  draft: ReturnType<typeof nutrientDraft>
  change: (key: keyof FoodNutrients, value: string) => void
}) {
  const t = useTheme()
  return <>
    <Text variant="footnote" tone="secondary">한 분량 기준</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[3] }}>
      {foodNutrientKeys.map((key) => <View key={key} style={{ width: '46%', flexGrow: 1 }}>
        <LabeledField numeric label={nutrientLabels[key]} value={draft[key]} onChange={(value) => change(key, value)} />
      </View>)}
    </View>
  </>
}

function SaveMeal({ name, foods, close }: { name: string; foods: MealFood[]; close: () => void }) {
  const [title, setTitle] = useState(name)
  return <>
    <LabeledField label="식사 세트 이름" maxLength={30} value={title} onChange={setTitle} />
    <MealContents foods={foods} />
    <Button title="식사 세트 저장" disabled={!title.trim() || !foods.length}
      onPress={() => {
        try {
          saveSetting(mealPresetKey(newId()), { name: title.trim(), foods: foods.map(mealFood) })
          close()
        } catch { Alert.alert('식사 세트를 저장하지 못했습니다.') }
      }} />
  </>
}

function MealContents({ foods }: { foods: MealFood[] }) {
  return <Panel style={{ padding: 0, gap: 0 }}>
    {foods.map((food, index) => <ListRow key={index} title={food.name}
      description={[food.qty, food.count !== 1 ? `×${food.count}` : ''].filter(Boolean).join(' · ') || undefined}
      value={food.kcal === undefined ? undefined : `${Math.round(food.kcal * food.count)} kcal`}
      divider={index < foods.length - 1} />)}
  </Panel>
}

function EntryForm({ entry, meal, history, foods, presets, close, save, saveBatch, remove }: {
  entry?: FoodLogEntry
  meal?: DietMeal
  history: DietDay[]
  foods: Food[]
  presets: MealPreset[]
  close: () => void
  save: (entry: FoodLogEntry, existing: boolean) => void
  saveBatch: (entries: FoodLogEntry[]) => void
  remove?: () => void
}) {
  const t = useTheme()
  const recent = useMemo(() => entry ? [] : recentLoggedFoods(history), [entry, history])
  const saved = useMemo(() => foodCatalog([], foods, history), [foods, history])
  const [source, setSource] = useState<FoodSource>(entry ? 'direct' : 'public')
  const [query, setQuery] = useState('')
  const [publicQuery, setPublicQuery] = useState('')
  const [publicFood, setPublicFood] = useState<PublicFood | null>(null)
  const [presetKey, setPresetKey] = useState<string>()
  const [selected, setSelected] = useState<MealFood[]>([])
  const [editingSelected, setEditingSelected] = useState<MealFood>()
  const [form, setForm] = useState(() => entry ?? { id: newId(), time: meal?.time ?? hhmm(), mealId: meal?.id, name: '', qty: '', count: 1 })
  const [draft, setDraft] = useState(() => nutrientDraft(entry))
  const nutrition = readNutrients(draft)
  const invalid = Object.values(nutrition).some((value) => value !== undefined && (!Number.isFinite(value) || value < 0))
  const choices = (source === 'recent' ? recent : saved).filter((food) => foodKey(food.name, food.qty).toLowerCase().includes(query.trim().toLowerCase())).slice(0, 40)
  const preset = source === 'presets' ? presets.find(({ key }) => key === presetKey) : undefined
  const pending = source === 'direct' ? selected.filter((food) => food !== editingSelected) : selected
  const batch = !meal || source === 'direct' || publicFood ? undefined : [...selected, ...(preset?.foods ?? [])]

  const inCollection = collections.some((choice) => choice === source)
  function chooseSource(value: FoodSource) {
    setQuery('')
    setPresetKey(undefined)
    setEditingSelected(undefined)
    setSource(value)
  }

  function toggle(food: MealFood) {
    Keyboard.dismiss()
    const key = foodKey(food.name, food.qty)
    setSelected((items) => items.some((item) => foodKey(item.name, item.qty) === key)
      ? items.filter((item) => foodKey(item.name, item.qty) !== key) : [...items, mealFood(food)])
  }

  function editPortion(food: MealFood) {
    setForm({ ...form, name: food.name, qty: food.qty, count: food.count })
    setDraft(nutrientDraft(food))
    setEditingSelected(selected.includes(food) ? food : undefined)
    setSource('direct')
  }

  return <PageSheet title={entry ? '음식 수정' : `${meal?.name ?? ''} 음식 추가`.trim()} close={close}
    footer={batch?.length ? <>
      {!preset && batch.length === 1 && (source === 'recent' || source === 'saved')
        && <Button title="분량과 영양 수정" variant="plain" onPress={() => editPortion(batch[0])} />}
      <Button size="large" title={preset && selected.length === 0 ? '이 식사 세트 기록' : `${batch.length}개 음식 기록`} onPress={() => {
        Keyboard.dismiss()
        if (meal) saveBatch(mealLogEntries(batch, meal, newId))
      }} />
    </> : undefined}>
    {!entry && !publicFood && <>
      <Segmented label="음식 선택 방법" values={['검색', '보관함', '직접 입력']}
        selectedIndex={foodMethods.indexOf(inCollection ? 'recent' : source as typeof foodMethods[number])}
        onChange={(index) => chooseSource(foodMethods[index] ?? 'public')} />
      {inCollection && <Segmented label="보관함" values={['최근 음식', '내 음식', '식사 세트']}
        selectedIndex={collections.findIndex((choice) => choice === source)}
        onChange={(index) => chooseSource(collections[index] ?? 'recent')} />}
    </>}
    {!publicFood && pending.length > 0 && <Collapsible title={`담은 음식 ${pending.length}개`}>
      <Panel style={{ gap: 0, padding: 0 }}>
        {pending.map((food, index) => <ListRow key={index} title={food.name} description={food.qty}
          divider={index < pending.length - 1}
          control={<IconButton title={`${food.name} 담은 목록에서 빼기`} icon="remove"
            onPress={() => setSelected((items) => items.filter((item) => item !== food))} />} />)}
      </Panel>
    </Collapsible>}
    {source === 'public' && <PublicFoodPicker
      selected={publicFood} onSelect={setPublicFood}
      add={(food) => setSelected((items) => [...items, mealFood(food)])}
      record={meal && !selected.length ? (food) => saveBatch(mealLogEntries([food], meal, newId)) : undefined}
      query={publicQuery} onQueryChange={setPublicQuery} onEnterManually={(name) => {
        Keyboard.dismiss()
        setForm({ ...form, name, qty: '', count: 1 })
        setDraft(nutrientDraft())
        setEditingSelected(undefined)
        setSource('direct')
      }}
      recent={recent.length > 0 ? <Section title="최근 먹은 음식">
        {recent.slice(0, 4).map((food, index) => <ListRow key={food.id} title={food.name} description={food.qty || undefined}
          value={food.kcal === undefined ? undefined : `${food.kcal} kcal`} divider={index < Math.min(4, recent.length) - 1}
          onPress={() => editPortion({ ...food, count: 1 })} />)}
      </Section> : undefined} />}
    {source === 'direct' && <>
      <Panel>
        <LabeledField label="음식 이름" maxLength={40} value={form.name} onChange={(name) => setForm({ ...form, name })} />
        <View style={{ flexDirection: 'row', gap: t.space[3], alignItems: 'flex-end' }}>
          <View style={{ flex: 2 }}>
            <LabeledField label="한 분량" maxLength={20} placeholder="예시 100g" value={form.qty} onChange={(qty) => setForm({ ...form, qty })} />
          </View>
          <View style={{ flex: 1, gap: t.space[1] }}>
            <Text variant="footnote" tone="secondary">먹은 분량 수</Text>
            <NumberField label="먹은 분량 수" value={form.count} onChange={(count) => setForm({ ...form, count })} />
          </View>
        </View>
      </Panel>
      <Collapsible title="영양과 시간" defaultOpen={Object.values(nutrition).some((value) => value !== undefined)}>
        <Panel>
          <NutrientFields draft={draft} change={(key, value) => setDraft({ ...draft, [key]: value })} />
          <LabeledField label="먹은 시간" maxLength={5} placeholder="13:00" value={form.time} onChange={(time) => setForm({ ...form, time })} />
        </Panel>
      </Collapsible>
      {(!validTime.test(form.time) || invalid || (form.count > 0 && form.count % 0.5 !== 0)) && <Text variant="footnote" tone="secondary">
        {!validTime.test(form.time) ? '시간을 24시간 형식으로 입력해 주세요.' : invalid ? '영양 정보에는 0 이상의 숫자를 입력해 주세요.' : '분량 수는 0.5 단위로 입력해 주세요.'}
      </Text>}
      <Button title={entry ? '변경 저장' : pending.length ? `${pending.length + 1}개 음식 기록` : '기록하기'}
        disabled={!validTime.test(form.time) || !form.name.trim() || form.count < 0.5 || form.count % 0.5 !== 0 || invalid}
        onPress={() => {
          Keyboard.dismiss()
          const item = { ...form, name: form.name.trim(), qty: form.qty.trim(), ...nutrition }
          if (meal && !entry && pending.length) saveBatch([...mealLogEntries(pending, meal, newId), item])
          else save(item, Boolean(entry))
        }} />
      {remove && <Button title="음식 기록 삭제" icon="trash" variant="destructive" onPress={remove} />}
    </>}
    {(source === 'recent' || source === 'saved') && <>
      <TextField accessibilityLabel="음식 검색" placeholder="음식 검색" value={query} onChangeText={setQuery} clearButtonMode="while-editing" />
      {choices.length > 0 ? <Panel style={{ padding: 0, gap: 0 }}>
        {choices.map((food, index) => <ListRow key={food.id} title={food.name} description={food.qty || undefined}
          value={food.kcal === undefined ? undefined : `${food.kcal} kcal`} divider={index < choices.length - 1}
          checked={selected.some((item) => foodKey(item.name, item.qty) === foodKey(food.name, food.qty))}
          onPress={() => toggle({ ...food, count: 1 })} />)}
      </Panel> : <Text tone="secondary">{query.trim() ? '찾은 음식이 없어요.' : source === 'recent' ? '최근 기록한 음식이 없어요.' : '등록한 음식이 없어요.'}</Text>}
    </>}
    {source === 'presets' && (preset ? <>
      <Text variant="title3" strong>{preset.name}</Text>
      <MealContents foods={preset.foods} />
      <Button title="세트 목록" icon="previous" variant="plain" onPress={() => setPresetKey(undefined)} />
      <Button title="식사 세트 삭제" icon="trash" variant="plain" onPress={() => Alert.alert('이 식사 세트를 삭제할까요?', preset.name, [
        { text: '취소', style: 'cancel' },
        { text: '삭제', style: 'destructive', onPress: () => {
          try { saveSetting(preset.key, null); setPresetKey(undefined) } catch { Alert.alert('식사 세트를 삭제하지 못했습니다.') }
        } },
      ])} />
    </> : presets.length ? <Panel style={{ padding: 0, gap: 0 }}>
      {presets.map((item, index) => <ListRow key={item.key} title={item.name} description={`음식 ${item.foods.length}개`}
        value={item.foods.some(({ kcal }) => kcal !== undefined) ? `${logTotals(item.foods).kcal.toLocaleString()} kcal` : undefined}
        divider={index < presets.length - 1} onPress={() => setPresetKey(item.key)} />)}
    </Panel> : <Text tone="secondary">저장한 식사 세트가 없어요.</Text>)}
  </PageSheet>
}

function MealEditor({ meals, mutate }: { meals: DietMeal[]; mutate: ChangeDay }) {
  const [draft, setDraft] = useState<DietMeal | null>(null)
  return <>
    {draft ? <Panel>
      <LabeledField label="끼니 이름" maxLength={20} value={draft.name} onChange={(name) => setDraft({ ...draft, name })} />
      <LabeledField label="시간" maxLength={5} placeholder="13:00" value={draft.time} onChange={(time) => setDraft({ ...draft, time })} />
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
  const [draft, setDraft] = useState(() => ({ name: '', qty: '', ...nutrientDraft() }))
  function edit(value: Food | 'new') {
    setFood(value)
    setDraft(value === 'new' ? { name: '', qty: '', ...nutrientDraft() } : { name: value.name, qty: value.qty, ...nutrientDraft(value) })
  }

  function save() {
    const input = { name: draft.name.trim(), qty: draft.qty.trim(), ...readNutrients(draft) }
    const existing = food && food !== 'new' ? food.id : undefined
    const errors = validateFood(input, [], foods, existing)
    if (errors.length) { Alert.alert('음식을 확인해 주세요.', errors.join('\n')); return }
    const next = existing ? applyUpdateFood(foods, existing, input)
      : applyAddFood(foods, { ...input, id: newId(), createdAt: new Date().toISOString() })
    try { saveSetting('userFoods', next); setFood(null) } catch { Alert.alert('음식을 저장하지 못했습니다.') }
  }

  return food ? <Panel>
    <LabeledField label="음식 이름" maxLength={40} value={draft.name} onChange={(name) => setDraft({ ...draft, name })} />
    <LabeledField label="한 분량" maxLength={20} value={draft.qty} onChange={(qty) => setDraft({ ...draft, qty })} />
    <NutrientFields draft={draft} change={(key, value) => setDraft({ ...draft, [key]: value })} />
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
