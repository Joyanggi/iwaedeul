import { SymbolView } from 'expo-symbols'
import { useTheme } from './theme'
import { useReduceMotion } from './useReduceMotion'

/**
 * 불꽃(PLAN v2.9 4절·9.3): 켜진 불꽃은 SF Symbols flame.fill 여러 색, 꺼진 불꽃은 flame 외곽선 textDisabled.
 * bounce면 한 번 튄다(이번 주 불꽃 켜짐·완료 화면 — DS5). 동작 줄이기에서는 튀지 않는다. 뜻은 옆 글자가 말한다(그림은 보이스오버에서 빠진다).
 */
export function Flame({ lit = true, size, bounce = false }: { lit?: boolean; size?: number; bounce?: boolean }) {
  const t = useTheme()
  const reduced = useReduceMotion()
  return <SymbolView name={lit ? 'flame.fill' : 'flame'} type={lit ? 'multicolor' : 'monochrome'} size={size ?? t.type.body}
    tintColor={lit ? t.colors.streak.fill : t.colors.textDisabled} accessible={false}
    animationSpec={lit && bounce && !reduced ? { effect: { type: 'bounce', wholeSymbol: true } } : undefined} />
}
