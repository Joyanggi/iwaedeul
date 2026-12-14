import type { ReactNode } from 'react'
import { View } from 'react-native'
import { hasPain } from '../core/pain'
import type { SessionEntry } from '../core/types'
import { LabeledField, ListRow, NumberField, PageSheet, Panel, Section, Text, useTheme } from '../ui'

/**
 * ⋯ 종목 시트(PLAN v2.9 DS4 B5): 카드 안 접기 넷과 종목 메모 칸을 옮겼다. 위에서 아래로
 * ① 컨디션(통증·통증 메모) ② 종목 메모(이번 메모·루틴 줄 메모·지난 메모) ③ 지난 기록 ④ 기구 설정 ⑤ 자세 팁·수행 순서(있을 때만).
 * 자극 점수·자세 흔들림 칸은 없다(⓪b). 저장은 지금 그대로 — 화면이 넘겨 준 함수가 한다
 */
export function ExerciseSheet({ title, entry, close, setPain, setMemo, routineNote, previousNote, history, gear, cueTip }: {
  title: string
  entry: SessionEntry
  close: () => void
  /** 통증 켜기·끄기·메모 — undefined면 끈다 */
  setPain: (pain: { note: string } | undefined) => void
  setMemo: (note: string) => void
  routineNote?: string
  previousNote?: string
  history: ReactNode
  /** 기구 설정: 메모·무게 증감 단위 */
  gear: { title: string; note: string; step: number; save: (patch: { note?: string; weightStepKg?: number; weightLadderKg?: number[] }) => void }
  cueTip?: string
}) {
  const t = useTheme()
  return <PageSheet title={title} close={close}>
    <Section title="컨디션">
      <Panel style={{ padding: 0, gap: 0 }}>
        <ListRow title="통증" description={entry.pain ? '있음 · 아래에 부위와 느낌을 적어요' : '없음 · 아프면 눌러서 표시해요'} checked={hasPain(entry)} divider={false}
          onPress={() => setPain(entry.pain ? undefined : { note: '' })} />
      </Panel>
      {entry.pain && <Panel>
        <LabeledField label="통증 메모" placeholder="예: 왼쪽 어깨 앞쪽, 찌릿함" maxLength={100} value={entry.pain.note} onChange={(note) => setPain({ note })} />
      </Panel>}
    </Section>
    <Section title="종목 메모">
      <Panel>
        <LabeledField label="이번 메모" placeholder="자극, 자세, 기구 상태 등" value={entry.sensoryNote ?? ''} onChange={setMemo} maxLength={200} />
        {routineNote && <Text variant="footnote" tone="secondary">루틴 메모 · {routineNote}</Text>}
        {previousNote && <Text variant="footnote" tone="secondary">지난 메모 · {previousNote}</Text>}
      </Panel>
    </Section>
    <Section title="지난 기록">
      <Panel style={{ padding: 0, gap: 0 }}>{history}</Panel>
    </Section>
    {/* 기구 세팅은 한 번 맞추면 잘 안 바꾸니 아래에 둔다 */}
    <Section title={gear.title}>
      <Panel>
        <LabeledField label="기구 설정 메모" maxLength={200} placeholder="예: 시트 3칸, 등받이 2번" value={gear.note} onChange={(note) => gear.save({ note })} multiline />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
          <Text tone="secondary" style={{ flex: 1 }}>무게 증감 단위(kg)</Text>
          <View style={{ width: 96 }}>
            <NumberField label="무게 증감 단위(kg)" value={gear.step} onChange={(weightStepKg) => { if (weightStepKg > 0) gear.save({ weightStepKg, weightLadderKg: [] }) }} />
          </View>
        </View>
      </Panel>
    </Section>
    {(cueTip || entry.performedOrder !== null) && <Section title={cueTip ? '자세 팁' : '수행 순서'}>
      <Panel>
        {cueTip && <Text tone="secondary">{cueTip}</Text>}
        {entry.performedOrder !== null && <Text variant="footnote" tone="secondary">이 운동에서 {entry.performedOrder}번째로 했어요</Text>}
      </Panel>
    </Section>}
  </PageSheet>
}
