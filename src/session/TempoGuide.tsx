import { useEffect, useRef, useState } from 'react'
import { AppState, Modal, View } from 'react-native'
import { BREATH_LABEL, PHASE_LABEL, phaseTone, tempoPositionAt, tempoRepState, type TempoPhase } from '../core/tempo'
import { keepScreenAwake, stopTone, tone } from '../platform/workoutDevice'
import { Button, ProgressBar, Text, useTheme } from '../ui'
import { soundOptions } from './rest'

export type GuideRequest = { phases: TempoPhase[]; max: number; countIn: number; onDone: (reps: number) => void }

export function TempoGuide({ request, close }: { request: GuideRequest; close: () => void }) {
  const t = useTheme()
  const [start] = useState(Date.now)
  const [time, setTime] = useState(start)
  const previous = useRef<number | null>(null)
  const complete = useRef(false)
  const position = tempoPositionAt(time - start, request.phases, request.countIn)
  const state = tempoRepState(position, request.max)

  useEffect(() => {
    keepScreenAwake(true)
    const clock = setInterval(() => setTime(Date.now()), 50)
    const listener = AppState.addEventListener('change', (value) => { if (value !== 'active') close() })
    return () => { clearInterval(clock); listener.remove(); stopTone(); keepScreenAwake(false) }
  }, [close])

  useEffect(() => {
    if (state.complete) {
      if (!complete.current) {
        complete.current = true
        request.onDone(state.reps)
      }
      return
    }
    if (previous.current === position.phaseIndex) return
    previous.current = position.phaseIndex
    const sound = position.phase ? phaseTone(position.phase) : { freq: 660, duration: 0.14, gain: 0.38 }
    const { volume, ignoresSilent } = soundOptions()
    tone(sound.freq, sound.duration, sound.gain * volume, ignoresSilent)
  }, [state.complete, state.reps, request, position.phase, position.phaseIndex])

  return <Modal visible animationType="slide" onRequestClose={close}>
    <View style={{ flex: 1, justifyContent: 'center', backgroundColor: t.colors.bgBody, padding: t.space[6], gap: t.space[5] }}>
      <Text variant="title2" strong>{position.countIn ?? (position.phase ? PHASE_LABEL[position.phase.kind] : '준비')}</Text>
      {position.phase && <Text>{BREATH_LABEL[position.phase.kind]} · {state.currentRep}/{request.max}회째{state.lastCycle ? ' · 마지막' : ''}</Text>}
      <ProgressBar value={position.phaseProgress} />
      <Button title={`${state.reps}회 기록하고 종료`} disabled={state.reps === 0} onPress={() => request.onDone(state.reps)} />
      <Button title="취소" variant="secondary" onPress={close} />
    </View>
  </Modal>
}
