import { requireNativeView } from 'expo'
import { Platform, type ViewProps } from 'react-native'

export const NativeFormDemo = Platform.OS === 'ios'
  ? requireNativeView<ViewProps & { movement: string; playing: boolean }>('IwaedeulWorkoutDevice')
  : null
