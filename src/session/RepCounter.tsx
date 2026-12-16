import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Alert, Switch, View } from 'react-native'
import { settingValue } from '../core/readModel'
import { autoRecordsNow, BEATS_PER_REP, countedReps, PER_REP_RANGE, PREP_RANGE, readRepCounter, REP_COUNTER_KEY, repPhaseAt, REST_TIMER_KEY, type RepCounterSetup, type RepPhase } from '../core/restSettings'
import { nativeNumber } from '../core/korean'
import { tempoText, type TempoAdvice } from '../core/tempo'
import { prepareSpeech, speak, stopSpeech, tick, tone } from '../platform/workoutDevice'
import { saveSetting, useRecords } from '../state/store'
import { Button, IconButton, ListRow, PageSheet, Text, useTheme } from '../ui'
import { Panel } from '../ui/Panel'
import { SurfaceContext } from '../ui/theme'
import { soundOptions } from './rest'
import { sheetInner } from './RestPanel'

const REPS = { min: 1, max: 50 }
const clamp = (value: number, range: { min: number; max: number }) => Math.min(range.max, Math.max(range.min, value))

/** 이 종목의 템포: 추천(core recommendTempo)과 직접 정한 값. apply(null) = 권장(자동)으로 */
export type TempoChoice = { name: string; advice: TempoAdvice; override: number | undefined; apply: (sec: number | null) => void }
/** 셀 동안 기록할 세트(시트를 연 때의 첫 미완료 세트): label '1세트'·'워밍업 1', save = 그 세트를 센 횟수로 바꾸고 체크(rest = 휴식 시작) */
export type RecordTarget = { label: string; save: (reps: number, rest: boolean) => void }

// 소리(애슬로직 반복수 카운트를 보고 우리 것으로 — 소리 파일 없이 기기 음): 준비는 낮게, 회의 첫 박은 높게 + 진동(+ 목소리 숫자), 나머지 박은 짧고 작게, 끝은 길게
const PREP_HZ = 520
const sound = (kind: 'prep' | 'beat1' | 'beat' | 'done') => {
  const { volume, ignoresSilent } = soundOptions()
  if (kind === 'prep') tone(PREP_HZ, 0.08, volume, ignoresSilent)
  else if (kind === 'beat1') tone(880, 0.1, volume, ignoresSilent)
  else if (kind === 'beat') tone(660, 0.05, volume * 0.6, ignoresSilent)
  else tone(1046, 0.35, volume, ignoresSilent)
}

/** 템포를 바꾸면 점 4개가 그 빠르기로 두 회만큼 찬다(애슬로직 — 바꾼 템포를 눈·귀로 미리 본다). 0 = 쉬는 중 */
const PREVIEW_REPS = 2
function usePreviewBeat(startedAt: number, perRepSec: number): number {
  const [now, setNow] = useState(startedAt)
  const end = startedAt + PREVIEW_REPS * perRepSec * 1000
  useEffect(() => {
    if (!startedAt) return
    const id = setInterval(() => { const at = Date.now(); setNow(at); if (at >= end) clearInterval(id) }, 50)
    return () => clearInterval(id)
  }, [startedAt, end])
  const phase = startedAt && now < end ? repPhaseAt(Math.max(0, now - startedAt), PREVIEW_REPS, { perRepSec, prepSec: 0 }) : null
  const beat = phase?.kind === 'rep' ? phase.beat : 0
  // 박이 바뀐 순간에만 소리 — 같은 박 번호라도 미리 보기를 새로 시작했거나 다음 회면 다시 낸다
  const key = phase?.kind === 'rep' ? `${startedAt}:${phase.count}:${beat}` : ''
  useEffect(() => { if (key) sound(key.endsWith(':1') ? 'beat1' : 'beat') }, [key])
  return beat
}

