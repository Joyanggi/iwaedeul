import { useEffect, useRef, useState } from 'react'
import { AppState, Modal, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { BREATH_LABEL, PHASE_LABEL, tempoPositionAt, tempoRepState, type TempoPhase } from '../core/tempo'
import { keepScreenAwake, speakTempo, stopTone } from '../platform/workoutDevice'
import { Button, ProgressBar, Text, useTheme } from '../ui'
import { soundOptions } from './rest'

const voiceCue = { concentric: '힘 줘요', squeeze: '멈춰요', eccentric: '천천히 내려요', stretch: '잠깐 유지해요' }
const countCue = ['준비', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟']

export type GuideRequest = {
  phases: TempoPhase[]
  max: number
  countIn: number
  label: string
  onDone: (reps: number) => void
}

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
    const { volume, ignoresSilent } = soundOptions()
    const voice = position.phase ? voiceCue[position.phase.kind] : (countCue[position.countIn ?? 0] ?? '준비')
    speakTempo(voice, volume, ignoresSilent)
  }, [state.complete, state.reps, request, position.phase, position.phaseIndex, position.countIn])

  return <Modal visible transparent animationType="fade" onRequestClose={close}>
    <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: t.colors.overlayPressed }}>
      <SafeAreaView edges={['bottom', 'left', 'right']} accessibilityViewIsModal
        style={{ backgroundColor: t.colors.bgCard, padding: t.space[4], gap: t.space[2],
          borderTopLeftRadius: t.radius.container, borderTopRightRadius: t.radius.container }}>
        <View style={{ flexDirection: 'row', gap: t.space[2], alignItems: 'center' }}>
          <View style={{ flex: 1, minWidth: 0, gap: t.space[1] }}>
            <Text tone="secondary" variant="footnote">{request.label}</Text>
            <Text variant="title2" tone="accent" strong>{position.phase ? PHASE_LABEL[position.phase.kind] : `준비 ${position.countIn ?? ''}`}</Text>
          </View>
          <Button title="템포 가이드 닫기" icon="close" iconOnly variant="plain" onPress={close} />
        </View>
        {position.phase && <Text numeric variant="footnote">{state.currentRep}/{request.max}회째 · {BREATH_LABEL[position.phase.kind]}</Text>}
        <ProgressBar value={position.phaseProgress} />
        <Button title={state.reps > 0 ? `${state.reps}회 기록하고 종료` : '첫 반복 진행 중'} variant="secondary"
          disabled={state.reps === 0} onPress={() => request.onDone(state.reps)} />
      </SafeAreaView>
    </View>
  </Modal>
}
