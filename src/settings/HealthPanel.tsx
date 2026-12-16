import { useEffect, useState } from 'react'
import { Alert, AppState, Switch } from 'react-native'
import { healthWorkoutStatus, setHealthWorkoutSync } from '../platform/workoutDevice'
import { ListRow, Section, useTheme } from '../ui'
import { IconTile } from './IconTile'

export function HealthPanel() {
  const t = useTheme()
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState(healthWorkoutStatus)
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') setStatus(healthWorkoutStatus())
    })
    return () => listener.remove()
  }, [])
  if (status === 'unsupported') return null

  async function toggle(enabled: boolean) {
    setBusy(true)
    try {
      if (!await setHealthWorkoutSync(enabled)) {
        Alert.alert('운동 쓰기를 허용해 주세요', '건강 앱의 앱 접근 설정에서 이왜들의 운동 쓰기를 허용할 수 있어요.')
      }
    } catch {
      Alert.alert('연동을 설정하지 못했어요', '건강 앱의 운동 쓰기 권한을 확인해 주세요.')
    } finally { setStatus(healthWorkoutStatus()); setBusy(false) }
  }

  return <Section title="연동">
    <ListRow title="Apple 건강" leading={<IconTile name="health" />} divider={false}
      control={<Switch accessibilityLabel="Apple 건강에 완료 운동 저장" value={status === 'on'} disabled={busy}
        onValueChange={(enabled) => { void toggle(enabled) }} trackColor={{ true: t.colors.accent.fill }} />} />
  </Section>
}
