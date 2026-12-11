import { Image } from 'react-native'
import base from '../../assets/mascot.png'
import best from '../../assets/mascot-best.png'

/** 이왜들 마스코트 번쩍이(케틀벨) */
export function Mascot({ size, pose = 'base' }: { size: number; pose?: 'base' | 'best' }) {
  return <Image source={pose === 'best' ? best : base} accessible={false} resizeMode="contain" style={{ width: size, height: size }} />
}
