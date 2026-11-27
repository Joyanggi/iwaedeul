import { Stack, useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useMemo, useState } from 'react'
import { View } from 'react-native'
import type { BackupTables } from '../core/backup'
import type { BannerId } from '../core/bannerQueue'
import { todayLocal } from '../core/dates'
import { db, dbReady } from '../db/client'
import { readAllTables } from '../db/readAll'
import { homeModel, type BannerView, type HomeModel } from '../home/homeModel'
import { MuscleVolumeBars } from '../home/MuscleVolumeBars'
import { WeekDots } from '../home/WeekDots'
import { Badge, Banner, Button, Collapsible, Divider, ListRow, ProgressBar, Screen, Section, Segmented, Text, useTheme } from '../ui'

// 문구 E·F
const TITLE = '이왜들'
const EMPTY_HINT = '웹 앱의 기록을 가져오면 홈이 채워집니다.'

function BannerCard({ banner, applyReturn, setApplyReturn, dismiss }: { banner: BannerView; applyReturn: boolean; setApplyReturn: (v: boolean) => void; dismiss: (id: BannerId) => void }) {
  return (
    <Banner tone={banner.tone} title={banner.title} message={banner.message}>
      {banner.actions.includes('returnChoice') ? <Segmented values={['적용', '안 함']} selectedIndex={applyReturn ? 0 : 1} onChange={(i) => setApplyReturn(i === 0)} /> : null}
      {banner.actions.includes('dismiss') ? <Button title="나중에" variant="plain" onPress={() => dismiss(banner.id)} /> : null}
    </Banner>
  )
}

function Home({ m, applyReturn, setApplyReturn, dismiss }: { m: HomeModel; applyReturn: boolean; setApplyReturn: (v: boolean) => void; dismiss: (id: BannerId) => void }) {
  const t = useTheme()
  const [bannersOpen, setBannersOpen] = useState(false)
  const { header, card, banners, cycle } = m
  const shown = bannersOpen ? banners : banners.slice(0, 1)
  return (
    <>
      <View style={{ gap: t.space[2] }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
          <Badge label={header.routineName} tone="info" />
          <Badge label={header.phaseLabel} />
          <Badge label={header.doneLabel} />
        </View>
        {header.importedLabel ? (
          <Text variant="footnote" tone="secondary">
            {header.importedLabel}
          </Text>
        ) : null}
      </View>

      <Section title="다음 운동">
        <View style={{ padding: t.space[4], gap: t.space[1] }}>
          <Text variant="title2" strong>
            {card.dayName}
          </Text>
          <Text tone="secondary">{card.subtitle}</Text>
          <Text strong tone="accent">
            {card.reason}
          </Text>
          {card.gapNotice ? <Text tone="secondary">{card.gapNotice}</Text> : null}
          {card.staleLine ? <Text tone="secondary">{card.staleLine}</Text> : null}
          <Text variant="footnote" tone="secondary">
            {card.exerciseLine}
          </Text>
          <Text variant="footnote" tone="secondary" style={{ paddingTop: t.space[2] }}>
            {card.note}
          </Text>
        </View>
      </Section>

      {shown.map((b) => (
        <BannerCard key={b.id} banner={b} applyReturn={applyReturn} setApplyReturn={setApplyReturn} dismiss={dismiss} />
      ))}
      {banners.length > 1 ? <Button title={bannersOpen ? '알림 접기 ▴' : `다른 알림 ${banners.length - 1}개 ▾`} variant="secondary" onPress={() => setBannersOpen(!bannersOpen)} /> : null}

      {m.diet ? (
        <Section>
          <ListRow title={m.diet.label} value={m.diet.value} divider={false} />
        </Section>
      ) : null}

      <WeekDots dots={m.week.dots} target={m.week.target} strengthCount={m.week.strengthCount} />
      <MuscleVolumeBars bars={m.volume.bars} sessionCount={m.volume.sessionCount} minSessionsToJudge={m.volume.minSessionsToJudge} />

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
  const [tables, setTables] = useState<BackupTables | null>(null)
  const [applyReturn, setApplyReturn] = useState(true)
  const [dismissed, setDismissed] = useState<Partial<Record<BannerId, true>>>({})

  // 화면에 올 때마다 다시 읽는다 — 가져오기 화면에서 돌아오면 홈이 채워진다
  useFocusEffect(
    useCallback(() => {
      let live = true
      dbReady.then(() => {
        if (live) setTables(readAllTables(db))
      })
      return () => {
        live = false
      }
    }, []),
  )

  const model = useMemo(() => (tables ? homeModel({ tables, today: todayLocal(), now: new Date(), applyReturn, dismissed }) : null), [tables, applyReturn, dismissed])

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerShown: true,
          headerLargeTitle: true,
          title: TITLE,
          headerRight: () => <Button title="가져오기" variant="plain" onPress={() => router.push('/import')} />,
        }}
      />
      {model === null ? null : model.empty ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: t.space[4], paddingTop: t.space[12] }}>
          <Text variant="title2" strong>
            {TITLE}
          </Text>
          <Text tone="secondary">{EMPTY_HINT}</Text>
          <Button title="Gist에서 가져오기" onPress={() => router.push('/import')} />
        </View>
      ) : (
        <Home m={model} applyReturn={applyReturn} setApplyReturn={setApplyReturn} dismiss={(id) => setDismissed((d) => ({ ...d, [id]: true }))} />
      )}
    </Screen>
  )
}
