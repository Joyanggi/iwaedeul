import { useEffect, useState, type ReactNode } from 'react'
import { Keyboard, Linking, View } from 'react-native'
import type { MealFood } from '../core/mealPresets'
import { defaultPublicFoodAmount, publicFoodPortion, type PublicFood } from '../core/publicFood'
import { Button, LabeledField, ListRow, Panel, Segmented, Text, TextField, useTheme } from '../ui'
import { usePublicFoodRevision } from '../state/managedCatalog'
import { searchPublicFoods } from '../db/publicFoodCatalog'

const scopes = ['all', 'packaged', 'delivery'] as const
type Scope = (typeof scopes)[number]
type SearchResult = { query: string; scope: Scope } & ({ foods: PublicFood[] } | { failed: true })
const attributionUrl = 'https://various.foodsafetykorea.go.kr/nutrient/'
const packagedUrl = 'https://www.data.go.kr/data/15100066/standard.do'

export function PublicFoodPicker({ selected, onSelect, add, record, recent, query, onQueryChange, onEnterManually }: {
  selected: PublicFood | null
  onSelect: (food: PublicFood | null) => void
  add: (food: MealFood) => void
  record?: (food: MealFood) => void
  recent?: ReactNode
  query: string
  onQueryChange: (query: string) => void
  onEnterManually: (name: string) => void
}) {
  const t = useTheme()
  const [results, setResults] = useState<SearchResult | null>(null)
  const [retry, setRetry] = useState(0)
  const [amount, setAmount] = useState('')
  const [scope, setScope] = useState<Scope>('all')
  const term = query.trim()
  const revision = usePublicFoodRevision()

  useEffect(() => {
    if (!term && scope !== 'delivery') return
    let current = true
    const timer = setTimeout(() => {
      void searchPublicFoods(term, scope === 'packaged', scope === 'delivery').then((foods) => {
        if (current) setResults({ query: term, scope, foods })
      }).catch(() => {
        if (current) setResults({ query: term, scope, failed: true })
      })
    }, 140)
    return () => { current = false; clearTimeout(timer) }
  }, [term, scope, retry, revision])

  if (selected) {
    const portion = publicFoodPortion(selected, amount)
    const { basis, unit, packageSize, serving } = selected
    const labeled = [
      { label: '제품 전체', value: packageSize },
      { label: '절반', value: packageSize && packageSize <= 500 ? packageSize / 2 : null },
      { label: '1회 기준', value: serving },
    ].filter((preset, index, all) => preset.value !== null && all.findIndex(({ value }) => value === preset.value) === index)
    // 기준량만 있는 일반 음식은 반·한·한 번 반·두 배를 바로 고르게 한다(손으로 숫자를 치지 않게)
    const base = defaultPublicFoodAmount(selected)
    const presets = labeled.length > 0 ? labeled.map(({ label, value }) => ({ title: `${label} · ${value} ${unit}`, value }))
      : [...new Set([0.5, 1, 1.5, 2].map((times) => Math.round(base * times * 10) / 10))].filter((value) => value > 0)
        .map((value) => ({ title: `${value} ${unit}`, value }))
    // 한 칸은 기준량의 10%쯤(100 g → 10 g, 1 L → 100 mL, 5 g 소스 → 1 g)
    const step = Math.max(1, Math.round(base / 10))
    const current = Number(amount.trim().replace(',', '.'))
    const nudge = (delta: number) => setAmount(String(Math.round(((Number.isFinite(current) ? current : 0) + delta) * 10) / 10))
    return <>
      <Panel>
        <Text variant="title3" strong>{selected.name}</Text>
        {selected.brand && <Text variant="footnote" tone="secondary">{selected.brand}</Text>}
        <LabeledField numeric label={`먹은 양 (${unit})`} value={amount} onChange={setAmount} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
          <Button title={`${step} ${unit} 줄이기`} icon="remove" iconOnly variant="secondary" disabled={!(current > step)} onPress={() => nudge(-step)} />
          {presets.map(({ title, value }) => <Button key={title} title={title}
            variant={portion?.qty === `${value}${unit}` ? 'primary' : 'secondary'} onPress={() => setAmount(String(value))} />)}
          <Button title={`${step} ${unit} 늘리기`} icon="add" iconOnly variant="secondary" onPress={() => nudge(step)} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
          {[
            { label: '칼로리', value: portion?.kcal, unit: 'kcal' },
            { label: '탄수화물', value: portion?.carbsG, unit: 'g' },
            { label: '단백질', value: portion?.proteinG, unit: 'g' },
            { label: '지방', value: portion?.fatG, unit: 'g' },
          ].map(({ label, value, unit }) => <View key={label} style={{ width: '46%', flexGrow: 1, gap: t.space[1], padding: t.space[2] }}>
            <Text variant="footnote" tone="secondary">{label}</Text>
            <Text strong numeric>{value === undefined ? '—' : `${value.toLocaleString()} ${unit}`}</Text>
          </View>)}
        </View>
      </Panel>
      <Button title="끼니에 담기" icon="add" disabled={!portion} onPress={() => {
        if (!portion) return
        Keyboard.dismiss()
        add(portion)
        onSelect(null)
        onQueryChange('')
      }} />
      {record && <Button title="이 음식 바로 기록" disabled={!portion} variant="secondary" onPress={() => {
        if (portion) { Keyboard.dismiss(); record(portion) }
      }} />}
      <Button title="검색 결과로 돌아가기" icon="previous" variant="plain" onPress={() => { Keyboard.dismiss(); onSelect(null) }} />
      <View style={{ alignItems: 'flex-start' }}>
        <Text variant="footnote" tone="secondary">원본 기준 {basis} {unit}</Text>
        <Button title={selected.source} variant="plain" onPress={() => {
          void Linking.openURL(selected.sourceUrl ?? (selected.packaged ? packagedUrl : attributionUrl)).catch(() => {})
        }} />
      </View>
    </>
  }

  const active = results?.query === term && results.scope === scope ? results : null
  return <>
    <TextField accessibilityLabel="공용 음식 DB 검색" placeholder="음식이나 브랜드 검색" value={query} onChangeText={onQueryChange}
      autoCorrect={false} clearButtonMode="while-editing" returnKeyType="search" maxLength={100} />
    <Segmented label="음식 검색 범위" values={['전체', '가공식품', '배달 메뉴']} selectedIndex={scopes.indexOf(scope)}
      onChange={(index) => setScope(scopes[index] ?? 'all')} />
    {!term && scope !== 'delivery' ? recent ?? null :
      !active ? <Text tone="secondary" accessibilityLiveRegion="polite">검색 중…</Text> :
      'failed' in active ? <Button title="공용 음식 검색 다시 시도" variant="secondary" onPress={() => {
        setResults(null)
        setRetry(retry + 1)
      }} /> :
      active.foods.length === 0 ? <Panel>
        <Text tone="secondary">‘{term}’에 맞는 음식이 없어요.</Text>
        {scope !== 'all' && <Button title="전체 음식에서 검색" variant="secondary" onPress={() => setScope('all')} />}
        <Button title="이 이름으로 직접 입력" icon="edit" variant="secondary" onPress={() => onEnterManually(term)} />
      </Panel> :
      <Panel style={{ padding: 0, gap: 0 }}>
        {active.foods.map((food, index) => {
          const displayAmount = String(defaultPublicFoodAmount(food))
          const portion = publicFoodPortion(food, displayAmount)
          const description = [food.brand, `${displayAmount} ${food.unit}`,
            food.packaged && portion?.proteinG !== undefined ? `단백질 ${(Math.round(portion.proteinG * 10) / 10).toLocaleString()} g` : null].filter(Boolean).join(' · ')
          return <ListRow key={food.id} title={food.name} description={description}
            value={portion?.kcal === undefined ? undefined : `${Math.round(portion.kcal).toLocaleString()} kcal`} divider={index < active.foods.length - 1}
            onPress={() => { Keyboard.dismiss(); setAmount(displayAmount); onSelect(food) }} />
        })}
      </Panel>}
    <Button title="영양 데이터 출처" variant="plain" onPress={() => { void Linking.openURL(attributionUrl).catch(() => {}) }} />
  </>
}
