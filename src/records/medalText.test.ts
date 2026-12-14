// PLAN v2.8 GR4 — 메달 글자·진열장·완료 보고 규칙(화면은 RTL이 없어 순수 함수와 소스 스캔으로 잠근다)
import { readFileSync, statSync } from 'node:fs'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { achievements, type Achievement } from '../core/achievements'
import { addDays } from '../core/dates'
import exercisesJson from '../data/exercises.json'
import { completedSession } from '../core/testFixtures'
import type { Exercise } from '../core/types'
import { earnedText, finishCaption, finishCheer, finishFigure, finishMedals, medalCaption, medalLabel, medalLines, nextText, remainText, representative, shelfRest, streakText, upcomingMedals } from './medalText'
/** 식단 메달 입력 없음 — 운동 메달만 보는 테스트 */
const NO_DIET = { plans: [], days: [] }

const never = () => false
const CATALOG = new Map((exercisesJson as unknown as Exercise[]).map((e) => [e.id, e]))
const incline = (date: string) => completedSession({ dayId: 'd1', date, weight: 40, onlyExercises: ['incline-chest-press'] })

describe('메달 글자 (v2.8 GR4, 10.1)', () => {
  // DS11: 이름 + 조건 두 줄("운동이 일상" / "운동 30번")을 그대로 읽는다
  it('보이스오버: 받은 메달 "열 번 출석, 운동 10번, 동메달, 받음, {날짜}", 잠금 "운동이 일상, 운동 30번, 아직 못 받음, 12번 남음"', () => {
    expect(medalLabel({ kind: 'workouts', value: 18 }, 10, '2026-12-07')).toBe('열 번 출석, 운동 10번, 동메달, 받음, 12월 7일 (월)')
    expect(medalLabel({ kind: 'workouts', value: 18 }, 30, null)).toBe('운동이 일상, 운동 30번, 아직 못 받음, 12번 남음')
  })

  it('메달 아래: 받음 "{n}{단위} · 동/은/금"(등급은 단계 위치 — 100번은 은), 잠금은 "{n}{단위}"만', () => {
    expect(medalCaption('workouts', 100, true)).toBe('100번 · 은')
    expect(medalCaption('workouts', 1000, true)).toBe('1,000번 · 금')
    expect(medalCaption('streak', 4, false)).toBe('4주')
  })
})

describe('진열장 (v2.8 GR4)', () => {
  it('운동 0번이면 각 종류에 잠금 메달 하나(다음 = 첫 단계) + 진행 0, 나머지는 "+n개"', () => {
    for (const a of achievements([], CATALOG, '2026-12-09', never, NO_DIET)) {
      expect(a.earned).toEqual([])
      expect(a.next).not.toBeNull()
      expect(a.value / a.next!).toBe(0)
      // 단계 수 - 1(다음 하나는 잠금으로 보인다). DS11 새 종류: 꾸준한 주 6단계, 다시 시작 3, 누적 무게·유산소·식단 5
      expect(shelfRest(a)).toBe({ workouts: 8, streak: 5, steadyWeeks: 5, comeback: 2, prs: 8, volume: 4, muscle: 2, cardio: 4, diet: 4 }[a.kind])
    }
  })

  it('1000번 이상이면 다음 메달 없이 "모든 단계를 받았어요", "+n개"도 없다', () => {
    const sessions = Array.from({ length: 1000 }, (_, i) => completedSession({ dayId: 'd1', date: addDays('2024-01-01', i), onlyExercises: ['incline-chest-press'] }))
    const a = achievements(sessions, CATALOG, addDays('2024-01-01', 999), never, NO_DIET).find((x) => x.kind === 'workouts')!
    expect(a.earned).toHaveLength(9)
    expect(a.next).toBeNull()
    expect(nextText(a)).toBe('모든 단계를 받았어요')
    expect(shelfRest(a)).toBe(0)
  })

  it('상세에서 고른 잠긴 단계는 그 단계까지 남은 양을 말한다(막대 a.value / tier와 같은 목표)', () => {
    const sessions = Array.from({ length: 35 }, (_, i) => completedSession({ dayId: 'd1', date: addDays('2026-01-01', i), onlyExercises: ['incline-chest-press'] }))
    const a = achievements(sessions, CATALOG, addDays('2026-01-01', 34), never, NO_DIET).find((x) => x.kind === 'workouts')!
    expect(a.next).toBe(50)
    expect(nextText(a)).toBe('운동 50번까지 15번')
    expect(nextText(a, 300)).toBe('운동 300번까지 265번')
  })
})

