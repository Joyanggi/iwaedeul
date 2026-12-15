import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import { useSurface, useTheme } from './theme'

const symbols = {
  add: { ios: 'plus', android: 'add' },
  remove: { ios: 'minus', android: 'remove' },
  multiSelect: { ios: 'checklist', android: 'checklist' },
  more: { ios: 'ellipsis', android: 'more_horiz' },
  close: { ios: 'xmark', android: 'close' },
  circle: { ios: 'circle', android: 'radio_button_unchecked' },
  done: { ios: 'checkmark', android: 'check' },
  strength: { ios: 'dumbbell.fill', android: 'fitness_center' },
  target: { ios: 'scope', android: 'my_location' },
  core: { ios: 'figure.core.training', android: 'self_improvement' },
  cardio: { ios: 'figure.run', android: 'directions_run' },
  play: { ios: 'play.fill', android: 'play_arrow' },
  pause: { ios: 'pause.fill', android: 'pause' },
  timer: { ios: 'timer', android: 'timer' },
  routine: { ios: 'list.bullet', android: 'list' },
  single: { ios: 'rectangle.portrait', android: 'crop_portrait' },
  previous: { ios: 'chevron.left', android: 'chevron_left' },
  next: { ios: 'chevron.right', android: 'chevron_right' },
  calendar: { ios: 'calendar', android: 'calendar_today' },
  star: { ios: 'star', android: 'star_outline' },
  starFill: { ios: 'star.fill', android: 'star' },
  info: { ios: 'info.circle', android: 'info' },
  bell: { ios: 'bell', android: 'notifications_none' },
  health: { ios: 'heart.text.square', android: 'monitor_heart' },
  food: { ios: 'fork.knife', android: 'restaurant' },
  // 끼니(PLAN v2.9 4절) — 끼니 이름으로 고른다(src/diet/mealLook.ts)
  breakfast: { ios: 'sunrise.fill', android: 'wb_twilight' },
  lunch: { ios: 'sun.max.fill', android: 'wb_sunny' },
  dinner: { ios: 'moon.stars.fill', android: 'nights_stay' },
  snack: { ios: 'cup.and.saucer.fill', android: 'local_cafe' },
  swap: { ios: 'arrow.left.arrow.right', android: 'swap_horiz' },
  up: { ios: 'arrow.up', android: 'arrow_upward' },
  down: { ios: 'arrow.down', android: 'arrow_downward' },
  grip: { ios: 'line.3.horizontal', android: 'drag_handle' },
  filter: { ios: 'line.3.horizontal.decrease', android: 'filter_list' },
  search: { ios: 'magnifyingglass', android: 'search' },
  repeat: { ios: 'arrow.triangle.2.circlepath', android: 'sync' },
  cloud: { ios: 'cloud', android: 'cloud_queue' },
  paste: { ios: 'doc.on.clipboard', android: 'content_paste' },
  share: { ios: 'square.and.arrow.up', android: 'ios_share' },
  eye: { ios: 'eye', android: 'visibility' },
  eyeOff: { ios: 'eye.slash', android: 'visibility_off' },
  chart: { ios: 'chart.bar', android: 'bar_chart' },
  edit: { ios: 'pencil', android: 'edit' },
  lighter: { ios: 'arrow.down.circle', android: 'arrow_circle_down' },
  trash: { ios: 'trash', android: 'delete_outline' },
  skip: { ios: 'forward.end', android: 'skip_next' },
  trophy: { ios: 'trophy.fill', android: 'emoji_events' },
  flame: { ios: 'flame.fill', android: 'local_fire_department' },
  figure: { ios: 'figure.strengthtraining.traditional', android: 'fitness_center' },
  // 플랜 카드 장소 칩 "집 · 덤벨"(#150 PF1)
  home: { ios: 'house', android: 'home' },
  lock: { ios: 'lock.fill', android: 'lock' },
  // 메달 가운데 그림(PLAN v2.9 DS11 새 종류): 누적 무게·꾸준한 주·다시 시작·유산소·식단
  weight: { ios: 'scalemass.fill', android: 'scale' },
  weekCheck: { ios: 'calendar.badge.checkmark', android: 'event_available' },
  comeback: { ios: 'arrow.counterclockwise', android: 'replay' },
  heart: { ios: 'heart.fill', android: 'favorite' },
  leaf: { ios: 'leaf.fill', android: 'eco' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning' },
  // #162 4차 운동 중 아래 줄(애슬로직): 운동 설정 · 반복수 카운트(템포)
  settings: { ios: 'gearshape.fill', android: 'settings' },
  tempo: { ios: 'metronome.fill', android: 'av_timer' },
} satisfies Record<string, SymbolViewProps['name']>

export type IconName = keyof typeof symbols

export function Icon({ name, color, size }: { name: IconName; color?: string; size?: number }) {
  const t = useTheme()
  const onHero = useSurface() === 'hero'
  return <SymbolView name={symbols[name]} size={size ?? t.type.body} tintColor={color ?? (onHero ? t.colors.onAccent : t.colors.textSecondary)} accessible={false} />
}
