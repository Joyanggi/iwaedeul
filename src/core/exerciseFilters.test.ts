import { describe, expect, it } from 'vitest'
import { equipmentTags, filterMuscleName } from './exerciseFilters'

describe('운동 카탈로그 필터', () => {
  it('복수 기구를 각각 고를 수 있고, 빈 기구 정보는 선택지에 들어가지 않는다', () => {
    expect(equipmentTags(' 덤벨 · 케이블 · ')).toEqual(['덤벨', '케이블'])
    expect(equipmentTags(undefined)).toEqual([])
  })

  it('같은 부위의 번들·공용 DB 표기를 합치되 세부 부위는 보존한다', () => {
    expect(filterMuscleName(' 대퇴사두근 ')).toBe('대퇴사두')
    expect(filterMuscleName('복근·코어')).toBe('코어')
    expect(filterMuscleName('상부가슴')).toBe('상부가슴')
  })
})