describe('완료 보고 새 메달 (v2.8 GR4)', () => {
  it('첫 운동: 운동 횟수 동메달 하나, 헤드라인이 말했으니 메달 아래 글자 없음', () => {
    const s = incline('2026-12-09')
    const medals = finishMedals([s], s, CATALOG, true)
    expect(medals).toEqual([{ kind: 'workouts', tier: 1 }])
    expect(finishCaption(medals[0], false)).toBeNull()
  })

  it('새 기록이 헤드라인을 차지하면 운동 횟수 메달 아래 글자를 보인다', () => {
    // DS11: 진열장·보이스오버와 같은 메달 이름
    expect(finishCaption({ kind: 'workouts', tier: 10 }, true)).toBe('열 번 출석 · 동메달')
    expect(finishCaption({ kind: 'streak', tier: 4 }, false)).toBe('불이 붙었어요 · 동메달')
  })

  it('기록 탭의 지난 운동(onDone 없음)에는 메달 줄이 없다', () => {
    const s = incline('2026-12-09')
    expect(finishMedals([s], s, CATALOG, false)).toEqual([])
  })

  // v2.9 DS5: cheer 식을 finishCheer로 꺼냈다(판정은 같다 — 메달은 조건에 더해질 뿐)
  it('진동(celebrate)은 한 곳에서 한 번 — 메달은 cheer 조건에 더해질 뿐 따로 부르지 않는다', () => {
    const src = readFileSync('src/session/FinishReport.tsx', 'utf8')
    expect(src.match(/celebrate\(\)/g)).toHaveLength(1)
    // ⑪(DS10)이 레벨 오름을 같은 판정에 더했다
    expect(src).toMatch(/const cheer = finishCheer\(\{ hasPr, milestone, weekDone, medals, levelUp \}\)/)
  })
})

describe('완료 화면 맨 위 그림 finishFigure (v2.9 DS5, 사람 결정 Q1 A·B)', () => {
  it('연속 주 2 이상이면 불꽃(마스코트가 사라지고 불꽃 + 숫자 배지), 2 미만이면 마스코트가 남는다', () => {
    expect(finishFigure({ streak: 2 })).toBe('flame')
    expect(finishFigure({ streak: 12 })).toBe('flame')
    expect(finishFigure({ streak: 1 })).toBe('mascot')
    expect(finishFigure({ streak: 0 })).toBe('mascot')
  })
  it('레벨이 오른 날은 연속 주와 상관없이 마스코트가 남는다(⑪이 levelUp을 넘긴다)', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 520 }), fc.boolean(), (streak, levelUp) => {
      expect(finishFigure({ streak, levelUp })).toBe(streak >= 2 && !levelUp ? 'flame' : 'mascot')
    }))
  })
})

