import { Alert, Switch, View } from 'react-native'
import { PROGRESSION_HINTS_KEY, progressionHintsOn } from '../core/progression'
import { settingValue } from '../core/readModel'
import { REST_ALERTS_KEY, REST_TIMER_KEY } from '../core/restSettings'
import { saveSetting, useRecords } from '../state/store'
import { ListRow, PageSheet, Segmented, Text, useTheme } from '../ui'
import type { IconName } from '../ui/Icon'
import { Panel } from '../ui/Panel'
import { SurfaceContext } from '../ui/theme'
import { cancelRestAlert, SOUND_VOLUMES } from './rest'

/**
 * 운동 설정(애슬로직 운동 중 왼쪽 아래 ⚙): 운동하다가 바꾸는 것만 — 휴식 타이머·종료 알림·증량·감량 제안·소리.
 * 같은 키를 마이 탭과 함께 쓴다(어디서 바꿔도 같다). timerOff: 휴식 타이머를 끄면 쉬던 휴식도 거둔다
 */
export function WorkoutSettingsSheet({ close, timerOff }: { close: () => void; timerOff: () => void }) {
  const t = useTheme()
  const { tables } = useRecords()
  const settings = tables?.settings ?? []
  const set = (key: string, value: unknown) => { try { saveSetting(key, value) } catch { Alert.alert('설정을 저장하지 못했습니다.') } }
  const timerOn = settingValue(settings, REST_TIMER_KEY, true)
  const row = (icon: IconName, label: string, value: boolean, change: (next: boolean) => void, divider = true, disabled = false) =>
    <ListRow icon={icon} title={label} divider={divider} control={<Switch accessibilityLabel={label} value={value} disabled={disabled}
      onValueChange={change} trackColor={{ true: t.colors.accent.fill }} />} />
  const inner = { backgroundColor: t.colors.bgRow, borderRadius: t.radius.card, borderWidth: 1, borderColor: t.colors.border }
  return <PageSheet compact title="운동 설정" close={close}>
    <SurfaceContext.Provider value="body">
      <Panel style={{ ...inner, padding: 0, gap: 0 }}>
        {row('timer', '휴식 타이머', timerOn, (next) => { set(REST_TIMER_KEY, next); if (!next) timerOff() })}
        {row('bell', '휴식 종료 알림', settingValue(settings, REST_ALERTS_KEY, true), (next) => { set(REST_ALERTS_KEY, next); if (!next) cancelRestAlert() }, true, !timerOn)}
        {row('up', '증량·감량 제안', progressionHintsOn(settings), (next) => set(PROGRESSION_HINTS_KEY, next))}
        {row('bell', '무음 모드에서도 소리 재생', settingValue(settings, 'ignoreSilent', false), (next) => set('ignoreSilent', next), false)}
      </Panel>
      <View style={{ gap: t.space[1] }}>
        <Text variant="footnote" tone="secondary" strong>운동 알림 음량</Text>
        <Segmented label="운동 알림 음량" values={['기본', '크게', '최대']} selectedIndex={SOUND_VOLUMES.findIndex((v) => v === settingValue<string>(settings, 'soundVolume', 'normal'))}
          onChange={(i) => { if (SOUND_VOLUMES[i]) set('soundVolume', SOUND_VOLUMES[i]) }} />
      </View>
    </SurfaceContext.Provider>
  </PageSheet>
}
