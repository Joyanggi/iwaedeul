import { View } from 'react-native'
import { Badge } from './Badge'
import { Button } from './Button'
import { PageSheet } from './PageSheet'
import { Text } from './Text'
import { useTheme } from './theme'

/**
 * ⓘ "~가 뭔가요?" 시트(PLAN v2.9 DS1): 제목, 공식 칩 줄, 문장 둘, 닫기. 쓰는 곳은 ⑧ 분석 카드·⑨ 도움말 여섯·⑪ 레벨.
 * 글은 부르는 쪽이 준다(DS2·10.1 — 지운 기능 이름을 쓰지 않는다).
 */
export function HelpSheet({ title, chips, lines, close }: { title: string; chips?: string[]; lines: string[]; close: () => void }) {
  const t = useTheme()
  return <PageSheet compact title={title} close={close} footer={(dismiss) => <Button size="large" variant="secondary" title="닫기" onPress={dismiss} />}>
    {chips?.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
      {chips.map((chip) => <Badge key={chip} label={chip} tone="accent" />)}
    </View> : null}
    {lines.map((line) => <Text key={line}>{line}</Text>)}
  </PageSheet>
}