describe('색종이·성공 진동 판정 finishCheer (v2.9 DS5, 9.1)', () => {
  const plain = { hasPr: false, milestone: false, weekDone: false, medals: [] }
  it('연속 3주인 평범한 날(새 기록·이정표·주 목표·새 메달·레벨 오름 없음)은 false — 입력에 연속 주가 없다', () => {
    expect(finishCheer(plain)).toBe(false)
    expect(finishCheer({ ...plain, levelUp: false })).toBe(false)
    expect(readFileSync('src/records/medalText.ts', 'utf8')).not.toMatch(/finishCheer = \(\{[^}]*streak/)
  })
  it('새 기록·이정표·주 목표·새 메달 중 하나라도 있으면 true, 레벨 오름만 있어도 true', () => {
    expect(finishCheer({ ...plain, hasPr: true })).toBe(true)
    expect(finishCheer({ ...plain, milestone: true })).toBe(true)
    expect(finishCheer({ ...plain, weekDone: true })).toBe(true)
    expect(finishCheer({ ...plain, medals: [{ kind: 'streak', tier: 4 }] })).toBe(true)
    expect(finishCheer({ ...plain, levelUp: true })).toBe(true)
  })
  it('속성: 다섯 가지 중 하나라도 참일 때만 true', () => {
    fc.assert(fc.property(fc.boolean(), fc.boolean(), fc.boolean(), fc.boolean(), fc.boolean(), (hasPr, milestone, weekDone, medal, levelUp) => {
      const medals = medal ? [{ kind: 'workouts' as const, tier: 10 }] : []
      expect(finishCheer({ hasPr, milestone, weekDone, medals, levelUp })).toBe(hasPr || milestone || weekDone || medal || levelUp)
    }))
  })
})

// ─── PLAN v2.9 DS11 진열장·그림 ───
const ach = (a: Partial<Achievement> & Pick<Achievement, 'kind'>): Achievement => ({ value: 0, reached: null, earned: [], next: 1, ...a })

describe('메달 두 줄·곧 받을 메달·주 연속 문장 (PLAN v2.9 DS11)', () => {
  it('medalLines: 이름 + 조건, 이름이 곧 조건이면 한 줄, 누적 무게는 둘째 줄이 비유', () => {
    expect(medalLines({ kind: 'workouts' }, 30)).toEqual({ name: '운동이 일상', detail: '운동 30번' })
    expect(medalLines({ kind: 'steadyWeeks' }, 4)).toEqual({ name: '꾸준한 주 4번', detail: null })
    expect(medalLines({ kind: 'volume' }, 1000)).toEqual({ name: '누적 1톤', detail: '경차 1대를 들어 올린 셈이에요' })
    expect(medalLines({ kind: 'muscle', muscle: '가슴' }, 500)).toEqual({ name: '가슴 단골', detail: '가슴 500세트' })
    expect(medalLabel({ kind: 'cardio', value: 30 }, 60, null)).toBe('유산소 1시간, 아직 못 받음, 0.5시간 남음')
  })

  it('곧 받을 메달: 기록 0이면 앞 종류 셋의 첫 단계(운동 횟수 1번·주 연속 2주·꾸준한 주 1번)', () => {
    const list = upcomingMedals(achievements([], CATALOG, '2026-12-09', never, NO_DIET))
    expect(list.map((a) => [a.kind, a.next])).toEqual([['workouts', 1], ['streak', 2], ['steadyWeeks', 1]])
  })

  it('곧 받을 메달: value ÷ next가 큰 순 3개, 종류마다 하나 — 부위는 비율이 가장 큰 부위 하나만', () => {
    const list = [ach({ kind: 'workouts', value: 12, next: 30 }), ach({ kind: 'volume', value: 900, next: 1000 }),
      ach({ kind: 'muscle', muscle: '가슴', value: 95, next: 100 }), ach({ kind: 'muscle', muscle: '등', value: 90, next: 100 }),
      ach({ kind: 'diet', value: 3, next: 7 }), ach({ kind: 'comeback', value: 5, next: null })]
    expect(upcomingMedals(list).map((a) => a.muscle ?? a.kind)).toEqual(['가슴', 'volume', 'diet'])
  })

  it('remainText: "2주 남았어요", 톤은 올려서', () => {
    expect(remainText(ach({ kind: 'streak', value: 2, next: 4 }))).toBe('2주 남았어요')
    expect(remainText(ach({ kind: 'volume', value: 9_950, next: 10_000 }))).toBe('0.1톤 남았어요')
  })

  it('대표 메달(지휘자 결정 B): 받은 가장 높은 단계와 그날, 받은 게 없으면 다음 단계(잠금)', () => {
    expect(representative(ach({ kind: 'workouts', value: 35, earned: [{ tier: 1, date: '2026-10-01' }, { tier: 30, date: '2026-11-28' }], next: 50 })))
      .toEqual({ tier: 30, date: '2026-11-28' })
    expect(representative(ach({ kind: 'comeback', value: 0, next: 1 }))).toEqual({ tier: 1, date: null })
  })

  it('받은 칸 셋째 줄: "11월 28일 · 동" — 시안의 날짜에 등급 글자를 붙인다(색만으로 말하지 않는다)', () => {
    expect(earnedText('workouts', 30, '2026-11-28')).toBe('11월 28일 · 동')
    expect(earnedText('streak', 26, '2027-06-01')).toBe('6월 1일 · 금')
  })

  it('주 연속 줄: weekStreak 0·1 → 없음, 2 → "2주 연속 운동 중이에요"', () => {
    expect([0, 1].map(streakText)).toEqual([null, null])
    expect(streakText(2)).toBe('2주 연속 운동 중이에요')
  })
})

describe('메달 그림·진열장 소스 (PLAN v2.9 DS11)', () => {
  const medal = readFileSync('src/records/Medal.tsx', 'utf8')
  const shelf = readFileSync('src/records/Achievements.tsx', 'utf8')
  it('모양은 MEDAL_GROUP 표 하나로 고르고, 묶음 넷이 원·방패·둥근 사각·물결 그림이다', () => {
    expect(medal).toMatch(/SHAPE\[MEDAL_GROUP\[kind\]\]/)
    for (const shape of ['shield', 'rounded', 'wave']) for (const layer of ['face', 'shade', 'light']) {
      expect(medal).toContain(`assets/medal/${layer}-${shape}.png`)
      expect(statSync(`assets/medal/${layer}-${shape}.png`).size).toBeLessThanOrEqual(100_000)
    }
  })
  it('잠금: 리본·빛 없이 가운데 종류 그림을 흐리게(자물쇠로 바꾸지 않는다) + 자물쇠 배지 — 흑백에서도 리본·배지로 갈린다', () => {
    expect(medal).toMatch(/\{earned && <Image source=\{ribbon\}/)
    expect(medal).toMatch(/\{earned && <Image source=\{shape\.light\}/)
    expect(medal).toMatch(/<Icon name=\{SYMBOL\[kind\]\}/)
    expect(medal).not.toMatch(/earned \? SYMBOL\[kind\] : 'lock'/)
    expect(medal).toMatch(/\{!earned && <View[\s\S]*?<Icon name="lock"/)
    // 흐린 정도는 palette.test의 "잠금 면 위 흐린 각인(55%, 0x8C) ≥ 2"가 잰 값과 같아야 한다
    const dim = Number(medal.match(/LOCKED_SYMBOL_OPACITY = ([\d.]+)/)![1])
    expect(Math.round(dim * 255).toString(16)).toBe('8c')
  })
  it('단계 숫자는 글자로 얹고(그림에 굽지 않는다) 크기 56 미만이면 생략, 단위는 주 연속 "주"·누적 무게 "t"·유산소 "h"만(시안·지휘자 결정)', () => {
    expect(medal).toMatch(/size >= NUMBER_MIN_SIZE && <Text/)
    expect(medal).toMatch(/const NUMBER_MIN_SIZE = 56/)
    expect(medal).toMatch(/FACE_UNIT: Partial<Record<AchievementKind, string>> = \{ streak: '주', volume: 't', cardio: 'h' \}/)
    expect(medal).toMatch(/\{tierNumber\(kind, tier\)\}\{FACE_UNIT\[kind\] \?\? ''\}/)
  })
  it('리본은 역할 색 — 테마에 고정 hex는 새 기록 보라 하나뿐, 부위 메달은 부위 색', () => {
    expect(medal).toMatch(/c\.chartPart\[part\]\.fill/)
    // 부위 이름을 안 넘기면 리본이 회색(borderEmphasized)으로 떨어진다 — 완료 화면도 넘긴다
    expect(readFileSync('src/session/FinishReport.tsx', 'utf8')).toMatch(/<Medal kind=\{m\.kind\} muscle=\{m\.muscle\}/)
    expect(readFileSync('src/ui/tokens.ts', 'utf8').match(/ribbon: \{[^}]*\}/g)).toEqual(["ribbon: { prs: '#8A4FD8' }", "ribbon: { prs: '#9B66E6' }"])
  })
  it('묶음 안은 종류마다 대표 메달 한 칸(셋이 한 줄) + 머리 오른쪽 "받은 메달 n개", 단계 전부는 상세 시트의 작은 메달 줄(지휘자 결정 B)', () => {
    expect(shelf).toMatch(/const \{ tier, date \} = representative\(a\)/)
    expect(shelf).toMatch(/trailing=\{<Text[^>]*>받은 메달 \{count\}개<\/Text>\}/)
    expect(shelf).toMatch(/achievementTiers\(a\.kind\)\.map\(\(step\)/)
    expect(shelf).toMatch(/<ProgressBar value=\{a\.value \/ tier\} color=\{ribbonColor\(t\.colors, a\.kind, a\.muscle\)\}/)
    // 33.33% 칸 셋 + Panel gap 12는 100%를 넘는다 — 곧 받을 메달 Panel은 가로 gap 0, 묶음 줄은 gap 없는 View
    expect(shelf.match(/<Panel style=\{\{ flexDirection: 'row'[^}]*columnGap: 0/g)).toHaveLength(1)
    expect(shelf).toMatch(/<View style=\{\{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', rowGap: t\.space\[3\] \}\}>/)
    // 상세 막대(a.value / tier)와 글자가 같은 단계를 말한다
    expect(shelf.match(/nextText\(a, tier\)/g)).toHaveLength(2)
    // 잠금 칸의 막대도 같은 값을 글자로("2주 남았어요")
    expect(shelf.match(/\{remainText\(a\)\}/g)).toHaveLength(2)
  })
  it('시안대로: 묶음은 카드 없이 화면 바탕 위(부위 접기만 카드), 받은 날 줄은 초록 글자(success)', () => {
    expect(shelf).toMatch(/<Section key=\{group\} card=\{false\} title=\{GROUP_TITLE\[group\]\}/)
    expect(shelf).toMatch(/<Section><Collapsible title=\{`부위별 누적 세트/)
    expect(shelf).toMatch(/<Text variant="caption" tone="success" strong numeric[^>]*>\{earnedText\(/)
    expect(shelf).not.toMatch(/tone="accent"/)
    const section = readFileSync('src/ui/Section.tsx', 'utf8')
    expect(section).toMatch(/: <SurfaceContext\.Provider value="body">\{children\}<\/SurfaceContext\.Provider>/)
  })
  it('식단 메달 토스트: 저장한 날을 넣어 다시 정규화한 식단과 전을 비교, 위쪽(safe area 아래)에 1.5초, 누름을 막지 않는다', () => {
    const tab = readFileSync('src/app/(tabs)/diet.tsx', 'utf8')
    expect(tab).toMatch(/const after = buildDietData\(\{ \.\.\.dietArgs, rawDays: \[\.\.\.dietArgs\.rawDays\.filter\(\(d\) => d\.date !== date\), saved\] \}\)/)
    expect(tab).toMatch(/newDietTier\(\{ plans: diet\.plans, days: diet\.days \}, \{ plans: after\.plans, days: after\.days \}\)/)
    const toast = readFileSync('src/ui/Toast.tsx', 'utf8')
    expect(toast).toMatch(/top: insets\.top \+ t\.space\[2\]/)
    expect(toast).toMatch(/const SHOWN_MS = 1500/)
    expect(toast).toMatch(/pointerEvents="none"/)
    expect(toast).toMatch(/announceForAccessibility\(text\)/)
  })
  it('진열장: 주 연속 줄 → 곧 받을 메달 → 묶음 넷(꾸준함·힘·몸·식단), 새 전체 조회 없이 tables에서', () => {
    expect(shelf.indexOf('{streak &&')).toBeLessThan(shelf.indexOf('title="곧 받을 메달"'))
    expect(shelf.indexOf('title="곧 받을 메달"')).toBeLessThan(shelf.indexOf('GROUPS.map'))
    expect(shelf).toMatch(/steady: '꾸준함', strength: '힘', body: '몸', diet: '식단'/)
    expect(shelf).toMatch(/buildDietData\(\{ plans: tables\.dietPlans, rawDays: tables\.dietDays/)
    expect(shelf).not.toMatch(/readAllTables|useRecords\(/)
  })
})
