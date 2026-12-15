import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, Switch, View } from 'react-native'
import { completedCount, levelOf } from '../../core/level'
import { BAR_OPTIONS_KG, PLATE_BAR_KEY, PLATE_KINDS_KEY, PLATES_KG, readPlateSetup } from '../../core/plates'
import { pickOpenSession, settingValue } from '../../core/readModel'
import { REST_ALERTS_KEY } from '../../core/restSettings'
import { readReturnPreference, RETURN_PROFILE_KEY, RETURN_RECOMMENDATIONS_KEY, returnProfiles } from '../../core/returnPreference'
import { supportsHabitReminders } from '../../platform/workoutDevice'
import { stopRest } from '../../session/rest'
import { WorkoutSettingsSheet } from '../../session/WorkoutSettingsSheet'
import { HealthPanel } from '../../settings/HealthPanel'
import { HabitRemindersPanel } from '../../settings/HabitRemindersPanel'
import { AccountDeletion, AccountPanel } from '../../settings/AccountPanel'
import { saveSetting, useRecords } from '../../state/store'
import { Button, Icon, ListRow, Mascot, PageSheet, Screen, Section, Segmented, Text, useTheme } from '../../ui'
import { FONT_LICENSE } from '../../ui/fontLicense'
import type { IconName } from '../../ui/Icon'
import { Panel } from '../../ui/Panel'

/** 마이 항목 앞 둥근 네모 아이콘(애슬로직 마이 "문의하기·알림 설정" 칸, #162 4차) */
function IconTile({ name }: { name: IconName }) {
  const t = useTheme()
  return <View style={{ width: t.space[9], height: t.space[9], borderRadius: t.radius.tile, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.bgRow }}>
    <Icon name={name} size={t.type.body} color={t.colors.textSecondary} />
  </View>
}

type Sheet = 'workout' | 'plates' | 'alerts' | 'license'

export default function SettingsScreen() {
  const router = useRouter()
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
    {/* 머리 카드(애슬로직 프로필 카드): 우리는 이름이 없어 마스코트 + 레벨·운동 수 */}
    <Section><View accessible accessibilityLabel={`레벨 ${levelOf(count).level}, 운동 ${count}번`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[4], padding: t.space[4] }}>
      <View style={{ width: t.size.tile.icon + t.space[4], height: t.size.tile.icon + t.space[4], borderRadius: t.radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.bgRow }}>
        <Mascot size={t.size.tile.icon} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: t.space[1] }}>
        <Text variant="footnote" tone="secondary">오늘도 반가워요!</Text>
        <Text variant="title3" strong numeric>{`레벨 ${levelOf(count).level} · 운동 ${count}번`}</Text>
      </View>
    </View></Section>
    <AccountPanel />
    <Section title="운동">
      {entry('루틴 관리', 'routine', () => router.push('/routines'))}
      {entry('운동 설정', 'settings', () => setSheet('workout'))}
      {entry('원판 설정', 'weight', () => setSheet('plates'))}
      {toggle('오랜만이라 가볍게 추천', returnPreference.enabled, (v) => set(RETURN_RECOMMENDATIONS_KEY, v), returnPreference.enabled, 'comeback')}
      {returnPreference.enabled && <Panel>
        <Segmented label="오랜만이라 가볍게 방식" values={returnProfiles.map((profile) => profile.label)}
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
      {entry('글꼴 라이선스', 'info', () => setSheet('license'), false)}
    </Section>
    {/* 운동 설정은 운동 중 ⚙ 시트와 같은 것(휴식 타이머·종료 알림·증량·감량 제안·소리) — 휴식 타이머를 끄면 쉬던 휴식도 거둔다 */}
    {sheet === 'workout' && <WorkoutSettingsSheet close={close} timerOff={() => { const open = pickOpenSession(tables.sessions); if (open) stopRest(open.id) }} />}
    {sheet === 'plates' && <PageSheet title="원판 설정" close={close}>
      <Panel>
        <View style={{ gap: t.space[1] }}>
          <Text variant="footnote" tone="secondary" strong>봉 무게</Text>
          <Segmented label="봉 무게" values={BAR_OPTIONS_KG.map((kg) => `${kg} kg`)} selectedIndex={BAR_OPTIONS_KG.indexOf(plateSetup.bar)}
            onChange={(i) => { if (BAR_OPTIONS_KG[i]) set(PLATE_BAR_KEY, BAR_OPTIONS_KG[i]) }} />
        </View>
        <View style={{ gap: t.space[1] }}>
          <Text variant="footnote" tone="secondary" strong>헬스장에 있는 원판</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
            {PLATES_KG.map((kg) => {
              const has = plateSetup.plates.includes(kg)
              // 마지막 하나는 못 끈다 — 다 끄면 계산할 원판이 없다
              const only = has && plateSetup.plates.length === 1
              return <Button key={kg} title={`${kg}`} variant={has ? 'primary' : 'secondary'}
                accessibilityLabel={`${kg} kg 원판 ${has ? '있음' : '없음'}`}
                onPress={() => { if (!only) set(PLATE_KINDS_KEY, has ? plateSetup.plates.filter((p) => p !== kg) : PLATES_KG.filter((p) => p === kg || plateSetup.plates.includes(p))) }} />
            })}
          </View>
        </View>
      </Panel>
    </PageSheet>}
    {/* 알림 설정(애슬로직 마이 › 알림 설정): 운동 휴식 종료 알림 + 기록 알림(운동 복귀·식단) */}
    {sheet === 'alerts' && <PageSheet title="알림 설정" close={close}>
      <Section title="운동">
        <ListRow icon="bell" title="운동 휴식 종료 알림" divider={false} control={<Switch accessibilityLabel="운동 휴식 종료 알림"
          value={settingValue(settings, REST_ALERTS_KEY, true)} onValueChange={(v) => set(REST_ALERTS_KEY, v)} trackColor={{ true: t.colors.accent.fill }} />} />
      </Section>
      <HabitRemindersPanel />
    </PageSheet>}
    {sheet === 'license' && <PageSheet title="글꼴 라이선스" close={close}><Text variant="footnote" selectable>{FONT_LICENSE}</Text></PageSheet>}
  </Screen>
}
