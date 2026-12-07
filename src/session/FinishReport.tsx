import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { AccessibilityInfo, Alert, Animated, Share, View } from 'react-native'
import { captureRef } from 'react-native-view-shot'
import { completedCardio } from '../core/cardio'
import { calendarDayLabel } from '../core/dates'
import { doneSets, totalDoneSets, totalVolume } from '../core/derive'
import { detectPrs, PR_LABEL, topPrPerRecord, type PrHit } from '../core/pr'
import { exerciseLabel } from '../core/readModel'
import { parseRecordKey, type Exercise, type Session } from '../core/types'
import { formatWeight, isInverseKey } from '../core/weightScale'
import { celebrate } from '../platform/workoutDevice'
import { Button, Icon, Mascot, Text, useTheme } from '../ui'

function durationText(session: Session) {
  if (!session.endedAt) return '-'
  const minutes = Math.max(1, Math.round((Date.parse(session.endedAt) - Date.parse(session.startedAt)) / 60000))
  return minutes < 60 ? `${minutes}분` : `${Math.floor(minutes / 60)}시간 ${minutes % 60}분`
}

function prValue(hit: PrHit) {
  if (hit.kind === 'reps') return `${hit.atWeight !== undefined ? `${formatWeight(hit.atWeight)}kg × ` : ''}${hit.value}회`
  const gain = hit.previous === null ? '' : ` (+${formatWeight(Math.round((hit.value - hit.previous) * 10) / 10)})`
  return `${formatWeight(hit.value)}kg${gain}`
}

/** 운동을 막 마쳤을 때의 간결한 보고. 고치기는 기록 탭에서만 한다 */
export function FinishReport({ session, sessions, catalog, title, healthSaved, onDone }: {
  session: Session
  sessions: Session[]
  catalog: Map<string, Exercise>
  title: string
  healthSaved: boolean | null
  onDone: () => void
}) {
  const t = useTheme()
  const card = useRef<ComponentRef<typeof View>>(null)
  const [sharing, setSharing] = useState(false)
  const [pop] = useState(() => new Animated.Value(0))
  const name = (key: string) => exerciseLabel(catalog, parseRecordKey(key).exerciseId)
  const prs = topPrPerRecord(detectPrs(sessions, session, (key) => isInverseKey(catalog, key)))
  const worked = session.entries.filter((entry) => doneSets(entry).length > 0 || entry.cardio?.done)
  // 기록 탭의 운동 화면과 같은 셈(워밍업 포함 세트 · 0.1kg 반올림)
  const sets = totalDoneSets(session)
  const volume = Math.round(totalVolume(session, (key) => isInverseKey(catalog, key)) * 10) / 10
  const cardio = completedCardio(session).reduce((total, row) => total + row.minutes, 0)

  // 화면이 열릴 때 한 번: 새 기록이면 성공 진동, 카드는 톡 튀어나온다(동작 줄이기면 바로 보인다)
  const hasPr = prs.length > 0
  useEffect(() => {
    if (hasPr) celebrate()
    AccessibilityInfo.isReduceMotionEnabled().then(
      (reduced) => reduced ? pop.setValue(1) : Animated.spring(pop, { toValue: 1, useNativeDriver: true, friction: 6, tension: 80 }).start(),
      () => pop.setValue(1))
  }, [hasPr, pop])

  async function share() {
    setSharing(true)
    try {
      const url = await captureRef(card, { format: 'png', quality: 1, result: 'tmpfile' })
      // shortcut: Share의 url은 iOS 전용이라 안드로이드에서는 이미지가 붙지 않는다, 안드로이드 출시 때 파일 공유로 바꾼다
      await Share.share({ url })
    } catch {
      Alert.alert('이미지를 만들지 못했어요', '잠시 뒤 다시 시도해 주세요.')
    } finally { setSharing(false) }
  }

  const onAccent = { color: t.colors.onAccent }
  const stats = [
    ['운동 시간', durationText(session)],
    ['완료 세트', `${sets}세트`],
    ['운동량', `${volume.toLocaleString()}kg`],
    cardio > 0 ? ['유산소', `${cardio}분`] : ['종목', `${worked.length}개`],
  ]
  return <View style={{ gap: t.space[4] }}>
    <View style={{ alignItems: 'center', gap: t.space[1], paddingTop: t.space[2] }}>
      <Mascot size={t.space[12] * 2} pose={prs.length > 0 ? 'best' : 'base'} />
      <Text variant="title2" strong accessibilityRole="header">{prs.length > 0 ? `새 기록 ${prs.length}개를 세웠어요!` : '오늘 운동 완료!'}</Text>
      <Text tone="secondary" variant="footnote">{prs.length > 0 ? '꾸준함이 숫자로 보이기 시작했어요' : '기록했어요. 다음에도 이어 가요'}</Text>
    </View>
    {/* 이 카드가 그대로 공유 이미지가 된다 */}
    <Animated.View style={{ transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }], opacity: pop }}>
      <View ref={card} collapsable={false} style={{ padding: t.space[5], gap: t.space[4], borderRadius: t.radius.container, backgroundColor: t.colors.accent }}>
        <View style={{ gap: t.space[1] }}>
          <Text variant="footnote" strong style={onAccent}>{calendarDayLabel(session.date)}</Text>
          <Text variant="title1" strong style={onAccent} numberOfLines={2}>{title}</Text>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: t.space[3] }}>
          {stats.map(([label, value]) => <View key={label} style={{ width: '50%', gap: t.space[1] }}>
            <Text variant="caption1" style={[onAccent, { opacity: 0.8 }]}>{label}</Text>
            <Text variant="title2" strong numeric style={onAccent}>{value}</Text>
          </View>)}
        </View>
        {prs.length > 0 && <View style={{ gap: t.space[2] }}>
          <View style={{ height: 1, backgroundColor: t.colors.onAccent, opacity: 0.25, marginBottom: t.space[1] }} />
          {prs.map((hit) => <View key={hit.recordKey} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
            <Icon name="trophy" color={t.colors.onAccent} size={t.type.footnote} />
            <Text variant="footnote" strong style={[onAccent, { flex: 1, minWidth: 0 }]} numberOfLines={1}>{name(hit.recordKey)}</Text>
            <Text variant="footnote" numeric style={onAccent}>{PR_LABEL[hit.kind]} {prValue(hit)}</Text>
          </View>)}
        </View>}
        <Text variant="caption2" strong style={[onAccent, { opacity: 0.7, textAlign: 'right' }]}>이왜들</Text>
      </View>
    </Animated.View>
    {healthSaved && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: t.space[1] }}>
      <Icon name="health" color={t.colors.textSecondary} size={t.type.footnote} />
      <Text variant="footnote" tone="secondary">Apple 건강에 저장했어요</Text>
    </View>}
    <Button title="이미지로 공유" icon="share" variant="secondary" disabled={sharing} onPress={() => { void share() }} />
    <Button title="완료" onPress={onDone} />
    <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>기록을 고치려면 기록 탭에서 이 운동을 열어 주세요.</Text>
  </View>
}
