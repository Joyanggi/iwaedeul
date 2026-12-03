declare module 'node-forge/lib/sha256' {
  const sha256: {
    create(): {
      update(text: string, encoding: 'utf8'): void
      digest(): { toHex(): string }
    }
  }
  export default sha256
}
