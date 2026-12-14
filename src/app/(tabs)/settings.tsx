import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, Switch, View } from 'react-native'
import { BAR_OPTIONS_KG, PLATE_BAR_KEY, PLATE_KINDS_KEY, PLATES_KG, readPlateSetup } from '../../core/plates'
import { LEVEL_ART_KEY, readLevelArt } from '../../core/level'
import { PROGRESSION_HINTS_KEY, progressionHintsOn } from '../../core/progression'
import { pickActiveRoutine, settingValue } from '../../core/readModel'
import { readReturnPreference, RETURN_PROFILE_KEY, RETURN_RECOMMENDATIONS_KEY, returnProfiles } from '../../core/returnPreference'
import { HealthPanel } from '../../settings/HealthPanel'
import { HabitRemindersPanel } from '../../settings/HabitRemindersPanel'
import { AccountDeletion, AccountPanel } from '../../settings/AccountPanel'
import { LEVEL_ART_CHOICES } from '../../records/levelText'
import { saveSetting, useRecords } from '../../state/store'
import { Button, Collapsible, Divider, ListRow, PageSheet, Screen, Section, Segmented, Text, useTheme } from '../../ui'
import { FONT_LICENSE } from '../../ui/fontLicense'
import { Panel } from '../../ui/Panel'
import type { ThemePreference } from '../../ui/theme'

const themeChoices = ['system', 'light', 'dark'] as const
const volumes = ['normal', 'loud', 'max'] as const

export default function SettingsScreen() {
  const router = useRouter()
  const t = useTheme()
  const [license, setLicense] = useState(false)
  const { tables } = useRecords()
  if (!tables) return <Screen title="설정"><Text>설정을 여는 중입니다.</Text></Screen>
  const { settings } = tables
  const routine = pickActiveRoutine(tables.routines, settingValue<string | null>(settings, 'activeRoutineId', null))
  const theme = settingValue<ThemePreference>(settings, 'themePreference', 'system')
  const levelArt = readLevelArt(settingValue(settings, LEVEL_ART_KEY, null))
  const ignoresSilent = settingValue(settings, 'ignoreSilent', false)
  const returnPreference = readReturnPreference(settings)
  const plateSetup = readPlateSetup(settingValue(settings, PLATE_BAR_KEY, null), settingValue(settings, PLATE_KINDS_KEY, null))

  function set(key: string, value: unknown) {
    try { saveSetting(key, value) } catch { Alert.alert('설정을 저장하지 못했습니다.') }
  }

  const toggle = (label: string, value: boolean, onValueChange: (next: boolean) => void, divider = true, description?: string) => (
    <ListRow title={label} description={description} divider={divider} control={<Switch accessibilityLabel={label}
      value={value} onValueChange={onValueChange} trackColor={{ true: t.colors.accent.fill }} />} />
  )

  return <Screen title="설정">
    <AccountPanel />
    <Section title="운동">
      <ListRow title="루틴 관리" description={routine?.name} icon="routine" onPress={() => router.push('/routines')} />
      {toggle('증량·감량 제안', progressionHintsOn(settings), (v) => set(PROGRESSION_HINTS_KEY, v), false,
        '끄면 지난 기록 무게·횟수를 그대로 채우고, 카드·홈·기록의 제안 문구를 숨겨요.')}
    </Section>
    <HabitRemindersPanel />
    <View style={{ gap: t.space[2] }}><Section title="화면">
      <Panel>
        <Segmented label="화면 테마" values={['시스템', '라이트', '다크']} selectedIndex={Math.max(0, themeChoices.indexOf(theme))}
          onChange={(i) => { if (themeChoices[i]) set('themePreference', themeChoices[i]) }} />
      </Panel>
      <Divider />
      {/* v2.9 DS5: 기기 설정(동기화하지 않음). 끄면 완료 화면이 색종이·숫자 세기 없이 마지막 장면으로 열린다 */}
      {toggle('축하 연출', settingValue(settings, 'celebrations', true), (v) => set('celebrations', v), false,
        '끄면 운동을 마친 화면이 움직이지 않고 바로 보여요.')}
      <Divider />
      {/* v2.9 DS10: 기기 설정 levelArt(동기화하지 않음) — 그림만 고르고 레벨 숫자는 같다 */}
      <ListRow title="레벨 그림" value={LEVEL_ART_CHOICES.find((c) => c.value === levelArt)?.name} divider={false} onPress={() => router.push('/level-art')} />
    </Section>
    <Text variant="footnote" tone="secondary" style={{ paddingHorizontal: t.space[4] }}>레벨 그림은 분석 › 메달과 운동 완료 화면에 나와요.</Text></View>
    <Section title="운동 중 소리">
      <Collapsible title="소리 조절"><Panel>
        <View style={{ gap: t.space[1] }}>
          <Text variant="footnote" tone="secondary" strong>운동 알림 음량</Text>
          <Segmented label="운동 알림 음량" values={['기본', '크게', '최대']} selectedIndex={volumes.findIndex((s) => s === settingValue<string>(settings, 'soundVolume', 'normal'))}
            onChange={(i) => { if (volumes[i]) set('soundVolume', volumes[i]) }} />
        </View>
      </Panel></Collapsible>
      <Divider />
      {toggle('무음 모드에서도 소리 재생', ignoresSilent, (v) => set('ignoreSilent', v), false)}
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
        <Text variant="footnote" tone="secondary">바벨 종목의 다음 세트 아래에 한쪽에 끼울 원판을 이 봉과 원판으로 계산해요.</Text>
      </Panel>
    </Section>
    <Section title="쉬었다가 운동할 때">
      {toggle('오랜만이라 가볍게 추천', returnPreference.enabled, (v) => set(RETURN_RECOMMENDATIONS_KEY, v), returnPreference.enabled)}
      {returnPreference.enabled && <Panel>
        <Segmented label="오랜만이라 가볍게 방식" values={returnProfiles.map((profile) => profile.label)}
          selectedIndex={returnProfiles.indexOf(returnPreference.profile)}
          onChange={(i) => { if (returnProfiles[i]) set(RETURN_PROFILE_KEY, returnProfiles[i].id) }} />
        <Text variant="footnote" tone="secondary">{returnPreference.profile.detail}</Text>
      </Panel>}
    </Section>
    <HealthPanel />
    <AccountDeletion />
    <Section title="앱 정보">
      <ListRow title="글꼴 라이선스" value="나눔스퀘어라운드" onPress={() => setLicense(true)} />
    </Section>
    {license && <PageSheet title="글꼴 라이선스" close={() => setLicense(false)}><Text variant="footnote" selectable>{FONT_LICENSE}</Text></PageSheet>}
  </Screen>
}
