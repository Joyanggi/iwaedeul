import { useState } from 'react'
import { Alert } from 'react-native'
import { pickJson, supportsFilePicker } from '../platform/workoutDevice'
import { Button } from './Button'
import { Collapsible } from './Collapsible'
import { LabeledField } from './Fields'
import { Panel } from './Panel'

export function JsonInput({ title, onLoad }: { title: string; onLoad: (text: string) => void }) {
  const [text, setText] = useState('')
  return <Collapsible title={title}><Panel>
    {supportsFilePicker && <Button title="파일 선택" accessibilityLabel="JSON 파일 선택" variant="secondary" onPress={() => {
      void pickJson().then((content) => { if (content !== null) onLoad(content) }, () => Alert.alert('파일을 읽지 못했습니다.'))
    }} />}
    <LabeledField label="JSON 붙여넣기" value={text} onChange={setText} multiline />
    <Button title="내용 확인" disabled={!text.trim()} onPress={() => onLoad(text)} />
  </Panel></Collapsible>
}
