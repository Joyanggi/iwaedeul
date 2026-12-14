import { View } from 'react-native'
import { useTheme } from './theme'

const rotation = { right: '45deg', down: '135deg', left: '225deg', up: '315deg' } as const

export function Chevron({ direction = 'right', accented = false }: { direction?: keyof typeof rotation; accented?: boolean }) {
  const { colors } = useTheme()
  const color = accented ? colors.accent.text : colors.textSecondary
  return <View accessible={false} style={{
    width: 8, height: 8, borderTopWidth: 2, borderRightWidth: 2,
    borderColor: color, transform: [{ rotate: rotation[direction] }],
  }} />
}
