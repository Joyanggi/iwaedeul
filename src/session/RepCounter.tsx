import { useEffect, useRef, useState } from 'react'
import { Alert, View } from 'react-native'
import { settingValue } from '../core/readModel'
import { PER_REP_RANGE, PREP_RANGE, readRepCounter, REP_COUNTER_KEY, repPhaseAt, type RepCounterSetup, type RepPhase } from '../core/restSettings'
import { tick, tone } from '../platform/workoutDevice'
import { saveSetting, useRecords } from '../state/store'
import { Button, IconButton, PageSheet, Text, useTheme } from '../ui'
import { soundOptions } from './rest'

const REPS = { min: 1, max: 50 }
const clamp = (value: number, range: { min: number; max: number }) => Math.min(range.max, Math.max(range.min, value))

/**
 * 반복수 카운트(템포 가이드 — 애슬로직 운동 중 왼쪽 아래). v2.9 ⓪(#124)에서 "완성도가 낮아" 지운 것을 #162 4차에 작게 다시 넣었다:
 * 회 수·한 회 길이·준비 시간을 정하고 [시작]하면 준비 3·2·1 뒤 회마다 소리·가벼운 진동과 큰 숫자로 센다. 기록은 바꾸지 않는다(세기만)
 */
export function RepCounterSheet({ initialReps, close }: { initialReps: number; close: () => void }) {
  const t = useTheme()
  const { tables } = useRecords()
  const setup = readRepCounter(settingValue(tables?.settings ?? [], REP_COUNTER_KEY, null))
  const [reps, setReps] = useState(clamp(initialReps, REPS))
  const [running, setRunning] = useState(false)
  const change = (next: RepCounterSetup) => { try { saveSetting(REP_COUNTER_KEY, next) } catch { Alert.alert('설정을 저장하지 못했습니다.') } }
  if (running) return <Counting reps={reps} setup={setup} close={close} again={() => setRunning(false)} />
  return <PageSheet compact title="반복수 카운트" close={close} footer={<Button size="large" icon="play" title="시작" onPress={() => setRunning(true)} />}>
    <Stepper label="반복수" value={`${reps}회`} big caption={`총 약 ${Math.round(reps * setup.perRepSec + setup.prepSec)}초`}
      minus={reps > REPS.min ? () => setReps(reps - 1) : undefined} plus={reps < REPS.max ? () => setReps(reps + 1) : undefined} />
    <View style={{ gap: t.space[3] }}>
      <Stepper label="템포" value={`1회 ${setup.perRepSec}초`}
        minus={setup.perRepSec > PER_REP_RANGE.min ? () => change({ ...setup, perRepSec: setup.perRepSec - PER_REP_RANGE.step }) : undefined}
        plus={setup.perRepSec < PER_REP_RANGE.max ? () => change({ ...setup, perRepSec: setup.perRepSec + PER_REP_RANGE.step }) : undefined} />
      <Stepper label="준비 시간" value={`${setup.prepSec}초`}
        minus={setup.prepSec > PREP_RANGE.min ? () => change({ ...setup, prepSec: setup.prepSec - PREP_RANGE.step }) : undefined}
        plus={setup.prepSec < PREP_RANGE.max ? () => change({ ...setup, prepSec: setup.prepSec + PREP_RANGE.step }) : undefined} />
    </View>
  </PageSheet>
}

function Stepper({ label, value, caption, big, minus, plus }: { label: string; value: string; caption?: string; big?: boolean; minus?: () => void; plus?: () => void }) {
  const t = useTheme()
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
    {!big && <Text variant="subhead" strong style={{ flex: 1 }}>{label}</Text>}
    <IconButton title={`${label} 줄이기`} icon="remove" disabled={!minus} onPress={() => minus?.()} />
    <View style={big ? { flex: 1, alignItems: 'center' } : { minWidth: t.size.restTime, alignItems: 'center' }}>
      <Text variant={big ? 'largeTitle' : 'body'} strong numeric accessibilityLabel={`${label} ${value}`} accessibilityLiveRegion="polite">{value}</Text>
      {caption && <Text variant="caption" tone="secondary" numeric>{caption}</Text>}
    </View>
    <IconButton title={`${label} 늘리기`} icon="add" disabled={!plus} onPress={() => plus?.()} />
  </View>
}

