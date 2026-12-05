import { useEffect, useState, type ReactNode } from 'react'
import { Keyboard, Linking, View } from 'react-native'
import type { MealFood } from '../core/mealPresets'
import { publicFoodPortion, type PublicFood } from '../core/publicFood'
import { Button, LabeledField, ListRow, Panel, Text, TextField, useTheme } from '../ui'
import { searchPublicFoods } from '../db/publicFoodCatalog'

type SearchResult = { query: string; foods: PublicFood[] } | { query: string; failed: true }
const attributionUrl = 'https://various.foodsafetykorea.go.kr/nutrient/'

export function PublicFoodPicker({ save, recent, query, onQueryChange, onEnterManually }: {
  save: (food: MealFood) => void
  recent?: ReactNode
  query: string
  onQueryChange: (query: string) => void
  onEnterManually: (name: string) => void
}) {
  const t = useTheme()
  const [results, setResults] = useState<SearchResult | null>(null)
  const [retry, setRetry] = useState(0)
  const [selected, setSelected] = useState<PublicFood | null>(null)
  const [amount, setAmount] = useState('')
  const term = query.trim()

  useEffect(() => {
    if (!term) return
    let current = true
    const timer = setTimeout(() => {
      void searchPublicFoods(term).then((foods) => {
        if (current) setResults({ query: term, foods })
      }).catch(() => {
        if (current) setResults({ query: term, failed: true })
      })
    }, 140)
    return () => { current = false; clearTimeout(timer) }
  }, [term, retry])

  if (selected) {
    const portion = publicFoodPortion(selected, amount)
    return <>
      <Panel>
        <Text variant="title3" strong>{selected.name}</Text>
        {selected.brand && <Text variant="footnote" tone="secondary">{selected.brand}</Text>}
        <Text variant="footnote" tone="secondary">영양 정보 기준량 {selected.basis}{selected.unit}</Text>
        <LabeledField numeric label={`먹은 양(${selected.unit})`} value={amount} onChange={setAmount} />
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
      <Text variant="footnote" tone="secondary">출처: {selected.source}</Text>
      <Button title="이 양으로 기록" disabled={!portion} onPress={() => { if (portion) { Keyboard.dismiss(); save(portion) } }} />
      <Button title="검색 결과로 돌아가기" icon="previous" variant="plain" onPress={() => { Keyboard.dismiss(); setSelected(null) }} />
    </>
  }

  const active = results?.query === term ? results : null
  return <>
    <TextField accessibilityLabel="공용 음식 DB 검색" placeholder="음식이나 브랜드 검색" value={query} onChangeText={onQueryChange}
      autoCorrect={false} clearButtonMode="while-editing" returnKeyType="search" maxLength={100} />
    {!term ? recent ?? null :
      !active ? <Text tone="secondary" accessibilityLiveRegion="polite">검색 중…</Text> :
      'failed' in active ? <Button title="공용 음식 검색 다시 시도" variant="secondary" onPress={() => {
        setResults(null)
        setRetry(retry + 1)
      }} /> :
      active.foods.length === 0 ? <Panel>
        <Text tone="secondary">‘{term}’에 맞는 음식이 없어요.</Text>
        <Button title="이 이름으로 직접 입력" icon="edit" variant="secondary" onPress={() => onEnterManually(term)} />
      </Panel> :
      <Panel style={{ padding: 0, gap: 0 }}>
        {active.foods.map((food, index) => <ListRow key={food.id} title={food.name}
          description={food.brand || food.source}
          value={food.kcal === null ? `${food.basis}${food.unit}` : `${food.kcal} kcal / ${food.basis}${food.unit}`} divider={index < active.foods.length - 1}
          onPress={() => { Keyboard.dismiss(); setAmount(String(food.basis)); setSelected(food) }} />)}
      </Panel>}
    <Button title="영양 데이터 출처" variant="plain" onPress={() => { void Linking.openURL(attributionUrl).catch(() => {}) }} />
  </>
}
