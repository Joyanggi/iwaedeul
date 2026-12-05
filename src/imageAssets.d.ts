declare module '*google-sign-in.png' {
  const source: number
  export default source
}

declare module '*.png' {
  const source: number
  export default source
}

declare module '*.jpg' {
  const source: import('react-native').ImageSourcePropType
  export default source
}
