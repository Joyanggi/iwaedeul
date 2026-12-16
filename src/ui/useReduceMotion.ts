import { useEffect, useState } from 'react'
import { AccessibilityInfo } from 'react-native'

// 앱을 켤 때 한 번 읽어 둔다 — 훅마다 첫 값을 true로 두면 막 열린 시트가 '동작 줄이기'로 그려져
// 열릴 때 애니메이션이 없었다(사람 지적 2026-12-16). 아직 모르면(켜자마자) 안전하게 true
let known: boolean | undefined
void AccessibilityInfo.isReduceMotionEnabled().then((value) => { known = value }).catch(() => undefined)
AccessibilityInfo.addEventListener('reduceMotionChanged', (value) => { known = value })

export function useReduceMotion() {
  const [reduceMotion, setReduceMotion] = useState(() => known ?? true)
  useEffect(() => {
    let active = true
    if (known === undefined) void AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (active) setReduceMotion(value) }).catch(() => undefined)
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion)
    return () => { active = false; subscription.remove() }
  }, [])
  return reduceMotion
}
