import { MIN_TOUCH } from '../../ui/theme'
import { cloudAvailable, useCloudStatus } from '../../state/cloudSync'
import { useRouter } from 'expo-router'
import { useMemo, useState, type ReactNode } from 'react'
import { ActivityIndicator, Alert, Pressable, View } from 'react-native'
import type { BannerId } from '../../core/bannerQueue'
import { todayLocal } from '../../core/dates'
import { GYMBOX_START, gymboxAdaptation, gymboxPlan, gymboxSchedule, type GymboxFrequency } from '../../core/gymbox'
import { pickActiveRoutine, pickOpenSession, settingValue } from '../../core/readModel'
import { stopRest } from '../../session/rest'
import { startWorkout } from '../../session/startWorkout'
import { changeSession, currentRecords, removeSession, startFresh, useRecords } from '../../state/store'
import { ButtonRow } from '../../ui/Fields'
import { homeModel, type BannerView, type HomeModel } from '../../home/homeModel'
import { MuscleVolumeMap } from '../../home/MuscleVolumeMap'
import { SyncNotice } from '../../home/SyncNotice'
import { WeekDots } from '../../home/WeekDots'
import { Banner, Button, Collapsible, Divider, Icon, ListRow, Panel, ProgressBar, Screen, Section, Segmented, Text, useTheme } from '../../ui'

function BannerCard({ banner, dismiss, openAccount }: {
  banner: BannerView
  dismiss: (id: BannerId) => void
  openAccount: () => void
}) {
  const t = useTheme()
  return (
    <Banner tone={banner.id === 'backup' ? 'accent' : banner.tone} title={banner.title} message={banner.message}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space[2] }}>
        {banner.actions.includes('openAccount') && <Button title="계정 설정" variant="secondary" onPress={openAccount} />}
        {banner.actions.includes('dismiss') && <Button title="알림 닫기" icon="close" iconOnly variant="plain" onPress={() => dismiss(banner.id)} />}
      </View>
    </Banner>
  )
}

