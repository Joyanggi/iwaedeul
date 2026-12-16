import { NativeTabs } from 'expo-router/native-tabs'
import { pickOpenSession } from '../../core/readModel'
import { WorkoutAccessory } from '../../session/WorkoutAccessory'
import { useRecords } from '../../state/store'
import { BottomInsetContext, faceFor, useBoldText, useTheme } from '../../ui'

const { Trigger } = NativeTabs

/** 탭 다섯(애슬로직 오늘·운동·식단·분석 + 마지막은 마이 — 친구 기능이 없어 설정을 마이로, 사람 결정 2026-12-15). 경로 이름(history·settings)은 그대로 */
export default function TabsLayout() {
  const { colors, size, weight } = useTheme()
  const label = faceFor(weight.semibold, useBoldText())
  const { tables } = useRecords()
  const open = tables ? pickOpenSession(tables.sessions) : undefined
  return (
    <BottomInsetContext.Provider value={open ? size.accessoryInset : 0}>
    <NativeTabs
      tintColor={colors.textAccent}
      iconColor={{ default: colors.textSecondary, selected: colors.textAccent }}
      // 고른 탭도 같은 굵기(B) — 굵기가 바뀌면 글 폭이 흔들린다(PLAN v2.9 23.3 RF2)
      labelStyle={{ default: { color: colors.textSecondary, fontFamily: label, fontSize: size.tabLabel }, selected: { color: colors.textAccent, fontFamily: label, fontSize: size.tabLabel } }}
      backgroundColor={colors.bgCard}
    >
      {open && <NativeTabs.BottomAccessory><WorkoutAccessory session={open} /></NativeTabs.BottomAccessory>}
      <Trigger name="index">
        <Trigger.Label>오늘</Trigger.Label>
        <Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </Trigger>
      <Trigger name="history">
        <Trigger.Label>운동</Trigger.Label>
        <Trigger.Icon sf={{ default: 'dumbbell', selected: 'dumbbell.fill' }} md="fitness_center" />
      </Trigger>
      <Trigger name="diet">
        <Trigger.Label>식단</Trigger.Label>
        <Trigger.Icon sf="fork.knife" md="restaurant" />
      </Trigger>
      <Trigger name="analysis">
        <Trigger.Label>분석</Trigger.Label>
        <Trigger.Icon sf={{ default: 'chart.bar', selected: 'chart.bar.fill' }} md="bar_chart" />
      </Trigger>
      <Trigger name="settings">
        <Trigger.Label>마이</Trigger.Label>
        <Trigger.Icon sf={{ default: 'person', selected: 'person.fill' }} md="person" />
      </Trigger>
    </NativeTabs>
    </BottomInsetContext.Provider>
  )
}
