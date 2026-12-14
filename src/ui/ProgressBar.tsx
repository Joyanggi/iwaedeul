import { View } from 'react-native'
import { clampRatio, toneRole, type ColorTone } from './tones'
import { useTheme } from './theme'

/**
 * value는 0~1. segments면 칸 여러 개(칸마다 값·색 — 운동 중 종목 칸은 강조 한 색, share는 칸 너비 비율 — 식단 탄단지 막대). 바탕은 bgSurface, 채움은 그 색의 fill.
 * 막대는 늘 같은 값을 글자로 같이 둔다(PLAN v2.9 3.1 "막대 하한" 2.5).
 */
/** color는 역할 밖 그림 색(메달 리본 — Medal.tsx ribbonColor)일 때만 tone 대신 쓴다 */
export function ProgressBar({ value = 0, segments, tone = 'accent', color, thin, label }: {
  value?: number; segments?: { value: number; tone: ColorTone; share?: number }[]; tone?: ColorTone; color?: string; thin?: boolean; label?: string
}) {
  const t = useTheme()
  const cells = segments ?? [{ value, tone }]
  const now = segments ? segments.reduce((sum, s) => sum + clampRatio(s.value), 0) / Math.max(1, segments.length) : clampRatio(value)
  return (
    // 칸 너비 비율(share) 막대는 진행이 아니라 구성이다 — 값은 label이 말하고 "100%"를 읽지 않는다
    <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={cells.some((cell) => cell.share !== undefined) ? undefined : { min: 0, max: 100, now: Math.round(now * 100) }}
      style={{ flexDirection: 'row', gap: t.space[1] }}>
      {cells.map((cell, index) => <View key={index} style={{ flex: cell.share ?? 1, height: thin ? t.space[1] : t.space[2], borderRadius: t.radius.pill, backgroundColor: t.colors.bgSurface, overflow: 'hidden' }}>
        <View style={{ width: `${clampRatio(cell.value) * 100}%`, height: '100%', backgroundColor: color ?? toneRole(t.colors, cell.tone).fill }} />
      </View>)}
    </View>
  )
}
