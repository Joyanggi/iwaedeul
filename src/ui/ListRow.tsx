import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { Badge } from './Badge'
import { Chevron } from './Chevron'
import { Icon, type IconName } from './Icon'
import { Text, type TextTone } from './Text'
import { useTheme } from './theme'

type Props = {
  title: string
  /** 제목 위 작은 글(다음 운동 카드의 "다음 운동" — 시안은 위 작은 글, 아래 이름) */
  overline?: string
  description?: string
  /** 설명 아래 칩 줄(플랜 목록 "주 3번 · 약 45분") — 글자만, 읽기 이름에 같이 들어간다 */
  chips?: string[]
  value?: string
  valueTone?: TextTone
  onPress?: () => void
  control?: ReactNode
  /** 둥근 네모 칸 안의 아이콘(애슬로직 마이 "알림 설정" 칸) */
  icon?: IconName
  /** icon 자리에 아이콘 대신 그리는 것(식단 끼니 원 등) */
  leading?: ReactNode
  checked?: boolean
  selected?: boolean
  radio?: boolean
  /** 보이스오버 이름을 화면 글과 다르게(좁은 값 칸을 줄여 쓴 줄 — 식단 최근 몸무게). 없으면 제목·설명·값을 잇는다 */
  accessibilityLabel?: string
}

export function ListRow({ title, overline, description, chips, value, valueTone = 'secondary', onPress, control, icon, leading, checked, selected, radio, accessibilityLabel }: Props) {
  const t = useTheme()
  const label = accessibilityLabel ?? [overline, title, description, chips?.join(' · '), value].filter(Boolean).join(', ')
  const marked = radio ? selected ?? false : checked
  const role = radio || checked === undefined ? 'button' : 'checkbox'
  const row = (
    <View style={{
      minHeight: t.size.listRow,
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space[3],
      paddingHorizontal: t.space[4],
      paddingVertical: t.space[3],
    }}>
      {leading ?? (icon && <View style={{ width: t.space[9], height: t.space[9], borderRadius: t.radius.tile, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.bgRow }}>
        <Icon name={icon} size={t.type.body} color={selected ? t.colors.accent.text : t.colors.textSecondary} />
      </View>)}
      <View style={{ flex: 1, minWidth: 0, gap: t.space[1] }}>
        {overline && <Text variant="caption" tone="secondary">{overline}</Text>}
        <Text tone={selected ? 'accent' : 'primary'} strong={selected || overline !== undefined}>{title}</Text>
        {description && <Text variant="footnote" tone="secondary">{description}</Text>}
        {chips && chips.length > 0 && <View accessible={false} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[1.5], marginTop: t.space[0.5] }}>
          {chips.map((chip) => <Badge key={chip} label={chip} />)}
        </View>}
      </View>
      {value !== undefined && <Text numeric tone={valueTone} style={{ flexShrink: 1, maxWidth: '46%', textAlign: 'right' }}>{value}</Text>}
      {control}
      {onPress && marked === undefined && <Chevron />}
      {marked !== undefined && <View accessible={false} style={{
        height: t.space[5], width: t.space[5], borderRadius: t.radius.pill,
        borderWidth: 1.5, borderColor: marked ? t.colors.accent.fill : t.colors.borderEmphasized,
        backgroundColor: marked ? t.colors.accent.fill : 'transparent',
        alignItems: 'center', justifyContent: 'center',
      }}>
        {marked && <View style={{
          width: t.space[1.5], height: t.space[2], borderRightWidth: 2, borderBottomWidth: 2,
          borderColor: t.colors.onAccent, transform: [{ rotate: '45deg' }],
        }} />}
      </View>}
    </View>
  )
  // 줄 사이 구분선은 없다 — 위아래 여백이 줄을 나눈다(설정 앱식 묶음 목록을 걷어냄, #162 사람 결정 2026-12-17)
  return onPress
    ? <Pressable accessibilityRole={role} accessibilityLabel={label}
        accessibilityState={radio || checked === undefined ? { selected } : { checked }} onPress={onPress}
        style={({ pressed }) => ({ backgroundColor: pressed ? t.colors.overlayPressed : selected ? t.colors.accent.soft : 'transparent' })}>{row}</Pressable>
    : row
}
