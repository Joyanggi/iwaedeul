import { Alert } from 'react-native'
import { GYMBOX_CHECKLIST, GYMBOX_START, gymboxPlan, gymboxSchedule, type GymboxFrequency } from '../core/gymbox'
import { exerciseLabel, settingValue } from '../core/readModel'
import type { Exercise, RoutineTemplate, SettingRow } from '../core/types'
import { saveSetting } from '../state/store'
import { Collapsible, ListRow, Section, Segmented, Text } from '../ui'
import { ButtonRow } from '../ui/Fields'
import { Panel } from '../ui/Panel'

export function GymboxProgram({ routine, settings, catalog, disabled }: {
  routine: RoutineTemplate
  settings: SettingRow[]
  catalog: Map<string, Exercise>
  disabled: boolean
}) {
  const frequency = settingValue<GymboxFrequency>(settings, 'gymboxFrequency', 4)
  const hip = settingValue(settings, 'gymboxHipThrust', false)
  const done = new Set(settingValue<string[]>(settings, 'gymboxMachineChecklist', []))
  const days = gymboxSchedule(routine, frequency)
  const weekdays = ['월', '화', '수', '목', '금', '토', '일']
  const safeSave = (key: string, value: unknown) => {
    try { saveSetting(key, value) } catch { Alert.alert('짐박스 설정을 저장하지 못했습니다.') }
  }

  return <>
    <Section title="짐박스 주간 계획"><Panel>
      {disabled ? <Text variant="footnote" tone="secondary">운동을 마치면 주간 계획을 바꿀 수 있습니다.</Text> : <Segmented values={['주 2회', '주 3회', '주 4회']} selectedIndex={frequency - 2}
        onChange={(i) => { if (i >= 0 && i <= 2) safeSave('gymboxFrequency', (i + 2) as GymboxFrequency) }} />}
      {days.map(({ day, weekday }) => <Collapsible key={day.id} title={`${weekdays[weekday] ?? ''} · ${day.name}`}>
        <Panel>
          <Text tone="secondary">{day.subtitle}</Text>
          {day.exercises.map((line) => <ListRow key={line.exerciseId} title={exerciseLabel(catalog, line.exerciseId)} description={line.note || undefined}
            value={`${line.sets} × ${line.repMin}~${line.repMax}`} />)}
        </Panel>
      </Collapsible>)}
      <Text variant="footnote" tone="secondary">정규 계획 {days.reduce((sum, { day }) => sum + [...gymboxPlan(day, '2026-12-21', hip).values()].reduce((n, sets) => n + sets, 0), 0)}세트</Text>
      <ButtonRow items={[{
        title: hip ? '힙 쓰러스트 포함 ✓' : '적응 후 힙 쓰러스트 포함',
        onPress: () => safeSave('gymboxHipThrust', !hip), disabled,
      }]} />
    </Panel></Section>
    <Section title="머신 적응"><Panel>
      <ListRow title={`1주차 · ${GYMBOX_START}~13`} description="종목당 1~2세트 · RIR 3~4 · 기구 세팅 기록" />
      <ListRow title="2주차 · 12월 14~20일" description="정규 세트의 약 75% · 대체 기구와 중량 확인" />
      <ListRow title="정규 · 12월 21일부터" description="회복과 발 상태 확인 · 하체 중량 제한 우선" />
      <Collapsible title={`기구 확인 ${GYMBOX_CHECKLIST.filter((id) => done.has(id)).length}/${GYMBOX_CHECKLIST.length}`}>
        {GYMBOX_CHECKLIST.map((id) => <ListRow key={id} title={exerciseLabel(catalog, id)} value={done.has(id) ? '✓' : '○'} onPress={() => {
          const next = new Set(done)
          if (next.has(id)) next.delete(id)
          else next.add(id)
          safeSave('gymboxMachineChecklist', [...next])
        }} />)}
      </Collapsible>
    </Panel></Section>
  </>
}
