import { useId, useRef } from 'react'
import { Keyboard, Pressable, View, type TextInputInstance } from 'react-native'
import { mmss } from '../core/dates'
import type { SetRecord } from '../core/types'
import { formatWeight } from '../core/weightScale'
import { HelpButton } from '../help/HelpButton'
import { Button, faceFor, Icon, KeyboardBar, SwipeToDelete, Text, useBoldText, useTheme } from '../ui'
import { useSurface } from '../ui/theme'
import { NumberField } from '../ui/Fields'
import { MIN_TOUCH } from '../ui/theme'
import { useRestCountdown, type RestState } from './rest'

type Field = 'weight' | 'reps'

function RestLeft({ rest }: { rest: RestState }) {
  const t = useTheme()
  const remaining = useRestCountdown(rest)
  if (!remaining) return null
  return <View accessible accessibilityLabel={`쉬는 중, ${mmss(remaining)} 남음`} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
    <Icon name="timer" size={t.type.footnote} color={t.colors.textSecondary} />
    <Text variant="footnote" tone="secondary">쉬는 중</Text>
    <Text variant="footnote" strong numeric>{mmss(remaining)}</Text>
  </View>
}

/** 숫자 키보드 위 도구 줄(PLAN v2.9 결정 19, main 방식): 왼쪽 남은 휴식(쉬는 중일 때만), 오른쪽 [다음 칸](무게 칸에서만)·[세트 완료] */
function KeyboardTools({ id, rest, next, done, doneLabel }: { id: string; rest: RestState | null; next?: () => void; done: () => void; doneLabel: string }) {
  return <KeyboardBar id={id}>
    <View style={{ flex: 1, minWidth: 0 }}>{rest && <RestLeft rest={rest} />}</View>
    {next && <Button size="small" variant="secondary" title="다음 칸" accessibilityLabel="다음 칸, 횟수" onPress={next} />}
    <Button size="small" icon="done" title="세트 완료" accessibilityLabel={doneLabel} onPress={done} />
  </KeyboardBar>
}

/**
 * 세트 줄(애슬로직 실측 — docs/ATHLOGIC-SPEC.md 2절 "운동 중"): 줄 52(화면 바탕 위면 옅은 알약 bgRow) · 번호 원 36 · 무게 칸 40 알약 + kg · 횟수 칸 + 회 · ✓ 원 44(안 끝냄 = 회색 채움).
 * 칸은 시스템 숫자 키보드 글 칸(main 방식, 사람 결정 2026-12-15) — 운동 중 세트는 키보드 위 도구 줄(남은 휴식·다음 칸·세트 완료)을 붙인다.
 * 끝낸 줄은 파란 면(accent.soft) + 파란 번호 원 + 파란 숫자. 손대지 않은 미리 채운 값은 흐리게(textSecondary) — 보이스오버는 "미리 채운 값"을 이름에 붙인다.
 * RIR은 번호 원 오른쪽 위 작은 주황 배지. 지금 할 세트(keyboard)와 끝난 기록 고치기(edit)의 세트에는 아래 "힘이 n회 더 남았어요 ⓘ − +" 줄(main 방식). view = 끝난 기록 읽기(칸 없이 줄 하나로 읽는다)
 */
