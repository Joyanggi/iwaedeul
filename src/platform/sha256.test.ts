import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import { hashRecord, pkceChallenge } from './sha256'

it('기기에서 쓸 SHA-256이 한글과 이모지의 UTF-8 지문을 정확히 계산한다', async () => {
  const text = '{"note":"운동 🏋️","empty":null}'
  await expect(hashRecord(text)).resolves.toBe(createHash('sha256').update(text).digest('hex'))
})

it('RFC 7636 예제의 S256 PKCE 챌린지를 생성한다', async () => {
  await expect(pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).resolves
    .toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM')
})