/**
 * 반복수 카운트(템포 가이드 — 애슬로직 운동 중 왼쪽 아래). v2.9 ⓪(#124)에서 "완성도가 낮아" 지운 것을 #162 4차에 작게 다시 넣었다:
 * 회 수·한 회 길이·준비 시간을 정하고 [시작]하면 준비 3·2·1 뒤 회마다 소리·가벼운 진동과 큰 숫자로 센다.
 * #162 5차: 템포 옆 점 4개(한 회를 넷으로 나눈 박자, 애슬로직), 종목마다 권장 템포 자동(휴식 자동 추천과 같은 스위치), 준비 시간을 바꾸면 준비 소리를 한 번 들려준다.
 * 4절: 회마다 틱 뒤에 기기 목소리로 "하나, 둘, 셋…"(애슬로직). 녹음 파일 대신 iOS 음성 합성 — 배포 라이선스 걱정이 없다. 끄면 틱·진동만
 * 5절: 셀 때 [N세트 M회 기록] — 끝까지 센 회로 그 세트를 바꾸고 체크(세트 체크와 같은 길 — 휴식도 그대로 시작). 다 세면 자동으로 기록(설정)
 */
export function RepCounterSheet({ initialReps, tempo, record, close }: { initialReps: number; tempo: TempoChoice | null; record: RecordTarget | null; close: () => void }) {
  const t = useTheme()
  const { tables } = useRecords()
  const setup = readRepCounter(settingValue(tables?.settings ?? [], REP_COUNTER_KEY, null))
  const restTimerOn = settingValue(tables?.settings ?? [], REST_TIMER_KEY, true)
  const [reps, setReps] = useState(clamp(initialReps, REPS))
  const [running, setRunning] = useState(false)
  const [previewAt, setPreviewAt] = useState(0)
  // 종목이 있으면 종목별(직접 정한 값 → 추천), 없으면(종목 없이 연 때) 기기 설정 값
  const auto = tempo !== null && tempo.override === undefined
  const perRepSec = tempo ? tempo.override ?? tempo.advice.perRepSec : setup.perRepSec
  const beat = usePreviewBeat(previewAt, perRepSec)
  // 첫 숫자가 늦지 않게 시트를 열 때 목소리를 미리 불러 둔다(소리 없음)
  useEffect(() => { if (setup.voice) prepareSpeech(soundOptions().ignoresSilent) }, [setup.voice])
  const change = (next: RepCounterSetup) => { try { saveSetting(REP_COUNTER_KEY, next) } catch { Alert.alert('설정을 저장하지 못했습니다.') } }
  const setTempo = (next: number | null) => {
    if (tempo) tempo.apply(next)
    else if (next !== null) change({ ...setup, perRepSec: next })
    setPreviewAt(Date.now())
  }
  const setPrep = (next: number) => { change({ ...setup, prepSec: next }); if (next > 0) sound('prep') }
  if (running) return <Counting reps={reps} setup={{ ...setup, perRepSec }} record={record} close={close} again={() => setRunning(false)} />
  return <PageSheet compact title="반복수 카운트" close={close} footer={<Button size="large" icon="play" title="시작" onPress={() => setRunning(true)} />}>
    <Stepper label="반복수" value={`${reps}회`} big caption={`총 약 ${Math.round(reps * perRepSec + setup.prepSec)}초`}
      minus={reps > REPS.min ? () => setReps(reps - 1) : undefined} plus={reps < REPS.max ? () => setReps(reps + 1) : undefined} />
    <SurfaceContext.Provider value="body">
      <Panel style={sheetInner(t)}>
        {tempo && <ListRow title="권장 템포 자동" divider={false} control={<RowSwitch label="권장 템포 자동" value={auto} onChange={(on) => setTempo(on ? null : tempo.advice.perRepSec)} />} />}
        <Stepper label="템포" value={`1회 ${perRepSec}초`} muted={auto} extra={<BeatDots filled={beat} />}
          minus={!auto && perRepSec > PER_REP_RANGE.min ? () => setTempo(perRepSec - PER_REP_RANGE.step) : undefined}
          plus={!auto && perRepSec < PER_REP_RANGE.max ? () => setTempo(perRepSec + PER_REP_RANGE.step) : undefined} />
        {tempo && auto && <Text variant="footnote" tone="secondary">{`${tempo.name} · ${tempoText(tempo.advice.phases)}(내리기-멈춤-올리기-멈춤) — ${tempo.advice.reason}`}</Text>}
        <Stepper label="준비 시간" value={`${setup.prepSec}초`}
          minus={setup.prepSec > PREP_RANGE.min ? () => setPrep(setup.prepSec - PREP_RANGE.step) : undefined}
          plus={setup.prepSec < PREP_RANGE.max ? () => setPrep(setup.prepSec + PREP_RANGE.step) : undefined} />
        <ListRow title="목소리로 세기" divider={false} control={<RowSwitch label="목소리로 세기" value={setup.voice} onChange={(voice) => change({ ...setup, voice })} />} />
      </Panel>
      {/* 기록 설정 — 휴식 타이머 시트처럼 판 하나에 스위치 줄. 휴식 타이머가 꺼져 있으면 '휴식 시작'은 잠근다(휴식 종료 알림과 같다) */}
      <Panel style={{ ...sheetInner(t), padding: 0, gap: 0 }}>
        <ListRow title="카운트가 끝나면 자동으로 기록" control={<RowSwitch label="카운트가 끝나면 자동으로 기록" value={setup.autoRecord} onChange={(autoRecord) => change({ ...setup, autoRecord })} />} />
        <ListRow title="기록하면 휴식 시작" divider={false} control={<RowSwitch label="기록하면 휴식 시작" value={setup.restAfterRecord} onChange={(restAfterRecord) => change({ ...setup, restAfterRecord })} disabled={!restTimerOn} />} />
      </Panel>
    </SurfaceContext.Provider>
  </PageSheet>
}

