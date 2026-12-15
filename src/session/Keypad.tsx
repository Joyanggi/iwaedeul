import { useState, type ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { formatWeight } from '../core/weightScale'
import { HelpButton } from '../help/HelpButton'
import { Icon, Text, useTheme } from '../ui'
import { SurfaceContext } from '../ui/theme'

export type PadField = 'weight' | 'reps'

/** 키패드 안 값은 앱 상태에서 바로 읽는다 — 글자를 고치는 동안만 draft(소수점·앞자리 0)를 든다 */
const DIGITS = 6
const SPARE = ['0', '1', '2', '3', '4', '5', '6+']

/**
 * 앱 자체 키패드(애슬로직 실측 — docs/ATHLOGIC-SPEC.md 2절 "키패드"): 화면 아래 고정, 숫자 3×4 + 오른쪽 열.
 * 무게: ⌄ 닫기 · ±작은 단위 · ±10 · → 다음 칸. 횟수: ⌄ · ±1 · ±5 · ✓ 세트 완료, 위에 여유 횟수 칩 줄.
 * 위 왼쪽 칩은 추천(이전) 값 — 누르면 무게·횟수를 한 번에 채운다(애슬로직은 무게만 채워 단점 ⑬).
 * 키마다 버튼 역할·이름이 있다(애슬로직 키는 글자라 보이스오버가 못 눌렀다 — 단점 ⑧)
 */
export function Keypad({ field, value, step, rir, suggest, onInput, onRir, onSuggest, onNext, onDone, onClose }: {
  field: PadField
  value: number
  /** 무게 칸의 작은 증감(기구 단위). 횟수는 1 */
  step: number
  rir?: number
  suggest?: { weight: number; reps: number }
  onInput: (n: number) => void
  onRir: (n: number) => void
  onSuggest: () => void
  onNext: () => void
  onDone: () => void
  onClose: () => void
}) {
  const t = useTheme()
  const [draft, setDraft] = useState<string | null>(null)
  const weight = field === 'weight'
  const shown = draft ?? (value === 0 ? '' : String(value))
  const commit = (text: string) => {
    setDraft(text)
    const n = Number(text)
    if (text !== '' && Number.isFinite(n)) onInput(n)
    if (text === '') onInput(0)
  }
  const digit = (d: string) => {
    if (shown.length >= DIGITS) return
    if (d === '.' && (!weight || shown.includes('.'))) return
    // 첫 입력은 칸의 값을 바꿔 쓴다(칸을 누르고 바로 치는 흐름)
    commit(draft === null ? (d === '.' ? '0.' : d) : shown + d)
  }
  const adjust = (delta: number) => {
    const next = Math.max(0, Math.round((value + delta) * 100) / 100)
    setDraft(null)
    onInput(next)
  }
  const unit = weight ? 'kg' : '회'
  const small = weight ? step : 1
  const big = weight ? 10 : 5
  const keyFace = { height: t.size.key.height, borderRadius: t.radius.key, alignItems: 'center' as const, justifyContent: 'center' as const }
  const key = (label: string, onPress: () => void, { name, accent, flex = 1 }: { name?: string; accent?: boolean; flex?: number } = {}) =>
    <Pressable key={label} accessibilityRole="button" accessibilityLabel={name ?? label} onPress={onPress}
      style={({ pressed }) => [keyFace, { flex, backgroundColor: accent ? t.colors.accent.fill : pressed ? t.colors.fillNeutral : t.colors.bgSurface, opacity: pressed && accent ? 0.8 : 1 }]}>
      <Text variant="title2" numeric style={{ color: accent ? t.colors.onAccent : t.colors.textPrimary }}>{label}</Text>
    </Pressable>
  const iconKey = (icon: 'close' | 'next' | 'done' | 'remove', name: string, onPress: () => void, accent = false) =>
    <Pressable key={name} accessibilityRole="button" accessibilityLabel={name} onPress={onPress}
      style={({ pressed }) => [keyFace, { flex: 1, backgroundColor: accent ? t.colors.accent.fill : pressed ? t.colors.fillNeutral : t.colors.bgSurface }]}>
      <Icon name={icon} color={accent ? t.colors.onAccent : t.colors.textPrimary} size={t.type.title2} />
    </Pressable>
  // 오른쪽 열의 ± 한 쌍(애슬로직 54×48 둘)
  const pair = (delta: number) => <View style={{ flex: 1, flexDirection: 'row', gap: t.size.key.gap }}>
    {key(`−${formatWeight(delta)}`, () => adjust(-delta), { name: `${weight ? '무게' : '횟수'} ${formatWeight(delta)}${unit} 줄이기` })}
    {key(`+${formatWeight(delta)}`, () => adjust(delta), { name: `${weight ? '무게' : '횟수'} ${formatWeight(delta)}${unit} 올리기` })}
  </View>
  // 횟수 키패드는 소수점이 없어 0이 두 칸 폭(애슬로직은 빈 칸)
  const row = (cells: (string | null)[], side: ReactNode) => <View style={{ flexDirection: 'row', gap: t.size.key.gap }}>
    {cells.map((c) => c === null
      ? iconKey('remove', '지우기', () => commit(shown.slice(0, -1)))
      : key(c, () => digit(c), { name: c === '.' ? '소수점' : c, flex: !weight && c === '0' ? 2 : 1 }))}
    <View style={{ flex: 1.25, flexDirection: 'row', gap: t.size.key.gap }}>{side}</View>
  </View>
  return <SafeAreaView edges={['bottom', 'left', 'right']} style={{ backgroundColor: t.colors.inverse, borderTopLeftRadius: t.radius.card, borderTopRightRadius: t.radius.card,
    paddingHorizontal: t.space[2], paddingTop: t.space[2], gap: t.size.key.gap }}>
    <SurfaceContext.Provider value="neutral">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], minHeight: t.size.key.rir }}>
        {suggest ? <Pressable accessibilityRole="button" accessibilityLabel={`추천 ${formatWeight(suggest.weight)}킬로그램 ${suggest.reps}회, 이 값으로 채우기`} onPress={() => { setDraft(null); onSuggest() }}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.space[1.5], paddingHorizontal: t.space[3], height: t.size.badge, borderRadius: t.radius.pill,
            backgroundColor: pressed ? t.colors.fillNeutral : t.colors.bgSurface })}>
          <Icon name="star" size={t.type.footnote} color={t.colors.accent.text} />
          <Text variant="footnote" strong numeric>추천 : {formatWeight(suggest.weight)}kg × {suggest.reps}회</Text>
        </Pressable> : <Text variant="footnote" tone="secondary">{weight ? '무게를 입력해요' : '횟수를 입력해요'}</Text>}
        <View style={{ flex: 1 }} />
        {!weight && <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
          <Text variant="caption" tone="secondary" strong>여유</Text>
          <HelpButton topic="rir" inline />
          {SPARE.map((label, n) => {
            const on = rir === n
            // 0 빨강 → 3 노랑 → 5 초록(애슬로직 색 단계)을 상태색으로
            const tone = n <= 1 ? t.colors.danger : n <= 3 ? t.colors.warning : t.colors.success
            return <Pressable key={label} accessibilityRole="button" accessibilityLabel={`힘 ${label}회 남김`} accessibilityState={{ selected: on }} onPress={() => onRir(n)}
              style={{ minWidth: t.size.key.rir + 2, height: t.size.key.rir, borderRadius: t.radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: t.space[1],
                backgroundColor: on ? tone.fill : tone.soft }}>
              <Text variant="caption" strong numeric style={{ color: on ? t.colors.onAccent : tone.text }}>{label}</Text>
            </Pressable>
          })}
        </View>}
      </View>
      {row(['1', '2', '3'], iconKey('close', '키패드 닫기', onClose))}
      {row(['4', '5', '6'], pair(small))}
      {row(['7', '8', '9'], pair(big))}
      {row(weight ? ['.', '0', null] : ['0', null], weight ? iconKey('next', '다음 칸, 횟수', onNext, true) : iconKey('done', '세트 완료', onDone, true))}
    </SurfaceContext.Provider>
  </SafeAreaView>
}
