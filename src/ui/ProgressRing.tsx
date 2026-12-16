import { View } from 'react-native'
import { Icon } from './Icon'
import { clampRatio, toneRole, type ColorTone } from './tones'
import { useTheme } from './theme'

/**
 * 작은 진행 고리(PLAN v2.9 DS4 1.4 보충 — 종목 목록 시트): 바탕 고리 bgSurface 위에 12시부터 시계 방향으로 그 색 fill을 value만큼.
 * 빈 고리(0)는 입력칸 테두리 색(borderEmphasized) — bgSurface는 선택 줄(accent.soft) 위에서 1:1이라 사라졌다(⑤a 실기기).
 * done이면 초록 원 + 흰 ✓(결정 20의 끝낸 표시와 같은 원). 꾸밈 그림이라 보이스오버에서 빠진다 — 옆 글자("3/4"·"끝")가 같은 값을 말한다.
 * SVG가 없어 반쪽 고리 둘을 반쪽 창에 넣고 돌려 그린다(테두리 두 변만 칠한 원 = 반원 고리).
 */
export function ProgressRing({ value, tone = 'accent', done }: { value: number; tone?: ColorTone; done?: boolean }) {
  const t = useTheme()
  const { size: s, stroke } = t.size.doneMark
  const circle = { width: s, height: s, borderRadius: s / 2 }
  if (done) return <View accessible={false} style={[circle, { backgroundColor: t.colors.success.fill, alignItems: 'center', justifyContent: 'center' }]}>
    <Icon name="done" size={t.type.footnote} color={t.colors.onAccent} />
  </View>
  const p = clampRatio(value)
  const fill = toneRole(t.colors, tone).fill
  const track = p > 0 ? t.colors.bgSurface : t.colors.borderEmphasized
  // 왼쪽 반원 고리(왼·아래 변을 칠하고 45° 돌림)를 오른쪽 창에서 돌리면 12시→6시, 오른쪽 반원 고리를 왼쪽 창에서 돌리면 6시→12시가 채워진다
  const half = (side: 'right' | 'left', turn: number) => <View style={{ position: 'absolute', top: 0, left: side === 'right' ? s / 2 : 0, width: s / 2, height: s, overflow: 'hidden' }}>
    <View style={[circle, { position: 'absolute', top: 0, left: side === 'right' ? -s / 2 : 0, borderWidth: stroke, borderColor: 'transparent',
      ...(side === 'right' ? { borderLeftColor: fill, borderBottomColor: fill } : { borderRightColor: fill, borderTopColor: fill }),
      transform: [{ rotate: `${45 + turn * 360}deg` }] }]} />
  </View>
  return <View accessible={false} style={circle}>
    <View style={[circle, { position: 'absolute', borderWidth: stroke, borderColor: track }]} />
    {p > 0 && half('right', Math.min(p, 0.5))}
    {p > 0.5 && half('left', p - 0.5)}
  </View>
}