function RowSwitch({ label, value, onChange, disabled }: { label: string; value: boolean; onChange: (next: boolean) => void; disabled?: boolean }) {
  const t = useTheme()
  return <Switch accessibilityLabel={label} value={value} disabled={disabled} onValueChange={onChange} trackColor={{ true: t.colors.accent.fill }} />
}

/** 박자 점 4개 — 찬 칸이 지금 박자. 꾸밈이라 보이스오버에서 빠진다(템포 값 글자가 같은 것을 말한다) */
function BeatDots({ filled, large }: { filled: number; large?: boolean }) {
  const t = useTheme()
  const size = large ? t.space[3] : t.space[1.5]
  return <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', gap: large ? t.space[2] : t.space[1] }}>
    {Array.from({ length: BEATS_PER_REP }, (_, index) => <View key={index}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: index < filled ? t.colors.accent.fill : t.colors.fillNeutral }} />)}
  </View>
}

function Stepper({ label, value, caption, big, muted, extra, minus, plus }: {
  label: string; value: string; caption?: string; big?: boolean; muted?: boolean; extra?: ReactNode; minus?: () => void; plus?: () => void
}) {
  const t = useTheme()
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
    {!big && <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
      <Text variant="subhead" strong>{label}</Text>
      {extra}
    </View>}
    <IconButton title={`${label} 줄이기`} icon="remove" disabled={!minus} onPress={() => minus?.()} />
    <View style={big ? { flex: 1, alignItems: 'center' } : { minWidth: t.size.restTime, alignItems: 'center' }}>
      <Text variant={big ? 'largeTitle' : 'body'} strong numeric tone={muted ? 'secondary' : 'primary'} accessibilityLabel={`${label} ${value}${muted ? ', 권장 자동' : ''}`} accessibilityLiveRegion="polite">{value}</Text>
      {caption && <Text variant="caption" tone="secondary" numeric>{caption}</Text>}
    </View>
    <IconButton title={`${label} 늘리기`} icon="add" disabled={!plus} onPress={() => plus?.()} />
  </View>
}

const phaseKey = (phase: RepPhase) => phase.kind === 'prep' ? `p${phase.left}` : phase.kind === 'rep' ? `r${phase.count}b${phase.beat}` : 'done'

