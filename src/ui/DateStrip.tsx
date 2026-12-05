import { Pressable, View } from 'react-native'
import { Chevron } from './Chevron'
import { Text } from './Text'
import { MIN_TOUCH, useTheme } from './theme'

type Props = {
  label: string
  previousLabel: string
  nextLabel: string
  resetLabel: string
  onPrevious: () => void
  onNext: () => void
  onReset: () => void
}

export function DateStrip({ label, previousLabel, nextLabel, resetLabel, onPrevious, onNext, onReset }: Props) {
  const t = useTheme()
  const arrow = (direction: 'left' | 'right', accessibilityLabel: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => ({
      width: MIN_TOUCH, minHeight: MIN_TOUCH, borderRadius: t.radius.element,
      alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? t.colors.overlayPressed : 'transparent',
    })}>
      <Chevron direction={direction} accented />
    </Pressable>
  )
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', padding: t.space[1] }}>
      {arrow('left', previousLabel, onPrevious)}
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${resetLabel}로 이동`} onPress={onReset}
        style={{ flex: 1, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', gap: t.space[0.5], paddingHorizontal: t.space[1] }}>
        <Text strong numeric style={{ textAlign: 'center' }}>{label}</Text>
        <Text variant="caption1" tone="accent" style={{ textAlign: 'center' }}>{resetLabel}</Text>
      </Pressable>
      {arrow('right', nextLabel, onNext)}
    </View>
  )
}
