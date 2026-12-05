import { useEffect, useState } from 'react'
import { Animated, Easing, Modal, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button, Icon, Panel, Screen, Section, Text, useTheme } from '../ui'
import { HabitOtter } from '../ui/HabitOtter'
import { useReduceMotion } from '../ui/useReduceMotion'

const pages = [
  { title: '내 운동 루틴부터', description: '오늘 탭에서 운동을 시작해요. 다른 운동을 하고 싶으면 운동 변경을 눌러요.' },
  { title: '한 세트씩 기록', description: '중량과 반복 수를 적고 세트를 체크하면 휴식 타이머가 바로 시작돼요.' },
  { title: '달라진 운동을 확인', description: '기록에서 지난 운동을 찾아보고, 분석에서 운동량과 중량의 변화를 봐요.' },
  { title: '먹은 음식 기록하기', description: '식단 탭에서 끼니를 찾고 음식 추가를 눌러 검색해요.' },
] as const

function GuidePreview({ page }: { page: number }) {
  const t = useTheme()
  return <Section><Panel>
    <View style={{ minHeight: 180, justifyContent: 'center', padding: t.space[4], gap: t.space[3],
      backgroundColor: t.colors.bgSurface, borderRadius: t.radius.container }}>
      <Text variant="footnote" tone="secondary">화면 예시</Text>
      {page === 0 ? <>
        <Icon name="routine" color={t.colors.textAccent} />
        <Text variant="title2" strong>상체 운동</Text>
        <Text tone="secondary">벤치프레스 · 랫풀다운 · 숄더프레스</Text>
      </> : page === 1 ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3] }}>
        <View style={{ flex: 1, minWidth: 120, gap: t.space[1] }}>
          <Text strong>벤치프레스</Text>
          <Text variant="title2" strong numeric>40kg × 10회</Text>
          <Text variant="footnote" tone="secondary">세트 1 완료 · 휴식 1:30</Text>
        </View>
        <View style={{ backgroundColor: t.colors.accentMuted, padding: t.space[3], borderRadius: t.radius.element }}>
          <Icon name="done" color={t.colors.textAccent} />
        </View>
      </View> : page === 2 ? <>
        <Text strong>주간 완료 세트</Text>
        <View accessibilityLabel="완료 세트가 8세트에서 12세트로 늘어난 예시" accessible
          style={{ flexDirection: 'row', alignItems: 'flex-end', gap: t.space[2], height: 82 }}>
          {[8, 10, 9, 12].map((value, index) => <View key={index} style={{
            flex: 1, height: value * 6, backgroundColor: index === 3 ? t.colors.accent : t.colors.accentMuted,
            borderTopLeftRadius: t.radius.inner, borderTopRightRadius: t.radius.inner,
          }} />)}
        </View>
      </> : <>
        <Icon name="food" color={t.colors.textAccent} />
        <Text strong variant="title2">아침</Text>
        <Text tone="accent" strong>＋ 음식 추가</Text>
      </>}
    </View>
  </Panel></Section>
}

function GettingStarted({ close }: { close: () => void }) {
  const t = useTheme()
  const [page, setPage] = useState(0)
  const [progress] = useState(() => new Animated.Value(1))
  const reduced = useReduceMotion()
  const current = pages[page]
  const last = page === pages.length - 1
  useEffect(() => {
    if (reduced) { progress.setValue(1); return }
    progress.setValue(0)
    const reveal = Animated.timing(progress, {
      toValue: 1, duration: t.duration.medium, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    })
    reveal.start()
    return () => reveal.stop()
  }, [page, progress, reduced, t.duration.medium])

  return <View style={{ gap: t.space[4] }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: t.space[2] }}>
      <View accessibilityLabel={`가이드 ${page + 1}단계, 전체 ${pages.length}단계`} accessible
        style={{ flexDirection: 'row', gap: t.space[1] }}>
        {pages.map((step, i) => <View key={step.title} style={{
          width: i === page ? t.space[5] : t.space[2], height: t.space[1.5],
          borderRadius: t.radius.inner, backgroundColor: i === page ? t.colors.accent : t.colors.borderEmphasized,
        }} />)}
      </View>
      <Button title="닫기" variant="plain" onPress={close} />
    </View>
    <Animated.View style={{ gap: t.space[4], opacity: progress,
      transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
    }}>
      <View accessibilityLiveRegion="polite" style={{ gap: t.space[2] }}>
        {page === 0 && <HabitOtter size={t.space[12] * 2} />}
        <Text variant="title1" strong accessibilityRole="header">{current.title}</Text>
        <Text tone="secondary">{current.description}</Text>
      </View>
      <GuidePreview page={page} />
    </Animated.View>
    <Button title={last ? '완료' : '다음'} icon={last ? 'done' : 'next'}
      onPress={() => last ? close() : setPage(page + 1)} />
    {page > 0 && <Button title="이전" variant="plain" icon="previous" onPress={() => setPage(page - 1)} />}

  </View>
}

export function FirstRunStart({ useDefault, pickRoutine, signIn }: {
  useDefault: () => void
  pickRoutine: () => void
  signIn?: () => void
}) {
  const t = useTheme()
  const [guide, setGuide] = useState(false)
  return <>
    <Section tone="accent"><Panel style={{ padding: t.space[5] }}>
      <HabitOtter size={t.space[12] * 2} />
      <Text variant="title1" strong accessibilityRole="header">오늘 운동부터 시작해요</Text>
      <Button title="기본 루틴으로 시작" icon="play" onPress={useDefault} />
      <Button title="루틴 골라서 시작" icon="routine" variant="outline" onPress={pickRoutine} />
    </Panel></Section>
    <Button title="앱 사용법 보기" icon="info" variant="secondary" onPress={() => setGuide(true)} />
    {signIn && <Button title="기존 계정으로 로그인" variant="plain" onPress={signIn} />}
    {guide && <GuideSheet close={() => setGuide(false)} />}
  </>
}

export function GuideSheet({ close }: { close: () => void }) {
  const t = useTheme()
  const reduced = useReduceMotion()
  return <Modal visible presentationStyle="pageSheet" animationType={reduced ? 'none' : 'fade'} onRequestClose={close}>
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.bgBody }} edges={['top', 'bottom']}>
      <Screen title="앱 사용 가이드"><GettingStarted close={close} /></Screen>
    </SafeAreaView>
  </Modal>
}