function Counting({ reps, setup, record, close, again }: { reps: number; setup: RepCounterSetup; record: RecordTarget | null; close: () => void; again: () => void }) {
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
  // 단계·박자가 바뀐 순간에만 소리: 준비는 낮게, 회의 첫 박은 높게 + 진동, 나머지 박은 작게, 끝은 길게
  const last = useRef('')
  const beat = phase.kind === 'rep' ? phase.beat : 0
  useEffect(() => {
    if (last.current === key) return
    last.current = key
    if (phase.kind === 'prep') sound('prep')
    else if (phase.kind === 'rep') {
      sound(beat === 1 ? 'beat1' : 'beat')
      if (beat === 1) {
        tick()
        // 틱 바로 뒤 숫자 — 합성은 시트를 열 때 미리 불러 둬서 박자를 밀지 않는다
        if (setup.voice) { const { volume, ignoresSilent } = soundOptions(); speak(nativeNumber(phase.count), volume, ignoresSilent) }
      }
    } else sound('done')
  }, [key, phase, beat, setup.voice])
  // 그만·닫기면 읽던 숫자도 바로 멈춘다
  useEffect(() => stopSpeech, [])
  // [세트 기록]: 끝까지 센 회로 그 세트를 체크하고 닫는다(휴식 패널이 보이게). 다 세면 자동 기록이 같은 일을 한 번만
  const counted = countedReps(phase, reps)
  const recorded = useRef(false)
  const commit = () => {
    if (!record || counted === 0 || recorded.current) return
    recorded.current = true
    record.save(counted, setup.restAfterRecord)
    close()
  }
  const auto = record !== null && autoRecordsNow(phase, setup)
  useEffect(() => { if (auto) commit() })
  const toggle = () => {
    const at = Date.now()
    setRun(paused ? { banked: run.banked, since: at, paused: false } : { banked: run.banked + at - run.since, since: at, paused: true })
    setNow(at)
  }
  const done = phase.kind === 'done'
  const big = phase.kind === 'prep' ? `${phase.left}` : phase.kind === 'rep' ? `${phase.count}` : `${reps}`
  const caption = phase.kind === 'prep' ? '준비' : phase.kind === 'rep' ? `${reps}회 중` : '끝'
  // 기록할 세트가 있으면 [N세트 M회 기록]이 주 버튼, 나머지 둘은 보조(0회면 잠금)
  const second = record ? 'secondary' : 'primary'
  return <PageSheet compact title="반복수 카운트" close={close} footer={<View style={{ gap: t.space[2] }}>
    {record && <Button size="large" icon="done" title={`${record.label} ${counted}회 기록`} disabled={counted === 0} onPress={commit} />}
    {done
      ? <View style={{ flexDirection: 'row', gap: t.space[2] }}>
        <View style={{ flex: 1 }}><Button size="large" variant="secondary" title="다시" onPress={again} /></View>
        <View style={{ flex: 1 }}><Button size="large" variant={second} title="닫기" onPress={close} /></View>
      </View>
      : <View style={{ flexDirection: 'row', gap: t.space[2] }}>
        <View style={{ flex: 1 }}><Button size="large" variant="secondary" icon={paused ? 'play' : 'pause'} title={paused ? '이어서' : '일시정지'} onPress={toggle} /></View>
        <View style={{ flex: 1 }}><Button size="large" variant={second} title="그만" onPress={close} /></View>
      </View>}
  </View>}>
    <View accessible accessibilityLabel={done ? `${reps}회 끝` : phase.kind === 'prep' ? `준비 ${big}` : `${big}회, ${reps}회 중`} accessibilityLiveRegion="polite"
      style={{ alignItems: 'center', gap: t.space[2], paddingVertical: t.space[4] }}>
      <Text strong numeric tone={phase.kind === 'prep' ? 'secondary' : done ? 'accent' : 'primary'} style={{ fontSize: t.size.repCount, lineHeight: t.size.repCount * 1.15 }}>{big}</Text>
      <Text variant="subhead" tone="secondary">{caption}</Text>
      {/* 막대 대신 박자 점 4개(설정 화면 템포 옆 점과 같은 뜻) — 끝나면 다 찬다 */}
      <BeatDots large filled={done ? BEATS_PER_REP : beat} />
    </View>
  </PageSheet>
}
