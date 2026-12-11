import { useState } from 'react'
import { Alert, Keyboard, View } from 'react-native'
import { bodyLogKey, bodyTrend, fourWeekChange, parseBodyKg, readBodyLog, withBodyEntry } from '../core/bodyLog'
import { calendarDayLabel, todayLocal } from '../core/dates'
import { settingValue } from '../core/readModel'
import { saveSetting, type useRecords } from '../state/store'
import { Button, Collapsible, LabeledField, ListRow, Panel, Section, Text, useTheme } from '../ui'
import { TrendChart } from './Charts'

type Settings = NonNullable<ReturnType<typeof useRecords>['tables']>['settings']

/**
 * 체중을 적는 유일한 길(분석 › 몸무게 — 설정의 체중 칸은 v2.9 ⓪b에서 지웠다). 보조 운동 무게를 정하는 `bodyWeightKg`는
 * 기록의 가장 최근 값을 따라간다 — 두 숫자가 따로 놀지 않게.
 */
export function recordBodyWeight(settings: Settings, date: string, kg: number | null) {
  try { saveSetting(bodyLogKey(date), kg === null ? null : { kg }) } catch {
    Alert.alert('체중을 저장하지 못했습니다.')
    return
  }
  try { saveSetting('bodyWeightKg', withBodyEntry(readBodyLog(settings), date, kg).at(-1)?.kg ?? null) } catch {
    Alert.alert('체중은 기록했지만, 보조 운동 무게에 쓰는 체중을 맞추지 못했어요.')
  }
}

export function BodyWeight({ settings }: { settings: Settings }) {
  const t = useTheme()
  const [draft, setDraft] = useState('')
  const log = readBodyLog(settings)
  const trend = bodyTrend(log)
  const latest = trend.at(-1)
  const change = fourWeekChange(log)
  const today = todayLocal()
  const todays = log.find((e) => e.date === today)
  // 지난 값은 안내 글자로만 — 그대로 한 번 눌러 오늘 값으로 저장되지 않게
  const hint = latest?.kg ?? settingValue<number | null>(settings, 'bodyWeightKg', null)
  const kg = parseBodyKg(draft)

  const nudge = (delta: number) => {
    const base = parseBodyKg(draft) ?? hint
    if (typeof base === 'number') setDraft(String(Math.round((base + delta) * 10) / 10))
  }

  return <>
    <Section title="체중"><Panel>
      {latest ? <View style={{ gap: t.space[1] }}>
        <Text variant="largeTitle" strong numeric accessibilityLabel={`최근 체중 ${latest.kg} kg`}>{latest.kg.toLocaleString()} <Text tone="secondary">kg</Text></Text>
        <Text tone="secondary" numeric>{calendarDayLabel(latest.date)} · 흐름 {latest.trend} kg{change === undefined ? '' : ` · 4주 ${change > 0 ? '+' : ''}${change} kg`}</Text>
      </View> : <Text tone="secondary">아침에 같은 조건(화장실 다녀온 뒤, 먹기 전)으로 재면 흐름이 잘 보여요.</Text>}
      {trend.length >= 2 && <TrendChart points={trend.map((p) => ({ date: p.date, value: p.trend, detail: `측정 ${p.kg} kg` }))} unit="kg" />}
      {trend.length >= 2 && <Text variant="footnote" tone="secondary">흐름은 하루하루 오르내리는 체중을 고르게 편 값이에요. 물과 식사로 하루 1kg쯤 바뀌는 건 흔해요.</Text>}
      <LabeledField numeric label={todays ? `오늘 체중 (kg) · 지금 ${todays.kg}` : '오늘 체중 (kg)'} value={draft} onChange={setDraft} maxLength={5}
        placeholder={typeof hint === 'number' ? `지난 기록 ${hint}` : '예: 72.4'} />
      <View style={{ flexDirection: 'row', gap: t.space[2] }}>
        <Button title="0.1 kg 줄이기" icon="remove" iconOnly variant="secondary" disabled={typeof (kg ?? hint) !== 'number'} onPress={() => nudge(-0.1)} />
        <Button title="0.1 kg 늘리기" icon="add" iconOnly variant="secondary" disabled={typeof (kg ?? hint) !== 'number'} onPress={() => nudge(0.1)} />
        <View style={{ flex: 1 }}>
          <Button title={todays ? '오늘 체중 고치기' : '오늘 체중 기록'} disabled={kg === undefined} onPress={() => {
            if (kg === undefined) return
            Keyboard.dismiss()
            recordBodyWeight(settings, today, kg)
            setDraft('')
          }} />
        </View>
      </View>
      <Text variant="footnote" tone="secondary">기록한 체중은 보조 운동 무게를 셀 때도 써요.</Text>
    </Panel></Section>
    {log.length > 0 && <Section><Collapsible title={`지난 기록 ${log.length}개`}><Panel style={{ padding: 0, gap: 0 }}>
      {[...log].reverse().slice(0, 30).map((entry, index, shown) => <ListRow key={entry.date} title={calendarDayLabel(entry.date)} value={`${entry.kg} kg`}
        divider={index < shown.length - 1} control={<Button title={`${calendarDayLabel(entry.date)} 체중 삭제`} icon="trash" iconOnly variant="plain"
          onPress={() => Alert.alert('이 체중 기록을 지울까요?', `${calendarDayLabel(entry.date)} · ${entry.kg} kg`, [
            { text: '취소', style: 'cancel' },
            { text: '삭제', style: 'destructive', onPress: () => recordBodyWeight(settings, entry.date, null) },
          ])} />} />)}
    </Panel></Collapsible></Section>}
  </>
}
