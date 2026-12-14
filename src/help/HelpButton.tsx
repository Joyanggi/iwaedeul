import { useState } from 'react'
import { HelpSheet, IconButton } from '../ui'
import { HELP_TOPICS, type HelpTopic } from './helpTopics'

/** ⓘ 버튼 + "~가 뭔가요?" 시트(PLAN v2.9 DS9). 시트 상태는 버튼이 든다 — 부르는 화면은 한 줄이면 된다 */
export function HelpButton({ topic }: { topic: HelpTopic }) {
  const [open, setOpen] = useState(false)
  const help = HELP_TOPICS[topic]
  return <>
    <IconButton title={help.title} icon="info" onPress={() => setOpen(true)} />
    {open && <HelpSheet {...help} close={() => setOpen(false)} />}
  </>
}
