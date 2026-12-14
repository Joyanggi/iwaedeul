import { useSyncExternalStore } from 'react'
import { AccessibilityInfo } from 'react-native'

// iOS 손쉬운 사용 › 볼드체 텍스트. 글꼴을 PostScript 이름으로 고르면 이 설정이 저절로 걸리지 않아 faceFor가 한 벌 올린다(#152, 지휘자 결정).
// Text가 수백 개라 구독은 앱에 하나만 두고 useSyncExternalStore로 나눠 읽는다 — 켜진 채로 설정을 바꿔도 바로 다시 그린다
let bold = false
const boldListeners = new Set<() => void>()
const update = (value: boolean) => {
  if (value === bold) return
  bold = value
  for (const listener of boldListeners) listener()
}
void AccessibilityInfo.isBoldTextEnabled().then(update).catch(() => undefined)
AccessibilityInfo.addEventListener('boldTextChanged', update)
const watchBold = (listener: () => void) => {
  boldListeners.add(listener)
  return () => { boldListeners.delete(listener) }
}

export const useBoldText = () => useSyncExternalStore(watchBold, () => bold)
