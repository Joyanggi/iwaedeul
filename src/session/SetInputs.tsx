import { useId, useRef, type ReactNode } from 'react'
import { Keyboard, Pressable, View, type TextInputInstance } from 'react-native'
import { mmss } from '../core/dates'
import type { SetRecord } from '../core/types'
import { formatWeight, stepDown, stepUp, type WeightScale } from '../core/weightScale'
import { Button, Icon, KeyboardBar, ProgressRing, SwipeToDelete, Text, useTheme } from '../ui'
import { NumberField } from '../ui/Fields'
import { MIN_TOUCH } from '../ui/theme'
import { HelpButton } from '../help/HelpButton'
import { useRestCountdown, type RestState } from './rest'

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

/** 숫자 키보드 위 도구 줄(PLAN v2.9 결정 19): 왼쪽 남은 휴식(쉬는 중일 때만), 오른쪽 [다음 칸](무게 칸에서만)·[세트 완료] — small(보이는 36, 누름 44) */
function KeyboardTools({ id, rest, next, done, doneLabel }: { id: string; rest: RestState | null; next?: () => void; done: () => void; doneLabel: string }) {
  return <KeyboardBar id={id}>
    <View style={{ flex: 1, minWidth: 0 }}>{rest && <RestLeft rest={rest} />}</View>
    {next && <Button size="small" variant="secondary" title="다음 칸" accessibilityLabel="다음 칸, 횟수" onPress={next} />}
    <Button size="small" icon="done" title="세트 완료" accessibilityLabel={doneLabel} onPress={done} />
  </KeyboardBar>
}

/**
 * 세트 줄(PLAN v2.9 결정 20 = 1-4·2-2·3-3, 지휘자 결정 ⑤b-2):
 * - current: 운동 중 지금 할 세트 — 강조 테두리, 머리 "n세트째 · 지난번", 큰 숫자 칸 둘(−/+ 기호만), 여유 횟수 줄, 원판 줄, 꽉 찬 large "n세트 완료"
 * - row: 끝낸 세트(카드 면 + border 구분선, 값 굵게, 작은 초록 ✓ 원)·다음 세트(bgSurface 줄, ○) 한 줄. ✓/○는 체크박스(완료·완료 취소)
 * - edit: 기록 고치기 — 모든 줄이 숫자 칸, 완료 버튼 없이 머리 오른쪽 ✓ 원
 * - view: 끝난 기록 보기(PLAN v2.9 24.2 HV1) — row 한 줄 모양, 끝낸 세트는 누를 수 없는 ✓, 안 한 세트는 흐린 값, 보이스오버는 줄 하나
 */
