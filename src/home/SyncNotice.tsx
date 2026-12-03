import { useEffect, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { useCloudStatus } from '../state/cloudSync'
import { Text, useTheme } from '../ui'

export function SyncNotice() {
  const t = useTheme()
  const { phase, status } = useCloudStatus()
  const [dismissedAt, setDismissedAt] = useState<string | null>(null)
  const completedAt = phase === 'done' && status.kind === 'active' ? status.lastSyncAt : null
  useEffect(() => {
    if (!completedAt) return
    const timer = setTimeout(() => setDismissedAt(completedAt), 4_000)
    return () => clearTimeout(timer)
  }, [completedAt])

  if (status.kind !== 'active' || phase === 'idle' || (completedAt && completedAt === dismissedAt)) return null
  const working = phase === 'checking' || phase === 'uploading'
  const colors = t.colors[phase === 'done' ? 'success' : phase === 'error' || phase === 'offline' ? 'warning' : 'info']
  return <View accessibilityLiveRegion="polite" style={{
    flexDirection: 'row', alignItems: 'center', gap: t.space[2], padding: t.space[3],
    backgroundColor: colors.muted, borderRadius: t.radius.element,
  }}>
    {working && <ActivityIndicator accessible={false} color={colors.onMuted} />}
    <Text variant="footnote" style={{ flex: 1, color: colors.onMuted }}>{status.message}</Text>
  </View>
}
