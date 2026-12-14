import { View } from 'react-native'
import { verdictText, type ProgressionVerdict } from '../core/progression'
import { Icon, Text, useTheme } from '../ui'

/** 보이스오버 앞말 — 색·기호만으로 말하지 않는다(PLAN v2.9 DS4 증량·감량 제안 줄) */
export const VERDICT_PREFIX: Record<ProgressionVerdict['kind'], string> = { up: '증량 제안', down: '감량 제안', hold: '참고' }

/** 제안 표시: 증량 = 초록 원 + 흰 ↑, 감량 = bgCard 원 + 회색 ↓(의미색 없이 — 원칙 6), 보류 = 작은 ○. 기록 상세 "다음 운동 참고" 줄 앞에도 같은 것 */
export function VerdictMark({ kind, spoken, onTile }: { kind: ProgressionVerdict['kind']
  /** 표시만 따로 읽힐 때(기록 상세 줄) 앞말을 읽는다 */
  spoken?: boolean
  /** 감량 칸(bgSurface 면) 위 — 원은 bgCard. 카드 위(기록 상세)면 원은 bgSurface */
  onTile?: boolean }) {
  const t = useTheme()
  const s = t.size.doneMark.size
  const a11y = spoken ? { accessible: true, accessibilityLabel: VERDICT_PREFIX[kind] } : { accessible: false }
  if (kind === 'hold') return <View {...a11y} style={{ width: s, alignItems: 'center' }}><Icon name="circle" size={t.type.caption} color={t.colors.textSecondary} /></View>
  return <View {...a11y} style={{ width: s, height: s, borderRadius: t.radius.pill, alignItems: 'center', justifyContent: 'center',
    backgroundColor: kind === 'up' ? t.colors.success.fill : onTile ? t.colors.bgCard : t.colors.bgSurface }}>
    <Icon name={kind} size={t.type.footnote} color={kind === 'up' ? t.colors.onAccent : t.colors.textSecondary} />
  </View>
}

/**
 * 안내 줄의 증량·감량 제안(20절 H2 추천 A, 시안 compare-progression.png): 카드 안 칸(radius.tile) —
 * 증량 success.soft 면, 감량 bgSurface 면, 보류는 면 없이 textSecondary. 글은 verdictText 그대로, 두 줄까지 감싸고 자르지 않는다
 */
export function VerdictLine({ verdict, inverse }: { verdict: ProgressionVerdict; inverse: boolean }) {
  const t = useTheme()
  const text = verdictText(verdict, inverse)
  const hold = verdict.kind === 'hold'
  return <View accessible accessibilityLabel={`${VERDICT_PREFIX[verdict.kind]}, ${text}`} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3],
    ...(hold ? { paddingHorizontal: t.space[1] } : { padding: t.space[3], borderRadius: t.radius.tile,
      backgroundColor: verdict.kind === 'up' ? t.colors.success.soft : t.colors.bgSurface }) }}>
    <VerdictMark kind={verdict.kind} onTile />
    <Text variant={hold ? 'footnote' : 'subhead'} tone={hold ? 'secondary' : 'primary'} style={{ flex: 1, minWidth: 0 }}>{text}</Text>
  </View>
}
