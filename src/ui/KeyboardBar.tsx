import type { ReactNode } from 'react'
import { InputAccessoryView, Platform, View } from 'react-native'
import { SurfaceContext, useTheme } from './theme'

/**
 * 숫자 키보드 위 도구 줄(PLAN v2.9 결정 19) — iOS InputAccessoryView. 입력칸의 accessoryId(inputAccessoryViewID)에 같은 id를 준다.
 * 안드로이드에는 이 뷰가 없어 그리지 않는다. 화면 바탕 면이라 안의 보조 버튼 면이 카드색이 된다
 */
export function KeyboardBar({ id, children }: { id: string; children: ReactNode }) {
  const t = useTheme()
  if (Platform.OS !== 'ios') return null
  return <InputAccessoryView nativeID={id} backgroundColor={t.colors.bgBody}>
    <SurfaceContext.Provider value="body">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], paddingHorizontal: t.space[4], paddingVertical: t.space[1] }}>{children}</View>
    </SurfaceContext.Provider>
  </InputAccessoryView>
}
