import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, Keyboard, Switch, View } from 'react-native'
import { parseBodyKg } from '../../core/bodyLog'
import { todayLocal } from '../../core/dates'
import { phaseReadiness } from '../../core/phaseReadiness'
import { BAR_OPTIONS_KG, PLATE_BAR_KEY, PLATE_KINDS_KEY, PLATES_KG, readPlateSetup } from '../../core/plates'
import { pickActiveRoutine, pickOpenSession, settingValue } from '../../core/readModel'
import { A_ECCENTRIC_OPTIONS, COUNT_IN_OPTIONS, DEFAULT_A_ECCENTRIC, DEFAULT_COUNT_IN_SEC } from '../../core/tempo'
import type { Phase } from '../../core/types'
import { readReturnPreference, RETURN_PROFILE_KEY, RETURN_RECOMMENDATIONS_KEY, returnProfiles } from '../../core/returnPreference'
import { GuideSheet } from '../../onboarding/GettingStarted'
import { recordBodyWeight } from '../../records/BodyWeight'
import { HealthPanel } from '../../settings/HealthPanel'
import { HabitRemindersPanel } from '../../settings/HabitRemindersPanel'
import { AccountDeletion, AccountPanel } from '../../settings/AccountPanel'
import { useCloudStatus } from '../../state/cloudSync'
import { saveSetting, useRecords } from '../../state/store'
import { Button, Collapsible, Divider, ListRow, Screen, Section, Segmented, Text, useTheme } from '../../ui'
import { LabeledField } from '../../ui/Fields'
import { Panel } from '../../ui/Panel'
import type { ThemePreference } from '../../ui/theme'

const themeChoices = ['system', 'light', 'dark'] as const
const volumes = ['normal', 'loud', 'max'] as const

