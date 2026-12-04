import { useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, ActivityIndicator, Animated, Easing, View } from 'react-native'
import { useCloudStatus } from '../state/cloudSync'
import { Icon, Text, useTheme } from '../ui'

export function SyncNotice() {
  const t = useTheme()
  const { phase, status } = useCloudStatus()
  const [dismissedAt, setDismissedAt] = useState<string | null>(null)
  const [exit, setExit] = useState<{ at: string; height: number } | null>(null)
  const height = useRef(0)
  const [progress] = useState(() => new Animated.Value(1))
  const completedAt = phase === 'done' && status.kind === 'active' ? status.lastSyncAt : null
  useEffect(() => {
    if (!completedAt) return
    let current = true
    const timer = setTimeout(() => {
      void AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduceMotion) => {
        if (!current) return
        if (reduceMotion || height.current === 0) {
          setDismissedAt(completedAt)
          return
        }
        setExit({ at: completedAt, height: height.current })
        Animated.timing(progress, {
          toValue: 0, duration: t.duration.medium, easing: Easing.out(Easing.cubic), useNativeDriver: false,
        }).start(({ finished }) => { if (finished && current) setDismissedAt(completedAt) })
      })
    }, 4_000)
    return () => {
      current = false
      clearTimeout(timer)
      progress.stopAnimation()
      progress.setValue(1)
    }
  }, [completedAt, progress, t.duration.medium])

  if (status.kind !== 'active' || phase === 'idle' || (completedAt && completedAt === dismissedAt)) return null
  const working = phase === 'checking' || phase === 'uploading'
  const closing = exit && exit.at === completedAt ? exit : null
  const foreground = t.colors.textAccent
  return <Animated.View style={closing ? {
    height: progress.interpolate({ inputRange: [0, 1], outputRange: [0, closing.height] }),
    opacity: progress,
    overflow: 'hidden',
  } : undefined}>
    <View onLayout={(event) => { if (!closing) height.current = event.nativeEvent.layout.height }}
      style={{ paddingBottom: t.space[6] }}>
      <View accessibilityLiveRegion="polite" style={{
        flexDirection: 'row', alignItems: 'center', gap: t.space[2], padding: t.space[3],
        backgroundColor: t.colors.accentMuted, borderRadius: t.radius.element,
      }}>
        {working ? <ActivityIndicator accessible={false} color={foreground} />
          : <Icon name={phase === 'done' ? 'done' : 'repeat'} color={foreground} />}
        <Text variant="footnote" style={{ flex: 1, color: foreground }}>{status.message}</Text>
      </View>
    </View>
  </Animated.View>
}
