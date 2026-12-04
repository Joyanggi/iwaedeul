const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
// Drizzle 마이그레이션(.sql)을 소스로 묶는다
config.resolver.sourceExts.push('sql')
config.resolver.assetExts.push('db')

module.exports = config
