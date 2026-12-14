import { useEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from 'react'
import { AccessibilityInfo, Alert, Animated, Easing, Share, StyleSheet, useWindowDimensions, View } from 'react-native'
import { captureRef } from 'react-native-view-shot'
import { completedCardio } from '../core/cardio'
import { isMilestone, monthOrdinal, previousSameDay, reachedWeekGoal, volumeAnalogy, weekStreak, workoutOrdinal } from '../core/consistency'
import { calendarDayLabel } from '../core/dates'
import { completedCount, LEVEL_ART_KEY, readLevelArt } from '../core/level'
import { doneSets, totalDoneSets, totalVolume } from '../core/derive'
import { detectPrs, PR_LABEL, topPrPerRecord, type PrHit } from '../core/pr'
import { exerciseLabel, settingValue } from '../core/readModel'
import { parseRecordKey, type Exercise, type Session, type SessionEntry } from '../core/types'
import { formatWeight, isInverseKey } from '../core/weightScale'
import { celebrate } from '../platform/workoutDevice'
import { LevelArt, LevelDots } from '../records/LevelArt'
import { finishLevel } from '../records/levelText'
import { Medal } from '../records/Medal'
import { finishCaption, finishCheer, finishFigure, finishMedals, medalLabel } from '../records/medalText'
import { useRecords } from '../state/store'
import { Badge, Button, Confetti, CountUp, Flame, Icon, Mascot, Text, useTheme } from '../ui'
import { SCENE } from '../ui/celebrate'
import { EASE_OUT } from '../ui/motion'

function durationText(session: Session) {
  if (!session.endedAt) return '-'
  const minutes = Math.max(1, Math.round((Date.parse(session.endedAt) - Date.parse(session.startedAt)) / 60000))
  return minutes < 60 ? `${minutes}분` : `${Math.floor(minutes / 60)}시간 ${minutes % 60}분`
}

/** 종목의 대표 세트: 한 세트 볼륨(무게×반복)이 가장 큰 세트, 맨몸이면 가장 많이 한 세트 (Planfit 요약 줄) */
function topSetText(entry: SessionEntry, inverse: boolean) {
  if (entry.cardio) return entry.cardio.done ? `${entry.cardio.minutes}분` : null
  const sets = doneSets(entry)
  if (!sets.length) return null
  // 보조(어시스티드) 종목은 보조가 적을수록 잘한 세트라 가장 적은 보조 중 가장 많이 한 세트를 고른다
  const better = (set: typeof sets[number], best: typeof sets[number]) => inverse
    ? set.weight < best.weight || (set.weight === best.weight && set.reps > best.reps)
    : set.weight * set.reps > best.weight * best.reps || (set.weight === best.weight && set.reps > best.reps)
  const top = sets.reduce((best, set) => better(set, best) ? set : best)
  const load = top.weight > 0 ? `${inverse ? '보조 ' : ''}${formatWeight(top.weight)}kg × ` : ''
  return `${load}${top.reps}회 · ${sets.length}세트`
}

/** 새 기록 값 — 완료 보고와 운동 중 배지가 같은 말을 쓴다. 무게 기록은 전 → 후 + 차이(PLAN v2.9 DS4, 지난 기록이 없으면 값만) */
export function prValue(hit: PrHit) {
  if (hit.kind === 'reps') return `${hit.atWeight !== undefined ? `${formatWeight(hit.atWeight)}kg × ` : ''}${hit.value}회`
  if (hit.previous === null) return `${formatWeight(hit.value)}kg`
  return `${formatWeight(hit.previous)} → ${formatWeight(hit.value)}kg +${formatWeight(Math.round((hit.value - hit.previous) * 10) / 10)}`
}

type ShareCardProps = {
  cardRef: RefObject<ComponentRef<typeof View> | null>
  date: string
  badges: string
  title: string
  hero: { amount: number; unit: string; label: string }
  compare: string | null
  analogy: string | null
  stats: [string, string][]
  rows: { key: string; text: string }[]
  name: (key: string) => string
  prOf: Map<string, PrHit>
}

/**
 * 공유 이미지 카드(파란 면): 날짜·Day 이름·주인공 숫자·지표 셋·종목별 줄·"이왜들" 서명 — 화면 카드에는 없는 것도 여기에는 남는다(#145).
 * 막 마친 운동에서는 화면 밖에 그려 두고 찍고, 기록 탭 '기록 공유' 시트에서는 그대로 보인다. 숫자는 늘 최종 값이다(공유 이미지에 중간 숫자가 찍히지 않게)
 */
function ShareCard({ cardRef, date, badges, title, hero, compare, analogy, stats, rows, name, prOf }: ShareCardProps) {
  const t = useTheme()
  const onAccent = { color: t.colors.onAccent }
  const faint = [onAccent, { opacity: 0.8 }]
  const shownRows = rows.slice(0, 6)
  return <View ref={cardRef} collapsable={false} style={{ padding: t.space[5], gap: t.space[4], borderRadius: t.radius.container, backgroundColor: t.colors.accent.fill }}>
    <View style={{ gap: t.space[1] }}>
      <Text variant="footnote" strong style={faint}>{date}{badges ? ` · ${badges}` : ''}</Text>
      <Text variant="title2" strong style={onAccent} numberOfLines={2}>{title}</Text>
    </View>
    <View style={{ gap: t.space[1] }}>
      <Text variant="caption1" style={faint}>{hero.label}</Text>
      <Text accessibilityLabel={`${hero.amount.toLocaleString()}${hero.unit}`} numeric style={[onAccent, { fontSize: t.type.largeTitle * 1.35, fontWeight: t.weight.bold, letterSpacing: -1 }]}>
        {hero.amount.toLocaleString()}<Text variant="title3" strong style={onAccent}> {hero.unit}</Text>
      </Text>
      {compare && <Text variant="footnote" strong numeric style={onAccent}>{compare}</Text>}
      {analogy && <Text variant="footnote" style={faint}>이 운동으로 {analogy}</Text>}
    </View>
    <View style={{ flexDirection: 'row' }}>
      {stats.map(([label, value]) => <View key={label} style={{ flex: 1, gap: t.space[1] }}>
        <Text variant="caption1" style={faint}>{label}</Text>
        <Text variant="title3" strong numeric style={onAccent}>{value}</Text>
      </View>)}
    </View>
    {shownRows.length > 0 && <View style={{ gap: t.space[2] }}>
      <View style={{ height: 1, backgroundColor: t.colors.onAccent, opacity: 0.25 }} />
      {shownRows.map((row) => {
        const hit = prOf.get(row.key)
        return <View key={row.key} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
          {hit && <Icon name="trophy" color={t.colors.onAccent} size={t.type.footnote} />}
          <Text variant="footnote" strong style={[onAccent, { flex: 1, minWidth: 0 }]} numberOfLines={1}>{name(row.key)}</Text>
          <Text variant="footnote" numeric style={hit ? [onAccent, { fontWeight: t.weight.semibold }] : faint}>{hit ? `${PR_LABEL[hit.kind]} ${prValue(hit)}` : row.text}</Text>
        </View>
      })}
      {rows.length > shownRows.length && <Text variant="caption1" style={faint}>외 {rows.length - shownRows.length}가지 운동</Text>}
    </View>}
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: t.space[1] }}>
      {/* 서명은 앱 이름 글자만 — 24pt 마스코트는 파란 카드 위에서 묻히고(⑫ 번쩍이 몸 = 강조 파랑) 4.1 '44pt 미만에 두지 않는다' */}
      <Text variant="caption1" strong style={faint}>이왜들</Text>
    </View>
  </View>
}

