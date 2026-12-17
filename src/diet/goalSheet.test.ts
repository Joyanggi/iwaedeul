import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// 네이티브 시트의 실제 위치와 스와이프는 실기기에서 확인한다.
const diet = readFileSync('src/app/(tabs)/diet.tsx', 'utf8')
const sheet = readFileSync('src/ui/PageSheet.tsx', 'utf8')
const fields = readFileSync('src/ui/Fields.tsx', 'utf8')

describe('하루 목표 시트 연결 (#162)', () => {
  it('선택 줄의 제목이 접근성 이름 외에 화면에도 보인다', () => {
    for (const title of ['성별', '주 운동 횟수', '목표']) {
      expect(diet.includes(`<LabeledSegmented label="${title}"`)).toBe(true)
    }
    const group = fields.slice(fields.indexOf('function LabeledSegmented'), fields.indexOf('function LabeledField'))
    expect(group).toMatch(/<Text [^>]*>\{label\}<\/Text>/)
    expect(group).toContain('<Segmented label={label}')
    expect(group).toContain('{hint}')
    expect(diet).toMatch(/label="주 운동 횟수" hint="[^"]+"/)
  })

  it('계산기 세 칸은 키보드가 뜨면 채우기까지, 직접 입력 두 칸은 위로 이동한다', () => {
    expect(diet.match(/onFocus=\{focusCalculator\}/g)).toHaveLength(3)
    expect(diet.match(/onFocus=\{focusGoals\}/g)).toHaveLength(2)
    expect(diet).toContain('keyboardScroll={keyboardScroll}')
    expect(fields).toContain('onFocus={onFocus}')
    expect(sheet).toMatch(/keyboardScroll === 'end'.*scrollToEnd\(/)
    expect(sheet).toMatch(/scrollTo\(\{ y: 0/)
    expect(sheet).toContain('paddingBottom: keyboardScroll ? keyboard : 0')
  })

  it('닫혀도 계산기 초안은 남고 목표 저장에는 열량·단백질만 들어간다', () => {
    const screen = diet.slice(diet.indexOf('export default function DietScreen'))
    expect(screen).toContain('useState<CalculatorDraft>')
    expect(screen).toMatch(/draft=\{draft\} close=.*setDraft\(input\)/)
    expect(diet).toMatch(/<PageSheet .*close=\{\(\) => close\(input\)\}/)
    expect(diet).toContain('<GoalCalculator draft={input} update={setInput}')
    for (const key of ['male', 'activity', 'goal', 'age', 'height', 'weight']) {
      expect(diet).toContain(`update({ ...draft, ${key} })`)
    }
    expect(diet).toContain('saveSetting(DIET_GOALS_KEY, next)')
    expect(diet).not.toMatch(/saveSetting\([^)]*draft/)
  })
})
