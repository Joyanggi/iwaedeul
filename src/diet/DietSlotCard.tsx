import { useState } from 'react'
import { View } from 'react-native'
import { QUALITY_LABEL, SLOT_MARK, additionNote, itemVariant, nutritionText, slotGrade, slotScore, substitutionNote, variantsOf } from '../core/diet'
import type { DietSlot, SlotQuality, SlotRecord } from '../core/types'
import { Button, Collapsible, ListRow, Section, Text, useTheme } from '../ui'
import { ButtonRow, LabeledField } from '../ui/Fields'
import { Panel } from '../ui/Panel'

export function DietSlotCard({ slot, record, choices, onToggle, onVariant, onAll, onSkip, onClear, onFlexible, onClearFlexible }: {
  slot: DietSlot
  record?: SlotRecord
  choices: Record<string, number>
  onToggle: (itemId: string) => void
  onVariant: (itemId: string, index: number) => void
  onAll: () => void
  onSkip: () => void
  onClear: () => void
  onFlexible: (kind: 'substitution' | 'addition', entry: { text: string; quality: SlotQuality }) => void
  onClearFlexible: (kind: 'substitution' | 'addition') => void
}) {
  const t = useTheme()
  const [kind, setKind] = useState<'substitution' | 'addition' | null>(null)
  const [text, setText] = useState('')
  const [quality, setQuality] = useState<SlotQuality>('similar')
  function edit(mode: 'substitution' | 'addition') {
    setKind(mode)
    setText(record?.[mode]?.text ?? '')
    setQuality(record?.[mode]?.quality ?? 'similar')
  }
  return <Section title={`${slot.timeHint} · ${slot.name} ${SLOT_MARK[slotGrade(slotScore(slot, record))]}`}>
    <Collapsible title={`품목 ${record?.checkedItemIds.length ?? 0}/${slot.items.length}`}>
      <Button title="모두 먹음" accessibilityLabel="계획대로 모두 먹음" icon="done" variant="plain" onPress={onAll} />
      {slot.items.map((item) => {
        const choice = choices[item.id] ?? 0
        const variant = itemVariant(item, choice)
        const variants = variantsOf(item)
        return <View key={item.id}>
          <ListRow title={variant.name} description={`${variant.qty} · ${nutritionText(variant.kcal, variant.proteinG)}`}
            checked={record?.checkedItemIds.includes(item.id) ?? false} onPress={() => onToggle(item.id)} />
          {variants.length > 1 && <Panel><ButtonRow items={variants.map((v, i) => ({
            title: `${i === choice ? '✓ ' : ''}${v.name} ${v.qty}`, onPress: () => onVariant(item.id, i),
          }))} /></Panel>}
        </View>
      })}
      <Panel><ButtonRow items={[
        { title: '대체', accessibilityLabel: '대체 섭취', onPress: () => edit('substitution') },
        { title: '추가', accessibilityLabel: '추가 섭취', icon: 'add', onPress: () => edit('addition') },
        { title: '끼니 건너뜀', onPress: onSkip },
        { title: '끼니 기록 지우기', icon: 'trash', iconOnly: true, onPress: onClear, disabled: !record },
      ]} /></Panel>
    </Collapsible>
    {(record?.substitution || record?.addition || record?.skipped || kind) && <View style={{ padding: t.space[4], gap: t.space[2] }}>
      {record?.substitution && <Text variant="footnote">{substitutionNote(record.substitution)}</Text>}
      {record?.addition && <Text variant="footnote">{additionNote(record.addition)}</Text>}
      {record?.skipped && <Text variant="footnote" tone="secondary">끼니 건너뜀</Text>}
      {kind && <>
        <LabeledField label={kind === 'addition' ? '추가로 먹은 것' : '대신 먹은 것'} value={text} onChange={setText} />
        <ButtonRow items={(Object.entries(QUALITY_LABEL) as [SlotQuality, string][]).map(([value, label]) => ({
          title: `${quality === value ? '✓ ' : ''}${label}`, onPress: () => setQuality(value),
        }))} />
        <Button title="저장" disabled={!text.trim()} onPress={() => { onFlexible(kind, { text: text.trim(), quality }); setKind(null) }} />
        {record?.[kind] && <Button title="이 기록 지우기" variant="destructive" onPress={() => { onClearFlexible(kind); setKind(null) }} />}
        <Button title="취소" variant="plain" onPress={() => setKind(null)} />
      </>}
    </View>}
  </Section>
}