/** 운동을 막 마쳤을 때의 간결한 보고. 고치기는 기록 탭에서만 한다 */
/** 막 마친 운동의 보고(onDone 있음), 또는 기록 탭에서 지난 운동을 공유할 때의 카드만(onDone 없음) */
export function FinishReport({ session, sessions, catalog, title, healthSaved = null, next, weekGoal = 0, onDone }: {
  session: Session
  sessions: Session[]
  catalog: Map<string, Exercise>
  title: string
  healthSaved?: boolean | null
  next?: { name: string; detail: string }
  /** 홈의 '이번 주 N회' 목표 — 막 채웠으면 축하한다 */
  weekGoal?: number
  onDone?: () => void
}) {
  const t = useTheme()
  const window = useWindowDimensions()
  const { tables } = useRecords()
  const card = useRef<ComponentRef<typeof View>>(null)
  const [sharing, setSharing] = useState(false)
  const name = (key: string) => exerciseLabel(catalog, parseRecordKey(key).exerciseId)
  const prs = topPrPerRecord(detectPrs(sessions, session, (key) => isInverseKey(catalog, key)))
  const worked = session.entries.filter((entry) => doneSets(entry).length > 0 || entry.cardio?.done)
  // 기록 탭의 운동 화면과 같은 셈(워밍업 포함 세트 · 0.1kg 반올림)
  const sets = totalDoneSets(session)
  const volume = Math.round(totalVolume(session, (key) => isInverseKey(catalog, key)) * 10) / 10
  const cardio = completedCardio(session).reduce((total, row) => total + row.minutes, 0)
  const streak = weekStreak(sessions, session.date)
  const ordinal = monthOrdinal(sessions, session)
  const analogy = volumeAnalogy(volume)
  const total = workoutOrdinal(sessions, session)
  const milestone = isMilestone(total)
  const weekDone = reachedWeekGoal(sessions, session, weekGoal)
  // 같은 루틴·Day의 지난번과 운동량 비교(짐워크·Fleek의 '지난번 대비')
  const previous = previousSameDay(sessions, session)
  const previousVolume = previous ? Math.round(totalVolume(previous, (key) => isInverseKey(catalog, key)) * 10) / 10 : 0
  const gain = Math.round((volume - previousVolume) * 10) / 10
  const compare = volume > 0 && previousVolume > 0
    ? gain > 0 ? `지난번보다 +${gain.toLocaleString()}kg` : `지난번 ${previousVolume.toLocaleString()}kg`
    : null
  const prOf = new Map(prs.map((hit) => [hit.recordKey, hit]))
  const rows = worked.flatMap((entry) => { const text = topSetText(entry, isInverseKey(catalog, entry.recordKey)); return text ? [{ key: entry.recordKey, text }] : [] })
  // 새 기록 종목이 잘리지 않게 앞으로 둔다
  rows.sort((a, b) => Number(prOf.has(b.key)) - Number(prOf.has(a.key)))

  const hasPr = prs.length > 0
  const finish = onDone !== undefined
  // 막 마친 운동에서만 새 메달을 센다(newlyEarned는 achievements를 두 번 부른다 — 렌더마다 돌리지 않는다). 운동 횟수 메달은 누적 이정표 하나로 판단한다
  const medals = useMemo(() => finishMedals(sessions, session, catalog, finish), [finish, sessions, session, catalog])
  // 색종이·성공 진동은 특별한 순간만(9.1) — 연속 주만으로는 나지 않는다
  // 내 레벨(DS10): 막 마친 운동에서만 — 분석 › 메달 카드와 같은 셈(마친 운동 전부, 시작 시각을 쓰지 않는다). 이 운동을 뺀 수와 비교한다. 다시 보기(onDone 없음)에는 없다
  const levelArt = readLevelArt(settingValue(tables?.settings ?? [], LEVEL_ART_KEY, null))
  const level = finish && total !== null ? finishLevel(completedCount(sessions), levelArt) : null
  const levelUp = level?.up ?? false
  const cheer = finishCheer({ hasPr, milestone, weekDone, medals, levelUp })
  useEffect(() => {
    if (cheer && finish) celebrate()
  }, [cheer, finish])

  // 축하 연출(PLAN v2.9 9.1): 막 마친 운동 + 설정 '축하 연출' 켬 + 동작 줄이기 끔일 때만 움직인다. 기록 탭에서 다시 열면(onDone 없음) 마지막 장면만
  const animate = finish && settingValue(tables?.settings ?? [], 'celebrations', true)
  // null = 동작 줄이기 값이 아직 안 옴 — 그동안 연출 층(색종이·숫자 세기)을 그리지 않는다(9.3, useReduceMotion의 첫 값 true를 피한다)
  const [moving, setPlay] = useState<boolean | null>(animate ? null : false)
  // 마운트 뒤 설정이 꺼져도 투명한 채로 남지 않게 마지막 장면으로(아래 effect가 시계를 1로)
  const play = animate ? moving : false
  // 연출 시계 하나(0→1, motion.celebrate). 1이 마지막 장면이다
  const [scene] = useState(() => new Animated.Value(animate ? 0 : 1))
  const [fade] = useState(() => new Animated.Value(1))
  const skipped = useRef(false)
  const { celebrate: celebrateMotion, quick } = t.motion
  useEffect(() => {
    if (!animate) { scene.setValue(1); return }
    let active = true
    void AccessibilityInfo.isReduceMotionEnabled().catch(() => true).then((reduced) => {
      if (!active) return
      const run = !reduced && !skipped.current
      setPlay(run)
      if (run) { Animated.timing(scene, { toValue: 1, duration: celebrateMotion.maxDuration, easing: Easing.linear, useNativeDriver: true }).start(); return }
      scene.setValue(1)
      // 동작 줄이기: 0ms에 마지막 장면, 200ms 페이드(9.1)
      if (reduced && !skipped.current) { fade.setValue(0); Animated.timing(fade, { toValue: 1, duration: quick.duration, useNativeDriver: true }).start() }
    })
    return () => { active = false }
  }, [animate, scene, fade, celebrateMotion, quick])
  // 화면 어디를 눌러도 바로 마지막 장면(9.1) — 누른 것(완료·공유)은 그대로 눌린다.
  // play도 끈다: 멈춘 네이티브 애니메이션이 중간 값을 늦게 돌려줘도 숫자는 최종 값이다(공유 이미지에 중간 숫자가 찍히지 않게)
  // 시계는 멈춘 네이티브 값이 JS로 돌아온 뒤에 1로 맞춘다 — 바로 setValue하면 늦게 온 중간 값이 JS에 남아 다음 렌더에 반쯤 투명한 장면이 그려질 수 있다
  const skip = () => { skipped.current = true; setPlay(false); scene.stopAnimation(() => scene.setValue(1)); fade.stopAnimation(() => fade.setValue(1)) }
  const along = (range: readonly number[], outputRange: number[]) => scene.interpolate({ inputRange: [...range], outputRange, extrapolate: 'clamp', easing: EASE_OUT })
  const rise = { opacity: along(SCENE.title, [0, 1]), transform: [{ translateY: along(SCENE.title, [t.space[4], 0]) }] }
  const cardIn = { opacity: along(SCENE.card, [0, 1]), transform: [{ scale: along(SCENE.card, [0.92, 1]) }] }
  // ① 0ms 마스코트가 작게 나타나 스프링처럼 커진다(400ms)
  // 새 메달도 같은 시계로 튄다 — 설정 끔·동작 줄이기·다시 보기면 처음부터 제자리(PopIn은 설정을 모른다)
  const at = (range: readonly number[], outputRange: number[]) => scene.interpolate({ inputRange: [...range], outputRange, extrapolate: 'clamp' })
  const medalPop = { transform: [{ scale: at(SCENE.medal, [0.8, 1.08, 1]) }] }
  // ① 맨 위 그림(사람 결정 Q1 A·B): 마스코트가 작게 → 스프링으로 등장. 불꽃 날이면 사라지고 같은 자리에 불꽃 + 연속 주 숫자 배지가 남는다.
  // 마지막 장면(시계 1)이 곧 동작 줄이기·설정 끔의 화면이다
  const flame = finishFigure({ streak, levelUp }) === 'flame'
  const mascotIn = { opacity: along(SCENE.mascot.slice(0, 2), [0, 1]), transform: [{ scale: at(SCENE.mascot, [0.5, 1.08, 0.97, 1]) }] }
  const mascotInOut = { opacity: at([...SCENE.mascot.slice(0, 2), ...SCENE.mascotOut], [0, 1, 1, 0]), transform: [{ scale: at([...SCENE.mascot, ...SCENE.mascotOut], [0.5, 1.08, 0.97, 1, 1, 0.8]) }] }
  const flameIn = { opacity: along(SCENE.flame.slice(0, 2), [0, 1]), transform: [{ scale: at(SCENE.flame, [0.4, 1.12, 1]) }] }
  const flicker = { transform: [{ scaleY: at(SCENE.flicker, [1, 1.07, 0.97, 1.05, 0.98, 1.03, 1]) }, { scaleX: at(SCENE.flicker, [1, 0.97, 1.02, 0.98, 1.01, 0.99, 1]) }] }
  const badgeIn = { transform: [{ scale: at(SCENE.streakBadge, [0, 1.15, 1]) }] }
  const figure = t.size.finishFigure.box

  async function share() {
    setSharing(true)
    try {
      const url = await captureRef(card, { format: 'png', quality: 1, result: 'tmpfile', fileName: `iwaedeul-${session.date}` })
      // shortcut: Share의 url은 iOS 전용이라 안드로이드에서는 이미지가 붙지 않는다, 안드로이드 출시 때 파일 공유로 바꾼다
      await Share.share({ url })
    } catch {
      Alert.alert('이미지를 만들지 못했어요', '잠시 뒤 다시 시도해 주세요.')
    } finally { setSharing(false) }
  }

  // 주인공 숫자 하나(들어 올린 무게, 유산소만 했으면 시간) + 작은 지표 셋 — Planfit 공유 카드의 위계
  // 숫자 이름은 무엇의 숫자인지 적는다 — 기록 탭에서 다시 열어도 맞게 '오늘'이 아니라 '이 운동'(DS5)
  const hero = volume > 0 ? { amount: volume, unit: 'kg', label: '이 운동에서 들어 올린 무게' }
    : cardio > 0 ? { amount: cardio, unit: '분', label: '유산소' }
    : { amount: sets, unit: '세트', label: '끝낸 세트' }
  const stats: [string, string][] = [
    ['시간', durationText(session)],
    ...(hero.unit === '세트' ? [] : [['세트', `${sets}`] as [string, string]]),
    volume > 0 && cardio > 0 ? ['유산소', `${cardio}분`] : ['운동', `${worked.length}가지`],
  ]
  // 축하 우선순위: 새 기록 > 누적 이정표 > 이번 주 목표 > 연속 주. null이면 평범한 날(아래 plainOrdinal)
  const headline = hasPr ? `새 기록 ${prs.length}개를 세웠어요!`
    : milestone ? (total === 1 ? '첫 운동을 완료했어요!' : `${total}번째 운동을 완료했어요!`)
    : weekDone ? `이번 주 목표 ${weekGoal}회 달성!`
    : streak >= 2 ? `${streak}주째 이어 가고 있어요!` : null
  // 평범한 날 제목은 누적 횟수 — "12번째 운동을 마쳤어요"(숫자만 강조색, DS5). 그날은 칩 '누적 n번째'를 뺀다
  const plainOrdinal = headline === null ? total : null
  const subline = hasPr ? '꾸준함이 숫자로 보이기 시작했어요'
    : milestone ? '여기까지 온 것만으로 대단해요'
    : weekDone ? '계획한 만큼 해냈어요. 남은 날은 편하게 쉬어도 돼요'
    : streak >= 2 ? '이번 주도 해냈어요. 다음 주에도 만나요' : '기록했어요. 다음에도 이어 가요'
  const chips = [
    // 제목이 이미 말한 것은 칩으로 되풀이하지 않는다
    total !== null && total > 1 && !milestone && plainOrdinal === null && `누적 ${total}번째`,
    weekDone && (hasPr || milestone) && '이번 주 목표 달성',
  ].filter((chip): chip is string => typeof chip === 'string')
  const badges = [ordinal && (ordinal === 1 ? '이번 달 첫 운동' : `이번 달 ${ordinal}번째 운동`), streak >= 2 && `${streak}주 연속`].filter(Boolean).join(' · ')
  return <Animated.View style={{ gap: t.space[4], opacity: fade }} onTouchStart={finish ? skip : undefined}>
    {finish && <View style={{ alignItems: 'center', gap: t.space[1], paddingTop: t.space[2] }}>
      <View accessible={flame} accessibilityLabel={flame ? `${streak}주 연속` : undefined} style={{ width: figure, height: figure }}>
        {/* 마스코트는 불꽃(124)과 같은 크기로 같은 자리 가운데에 — 불꽃 날에는 사라지고 불꽃 원(170)이 남는다(#145 지휘자 결정) */}
        <Animated.View style={[{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }, flame ? mascotInOut : mascotIn]}>
          <Mascot size={t.size.finishFigure.flame} pose={levelUp ? 'level' : cheer || streak >= 2 ? 'best' : 'base'} />
        </Animated.View>
        {flame && <Animated.View style={[{ position: 'absolute', width: figure, height: figure, borderRadius: t.radius.pill, backgroundColor: t.colors.streak.soft, alignItems: 'center', justifyContent: 'center' }, flameIn]}>
          {/* 안쪽 주황 빛(시안 radial-gradient, 원 안쪽 18) */}
          <View style={{ position: 'absolute', inset: t.size.finishFigure.glowInset, borderRadius: t.radius.pill, backgroundImage: t.colors.streakGlow }} />
          <Animated.View style={[{ transformOrigin: 'bottom' }, flicker]}>
            <Flame size={t.size.finishFigure.flame} />
          </Animated.View>
          {/* 시안 배지 52: 주황 동그라미 + 숫자, 테두리·숫자는 바탕색(다크에서도 큰 굵은 숫자 3 이상 — palette.test) */}
          <Animated.View style={[{ position: 'absolute', right: t.size.finishFigure.badgeRight, bottom: t.size.finishFigure.badgeBottom, minWidth: t.size.finishFigure.badge,
            height: t.size.finishFigure.badge, paddingHorizontal: t.space[2],
            borderRadius: t.radius.pill, borderWidth: t.space[1], borderColor: t.colors.bgBody, backgroundColor: t.colors.streak.fill, alignItems: 'center', justifyContent: 'center' }, badgeIn]}>
            <Text variant="title1" rounded numeric style={{ color: t.colors.bgBody, fontWeight: t.weight.heavy }}>{streak}</Text>
          </Animated.View>
        </Animated.View>}
      </View>
      {/* ③ 250ms 제목이 위로 떠오른다 */}
      <Animated.View style={[{ alignItems: 'center', gap: t.space[1] }, rise]}>
        <Text variant="title2" strong accessibilityRole="header" style={{ textAlign: 'center', fontSize: t.size.finishTitle }}>
          {headline ?? (plainOrdinal === null ? '오늘 운동 완료!' : <><Text variant="title2" strong tone="accent" style={{ fontSize: t.size.finishTitle }}>{plainOrdinal}</Text>번째 운동을 마쳤어요</>)}
        </Text>
        <Text tone="secondary" variant="footnote" style={{ textAlign: 'center' }}>{subline}</Text>
        {medals.length > 0 && <View style={{ alignItems: 'center', gap: t.space[2], paddingTop: t.space[2] }}>
          <Text variant="footnote" strong tone="secondary">새 메달</Text>
          <Animated.View style={[{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space[3] }, medalPop]}>
            {medals.slice(0, 3).map((m) => <View key={`${m.kind}${m.muscle ?? ''}${m.tier}`} accessible accessibilityLabel={medalLabel({ ...m, value: m.tier }, m.tier, session.date)}
              style={{ width: t.space[12] * 2, alignItems: 'center', gap: t.space[1] }}>
              <Medal kind={m.kind} muscle={m.muscle} tier={m.tier} earned size={t.space[12] * 1.5} />
              {/* 접근성 이름은 늘 남고, 헤드라인과 겹치는 아래 글자만 빠진다 */}
              {finishCaption(m, hasPr) !== null && <Text variant="footnote" numeric style={{ textAlign: 'center' }}>{finishCaption(m, hasPr)}</Text>}
            </View>)}
          </Animated.View>
          {medals.length > 3 && <Text variant="footnote" tone="secondary">외 {medals.length - 3}개</Text>}
        </View>}
        {chips.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: t.space[2], paddingTop: t.space[2] }}>
          {chips.map((chip) => <Badge key={chip} label={chip} tone="accent" />)}
        </View>}
      </Animated.View>
    </View>}
    {/* ④ 450ms 숫자 카드와 아래 묶음. 화면 카드(흰 카드)와 공유 이미지 카드(파란 카드, ShareCard)는 따로다(#145 사람 결정) */}
    <Animated.View style={[{ gap: t.space[4] }, cardIn]}>
      {finish ? <View style={{ padding: t.space[5], gap: t.space[4], borderRadius: t.radius.card, backgroundColor: t.colors.bgCard,
        borderWidth: t.scheme === 'dark' ? StyleSheet.hairlineWidth : 0, borderColor: t.colors.cardEdge }}>
        <View style={{ gap: t.space[0.5] }}>
          <Text variant="footnote" strong tone="secondary">{hero.label}</Text>
          <CountUp value={hero.amount} format={(n) => n.toLocaleString()} progress={scene} range={SCENE.count} play={play}
            accessibilityLabel={`${hero.amount.toLocaleString()}${hero.unit}`}
            numeric rounded style={{ fontSize: t.type.display, fontWeight: t.weight.heavy, letterSpacing: -1 }}>
            <Text variant="title3" strong rounded> {hero.unit}</Text>
          </CountUp>
          {/* 숫자 비교와 비유는 한 줄(시안), 문구는 DS5 그대로 */}
          {(analogy || compare) && <Text variant="footnote" tone="secondary" numeric>{[analogy && `이 운동으로 ${analogy}`, compare].filter(Boolean).join(' · ')}</Text>}
        </View>
        <View style={{ flexDirection: 'row', gap: t.space[2] }}>
          {stats.map(([label, value]) => <View key={label} style={{ flex: 1, gap: t.space[0.5], paddingVertical: t.space[2], paddingHorizontal: t.space[3],
            borderRadius: t.radius.tile, backgroundColor: t.colors.bgSurface }}>
            <Text variant="caption" tone="secondary">{label}</Text>
            <Text variant="title3" rounded numeric style={{ fontWeight: t.weight.heavy }}>{value}</Text>
          </View>)}
        </View>
        {hasPr && <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], padding: t.space[3], borderRadius: t.radius.tile, backgroundColor: t.colors.warning.soft }}>
          <Icon name="trophy" color={t.colors.warning.text} size={t.type.title2} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="subhead" strong>새 기록 {prs.length}개</Text>
            <Text variant="footnote" tone="secondary" numeric numberOfLines={1}>{name(prs[0].recordKey)} {PR_LABEL[prs[0].kind]} {prValue(prs[0])}{prs.length > 1 ? ` 외 ${prs.length - 1}개` : ''}</Text>
          </View>
        </View>}
      </View> : <ShareCard cardRef={card} date={calendarDayLabel(session.date)} badges={badges} title={title} hero={hero} compare={compare} analogy={analogy}
        stats={stats} rows={rows} name={name} prOf={prOf} />}
      {/* 내 레벨: 평범한 날은 한 줄 + 7칸 점(오늘 칸이 찬다), 오른 날은 고른 레벨 그림 카드(그림별 오름 연출 — 웨이트 스택은 핀이 한 칸 내려간다, 시안 compare-medals 오른쪽). 시계 1이 마지막 장면 */}
      {level && (level.up
        ? <View accessible accessibilityLabel={`${level.upTitle}. ${level.upDetail}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[4], padding: t.space[4], borderRadius: t.radius.container, backgroundColor: t.colors.bgCard }}>
          <LevelArt art={levelArt} level={level.level} inLevel={level.inLevel} rise={along(SCENE.levelPin, [0, 1])} />
          <View style={{ flex: 1, minWidth: 0, gap: t.space[1] }}>
            <Animated.View style={{ opacity: along(SCENE.levelPin, [0.4, 1]) }}><Badge label={level.chip} tone="accent" /></Animated.View>
            <Text variant="title3" strong numeric>{level.upTitle}</Text>
            <Text variant="footnote" tone="secondary" numeric>{level.upDetail}</Text>
          </View>
        </View>
        : <View accessible accessibilityLabel={level.line.join('')}
          style={{ alignItems: 'center', gap: t.space[2], padding: t.space[4], borderRadius: t.radius.container, backgroundColor: t.colors.bgCard }}>
          <Text variant="footnote" tone="secondary" numeric style={{ textAlign: 'center' }}>{level.line[0]}<Text variant="footnote" strong numeric>{level.line[1]}</Text>{level.line[2]}</Text>
          <LevelDots filled={level.inLevel} fill={along(SCENE.levelDot, [0, 1])} />
        </View>)}
      {healthSaved && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: t.space[1] }}>
        <Icon name="health" color={t.colors.textSecondary} size={t.type.footnote} />
        <Text variant="footnote" tone="secondary">Apple 건강에 저장했어요</Text>
      </View>}
      <Button title="이미지로 공유" icon="share" variant="secondary" disabled={sharing} onPress={() => { void share() }} />
      {finish && next && <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], padding: t.space[4], borderRadius: t.radius.container, backgroundColor: t.colors.bgCard }}>
        <Icon name="calendar" color={t.colors.textAccent} />
        <View style={{ flex: 1, minWidth: 0, gap: t.space[1] }}>
          <Text variant="footnote" tone="secondary">다음 운동</Text>
          <Text strong numberOfLines={1}>{next.name}</Text>
          {next.detail !== '' && <Text variant="footnote" tone="secondary" numberOfLines={1}>{next.detail}</Text>}
        </View>
      </View>}
      {/* 첫 운동(DS9 7절): 끝나고 어디로 가는지 한 줄 — 다음 운동 카드가 오늘 탭의 것이라는 뜻 */}
      {finish && next && total === 1 && <Text tone="secondary" style={{ textAlign: 'center' }}>다음 운동은 오늘 탭에 있어요</Text>}
      {finish && <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>기록을 고치려면 기록 탭에서 이 운동을 열어 주세요.</Text>}
    </Animated.View>
    {/* 공유 이미지(파란 카드)는 화면 밖에 그려 두고 찍는다 — 보이스오버·누름에서 빠진다(#145 지휘자 결정 A).
        shortcut: 화면 밖 캡처는 실기기 확인 전이다, 안 찍히면 기록 탭과 같은 '기록 공유' 시트(ShareCard 그대로)로 바꾼다 */}
    {finish && <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', top: 0, left: -2 * window.width, width: window.width - 2 * t.space.screen }}>
      <ShareCard cardRef={card} date={calendarDayLabel(session.date)} badges={badges} title={title} hero={hero} compare={compare} analogy={analogy}
        stats={stats} rows={rows} name={name} prOf={prOf} />
    </View>}
    {/* ② 150ms 아래 모서리에서 색종이 — 특별한 순간에만, 맨 위 층이지만 누르는 것을 막지 않는다 */}
    {cheer && play === true && <Confetti progress={scene} start={SCENE.confetti} seed={Date.parse(session.startedAt)} />}
  </Animated.View>
}
