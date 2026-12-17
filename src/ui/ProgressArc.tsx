import type { ReactNode } from 'react'
import { View } from 'react-native'
import { clampRatio, toneRole, type ColorTone } from './tones'
import { useTheme } from './theme'

/**
 * 반원 게이지(인아웃 '나의 하루' 열량 — #162 식단): 9시에서 3시까지 위쪽 반원, 9시부터 시계 방향으로 value(0~1)만큼 그 색 fill.
 * children(마스코트)은 반원 안 아래 가운데. label이 없으면(목표 없음 — 비진행) 꾸밈 그림이라 보이스오버에서 빠진다.
 * SVG가 없어 ProgressRing과 같은 방법: 왼·아래 변만 칠한 원 = 아래 반원 고리(−45°)를 돌려 위쪽 반쪽 창으로 본다.
 */
export function ProgressArc({ value, tone = 'accent', label, children }: { value: number; tone?: ColorTone; label?: string; children?: ReactNode }) {
  const t = useTheme()
  const { size: s, stroke } = t.size.dietGauge
  const p = clampRatio(value)
  const fill = toneRole(t.colors, tone).fill
  const circle = { position: 'absolute' as const, width: s, height: s, borderRadius: s / 2, borderWidth: stroke }
  return <View accessible={label !== undefined} accessibilityRole={label ? 'progressbar' : undefined} accessibilityLabel={label}
    accessibilityValue={label ? { min: 0, max: 100, now: Math.round(p * 100) } : undefined} style={{ width: s, height: s / 2 }}>
    <View style={{ position: 'absolute', width: s, height: s / 2, overflow: 'hidden' }}>
      <View style={[circle, { borderColor: t.colors.bgSurface }]} />
      {p > 0 && <View style={[circle, { borderColor: 'transparent', borderLeftColor: fill, borderBottomColor: fill, transform: [{ rotate: `${-45 + 180 * p}deg` }] }]} />}
    </View>
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' }}>{children}</View>
  </View>
}
