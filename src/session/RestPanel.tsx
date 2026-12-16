import { useState } from 'react'
import { Alert, Pressable, Switch, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { mmss } from '../core/dates'
import { settingValue } from '../core/readModel'
import { clampRest, REST_ALERTS_KEY, REST_STEP_SEC, REST_MAX_SEC, REST_MIN_SEC, REST_TIMER_KEY } from '../core/restSettings'
import { saveSetting, useRecords } from '../state/store'
import { Button, Icon, IconButton, ListRow, PageSheet, Segmented, Text, useTheme } from '../ui'
import { Panel } from '../ui/Panel'
import { SurfaceContext, type Theme } from '../ui/theme'
import { cancelRestAlert, pauseRest, resumeRest, startRest, stopRest, useRestClock, type RestState } from './rest'
import { restRingValue } from './restClock'

function save(key: string, value: unknown) {
  try { saveSetting(key, value) } catch { Alert.alert('설정을 저장하지 못했습니다.') }
}

/**
 * 휴식 패널(애슬로직 형식 — 사람 결정 2026-12-15 4차, 떠 있는 알약 대신): 화면 아래에 붙은 판.
 * 위 가장자리 막대 = 남은 시간, [−] 남은 시간(누르면 휴식 타이머 시트) [+], 아래 줄은 끝낸 세트·들어 올린 무게와
 * 큰 [일시정지/이어서]·[그만 쉬기](애슬로직은 오른쪽 끝 작은 버튼이라 누르기 어려웠다). 0이 되면 "+0:12"를 세고(주황),
 * 끝난 뒤 5분이 지나면 저절로 거둔다(DS4)
 */
export function RestDock({ rest, sets, volume, openSettings }: { rest: RestState; sets: number; volume: number; openSettings: () => void }) {
  const t = useTheme()
  const { tables } = useRecords()
  const alertsOn = settingValue(tables?.settings ?? [], REST_ALERTS_KEY, true)
  const clock = useRestClock(rest.at)
  const paused = rest.paused
  if (!clock && paused === undefined) return null
  const remaining = paused ?? clock?.remaining ?? 0
  const over = paused === undefined ? clock?.over ?? 0 : 0
  const resting = remaining > 0
  // ±10초는 쉬던 휴식을 고치는 것 — 막대 전체 길이에도 더해 막대가 가득으로 튀지 않게
  const adjust = (delta: number) => {
    const next = Math.max(1, remaining + delta)
    startRest(rest.sessionId, rest.id, next, rest.label, rest.progress, undefined, Math.max(next, (rest.seconds ?? remaining) + delta))
  }
  const progress = rest.progress ? `, 남은 세트 ${rest.progress.remaining}/${rest.progress.total}` : ''
  const time = resting ? mmss(remaining) : `+${mmss(over)}`
  const label = resting ? `${paused !== undefined ? '멈춤' : '쉬는 중'}, ${mmss(remaining)} 남음, ${rest.label}${progress}, 휴식 타이머 설정` : `쉬는 시간이 끝났어요, ${mmss(over)} 더 쉬는 중, 휴식 타이머 설정`
  return <SurfaceContext.Provider value="neutral">
    <View style={{ backgroundColor: t.colors.bgCard, borderTopLeftRadius: t.radius.card, borderTopRightRadius: t.radius.card, overflow: 'hidden', boxShadow: t.colors.shadow.float }}>
      <View accessible={false} style={{ height: t.space[1], backgroundColor: t.colors.fillNeutral }}>
        <View style={{ width: `${resting ? restRingValue(remaining, rest.seconds) * 100 : 100}%`, height: '100%', backgroundColor: resting ? t.colors.accent.fill : t.colors.warning.fill }} />
      </View>
      <SafeAreaView edges={['bottom', 'left', 'right']} style={{ paddingHorizontal: t.space.screen, paddingTop: t.space[3], paddingBottom: t.space[2], gap: t.space[3] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: t.space[6] }}>
          {resting && <IconButton title="휴식 10초 줄이기" icon="remove" disabled={paused !== undefined} onPress={() => adjust(-10)} />}
          <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={openSettings} hitSlop={t.space[2]}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
            <Text variant="largeTitle" strong numeric tone={!resting ? 'warning' : paused !== undefined ? 'secondary' : 'primary'}
              style={{ textDecorationLine: 'underline' }}>{time}</Text>
          </Pressable>
          {resting && <IconButton title="휴식 10초 늘리기" icon="add" disabled={paused !== undefined} onPress={() => adjust(10)} />}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
          <View accessible accessibilityLabel={`끝낸 세트 ${sets}세트, 들어 올린 무게 ${volume.toLocaleString()}킬로그램`}
            style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
            <Stat icon="done" text={`${sets}세트`} />
            <Stat icon="strength" text={`${volume.toLocaleString()}kg`} />
          </View>
          {resting && (paused !== undefined
            ? <Button variant="secondary" icon="play" title="이어서" accessibilityLabel="휴식 이어서" onPress={() => resumeRest(rest.sessionId)} />
            : <Button variant="secondary" icon="pause" title="일시정지" accessibilityLabel="휴식 일시정지" onPress={() => pauseRest(rest.sessionId)} />)}
          <Button title="그만 쉬기" onPress={() => stopRest(rest.sessionId, rest.id)} />
        </View>
        {alertsOn && rest.alerts === 'off' && <Text variant="caption" tone="secondary">휴식 종료 알림 꺼짐</Text>}
      </SafeAreaView>
    </View>
  </SurfaceContext.Provider>
}

function Stat({ icon, text }: { icon: 'done' | 'strength'; text: string }) {
  const t = useTheme()
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
    <Icon name={icon} size={t.type.footnote} color={t.colors.textSecondary} />
    <Text variant="subhead" strong numeric>{text}</Text>
  </View>
}

/**
 * 휴식 타이머 시트(애슬로직): 아래에서 올라온다. ① 휴식 타이머(끄면 세트를 끝내도 쉬지 않는다 — 애슬로직의 빨간 타이머 아이콘)
 * ② 휴식 종료 알림 ③ 이 종목 휴식 시간 — 권장(루틴 줄) 자동 또는 직접(5초 단위). [휴식 시간 적용하기]는 직접 정한 값을 남긴다.
 * recommended가 null이면 ③은 '지금 휴식 길이'(직접 시작한 휴식 — 사람 결정 2026-12-16 (가)): 자동 줄이 없고 종목 설정을 건드리지 않는다
 */
/** 시트(bgCard) 안 판은 한 단 어둡게 + 테두리(애슬로직 시트 안 카드) — 휴식 타이머·반복수 카운트 시트가 같이 쓴다 */
export const sheetInner = (t: Theme) => ({ backgroundColor: t.colors.bgRow, borderRadius: t.radius.card, borderWidth: 1, borderColor: t.colors.border })

export function RestSettingsSheet({ name, recommended, override, close, apply, timerOff }: {
  name: string; recommended: number | null; override: number | undefined; close: () => void
  /** null = 권장(자동) */
  apply: (seconds: number | null) => void
  timerOff: () => void
}) {
  const t = useTheme()
  const { tables } = useRecords()
  const settings = tables?.settings ?? []
  const timerOn = settingValue(settings, REST_TIMER_KEY, true)
  const alertsOn = settingValue(settings, REST_ALERTS_KEY, true)
  const [auto, setAuto] = useState(recommended !== null && override === undefined)
  const [seconds, setSeconds] = useState(override ?? recommended ?? 90)
  const shown = auto && recommended !== null ? recommended : seconds
  const presets = [60, 90, 120, 180]
  // 시트(bgCard) 안 판은 한 단 어둡게 + 테두리(애슬로직 시트 안 카드)
  const inner = sheetInner(t)
  const step = (delta: number) => setSeconds((value) => clampRest(value + delta))
  const switchOf = (label: string, value: boolean, change: (next: boolean) => void, disabled?: boolean) =>
    <Switch accessibilityLabel={label} value={value} disabled={disabled} onValueChange={change} trackColor={{ true: t.colors.accent.fill }} />
  return <PageSheet compact title="휴식 타이머" close={close}
    footer={timerOn ? (dismiss) => <Button size="large" title="휴식 시간 적용하기" onPress={() => { apply(auto ? null : seconds); dismiss() }} /> : undefined}>
    <SurfaceContext.Provider value="body">
      <Panel style={{ ...inner, padding: 0, gap: 0 }}>
        <ListRow icon="timer" title="휴식 타이머" control={switchOf('휴식 타이머', timerOn, (next) => { save(REST_TIMER_KEY, next); if (!next) timerOff() })} />
        <ListRow icon="bell" title="휴식 종료 알림" divider={false} control={switchOf('휴식 종료 알림', alertsOn, (next) => { save(REST_ALERTS_KEY, next); if (!next) cancelRestAlert() }, !timerOn)} />
      </Panel>
      {timerOn && <Panel style={inner}>
        {recommended !== null && <ListRow title="권장 휴식 시간 자동" divider={false} control={switchOf('권장 휴식 시간 자동', auto, setAuto)} />}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
          <Text variant="subhead" tone="secondary" numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>{name}</Text>
          <IconButton title={`${REST_STEP_SEC}초 줄이기`} icon="remove" disabled={auto || seconds <= REST_MIN_SEC} onPress={() => step(-REST_STEP_SEC)} />
          <Text variant="title1" strong numeric accessibilityLiveRegion="polite" tone={auto ? 'secondary' : 'primary'}
            style={{ minWidth: t.size.restTime, textAlign: 'center' }}>{mmss(shown)}</Text>
          <IconButton title={`${REST_STEP_SEC}초 늘리기`} icon="add" disabled={auto || seconds >= REST_MAX_SEC} onPress={() => step(REST_STEP_SEC)} />
        </View>
        {!auto && <Segmented label="자주 쓰는 휴식 시간" values={presets.map(mmss)} selectedIndex={presets.indexOf(seconds)}
          onChange={(index) => setSeconds(presets[index] ?? seconds)} />}
      </Panel>}
    </SurfaceContext.Provider>
  </PageSheet>
}
