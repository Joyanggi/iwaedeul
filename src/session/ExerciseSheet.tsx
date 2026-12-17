import { useState } from 'react'
import { View } from 'react-native'
import { hasPain } from '../core/pain'
import type { SessionEntry } from '../core/types'
import { ChipRow, ChoiceChip } from '../routine/RoutineParts'
import { LabeledField, ListRow, NumberField, PageSheet, Panel, Section, Text, useTheme } from '../ui'

/**
 * ⋯ 종목 시트(PLAN v2.9 DS4 B5): 카드 안 접기 넷과 종목 메모 칸을 옮겼다. 애슬로직 '메모 시트 + 더보기 칩'(#162 사람 결정 2026-12-17):
 * 위는 메모(이번 메모·루틴 줄 메모·지난 메모), 아래 칩 줄 [통증][기구 설정][자세 팁·수행 순서(있을 때만)] — 칩은 그 칸을 펼친다(통증 켜기·끄기는 칸 안).
 * 지난 기록은 [기록 분석] 시트로 옮겼다(#162 4차, 애슬로직).
 * 자극 점수·자세 흔들림 칸은 없다(⓪b). 저장은 지금 그대로 — 화면이 넘겨 준 함수가 한다
 */
export function ExerciseSheet({ title, entry, close, setPain, setMemo, routineNote, previousNote, gear, cueTip }: {
  title: string
  entry: SessionEntry
  close: () => void
  /** 통증 켜기·끄기·메모 — undefined면 끈다 */
  setPain: (pain: { note: string } | undefined) => void
  setMemo: (note: string) => void
  routineNote?: string
  previousNote?: string
  /** 기구 설정: 메모·무게 증감 단위 */
  gear: { title: string; note: string; step: number; save: (patch: { note?: string; weightStepKg?: number; weightLadderKg?: number[] }) => void }
  cueTip?: string
}) {
  const t = useTheme()
  // 더보기 칩이 펼친 칸 하나(애슬로직 [더보기] 칩 — 자주 안 쓰는 설정은 눌러야 보인다)
  const [more, setMore] = useState<'pain' | 'gear' | 'tip' | null>(null)
  const tipTitle = cueTip ? '자세 팁' : '수행 순서'
  const hasTip = Boolean(cueTip) || entry.performedOrder !== null
  const flip = (next: 'pain' | 'gear' | 'tip') => setMore(more === next ? null : next)
  return <PageSheet title={title} close={close}>
    <Section title="메모">
      <Panel>
        <LabeledField label="이번 메모" placeholder="자극, 자세, 기구 상태 등" value={entry.sensoryNote ?? ''} onChange={setMemo} maxLength={200} />
        {routineNote && <Text variant="footnote" tone="secondary">루틴 메모 · {routineNote}</Text>}
        {previousNote && <Text variant="footnote" tone="secondary">지난 메모 · {previousNote}</Text>}
      </Panel>
    </Section>
    <ChipRow>
      {/* 칩은 칸을 펼치기만 한다 — 통증 켜기·끄기는 칸 안 줄에서(칩을 다시 눌러 접다가 통증 메모가 지워졌다, 리뷰) */}
      <ChoiceChip label={hasPain(entry) ? '통증 있음' : '통증'} selected={more === 'pain'} onPress={() => flip('pain')} />
      <ChoiceChip label="기구 설정" selected={more === 'gear'} onPress={() => flip('gear')} />
      {hasTip && <ChoiceChip label={tipTitle} selected={more === 'tip'} onPress={() => flip('tip')} />}
    </ChipRow>
    {more === 'pain' && <Section title="통증">
      <Panel style={{ padding: 0, gap: 0 }}>
        <ListRow title="통증" checked={hasPain(entry)} onPress={() => setPain(entry.pain ? undefined : { note: '' })} />
      </Panel>
      {entry.pain && <Panel>
        <LabeledField label="통증 메모" placeholder="예: 왼쪽 어깨 앞쪽, 찌릿함" maxLength={100} value={entry.pain.note} onChange={(note) => setPain({ note })} />
      </Panel>}
    </Section>}
    {more === 'gear' && <Section title={gear.title}>
      <Panel>
        <LabeledField label="기구 설정 메모" maxLength={200} placeholder="예: 시트 3칸, 등받이 2번" value={gear.note} onChange={(note) => gear.save({ note })} multiline />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
          <Text tone="secondary" style={{ flex: 1 }}>무게 증감 단위(kg)</Text>
          <View style={{ width: 96 }}>
            <NumberField label="무게 증감 단위(kg)" value={gear.step} onChange={(weightStepKg) => { if (weightStepKg > 0) gear.save({ weightStepKg, weightLadderKg: [] }) }} />
          </View>
        </View>
      </Panel>
    </Section>}
    {more === 'tip' && <Section title={tipTitle}>
      <Panel>
        {cueTip && <Text tone="secondary">{cueTip}</Text>}
        {entry.performedOrder !== null && <Text variant="footnote" tone="secondary">이 운동에서 {entry.performedOrder}번째로 했어요</Text>}
      </Panel>
    </Section>}
  </PageSheet>
}
