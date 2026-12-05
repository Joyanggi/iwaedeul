import { Image } from 'react-native'
import otter from '../../assets/habit-otter.png'

export function HabitOtter({ size }: { size: number }) {
  return <Image source={otter} accessible={false} resizeMode="contain" style={{ width: size, height: size }} />
}
