import { useState } from 'react'
import { View } from 'react-native'
import type { Session } from '../core/types'
import { Bubble, IconButton, Text, useTheme } from '../ui'
import { firstWorkoutTips, isFirstWorkout, nextTipIndex } from './firstTips'

// 닫은 운동 — 화면을 나갔다 와도 이 운동 동안은 다시 안 나온다. 저장하지 않으므로 앱을 다시 켜면 비워진다(PLAN v2.9 7절 "저장 없음")
const closed = new Set<string>()
// 보고 있는 팁 — 편집 모드를 오가거나 화면을 나갔다 와도 처음으로 돌아가지 않는다
const stepOf = new Map<string, number>()

/** 첫 운동 동안만 마스코트 말풍선 팁이 차례로 — 누르면 다음, ✕로 모두 닫기(PLAN v2.9 DS9). 설명 화면을 앞에 두지 않는다 */
export function FirstWorkoutTips({ session, sessions, doneLabel }: { session: Session; sessions: Session[]; doneLabel: string | null }) {
  const t = useTheme()
  const [index, setIndex] = useState<number | null>(() => stepOf.get(session.id) ?? 0)
  if (index === null || closed.has(session.id) || !isFirstWorkout(sessions, session)) return null
  const close = () => { closed.add(session.id); setIndex(null) }
  const tips = firstWorkoutTips(doneLabel)
  const next = nextTipIndex(index, tips.length)
  return <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space[1] }}>
    <View style={{ flex: 1, minWidth: 0 }}>
      <Bubble accessibilityLabel={`${tips[index]}, ${index + 1}번째 팁, 누르면 ${next === null ? '닫기' : '다음 팁'}`}
        onPress={() => { if (next === null) close(); else { stepOf.set(session.id, next); setIndex(next) } }}>
        <Text>{tips[index]}</Text>
        <Text variant="footnote" tone="secondary" numeric>{index + 1}/{tips.length} · {next === null ? '누르면 닫혀요' : '누르면 다음'}</Text>
      </Bubble>
    </View>
    <IconButton title="팁 모두 닫기" icon="close" onPress={close} />
  </View>
}