export default function SettingsScreen() {
  const router = useRouter()
  const t = useTheme()
  const { tables } = useRecords()
  const cloud = useCloudStatus()
  const [showGuide, setShowGuide] = useState(false)
  const [bodyWeight, setBodyWeight] = useState<string | null>(null)
  if (!tables) return <Screen title="설정"><Text>설정을 여는 중입니다.</Text></Screen>
  const { settings, sessions } = tables
  const routine = pickActiveRoutine(tables.routines, settingValue<string | null>(settings, 'activeRoutineId', null))
  const phase = settingValue<Phase>(settings, 'currentPhase', 0)
  const readiness = routine ? phaseReadiness(sessions, routine, phase, todayLocal()) : undefined
  const theme = settingValue<ThemePreference>(settings, 'themePreference', 'system')
  const usesTempo = settingValue(settings, 'tempoGuide', false)
  const ignoresSilent = settingValue(settings, 'ignoreSilent', false)
  const returnPreference = readReturnPreference(settings)
  const plateSetup = readPlateSetup(settingValue(settings, PLATE_BAR_KEY, null), settingValue(settings, PLATE_KINDS_KEY, null))
  const blocked = Boolean(pickOpenSession(sessions)) || cloud.busy

  function set(key: string, value: unknown) {
    try { saveSetting(key, value) } catch { Alert.alert('설정을 저장하지 못했습니다.') }
  }

  const toggle = (label: string, value: boolean, onValueChange: (next: boolean) => void, divider = true) => (
    <ListRow title={label} divider={divider} control={<Switch accessibilityLabel={label}
      value={value} onValueChange={onValueChange} trackColor={{ true: t.colors.accent }} />} />
  )

  return <Screen title="설정">
    <AccountPanel />
    <Section title="운동과 도움말">
      <ListRow title="루틴 관리" description={routine?.name} icon="routine" onPress={() => router.push('/routines')} />
      <ListRow title="앱 사용법" icon="info" divider={false} onPress={() => setShowGuide(true)} />
    </Section>
    <HabitRemindersPanel />
    <Section title="화면 테마">
      <Panel>
        <Segmented label="화면 테마" values={['시스템', '라이트', '다크']} selectedIndex={Math.max(0, themeChoices.indexOf(theme))}
          onChange={(i) => { if (themeChoices[i]) set('themePreference', themeChoices[i]) }} />
      </Panel>
    </Section>
    <Section title="운동 중 소리와 템포">
      {toggle('템포 가이드', usesTempo, (v) => set('tempoGuide', v))}
      <Collapsible title="소리·템포 조절"><Panel>
        <View style={{ gap: t.space[1] }}>
          <Text variant="footnote" tone="secondary" strong>템포 준비 시간</Text>
          <Segmented label="템포 준비 시간" values={COUNT_IN_OPTIONS.map((s) => `${s}초`)} selectedIndex={COUNT_IN_OPTIONS.findIndex((s) => s === settingValue<number>(settings, 'tempoCountInSec', DEFAULT_COUNT_IN_SEC))}
            onChange={(i) => { if (COUNT_IN_OPTIONS[i]) set('tempoCountInSec', COUNT_IN_OPTIONS[i]) }} />
        </View>
        <View style={{ gap: t.space[1] }}>
          <Text variant="footnote" tone="secondary" strong>주력 종목 이완 시간</Text>
          <Segmented label="주력 종목 이완 시간" values={A_ECCENTRIC_OPTIONS.map((s) => `${s}초`)} selectedIndex={A_ECCENTRIC_OPTIONS.findIndex((s) => s === settingValue<number>(settings, 'aEccentricSec', DEFAULT_A_ECCENTRIC))}
            onChange={(i) => { if (A_ECCENTRIC_OPTIONS[i]) set('aEccentricSec', A_ECCENTRIC_OPTIONS[i]) }} />
        </View>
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
      {toggle('복귀 운동 조정 추천', returnPreference.enabled, (v) => set(RETURN_RECOMMENDATIONS_KEY, v), returnPreference.enabled)}
      {returnPreference.enabled && <Panel>
        <Segmented label="복귀 조정 방식" values={returnProfiles.map((profile) => profile.label)}
          selectedIndex={returnProfiles.indexOf(returnPreference.profile)}
          onChange={(i) => { if (returnProfiles[i]) set(RETURN_PROFILE_KEY, returnProfiles[i].id) }} />
        <Text variant="footnote" tone="secondary">{returnPreference.profile.detail}</Text>
      </Panel>}
    </Section>
    {routine && <Section title="운동 단계와 체중"><Panel>
      {readiness && <Collapsible title={`운동 단계 ${phase} · 전환 조건`}>
        {readiness.checks.map((c) => <ListRow key={c.label} title={c.label} description={c.detail} value={c.met ? '충족' : '미충족'} />)}
      </Collapsible>}
      {readiness?.to !== null && readiness?.to !== undefined && <Button title={`단계 ${readiness.to}(으)로 전환`} variant="secondary" disabled={blocked || !readiness.allMet} onPress={() => {
        const next = readiness.to
        if (next === null) return
        Alert.alert(`단계 ${next}(으)로 전환할까요?`, undefined, [
          { text: '취소', style: 'cancel' },
          { text: '전환', onPress: () => {
            set('currentPhase', next)
            set('phaseChangedAt', { ...settingValue(settings, 'phaseChangedAt', {}), [next]: new Date().toISOString() })
          } },
        ])
      }} />}
      {/* 저장 버튼을 입력칸과 한 줄에 둔다 — 아래에 두면 숫자 키보드가 덮는다 */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: t.space[2] }}>
        <View style={{ flex: 1 }}>
          <LabeledField label="체중 (kg) · 보조 운동에 사용" numeric maxLength={5} value={bodyWeight ?? (settingValue<number | null>(settings, 'bodyWeightKg', null)?.toString() ?? '')} onChange={setBodyWeight} />
        </View>
        <Button title="저장" accessibilityLabel="체중 저장" variant="secondary" disabled={bodyWeight === null || (bodyWeight.trim() !== '' && parseBodyKg(bodyWeight) === undefined)
          // 바꿨다 되돌린 같은 값은 오늘 체중으로 새로 남기지 않는다
          || parseBodyKg(bodyWeight) === settingValue<number | null>(settings, 'bodyWeightKg', null)}
          onPress={() => {
            if (bodyWeight === null) return
            Keyboard.dismiss()
            // 적은 값은 오늘 체중 기록으로 남긴다(분석 > 체중과 같은 길) — 비우면 보조 운동 체중만 지운다
            const kg = parseBodyKg(bodyWeight)
            if (kg !== undefined) recordBodyWeight(settings, todayLocal(), kg)
            else set('bodyWeightKg', null)
            setBodyWeight(null)
          }} />
      </View>
    </Panel></Section>}
    <HealthPanel />
    {showGuide && <GuideSheet close={() => setShowGuide(false)} />}
    <AccountDeletion />
  </Screen>
}
