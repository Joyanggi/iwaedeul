import sha256 from 'node-forge/lib/sha256'

export async function hashRecord(text: string): Promise<string> {
  const hash = sha256.create()
  hash.update(text, 'utf8')
  return hash.digest().toHex()
}
