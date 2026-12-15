import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, Switch, View } from 'react-native'
import { BAR_OPTIONS_KG, PLATE_BAR_KEY, PLATE_KINDS_KEY, PLATES_KG, readPlateSetup } from '../../core/plates'
import { LEVEL_ART_KEY, readLevelArt } from '../../core/level'
import { PROGRESSION_HINTS_KEY, progressionHintsOn } from '../../core/progression'
import { settingValue } from '../../core/readModel'
import { readReturnPreference, RETURN_PROFILE_KEY, RETURN_RECOMMENDATIONS_KEY, returnProfiles } from '../../core/returnPreference'
import { HealthPanel } from '../../settings/HealthPanel'
import { HabitRemindersPanel } from '../../settings/HabitRemindersPanel'
import { AccountDeletion, AccountPanel } from '../../settings/AccountPanel'
import { LEVEL_ART_CHOICES } from '../../records/levelText'
import { saveSetting, useRecords } from '../../state/store'
import { Button, Collapsible, Divider, ListRow, PageSheet, Screen, Section, Segmented, Text, useTheme } from '../../ui'
import { FONT_LICENSE } from '../../ui/fontLicense'
import { SOUND_VOLUMES } from '../../session/rest'
import type { IconName } from '../../ui/Icon'
import { Panel } from '../../ui/Panel'


export default function SettingsScreen() {
  const router = useRouter()
  const t = useTheme()
  const [license, setLicense] = useState(false)
  const { tables } = useRecords()
  if (!tables) return <Screen title="마이"><Text>설정을 여는 중입니다.</Text></Screen>
  const { settings } = tables
  const levelArt = readLevelArt(settingValue(settings, LEVEL_ART_KEY, null))
  const ignoresSilent = settingValue(settings, 'ignoreSilent', false)
  const returnPreference = readReturnPreference(settings)
  const plateSetup = readPlateSetup(settingValue(settings, PLATE_BAR_KEY, null), settingValue(settings, PLATE_KINDS_KEY, null))

  function set(key: string, value: unknown) {
    try { saveSetting(key, value) } catch { Alert.alert('설정을 저장하지 못했습니다.') }
  }

  // 항목은 아이콘 + 이름 한 줄 + 스위치(애슬로직 마이 — 문구 덜어내기, #162 3차)
  const toggle = (label: string, value: boolean, onValueChange: (next: boolean) => void, divider: boolean, icon: IconName) => (
    <ListRow title={label} icon={icon} divider={divider} control={<Switch accessibilityLabel={label}
      value={value} onValueChange={onValueChange} trackColor={{ true: t.colors.accent.fill }} />} />
  )

  {/* 탭 이름 "마이"(애슬로직 — 설정은 마이 안, 사람 결정 2026-12-15). 경로 /settings는 그대로 */}
  return <Screen title="마이">
    <AccountPanel />
    <Section title="운동">
      <ListRow title="루틴 관리" icon="routine" onPress={() => router.push('/routines')} />
      {toggle('증량·감량 제안', progressionHintsOn(settings), (v) => set(PROGRESSION_HINTS_KEY, v), false, 'up')}
    </Section>
    <HabitRemindersPanel />
    <Section title="화면">
      {/* 화면 테마 항목은 뺐다 — 다크만(사람 결정 2026-12-15, 애슬로직처럼) */}
      {/* v2.9 DS5: 기기 설정(동기화하지 않음). 끄면 완료 화면이 색종이·숫자 세기 없이 마지막 장면으로 열린다 */}
      {toggle('축하 연출', settingValue(settings, 'celebrations', true), (v) => set('celebrations', v), false, 'star')}
      <Divider />
      {/* v2.9 DS10: 기기 설정 levelArt(동기화하지 않음) — 그림만 고르고 레벨 숫자는 같다 */}
      <ListRow title="레벨 그림" icon="figure" value={LEVEL_ART_CHOICES.find((c) => c.value === levelArt)?.name} divider={false} onPress={() => router.push('/level-art')} />
    </Section>
    <Section title="운동 중 소리">
      <Collapsible title="소리 조절"><Panel>
        <View style={{ gap: t.space[1] }}>
          <Text variant="footnote" tone="secondary" strong>운동 알림 음량</Text>
          <Segmented label="운동 알림 음량" values={['기본', '크게', '최대']} selectedIndex={SOUND_VOLUMES.findIndex((s) => s === settingValue<string>(settings, 'soundVolume', 'normal'))}
            onChange={(i) => { if (SOUND_VOLUMES[i]) set('soundVolume', SOUND_VOLUMES[i]) }} />
        </View>
      </Panel></Collapsible>
      <Divider />
      {toggle('무음 모드에서도 소리 재생', ignoresSilent, (v) => set('ignoreSilent', v), false, 'bell')}
    </Section>
    <Section title="바벨 원판 계산">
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
    </Section>
    <Section title="쉬었다가 운동할 때">
      {toggle('오랜만이라 가볍게 추천', returnPreference.enabled, (v) => set(RETURN_RECOMMENDATIONS_KEY, v), returnPreference.enabled, 'comeback')}
      {returnPreference.enabled && <Panel>
        <Segmented label="오랜만이라 가볍게 방식" values={returnProfiles.map((profile) => profile.label)}
          selectedIndex={returnProfiles.indexOf(returnPreference.profile)}
          onChange={(i) => { if (returnProfiles[i]) set(RETURN_PROFILE_KEY, returnProfiles[i].id) }} />
      </Panel>}
    </Section>
    <HealthPanel />
    <AccountDeletion />
    <Section title="앱 정보">
      <ListRow title="글꼴 라이선스" icon="info" value="나눔스퀘어라운드" onPress={() => setLicense(true)} />
    </Section>
    {license && <PageSheet title="글꼴 라이선스" close={() => setLicense(false)}><Text variant="footnote" selectable>{FONT_LICENSE}</Text></PageSheet>}
  </Screen>
}
