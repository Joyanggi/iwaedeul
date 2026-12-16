import { useState } from 'react'
import { Alert, Switch } from 'react-native'
import { completedCount } from '../../core/level'
import { PLATE_BAR_KEY, PLATE_KINDS_KEY, readPlateSetup } from '../../core/plates'
import { pickOpenSession, settingValue } from '../../core/readModel'
import { REST_ALERTS_KEY } from '../../core/restSettings'
import { readReturnPreference, RETURN_PROFILE_KEY, RETURN_RECOMMENDATIONS_KEY, returnProfiles } from '../../core/returnPreference'
import { supportsHabitReminders } from '../../platform/workoutDevice'
import { cancelRestAlert, stopRest } from '../../session/rest'
import { WorkoutSettingsSheet } from '../../session/WorkoutSettingsSheet'
import { HealthPanel } from '../../settings/HealthPanel'
import { IconTile } from '../../settings/IconTile'
import { PlateSettingsSheet } from '../../settings/PlateSettingsSheet'
import { HabitRemindersPanel } from '../../settings/HabitRemindersPanel'
import { AccountDeletion, AccountPanel } from '../../settings/AccountPanel'
import { MyLevel } from '../../records/MyLevel'
import { saveSetting, useRecords } from '../../state/store'
import { ListRow, PageSheet, Screen, Section, Segmented, Text, useTheme } from '../../ui'
import { FONT_LICENSE } from '../../ui/fontLicense'
import { OPERATOR_INFO, PRIVACY, TERMS } from '../../settings/legal'
import type { IconName } from '../../ui/Icon'
import { Panel } from '../../ui/Panel'

// terms·privacy·operator: 법정·스토어 문서(개인정보 보호법 제30조 처리방침, App Store 5.1.1 앱 안 처리방침) — 내용은 settings/legal.ts
type Sheet = 'workout' | 'plates' | 'alerts' | 'license' | 'terms' | 'privacy' | 'operator'