function Home({ m, applyReturn, setApplyReturn, dismiss, actions, openDiet, openRoutines, openAccount }: {
  m: HomeModel
  applyReturn: boolean
  setApplyReturn: (v: boolean) => void
  dismiss: (id: BannerId) => void
  actions: ReactNode
  openDiet: () => void
  openRoutines: () => void
  openAccount: () => void
}) {
  const t = useTheme()
  const [bannersOpen, setBannersOpen] = useState(false)
  const { header, card, banners, cycle } = m
  const returnChoice = banners.find((banner) => banner.actions.includes('returnChoice'))
  const notices = banners.filter((banner) => banner !== returnChoice)
  const shown = bannersOpen ? notices : notices.slice(0, 1)
  const details = [!returnChoice && card.reason, card.staleLine].filter(Boolean)
  return (
    <>
      <Section>
        <Panel>
          <Pressable accessibilityRole="button" accessibilityLabel={`루틴 변경 · 현재 ${header.routineName}`} onPress={openRoutines}
            style={({ pressed }) => ({
              minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingHorizontal: t.space[3],
              paddingVertical: t.space[2], borderRadius: t.radius.element, backgroundColor: pressed ? t.colors.overlayPressed : t.colors.fillNeutral,
            })}>
            <Text strong style={{ flex: 1 }}>{header.routineName}</Text>
            <Icon name="swap" color={t.colors.textAccent} />
          </Pressable>
          <View style={{ gap: t.space[1] }}>
            <Text variant="footnote" tone="secondary">{card.resuming ? '진행 중인 운동' : '다음 운동'}</Text>
            <Text variant="title1" strong accessibilityRole="header">{card.dayName}</Text>
            <Text tone="secondary">{card.subtitle}</Text>
            <Text variant="footnote" tone="secondary">{card.exerciseLine}</Text>
          </View>
          {actions}
          {card.gapNotice && <Text variant="footnote" tone="secondary">{card.gapNotice}</Text>}
          {details.length > 0 && <Collapsible title="추천 근거">
            <Text variant="footnote" tone="secondary">{details.join(' · ')}</Text>
          </Collapsible>}
        </Panel>
      </Section>

      <WeekDots dots={m.week.dots} target={m.week.target} strengthCount={m.week.strengthCount} />

      {returnChoice && <Section title="복귀 조정">
        <Banner tone="accent" title={returnChoice.title} message={returnChoice.message}>
          <Segmented label="복귀 조정" values={['적용', '안 함']} selectedIndex={applyReturn ? 0 : 1} onChange={(i) => setApplyReturn(i === 0)} />
        </Banner>
      </Section>}
      {shown.map((b) => (
        <BannerCard key={b.id} banner={b} dismiss={dismiss} openAccount={openAccount} />
      ))}
      {notices.length > 1 ? <Button title={bannersOpen ? '알림 접기' : `다른 알림 ${notices.length - 1}개`} variant="secondary" onPress={() => setBannersOpen(!bannersOpen)} /> : null}

      {m.diet ? (
        <Section>
          <ListRow title={m.diet.label} value={m.diet.value} divider={false} onPress={openDiet} />
        </Section>
      ) : null}

      <MuscleVolumeMap bars={m.volume.bars} sessionCount={m.volume.sessionCount} minSessionsToJudge={m.volume.minSessionsToJudge} />

      <Section title="주기">
        <View style={{ padding: t.space[4], gap: t.space[3] }}>
          {cycle.currentPhase === 0 && (
            <>
              <View style={{ gap: t.space[2] }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text variant="footnote" tone="secondary">
                    Phase 0 진행
                  </Text>
                  <Text strong numeric>
                    {cycle.phase0.streak}/{cycle.phase0.target}주
                  </Text>
                </View>
                <ProgressBar value={Math.min(cycle.phase0.streak, cycle.phase0.target) / cycle.phase0.target} tone={cycle.phase0.achieved ? 'success' : 'accent'} />
                <Text variant="footnote" tone="secondary">
                  주 {cycle.minSessionsPerWeek}회 이상 연속
                  {cycle.phase0.allowanceUsed > 0 && ` · 주 ${cycle.minSessionsPerWeek - 1}회 통과 ${cycle.phase0.allowanceUsed}회 사용`}
                  {cycle.phase0.achieved && ' · 조건 충족! 설정에서 Phase 1로 전환할 수 있어요'}
                </Text>
              </View>
              <Divider />
            </>
          )}
          <View style={{ gap: t.space[2] }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text variant="footnote" tone="secondary">
                디로드 카운터
              </Text>
              <Text strong numeric>
                {cycle.deload.performedWeeks}/{cycle.deload.target}주
              </Text>
            </View>
            <ProgressBar value={Math.min(cycle.deload.performedWeeks, cycle.deload.target) / cycle.deload.target} tone={cycle.deload.due ? 'warning' : 'accent'} />
            <Text variant="footnote" tone="secondary">
              주 {cycle.minSessionsPerWeek}회 이상인 주만 카운트 · 4주+ 공백이나 디로드 수행 시 리셋
            </Text>
          </View>
        </View>
      </Section>

      {m.scores.length > 0 && (
        <Section>
          <Collapsible title="제안 근거 (부족분 점수)">
            {m.scores.map((s) => (
              <ListRow key={s.dayId} title={s.penalized ? `${s.name} · 회복 감쇠` : s.name} description={s.detail} value={s.scoreText} />
            ))}
            <Text variant="footnote" tone="secondary" style={{ padding: t.space[4] }}>
              ★ = 이번 주 첫 노출 (주 2회 빈도 확보 우선)
            </Text>
          </Collapsible>
        </Section>
      )}
    </>
  )
}

export default function Index() {
  const router = useRouter()
  const t = useTheme()
  const { tables, failed } = useRecords()
  const { status: cloud } = useCloudStatus()
  const [applyReturn, setApplyReturn] = useState(true)
  const [pickedDayId, setPickedDayId] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)
  const [dismissed, setDismissed] = useState<Partial<Record<BannerId, true>>>({})
  const today = todayLocal()
  const signedIn = cloud.kind === 'active'
  const lastSyncAt = signedIn ? cloud.lastSyncAt : null
  const model = useMemo(() => (tables ? homeModel({
    tables, today, now: new Date(), applyReturn, dismissed, pickedDayId,
    cloudBackup: { available: cloudAvailable, signedIn, lastSyncAt },
  }) : null), [tables, today, applyReturn, dismissed, pickedDayId, signedIn, lastSyncAt])
  const routine = tables && pickActiveRoutine(tables.routines, settingValue<string | null>(tables.settings, 'activeRoutineId', null))
  const gymbox = routine?.program === 'gymbox-v3'
  const frequency = tables ? settingValue<GymboxFrequency>(tables.settings, 'gymboxFrequency', 4) : 4
  const days = routine ? [...routine.days, ...routine.fallbackDays] : []
  const selected = model && !model.empty ? days.find((d) => d.id === model.card.dayId) : undefined

  function begin(deload = false) {
    if (!model || model.empty) return
    const latest = currentRecords()
    if (!latest) return
    const open = pickOpenSession(latest.sessions)
    const launch = () => {
      try {
        if (startWorkout(currentRecords() ?? latest, model.card.dayId, deload, applyReturn)) {
          setPickedDayId(null)
          setPicking(false)
          router.push('/workout')
        }
      } catch {
        Alert.alert('운동을 시작하지 못했습니다.')
      }
    }
    if (open && model.card.resuming && !deload) {
      router.push('/workout')
      return
    }
    if (!open) {
      launch()
      return
    }
    Alert.alert('진행 중인 운동', '새 운동을 시작하기 전에 현재 운동을 정리하세요.', [
      { text: '이어서 하기', style: 'cancel', onPress: () => router.push('/workout') },
      { text: '마치고 시작', onPress: () => {
        try {
          changeSession(open.id, (s) => ({ ...s, endedAt: new Date().toISOString() }))
          stopRest(open.id)
          launch()
        } catch { Alert.alert('운동을 저장하지 못했습니다.') }
      } },
      { text: '버리고 시작', style: 'destructive', onPress: () => {
        Alert.alert('진행 중인 기록을 삭제할까요?', '이 운동에 입력한 세트가 삭제됩니다.', [
          { text: '취소', style: 'cancel' },
          { text: '삭제하고 시작', style: 'destructive', onPress: () => {
            try { removeSession(open.id); stopRest(open.id); launch() } catch { Alert.alert('운동을 삭제하지 못했습니다.') }
          } },
        ])
      } },
    ])
  }

  const adaptation = gymboxAdaptation(today)
  const setCount = gymbox && selected && tables
    ? [...gymboxPlan(selected, today, settingValue(tables.settings, 'gymboxHipThrust', false)).values()].reduce((sum, n) => sum + n, 0)
    : null

  return (
    <Screen title="오늘">
      <View>
        <SyncNotice />
        {failed ? <Banner tone="warning" title="기록을 열 수 없습니다." message="앱을 종료한 뒤 다시 열어 주세요." /> : model === null ? <ActivityIndicator /> : model.empty ? (
          <View style={{ alignItems: 'stretch', gap: t.space[4], paddingVertical: t.space[6] }}>
            <Text variant="title2" strong>운동 기록 시작하기</Text>
            <Text tone="secondary">운동과 식단 기록은 인터넷이 없어도 이 기기에 저장돼요.</Text>
            <Button title="새로 시작" onPress={() => {
              try { startFresh() } catch { Alert.alert('초기 설정을 저장하지 못했습니다.') }
            }} />
            {cloudAvailable && <Button title="로그인" variant="secondary" onPress={() => router.navigate('/settings')} />}
          </View>
        ) : (
          <View style={{ gap: t.space[6] }}>
            <Home m={model} openDiet={() => router.navigate({ pathname: '/diet', params: { date: today } })}
              openAccount={() => router.navigate('/settings')}
              openRoutines={() => router.push('/routines')} applyReturn={applyReturn} setApplyReturn={setApplyReturn} dismiss={(id) => setDismissed((d) => ({ ...d, [id]: true }))}
              actions={<>
                {gymbox && !model.card.resuming && <Text variant="footnote" tone="secondary">
                  {adaptation === 0 ? `정식 적응 시작 ${GYMBOX_START} · 미리 기록 가능` : adaptation === 1 ? '1주차 적응 · 종목당 1~2세트 · RIR 3~4' : adaptation === 2 ? '2주차 적응 · 정규 세트의 약 75%' : '정규 루틴'}{setCount === null ? '' : ` · 오늘 ${setCount}세트`}
                </Text>}
                <Button title={model.card.cta} icon="play" onPress={() => begin()} />
                <View style={{ flexDirection: 'row', gap: t.space[2] }}>
                  <View style={{ flex: 1 }}><Button title={picking ? '선택 닫기' : '운동 변경'} icon={picking ? 'close' : 'repeat'} variant="secondary" onPress={() => setPicking(!picking)} /></View>
                  <View style={{ flex: 1 }}><Button title="디로드" accessibilityLabel="디로드로 시작" icon="lighter" variant="secondary" onPress={() => begin(true)} disabled={model.card.resuming} /></View>
                </View>
                {picking && <>
                  {gymbox && routine ? <Text variant="footnote" tone="secondary">{gymboxSchedule(routine, frequency).map(({ day }) => day.name).join(' → ')}</Text> : null}
                  <ButtonRow items={[{ title: '자동 제안', onPress: () => setPickedDayId(null) }, ...days.map((day) => ({ title: day.name, onPress: () => setPickedDayId(day.id) }))]} />
                </>}
              </>} />
          </View>
        )}
      </View>
    </Screen>
  )
}