const phaseKey = (phase: RepPhase) => phase.kind === 'prep' ? `p${phase.left}` : phase.kind === 'rep' ? `r${phase.count}` : 'done'

function Counting({ reps, setup, close, again }: { reps: number; setup: RepCounterSetup; close: () => void; again: () => void }) {
  const t = useTheme()
  // 흐른 시간 = 멈추기 전까지 모은 ms + 지금 구간. 시계는 시작 시각에서만 센다(0.1초마다 다시 그린다)
  const [run, setRun] = useState(() => ({ banked: 0, since: Date.now(), paused: false }))
  const [now, setNow] = useState(() => run.since)
  const paused = run.paused
  const elapsed = run.banked + (paused ? 0 : now - run.since)
  const phase = repPhaseAt(elapsed, reps, setup)
  const key = phaseKey(phase)
  useEffect(() => {
    if (paused || phase.kind === 'done') return
    const id = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(id)
  }, [paused, phase.kind])
  // 단계가 바뀐 순간에만 소리: 준비는 낮게, 회는 높게, 끝은 길게
  const last = useRef('')
  useEffect(() => {
    if (last.current === key) return
    last.current = key
    const { volume, ignoresSilent } = soundOptions()
    if (phase.kind === 'prep') tone(520, 0.08, volume, ignoresSilent)
    else if (phase.kind === 'rep') { tone(880, 0.1, volume, ignoresSilent); tick() }
    else tone(1046, 0.35, volume, ignoresSilent)
  }, [key, phase.kind])
  const toggle = () => {
    const at = Date.now()
    setRun(paused ? { banked: run.banked, since: at, paused: false } : { banked: run.banked + at - run.since, since: at, paused: true })
    setNow(at)
  }
  const done = phase.kind === 'done'
  const big = phase.kind === 'prep' ? `${phase.left}` : phase.kind === 'rep' ? `${phase.count}` : `${reps}`
  const caption = phase.kind === 'prep' ? '준비' : phase.kind === 'rep' ? `${reps}회 중` : '끝'
  return <PageSheet compact title="반복수 카운트" close={close} footer={done
    ? <View style={{ flexDirection: 'row', gap: t.space[2] }}>
      <View style={{ flex: 1 }}><Button size="large" variant="secondary" title="다시" onPress={again} /></View>
      <View style={{ flex: 1 }}><Button size="large" title="닫기" onPress={close} /></View>
    </View>
    : <View style={{ flexDirection: 'row', gap: t.space[2] }}>
      <View style={{ flex: 1 }}><Button size="large" variant="secondary" icon={paused ? 'play' : 'pause'} title={paused ? '이어서' : '일시정지'} onPress={toggle} /></View>
      <View style={{ flex: 1 }}><Button size="large" title="그만" onPress={close} /></View>
    </View>}>
    <View accessible accessibilityLabel={done ? `${reps}회 끝` : phase.kind === 'prep' ? `준비 ${big}` : `${big}회, ${reps}회 중`} accessibilityLiveRegion="polite"
      style={{ alignItems: 'center', gap: t.space[2], paddingVertical: t.space[4] }}>
      <Text strong numeric tone={phase.kind === 'prep' ? 'secondary' : done ? 'accent' : 'primary'} style={{ fontSize: t.size.repCount, lineHeight: t.size.repCount * 1.15 }}>{big}</Text>
      <Text variant="subhead" tone="secondary">{caption}</Text>
      <View style={{ alignSelf: 'stretch', height: t.space[1], borderRadius: t.radius.pill, backgroundColor: t.colors.fillNeutral, overflow: 'hidden' }}>
        <View style={{ width: `${phase.kind === 'rep' ? phase.fraction * 100 : done ? 100 : 0}%`, height: '100%', backgroundColor: t.colors.accent.fill }} />
      </View>
    </View>
  </PageSheet>
}
