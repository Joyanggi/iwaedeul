import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { FONT_LICENSE } from './fontLicense'

// PLAN v2.9 23.3 RF3: 앱에 들어가는 라이선스 상수 = 레포에 넣은 라이선스 파일(네이버 원문)
describe('#152 RF3 글꼴 라이선스 전문', () => {
  const file = readFileSync('assets/fonts/LICENSE-NanumFont.txt', 'utf8')
  it('fontLicense.ts의 글 = assets/fonts/LICENSE-NanumFont.txt의 글', () => {
    expect(FONT_LICENSE + '\n').toBe(file)
  })
  it('전문은 저작권 줄·OFL 1.1·나눔스퀘어라운드 이름·1~5절(허가·종료·면책)을 모두 담는다', () => {
    expect(FONT_LICENSE).toMatch(/^1\. 라이선스\nCopyright \(c\) 2010, NAVER Corporation/)
    expect(FONT_LICENSE).toContain('This Font Software is licensed under the SIL Open Font License, Version 1.1.')
    expect(FONT_LICENSE).toContain('NanumSquareRound')
    for (const heading of ['2. PREAMBLE (전문)', '3. PERMISSION & CONDITIONS (허가 및 조건)', '4. TERMINATION (계약의 종료)', '5. DISCLAIMER (면책조항)']) {
      expect(FONT_LICENSE).toContain(heading)
    }
  })
})
