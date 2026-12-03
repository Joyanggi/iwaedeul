import sha256 from 'node-forge/lib/sha256'

export async function hashRecord(text: string): Promise<string> {
  const hash = sha256.create()
  hash.update(text, 'utf8')
  return hash.digest().toHex()
}

export async function pkceChallenge(verifier: string) {
  const hex = await hashRecord(verifier)
  const bytes = Array.from({ length: hex.length / 2 }, (_, index) => Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16))
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}
