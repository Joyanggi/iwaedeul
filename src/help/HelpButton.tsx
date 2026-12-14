import { useState } from 'react'
import { Pressable } from 'react-native'
import { HelpSheet, Icon, IconButton, useTheme } from '../ui'
import { MIN_TOUCH } from '../ui/theme'
import { HELP_TOPICS, type HelpTopic } from './helpTopics'

/**
 * ⓘ 버튼 + "~가 뭔가요?" 시트(PLAN v2.9 DS9). 시트 상태는 버튼이 든다 — 부르는 화면은 한 줄이면 된다.
 * inline: 글 줄 끝에 붙는 작은 ⓘ(시안 "힘이 2회 더 남았어요 ⓘ") — 보이는 건 글자 크기, 누름은 44(hitSlop)
 */
export function HelpButton({ topic, inline }: { topic: HelpTopic; inline?: boolean }) {
  const t = useTheme()
  const [open, setOpen] = useState(false)
  const help = HELP_TOPICS[topic]
  return <>
    {inline
      ? <Pressable accessibilityRole="button" accessibilityLabel={help.title} hitSlop={(MIN_TOUCH - t.type.subhead) / 2} onPress={() => setOpen(true)}>
        <Icon name="info" size={t.type.subhead} color={t.colors.textSecondary} />
      </Pressable>
      : <IconButton title={help.title} icon="info" onPress={() => setOpen(true)} />}
    {open && <HelpSheet {...help} close={() => setOpen(false)} />}
  </>
}
