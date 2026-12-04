import { useEffect, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, View } from 'react-native'
import { useCloudStatus } from '../state/cloudSync'
import { Icon, Text, useTheme } from '../ui'

export function SyncNotice() {
  const t = useTheme()
  const { phase, status } = useCloudStatus()
  const [dismissedAt, setDismissedAt] = useState<string | null>(null)
  const [turn] = useState(() => new Animated.Value(0))
  const [opacity] = useState(() => new Animated.Value(1))
  const [reduceMotion, setReduceMotion] = useState(true)
  const completedAt = phase === 'done' && status.kind === 'active' ? status.lastSyncAt : null
  const working = status.kind === 'active' && (phase === 'checking' || phase === 'uploading')

  useEffect(() => {
    let active = true
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (active) setReduceMotion(value) }).catch(() => undefined)
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion)
    return () => { active = false; subscription.remove() }
  }, [])

  useEffect(() => {
    if (!working || reduceMotion) return
    const animation = Animated.loop(Animated.timing(turn, {
      toValue: 1, duration: 1_200, easing: Easing.linear, useNativeDriver: true, isInteraction: false,
    }))
    animation.start()
    return () => { animation.stop(); turn.setValue(0) }
  }, [working, reduceMotion, turn])

  useEffect(() => {
    if (!completedAt) return
    const timer = setTimeout(() => {
      if (reduceMotion) { setDismissedAt(completedAt); return }
      Animated.timing(opacity, { toValue: 0, duration: t.duration.medium, useNativeDriver: true })
        .start(({ finished }) => { if (finished) setDismissedAt(completedAt) })
    }, 4_000)
    return () => { clearTimeout(timer); opacity.stopAnimation(); opacity.setValue(1) }
  }, [completedAt, opacity, reduceMotion, t.duration.medium])

  if (status.kind !== 'active' || phase === 'idle' || (completedAt && completedAt === dismissedAt)) return null
  const color = t.colors.textAccent
  if (working) return <Animated.View accessible accessibilityLabel="기록 동기화 중" accessibilityLiveRegion="polite"
    style={{ transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
    <Icon name="repeat" color={color} />
  </Animated.View>

  return <Animated.View accessible accessibilityLabel={status.message} accessibilityLiveRegion="polite"
    style={{ opacity, marginStart: t.space[2], flexShrink: 1 }}>
    <View style={{
      flexDirection: 'row', alignItems: 'center', gap: t.space[1], paddingHorizontal: t.space[2], paddingVertical: t.space[1],
      backgroundColor: t.colors.accentMuted, borderRadius: t.radius.element,
    }}>
      <Icon name={phase === 'done' ? 'done' : 'repeat'} color={color} />
      <Text variant="caption1" tone="accent" strong style={{ flexShrink: 1 }}>
        {phase === 'done' ? '동기화 완료' : phase === 'offline' ? '오프라인' : '동기화 확인'}
      </Text>
    </View>
  </Animated.View>
}
