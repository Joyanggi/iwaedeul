import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { daysBetween, todayLocal } from '../core/dates'
import { lastDoneText } from '../core/dayGap'
import { completedSessions } from '../core/derive'
import { exerciseCatalogName } from '../core/exerciseSearch'
import { pickActiveRoutine, pickOpenSession, settingValue } from '../core/readModel'
import { dayTitle, isWeeklyRoutine, weekNumbers } from '../core/weekly'
import { ChipRow, ChoiceChip, ExerciseCard } from '../routine/RoutineParts'
import { saveRoutine, useRecords } from '../state/store'
import { Badge, Button, IconButton, Screen, Text, useTheme } from '../ui'

/**
 * 루틴 상세(애슬로직 "오늘의 추천 루틴" 화면, #162): 이름 · 칩 · 운동일 칩 · 종목 카드, 아래 고정 [이 루틴으로 바꾸기].
 * 운동 탭 내 루틴 카드가 바로 여기로 온다(옛 루틴 관리 화면은 사람 결정 2026-12-16로 삭제). 삭제는 운동 탭 카드 밀기
 */
export default function RoutineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const t = useTheme()
  const { tables } = useRecords()
  const [picked, setPicked] = useState<string | undefined>()
  const routine = tables?.routines.find((r) => r.id === id)
  const blocked = Boolean(tables && pickOpenSession(tables.sessions))
  const header = <Stack.Screen options={{ headerShown: true, title: '', headerStyle: { backgroundColor: t.colors.bgBody }, headerTintColor: t.colors.textPrimary, headerShadowVisible: false,
    headerRight: routine ? () => <IconButton title={`${routine.name} 편집`} icon="edit" disabled={blocked}
      onPress={() => router.push({ pathname: '/routine-editor', params: { id: routine.id } })} /> : undefined,
    // iOS 26: 시스템 유리 버튼 하나로(우리 IconButton 면이 유리 안에 겹쳐 보인다 — workout.tsx와 같은 방식, headerRight는 안드로이드용)
    unstable_headerRightItems: routine ? () => [{ type: 'button' as const, label: `${routine.name} 편집`, icon: { type: 'sfSymbol' as const, name: 'pencil' as const }, disabled: blocked,
      onPress: () => router.push({ pathname: '/routine-editor', params: { id: routine.id } }) }] : undefined }} />
  if (!tables || !routine) return <Screen>{header}<Text>{tables ? '루틴을 찾을 수 없습니다.' : '루틴을 여는 중입니다.'}</Text></Screen>

  const active = pickActiveRoutine(tables.routines, settingValue<string | null>(tables.settings, 'activeRoutineId', null))
  const isActive = routine.id === active?.id
  const days = [...routine.days, ...routine.fallbackDays]
  const day = days.find((d) => d.id === picked) ?? days[0]
  const catalog = new Map(tables.exercises.map((e) => [e.id, e]))
  const today = todayLocal()
  const last = completedSessions(tables.sessions).find((s) => s.routineId === routine.id && s.date <= today)
  const shape = isWeeklyRoutine(routine) ? `${weekNumbers(routine).length}주 · 주 ${routine.weeklySessions ?? routine.days.length}일` : `운동일 ${routine.days.length}개`

  const footer = isActive ? undefined : <SafeAreaView edges={['bottom', 'left', 'right']}
    style={{ paddingHorizontal: t.space.screen, paddingVertical: t.space[2], gap: t.space[2], backgroundColor: t.colors.bgBody }}>
    {blocked && <Text tone="warning" variant="footnote">진행 중인 운동을 마치거나 버리면 루틴을 바꿀 수 있어요.</Text>}
    <Button size="large" title="이 루틴으로 바꾸기" icon="swap" disabled={blocked} onPress={() => {
      try { saveRoutine(routine) } catch { Alert.alert('루틴을 변경하지 못했습니다.') }
    }} />
  </SafeAreaView>

  return <Screen footer={footer}>
    {header}
    <View style={{ gap: t.space[3] }}>
      <Text variant="title1" strong accessibilityRole="header">{routine.name}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[1.5] }}>
        {isActive && <Badge tone="accent" label="사용 중" />}
        <Badge label={shape} />
        <Badge icon="timer" label={lastDoneText(last ? daysBetween(last.date, today) : null)} />
      </View>
    </View>
    {days.length > 1 && <ChipRow>
      {days.map((d) => <ChoiceChip key={d.id} label={dayTitle(d)} selected={d.id === day?.id} onPress={() => setPicked(d.id)} />)}
    </ChipRow>}
    {!day ? <Text tone="secondary">운동일이 없어요.</Text> : <View style={{ gap: t.space[3] }}>
      {day.exercises.length === 0 && <Text tone="secondary">이날 할 운동이 없어요.</Text>}
      {day.exercises.map((line) => {
        const exercise = catalog.get(line.exerciseId)
        return <ExerciseCard key={line.exerciseId} line={line} name={exercise ? exerciseCatalogName(exercise) : line.exerciseId} />
      })}
    </View>}
  </Screen>
}
