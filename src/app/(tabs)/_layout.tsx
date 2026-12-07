import { NativeTabs } from 'expo-router/native-tabs'
import { pickOpenSession } from '../../core/readModel'
import { WorkoutAccessory } from '../../session/WorkoutAccessory'
import { useRecords } from '../../state/store'
import { useTheme } from '../../ui'

const { Trigger } = NativeTabs

export default function TabsLayout() {
  const { colors } = useTheme()
  const { tables } = useRecords()
  const open = tables ? pickOpenSession(tables.sessions) : undefined
  return (
    <NativeTabs
      tintColor={colors.textAccent}
      iconColor={{ default: colors.textSecondary, selected: colors.textAccent }}
      labelStyle={{ default: { color: colors.textSecondary }, selected: { color: colors.textAccent } }}
      backgroundColor={colors.bgCard}
    >
      {open && <NativeTabs.BottomAccessory><WorkoutAccessory session={open} /></NativeTabs.BottomAccessory>}
      <Trigger name="index">
        <Trigger.Label>오늘</Trigger.Label>
        <Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </Trigger>
      <Trigger name="diet">
        <Trigger.Label>식단</Trigger.Label>
        <Trigger.Icon sf="fork.knife" md="restaurant" />
      </Trigger>
      <Trigger name="history">
        <Trigger.Label>기록</Trigger.Label>
        <Trigger.Icon sf="calendar" md="calendar_month" />
      </Trigger>
      <Trigger name="analysis">
        <Trigger.Label>분석</Trigger.Label>
        <Trigger.Icon sf={{ default: 'chart.bar', selected: 'chart.bar.fill' }} md="bar_chart" />
      </Trigger>
      <Trigger name="settings">
        <Trigger.Label>설정</Trigger.Label>
        <Trigger.Icon sf="gearshape" md="settings" />
      </Trigger>
    </NativeTabs>
  )
}
