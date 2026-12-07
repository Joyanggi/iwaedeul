import { Image } from 'react-native'
import base from '../../assets/mascot.png'
import best from '../../assets/mascot-best.png'

/** 이왜들 마스코트 번쩍이(케틀벨). 휴식 끝 포즈는 알림 썸네일이라 네이티브 모듈(RestMascot.png)에 있다 */
export function Mascot({ size, pose = 'base' }: { size: number; pose?: 'base' | 'best' }) {
  return <Image source={pose === 'best' ? best : base} accessible={false} resizeMode="contain" style={{ width: size, height: size }} />
}