export default function SettingsScreen() {
  const t = useTheme()
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const { tables } = useRecords()
  if (!tables) return <Screen title="마이"><Text>설정을 여는 중입니다.</Text></Screen>
  const { settings } = tables
  const returnPreference = readReturnPreference(settings)
  const plateSetup = readPlateSetup(settingValue(settings, PLATE_BAR_KEY, null), settingValue(settings, PLATE_KINDS_KEY, null))
  const count = completedCount(tables.sessions)
  const close = () => setSheet(null)

  function set(key: string, value: unknown) {
    try { saveSetting(key, value) } catch { Alert.alert('설정을 저장하지 못했습니다.') }
  }

  // 항목은 아이콘 칸 + 이름 한 줄 + 스위치(애슬로직 마이 — 문구 덜어내기, #162 3차)
  const toggle = (label: string, value: boolean, onValueChange: (next: boolean) => void, divider: boolean, icon: IconName) => (
    <ListRow title={label} leading={<IconTile name={icon} />} divider={divider} control={<Switch accessibilityLabel={label}
      value={value} onValueChange={onValueChange} trackColor={{ true: t.colors.accent.fill }} />} />
  )
  // 누르면 시트·화면으로 들어가는 줄(애슬로직 마이처럼 겉에는 이름만, 안쪽 설정은 들어가서)
  const entry = (label: string, icon: IconName, onPress: () => void, divider = true) =>
    <ListRow title={label} leading={<IconTile name={icon} />} divider={divider} onPress={onPress} />

  {/* 탭 이름 "마이"(애슬로직 — 설정은 마이 안, 사람 결정 2026-12-15). 경로 /settings는 그대로 */}
  return <Screen title="마이">
    {/* 머리 카드(애슬로직 프로필 카드 자리): 내 레벨 — 분석 › 메달에서 옮겼다(사람 결정 2026-12-16) */}
    <MyLevel count={count} />
    <AccountPanel />
    <Section title="운동">
      {entry('운동 설정', 'settings', () => setSheet('workout'))}
      {entry('원판 설정', 'weight', () => setSheet('plates'))}
      {/* 이름에 조건(2주 이상 쉰 뒤)을 넣는다 — '오랜만이라 가볍게'만으로는 켜 두면 늘 가볍게 하는지 헷갈린다(사람 지적 2026-12-16). RETURN_GAP_DAYS 14 */}
      {toggle('2주 이상 쉬면 가볍게 추천', returnPreference.enabled, (v) => set(RETURN_RECOMMENDATIONS_KEY, v), false, 'comeback')}
      {/* 방식 고르기는 위 스위치에 딸린 것 — 사이에 구분선이 있으면 다른 항목처럼 보인다(사람 지적 2026-12-16) */}
      {returnPreference.enabled && <Panel style={{ paddingTop: 0 }}>
        <Segmented label="2주 이상 쉬면 가볍게 하는 방식" values={returnProfiles.map((profile) => profile.label)}
          selectedIndex={returnProfiles.indexOf(returnPreference.profile)}
          onChange={(i) => { if (returnProfiles[i]) set(RETURN_PROFILE_KEY, returnProfiles[i].id) }} />
      </Panel>}
    </Section>
    <Section title="앱 설정">
      {supportsHabitReminders && entry('알림 설정', 'bell', () => setSheet('alerts'))}
      {/* 화면 테마 항목은 뺐다 — 다크만(사람 결정 2026-12-15). v2.9 DS5: 기기 설정 celebrations — 끄면 완료 화면이 마지막 장면으로 열린다 */}
      {toggle('축하 연출', settingValue(settings, 'celebrations', true), (v) => set('celebrations', v), false, 'star')}
    </Section>
    <HealthPanel />
    <AccountDeletion />
    <Section title="앱 정보">
      {entry('서비스 이용약관', 'info', () => setSheet('terms'))}
      {entry('개인정보 처리방침', 'lock', () => setSheet('privacy'))}
      {entry('운영자 정보', 'info', () => setSheet('operator'))}
      {entry('글꼴 라이선스', 'info', () => setSheet('license'), false)}
    </Section>
    {/* 운동 설정은 운동 중 ⚙ 시트와 같은 것(휴식 타이머·종료 알림·증량·감량 제안·소리) — 휴식 타이머를 끄면 쉬던 휴식도 거둔다 */}
    {sheet === 'workout' && <WorkoutSettingsSheet close={close} timerOff={() => { const open = pickOpenSession(tables.sessions); if (open) stopRest(open.id) }} />}
    {sheet === 'plates' && <PlateSettingsSheet setup={plateSetup} close={close}
      setBar={(kg) => set(PLATE_BAR_KEY, kg)} setPlates={(plates) => set(PLATE_KINDS_KEY, plates)} />}
    {/* 알림 설정(애슬로직 마이 › 알림 설정): 운동 휴식 종료 알림 + 기록 알림(운동 복귀·식단) */}
    {sheet === 'alerts' && <PageSheet compact title="알림 설정" close={close}>
      <Section title="운동">
        <ListRow icon="bell" title="운동 휴식 종료 알림" divider={false} control={<Switch accessibilityLabel="운동 휴식 종료 알림"
          value={settingValue(settings, REST_ALERTS_KEY, true)} onValueChange={(v) => { set(REST_ALERTS_KEY, v); if (!v) cancelRestAlert() }} trackColor={{ true: t.colors.accent.fill }} />} />
      </Section>
      <HabitRemindersPanel />
    </PageSheet>}
    {sheet === 'license' && <PageSheet title="글꼴 라이선스" close={close}><Text variant="footnote" selectable>{FONT_LICENSE}</Text></PageSheet>}
    {sheet === 'terms' && <PageSheet title="서비스 이용약관" close={close}><Text variant="footnote" selectable>{TERMS}</Text></PageSheet>}
    {sheet === 'privacy' && <PageSheet title="개인정보 처리방침" close={close}><Text variant="footnote" selectable>{PRIVACY}</Text></PageSheet>}
    {sheet === 'operator' && <PageSheet compact title="운영자 정보" close={close}><Text variant="footnote" selectable>{OPERATOR_INFO}</Text></PageSheet>}
  </Screen>
}
