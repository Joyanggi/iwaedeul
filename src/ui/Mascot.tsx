import { Image } from 'react-native'
import base from '../../assets/mascot.png'
import best from '../../assets/mascot-best.png'
import level from '../../assets/mascot-level.png'

// scripts/blender/mascot.py가 만든다. 화면은 이 부품만 쓰고 PNG를 직접 읽지 않는다(PLAN v2.9 4.1)
const SOURCE = { base, best, level }

/** 이왜들 마스코트 번쩍이(케틀벨, v2.9 다듬음). 기본 · best = 환호(운동 완료) · level = 힘자랑(레벨 오름) */
export function Mascot({ size, pose = 'base' }: { size: number; pose?: keyof typeof SOURCE }) {
  return <Image source={SOURCE[pose]} accessible={false} resizeMode="contain" style={{ width: size, height: size }} />
}
