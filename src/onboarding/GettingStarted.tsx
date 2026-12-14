import { Pressable, StyleSheet, View } from 'react-native'
import { Button, Icon, Text, useTheme } from '../ui'
import type { IconName } from '../ui/Icon'
import { Mascot } from '../ui/Mascot'
import { buttonLook } from '../ui/tones'
import { MIN_TOUCH } from '../ui/theme'

/** 카드 한 장 = 그림(아이콘) + 한 줄. primary는 주 버튼 면(accent) — 한 화면에 하나(PLAN v2.9 7절 첫 실행) */
function StartCard({ icon, title, onPress, primary }: { icon: IconName; title: string; onPress: () => void; primary?: boolean }) {
  const t = useTheme()
  const look = primary ? buttonLook(t.colors, 'primary') : undefined
  return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress}
    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: MIN_TOUCH, padding: t.space[4], borderRadius: t.radius.card,
      backgroundColor: look?.face ?? t.colors.bgCard, borderWidth: !look && t.scheme === 'dark' ? StyleSheet.hairlineWidth : 0, borderColor: t.colors.cardEdge, opacity: pressed ? 0.7 : 1 })}>
    <Icon name={icon} color={look?.ink ?? t.colors.accent.text} />
    <Text strong style={[{ flex: 1, minWidth: 0 }, look && { color: look.ink }]}>{title}</Text>
  </Pressable>
}

// 기본 루틴이 없다(PLAN v2.7 PD5) — 루틴은 플랜으로 만들거나, 직접 만들거나, 텍스트로 가져온다
export function FirstRunStart({ findPlan, createRoutine, importText, signIn }: {
  findPlan: () => void
  createRoutine: () => void
  importText: () => void
  signIn?: () => void
}) {
  const t = useTheme()
  return <View style={{ gap: t.space[4] }}>
    <View style={{ alignItems: 'center', gap: t.space[2] }}>
      <Mascot size={t.space[12] * 2} />
      <Text variant="title1" strong accessibilityRole="header" style={{ textAlign: 'center' }}>기록만 해도 반은 했어요</Text>
    </View>
    <StartCard primary icon="target" title="처음이에요 — 나에게 맞는 플랜 찾기" onPress={findPlan} />
    <StartCard icon="routine" title="내 루틴 있어요 — 직접 만들기" onPress={createRoutine} />
    <StartCard icon="paste" title="글로 적어 둔 게 있어요 — 붙여 넣기" onPress={importText} />
    {signIn && <Button title="기존 계정으로 로그인" variant="plain" onPress={signIn} />}
  </View>
}