export function SetInputs({ set, label, ordinal, mode, scale, patch, follow, toggle, remove, rir, previous, keyboard, touched, plates, below }: {
  set: SetRecord
  /** 보이스오버 이름 — "세트 3"·"워밍업 1" */
  label: string
  ordinal: number
  mode: 'current' | 'row' | 'edit' | 'view'
  scale: WeightScale
  patch: (patch: Partial<SetRecord>) => void
  /** 무게·반복수를 from→to로 고칠 때 뒤에 남은 같은 값 세트도 함께(운동 중에만) */
  follow?: (field: 'weight' | 'reps', from: number, to: number) => void
  toggle: () => void
  remove?: () => void
  rir?: boolean
  /** 지난 운동의 같은 번째 세트 — 현재 세트 머리에 보이고, 누르면 그 값으로 채운다 */
  previous?: { weight: number; reps: number }
  /** 운동 중 현재 세트: 숫자 키보드 위 도구 줄을 붙인다 */
  keyboard?: { rest: RestState | null }
  /** 손댄 칸(미리 채운 값이 아닌 칸) — 끝내지 않은 세트에서 손대지 않은 값은 흐리게(textSecondary·보통 굵기) 보인다 */
  touched?: { weight: boolean; reps: boolean }
  /** 바벨 종목 현재 세트의 원판 계산 한 줄(B8) */
  plates?: string | null
  /** 한 줄 세트 아래(구분선 위)에 붙는 것 — 이 세트가 깬 새 기록 칩(시안 ★) */
  below?: ReactNode
}) {
  const t = useTheme()
  const id = useId()
  const repsRef = useRef<TextInputInstance>(null)
  const tools = mode === 'current' ? keyboard : undefined
  const showRir = rir && !set.warmup
  const doneTitle = set.warmup ? `${label} 완료` : `${ordinal}세트 완료`
  // 도구 줄 [세트 완료]는 완료 버튼과 같은 toggle — 키보드를 닫아 휴식 막대가 보이게 한다
  const finish = () => { Keyboard.dismiss(); toggle() }
  const faint = (field: 'weight' | 'reps') => (mode === 'current' || mode === 'row') && !set.done && !touched?.[field]
  const faintStyle = { color: t.colors.textSecondary, fontWeight: t.weight.normal }

  const step = (field: 'weight' | 'reps', dir: 1 | -1) => {
    const weight = field === 'weight'
    const value = weight ? set.weight : set.reps
    const next = weight ? Math.max(0, dir > 0 ? stepUp(set.weight, scale) : stepDown(set.weight, scale)) : Math.max(0, set.reps + dir)
    if (follow) follow(field, value, next)
    else patch(weight ? { weight: next } : { reps: next })
  }
  const field = (name: 'weight' | 'reps') => {
    const weight = name === 'weight'
    return <NumberField label={`${label} ${weight ? '무게' : '반복수'}`} unit={weight ? 'kg' : '회'} value={weight ? set.weight : set.reps} whole={!weight}
      note={faint(name) ? '미리 채운 값' : undefined} style={faint(name) ? faintStyle : undefined}
      onChange={(n) => patch(weight ? { weight: n } : { reps: n })} onCommit={follow && ((from, to) => follow(name, from, to))} onStep={(dir) => step(name, dir)}
      inputRef={weight ? undefined : repsRef} accessoryId={tools && `${id}-${name}`} />
  }
  const mark = <Pressable accessibilityRole="checkbox" accessibilityLabel={`${label} 완료`} accessibilityState={{ checked: set.done }} onPress={toggle}
    hitSlop={(MIN_TOUCH - t.size.doneMark.size) / 2} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
    <ProgressRing value={0} done={set.done} />
  </Pressable>
  // 여유 횟수 작은 증감: 기호만 16, 누름 44(hitSlop). 값이 없으면 "–", +는 1부터, −는 0부터(지휘자 결정 ⑤b-8)
  const rirStep = (dir: 1 | -1) => <Pressable accessibilityRole="button" accessibilityLabel={`${label} 여유 횟수 ${dir > 0 ? '올리기' : '줄이기'}`}
    hitSlop={(MIN_TOUCH - t.space[8]) / 2} onPress={() => patch({ rir: Math.min(10, Math.max(0, (set.rir ?? 0) + dir)) })}
    style={({ pressed }) => ({ width: t.space[8], height: t.space[8], alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.pill,
      backgroundColor: pressed ? t.colors.overlayPressed : 'transparent' })}>
    <Icon name={dir > 0 ? 'add' : 'remove'} size={t.size.stepGlyph.small} color={t.colors.textPrimary} />
  </Pressable>

  let row
  if (mode === 'row' || mode === 'view') {
    const view = mode === 'view'
    // 보기에서 안 한 세트는 값을 흐리게 — 미리 채운 값 흐림(faint)과 같은 모양
    const dim = (name: 'weight' | 'reps') => faint(name) || (view && !set.done)
    // 한 줄: 끝낸 세트는 카드 면 + 구분선·값 굵게, 다음 세트는 bgSurface 줄 — 손대지 않은 값은 흐리게.
    // 숫자는 크게(둥근 숫자), kg·회는 작은 textSecondary(시안 ★ "60 kg × 8 회") — 끝낸 줄이 다음 줄보다 한 단 크다
    const big = set.done ? 'title3' : 'body'
    const value = (name: 'weight' | 'reps', n: string, unit: string) => <>
      <Text variant={big} strong={!dim(name)} numeric style={dim(name) ? faintStyle : undefined}>{n}</Text>
      <Text variant="footnote" tone="secondary">{` ${unit}`}</Text>
    </>
    const spoken = view ? [label, `${set.weight > 0 ? `${formatWeight(set.weight)}킬로그램 ` : ''}${set.reps}회`,
      showRir && set.rir !== undefined && `힘 ${set.rir}회 남김`, set.done ? '끝냄' : '안 함'].filter(Boolean).join(', ') : undefined
    const line = <View accessible={view} accessibilityLabel={spoken}
      style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: MIN_TOUCH, paddingVertical: t.space[1] }}>
      <Text variant="subhead" strong tone="secondary" numeric style={{ minWidth: t.space[4] }}>{set.warmup ? label : ordinal}</Text>
      <Text variant={big} numeric style={{ flex: 1, minWidth: 0 }}>
        {set.weight > 0 && <>{value('weight', formatWeight(set.weight), 'kg')}<Text variant={big}>{'  ×  '}</Text></>}{value('reps', String(set.reps), '회')}
        {showRir && set.rir !== undefined && <Text variant="footnote" tone="secondary">{` · 힘 ${set.rir}회 남김`}</Text>}
      </Text>
      {!view ? mark : set.done && <Icon name="done" color={t.colors.success.text} />}
    </View>
    row = <View style={{ paddingHorizontal: t.space[3], paddingBottom: below ? t.space[2] : 0,
      ...(set.done || view ? { borderBottomWidth: 1, borderColor: t.colors.border } : { backgroundColor: t.colors.bgSurface, borderRadius: t.radius.tile }) }}>
      {line}
      {below && <View style={{ paddingLeft: t.space[7] }}>{below}</View>}
    </View>
  } else {
    const current = mode === 'current'
    row = <View style={{ gap: t.space[2], padding: t.space[3], borderRadius: t.radius.tile, borderWidth: 1.5,
      borderColor: current ? t.colors.accent.fill : t.colors.border }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], minHeight: t.size.doneMark.size }}>
        <Text variant="footnote" strong tone={current ? 'accent' : 'secondary'} style={{ flex: 1, minWidth: 0 }}>{current && !set.warmup ? `${ordinal}세트째` : label}</Text>
        {previous && <Pressable accessibilityRole="button" disabled={set.done}
          accessibilityLabel={`지난번 ${formatWeight(previous.weight)}킬로그램 ${previous.reps}회${set.done ? '' : ', 이 값으로 채우기'}`}
          hitSlop={{ top: 8, bottom: 8 }} onPress={() => patch({ weight: previous.weight, reps: previous.reps })}
          style={({ pressed }) => ({ flexShrink: 1, paddingHorizontal: t.space[2], paddingVertical: t.space[0.5], borderRadius: t.radius.pill,
            backgroundColor: pressed ? t.colors.overlayPressed : 'transparent' })}>
          <Text variant="footnote" tone="secondary" numeric numberOfLines={1}>지난번 {formatWeight(previous.weight)}kg × {previous.reps}회</Text>
        </Pressable>}
        {!current && mark}
      </View>
      <View style={{ flexDirection: 'row', gap: t.space[2] }}>
        {field('weight')}
        {field('reps')}
      </View>
      {showRir && <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
        <Text variant="subhead" tone="secondary" style={{ flexShrink: 1 }}>
          힘이 <Text variant="subhead" strong numeric>{set.rir === undefined ? '– ' : set.rir}회</Text> 더 남았어요
        </Text>
        <HelpButton topic="rir" inline />
        <View style={{ flex: 1 }} />
        {rirStep(-1)}
        {rirStep(1)}
      </View>}
      {plates && <Text variant="caption" tone="secondary" numeric>{plates}</Text>}
      {current && <Button size="large" icon="done" title={doneTitle} onPress={toggle} />}
    </View>
  }

  return <>
    <SwipeToDelete enabled={!!remove} label={`${label} 삭제`} onDelete={() => remove?.()}>{row}</SwipeToDelete>
    {tools && <>
      <KeyboardTools id={`${id}-weight`} rest={tools.rest} next={() => repsRef.current?.focus()} done={finish} doneLabel={doneTitle} />
      <KeyboardTools id={`${id}-reps`} rest={tools.rest} done={finish} doneLabel={doneTitle} />
    </>}
  </>
}
