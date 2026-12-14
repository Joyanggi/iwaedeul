import { Button, Panel, Section, Text, useTheme } from '../ui'
import { Mascot } from '../ui/Mascot'

// 기본 루틴이 없다(PLAN v2.7 PD5) — 루틴은 플랜으로 만들거나, 직접 만들거나, 텍스트로 가져온다
export function FirstRunStart({ findPlan, createRoutine, importText, signIn }: {
  findPlan: () => void
  createRoutine: () => void
  importText: () => void
  signIn?: () => void
}) {
  const t = useTheme()
  return <>
    <Section tone="accent"><Panel style={{ padding: t.space[5] }}>
      <Mascot size={t.space[12] * 2} />
      <Text variant="title1" strong accessibilityRole="header">오늘 운동부터 시작해요</Text>
      <Button title="나에게 맞는 플랜 찾기" icon="play" onPress={findPlan} />
      <Button title="루틴 직접 만들기" icon="add" variant="secondary" onPress={createRoutine} />
      <Button title="텍스트로 가져오기" icon="paste" variant="plain" onPress={importText} />
    </Panel></Section>
    {signIn && <Button title="기존 계정으로 로그인" variant="plain" onPress={signIn} />}
  </>
}
