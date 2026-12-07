import { CARDIO_TYPES, intensityHintFor } from '../core/cardio'
import type { CardioRecord } from '../core/types'
import { Button, Section } from '../ui'
import { ButtonRow, LabeledField, NumberField } from '../ui/Fields'
import { Panel } from '../ui/Panel'

export function CardioFields({ cardio, onChange, gymbox = false }: {
  cardio?: CardioRecord
  onChange: (v?: CardioRecord) => void
  gymbox?: boolean
}) {
  const options = gymbox ? ['좌식 사이클', '트레드밀', '스텝밀', ...CARDIO_TYPES.filter((x) => x.name !== '트레드밀').map((x) => x.name)] : CARDIO_TYPES.map((x) => x.name)
  return <Section title="유산소"><Panel>
    <ButtonRow items={options.map((type) => ({
      title: `${cardio?.type === type ? '✓ ' : ''}${type}`,
      onPress: () => onChange({ type, minutes: cardio?.minutes ?? 20, note: cardio?.note }),
    }))} />
    {cardio && <>
      <LabeledField label="유산소 종류" maxLength={20} value={cardio.type} onChange={(type) => onChange({ ...cardio, type })} />
      <NumberField label="유산소 시간(분)" value={cardio.minutes} whole onChange={(minutes) => onChange({ ...cardio, minutes })} />
      <LabeledField label={`강도 ${intensityHintFor(cardio.type)}`} value={cardio.note ?? ''} onChange={(note) => onChange({ ...cardio, note })} />
      <Button title="유산소 지우기" variant="plain" onPress={() => onChange()} />
    </>}
  </Panel></Section>
}