export function SetInputs({ set, label, ordinal, mode, patch, follow, toggle, remove, touched, keyboard, rir }: {
  set: SetRecord
  /** 보이스오버 이름 — "세트 3"·"워밍업 1" */
  label: string
  ordinal: number
  /** row = 운동 중 · edit = 끝난 기록 고치기(row와 같고 모든 세트에 RIR 줄) · view = 읽기 */
  mode: 'row' | 'edit' | 'view'
  patch: (patch: Partial<SetRecord>) => void
  /** 무게·반복수를 from→to로 고칠 때 뒤에 남은 같은 값 세트도 함께(운동 중에만) */
  follow?: (field: Field, from: number, to: number) => void
  toggle: () => void
  remove?: () => void
  /** 손댄 칸(미리 채운 값이 아닌 칸) */
  touched?: { weight: boolean; reps: boolean }
  /** 운동 중 세트: 숫자 키보드 위 도구 줄을 붙인다 */
  keyboard?: { rest: RestState | null }
  /** 여유 횟수 줄을 보인다(목표 RIR이 있는 종목, 지금 할 세트만) */
  rir?: boolean
}) {
  const t = useTheme()
  const onBody = useSurface() === 'body'
  const bold = useBoldText()
  const id = useId()
  const repsRef = useRef<TextInputInstance>(null)
  const view = mode === 'view'
  const done = set.done
  const faint = (field: Field) => !done && !touched?.[field]
  const ink = done ? t.colors.accent.text : t.colors.textPrimary
  const doneTitle = set.warmup ? `${label} 완료` : `${ordinal}세트 완료`
  // 도구 줄 [세트 완료]는 ✓와 같은 toggle — 키보드를 닫아 휴식 막대가 보이게 한다
  const finish = () => { Keyboard.dismiss(); toggle() }
  const cell = (field: Field) => {
    const weight = field === 'weight'
    const dim = faint(field) || (view && !done)
    const color = dim ? t.colors.textSecondary : ink
    const value = weight ? formatWeight(set.weight) : String(set.reps)
    return <View key={field} style={{ flex: weight ? 1.4 : 1, flexDirection: 'row', alignItems: 'center', gap: t.space[1.5] }}>
      {view ? <View style={{ flex: 1, minHeight: t.size.setField.height, alignItems: 'center', justifyContent: 'center' }}>
        <Text variant="title3" numeric style={{ color }}>{value}</Text>
      </View> : <View style={{ flex: 1 }}><NumberField label={`${label} ${weight ? '무게' : '횟수'}`} value={weight ? set.weight : set.reps} whole={!weight}
        note={faint(field) ? '미리 채운 값' : undefined} inputRef={weight ? undefined : repsRef} accessoryId={keyboard && `${id}-${field}`}
        onChange={(n) => patch(weight ? { weight: n } : { reps: n })} onCommit={follow && ((from, to) => follow(field, from, to))}
        style={{ minHeight: t.size.setField.height, paddingVertical: 0, borderRadius: t.size.setField.radius, backgroundColor: done ? 'transparent' : t.colors.bgSurface,
          fontSize: t.type.title3, fontFamily: faceFor(t.weight.bold, bold), fontVariant: ['tabular-nums'], color }} /></View>}
      <Text variant="footnote" tone="secondary">{weight ? 'kg' : '회'}</Text>
    </View>
  }
  const number = <View style={{ width: t.size.setNumber, height: t.size.setNumber }}>
    <View style={{ width: t.size.setNumber, height: t.size.setNumber, borderRadius: t.radius.pill, alignItems: 'center', justifyContent: 'center',
      backgroundColor: done ? t.colors.accent.fill : t.colors.fillNeutral }}>
      <Text variant="subhead" strong numeric style={{ color: done ? t.colors.onAccent : t.colors.textPrimary }}>{set.warmup ? 'W' : ordinal}</Text>
    </View>
    {set.rir !== undefined && !set.warmup && <View style={{ position: 'absolute', top: -t.space[1], right: -t.space[1], minWidth: t.space[4], height: t.space[4], paddingHorizontal: t.space[0.5],
      borderRadius: t.radius.pill, backgroundColor: t.colors.streak.fill, alignItems: 'center', justifyContent: 'center' }}>
      <Text variant="caption2" strong numeric style={{ color: t.colors.onAccent }}>{set.rir}</Text>
    </View>}
  </View>
  const mark = view
    ? <View style={{ width: MIN_TOUCH, alignItems: 'center' }}>{done && <Icon name="done" color={t.colors.accent.text} />}</View>
    : <Pressable accessibilityRole="checkbox" accessibilityLabel={`${label} 완료`} accessibilityState={{ checked: done }} onPress={finish}
      style={({ pressed }) => ({ width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: t.radius.pill, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1,
        backgroundColor: done ? t.colors.accent.fill : t.colors.fillNeutral })}>
      <Icon name="done" color={done ? t.colors.onAccent : t.colors.textSecondary} />
    </Pressable>
  // 여유 횟수 작은 증감: 기호만 16, 누름 44(hitSlop). 값이 없으면 "–", +는 1부터, −는 0부터(지휘자 결정 ⑤b-8)
  const rirStep = (dir: 1 | -1) => <Pressable accessibilityRole="button" accessibilityLabel={`${label} 여유 횟수 ${dir > 0 ? '올리기' : '줄이기'}`}
    hitSlop={(MIN_TOUCH - t.space[8]) / 2} onPress={() => patch({ rir: Math.min(10, Math.max(0, (set.rir ?? 0) + dir)) })}
    style={({ pressed }) => ({ width: t.space[8], height: t.space[8], alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.pill,
      backgroundColor: pressed ? t.colors.overlayPressed : 'transparent' })}>
    <Icon name={dir > 0 ? 'add' : 'remove'} size={t.size.stepGlyph.small} color={t.colors.textPrimary} />
  </Pressable>
  const rirRow = rir && !set.warmup && (mode === 'edit' || (keyboard && !done)) && <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1], paddingHorizontal: t.space[2] }}>
    <Text variant="subhead" tone="secondary" style={{ flexShrink: 1 }}>
      힘이 <Text variant="subhead" strong numeric>{set.rir === undefined ? '– ' : set.rir}회</Text> 더 남았어요
    </Text>
    <HelpButton topic="rir" inline />
    <View style={{ flex: 1 }} />
    {rirStep(-1)}
    {rirStep(1)}
  </View>
  const spoken = view ? [label, `${set.weight > 0 ? `${formatWeight(set.weight)}킬로그램 ` : ''}${set.reps}회`,
    set.rir !== undefined && !set.warmup && `힘 ${set.rir}회 남김`, done ? '끝냄' : '안 함'].filter(Boolean).join(', ') : undefined
  const row = <View accessible={view} accessibilityLabel={spoken}
    style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: t.size.setRow, paddingHorizontal: t.space[2], borderRadius: t.radius.pill,
      backgroundColor: done ? t.colors.accent.soft : onBody && !view ? t.colors.bgRow : 'transparent' }}>
    {number}
    {cell('weight')}
    {cell('reps')}
    {mark}
  </View>
  return <>
    <SwipeToDelete enabled={!!remove} label={`${label} 삭제`} onDelete={() => remove?.()}>{row}</SwipeToDelete>
    {rirRow}
    {keyboard && <>
      <KeyboardTools id={`${id}-weight`} rest={keyboard.rest} next={() => repsRef.current?.focus()} done={finish} doneLabel={doneTitle} />
      <KeyboardTools id={`${id}-reps`} rest={keyboard.rest} done={finish} doneLabel={doneTitle} />
    </>}
  </>
}
