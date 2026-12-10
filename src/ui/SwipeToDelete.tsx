import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Animated, PanResponder, Pressable, View } from 'react-native'
import { Icon } from './Icon'
import { MIN_TOUCH, useTheme } from './theme'

const TRASH_WIDTH = 72

function settle(offset: Animated.Value) {
  offset.flattenOffset()
  offset.stopAnimation((value) => Animated.spring(offset, { toValue: value > TRASH_WIDTH / 2 ? TRASH_WIDTH : 0, useNativeDriver: false, bounciness: 0 }).start())
}

/**
 * 목록 항목을 오른쪽으로 밀면 왼쪽에 휴지통이 드러난다(세트 칸·루틴 카드 공용 — UI-STANDARD "조작과 아이콘").
 * 휴지통을 누르면 먼저 닫고 `onDelete`를 부른다(확인 절차는 부르는 쪽 몫). 보이스오버에서는 휴지통이 늘 버튼으로 잡힌다.
 * `enabled`가 꺼져도 같은 트리를 그려 안쪽 상태(펼침 등)가 날아가지 않는다. 휴지통 면은 항목 전체 높이이고,
 * 긴 항목은 `iconAlign="top"`으로 아이콘을 맨 위 제목 줄 높이에 둔다.
 */
export function SwipeToDelete({ label, onDelete, enabled = true, iconAlign = 'center', flat = false, children }: {
  /** 보이스오버가 읽는 휴지통 버튼 이름(예: "세트 2 삭제") */
  label: string
  onDelete: () => void
  enabled?: boolean
  iconAlign?: 'center' | 'top'
  /** 바깥 면이 이미 둥글게 잘려 있는 자리(목록 카드 안)에서는 모서리를 다시 깎지 않는다 */
  flat?: boolean
  children: ReactNode
}) {
  const t = useTheme()
  const [offset] = useState(() => new Animated.Value(0))
  // 오른쪽으로 밀면 왼쪽에 휴지통이 드러난다. 세로 스크롤과 다투지 않게 가로로 분명히 밀 때만 잡는다
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => enabled && Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderTerminationRequest: () => false,
    // 움직이기 시작한 자리(닫힘 0, 열림 TRASH_WIDTH)를 offset에 접어 두고 손가락 이동만 더한다
    onPanResponderGrant: () => offset.extractOffset(),
    onPanResponderMove: (_, g) => offset.setValue(g.dx),
    // 빠른 밀기는 move 이벤트가 거의 없이 끝날 수 있어 놓은 자리를 한 번 더 맞춘다
    onPanResponderRelease: (_, g) => { offset.setValue(g.dx); settle(offset) },
    onPanResponderTerminate: () => settle(offset),
  }), [offset, enabled])
  // 밀려 열린 채 꺼지면(사용 중 루틴이 바뀌는 경우) 닫는다
  useEffect(() => { if (!enabled) { offset.flattenOffset(); offset.setValue(0) } }, [enabled, offset])
  const removeNow = () => { offset.setValue(0); onDelete() }
  // 밀리지 않을 때는 감싸는 면이 안쪽 그림(그림자 등)을 자르지 않게 둔다 — 트리는 그대로다
  return <View style={enabled ? { borderRadius: flat ? 0 : t.radius.container, overflow: 'hidden' } : undefined}>
    {enabled && <Animated.View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: TRASH_WIDTH, opacity: offset.interpolate({ inputRange: [0, 12], outputRange: [0, 1], extrapolate: 'clamp' }) }}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={removeNow}
        style={{ flex: 1, alignItems: 'center', justifyContent: iconAlign === 'top' ? 'flex-start' : 'center', backgroundColor: t.colors.error.muted }}>
        <View style={iconAlign === 'top' ? { height: MIN_TOUCH, justifyContent: 'center' } : undefined}>
          <Icon name="trash" color={t.colors.error.onMuted} />
        </View>
      </Pressable>
    </Animated.View>}
    <Animated.View {...pan.panHandlers} style={{ transform: [{ translateX: offset.interpolate({ inputRange: [0, TRASH_WIDTH * 1.3], outputRange: [0, TRASH_WIDTH * 1.3], extrapolate: 'clamp' }) }] }}>{children}</Animated.View>
  </View>
}
