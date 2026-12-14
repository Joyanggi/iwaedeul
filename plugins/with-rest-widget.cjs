/* global require, module */
/* eslint @typescript-eslint/no-require-imports: off -- Expo loads local plugins with require(). */
const fs = require('node:fs')
const path = require('node:path')
const { withXcodeProject } = require('expo/config-plugins')

const name = 'WorkoutRest'
const attributes = 'WorkoutRestAttributes.swift'
const widget = 'WorkoutRestWidget.swift'
const info = 'WorkoutRest-Info.plist'
// 확장은 앱 묶음의 글꼴을 못 쓴다 — 위젯이 쓰는 R·B만 따로 넣는다(PLAN v2.9 23.3 RF2, Info.plist UIAppFonts와 같은 목록)
const fonts = ['NanumSquareRoundOTFR.otf', 'NanumSquareRoundOTFB.otf']

function addRestTarget(mod) {
  const root = mod.modRequest.projectRoot
  const directory = path.join(mod.modRequest.platformProjectRoot, name)
  fs.mkdirSync(directory, { recursive: true })
  for (const file of [widget, info]) {
    fs.copyFileSync(path.join(root, 'native/rest-widget', file), path.join(directory, file))
  }
  fs.copyFileSync(path.join(root, 'modules/iwaedeul-workout-device/ios', attributes), path.join(directory, attributes))
  for (const file of fonts) fs.copyFileSync(path.join(root, 'assets/fonts', file), path.join(directory, file))

  const project = mod.modResults
  const objects = project.hash.project.objects
  let [uuid, target] = Object.entries(objects.PBXNativeTarget).find(([, entry]) => entry.name?.replaceAll('"', '') === name) ?? []
  if (!target) {
    objects.PBXTargetDependency ??= {}
    objects.PBXContainerItemProxy ??= {}
    const added = project.addTarget(name, 'app_extension', name, `${mod.ios.bundleIdentifier}.rest`)
    project.addBuildPhase([attributes, widget].map((file) => name + '/' + file), 'PBXSourcesBuildPhase', 'Sources', added.uuid)
    target = added.pbxNativeTarget
    uuid = added.uuid
  }
  // 글꼴을 넣기 전에 만든 ios/ 폴더를 다시 prebuild해도 들어가게, 리소스 단계가 없을 때만 더한다
  if (!target.buildPhases?.some((phase) => phase.comment === 'Resources')) {
    project.addBuildPhase(fonts.map((file) => name + '/' + file), 'PBXResourcesBuildPhase', 'Resources', uuid)
  }
  const list = objects.XCConfigurationList[target.buildConfigurationList].buildConfigurations
  for (const { value } of list) {
    const settings = objects.XCBuildConfiguration[value].buildSettings
    Object.assign(settings, {
      APPLICATION_EXTENSION_API_ONLY: 'YES',
      CLANG_ENABLE_MODULES: 'YES',
      CODE_SIGN_STYLE: 'Automatic',
      IPHONEOS_DEPLOYMENT_TARGET: '16.4',
      MARKETING_VERSION: mod.version,
      CURRENT_PROJECT_VERSION: mod.ios.buildNumber ?? '1',
      SWIFT_VERSION: '5.0',
      TARGETED_DEVICE_FAMILY: '1',
    })
    if (mod.ios.appleTeamId) settings.DEVELOPMENT_TEAM = mod.ios.appleTeamId
  }
  return mod
}

module.exports = (config) => withXcodeProject(config, addRestTarget)
module.exports.addRestTarget = addRestTarget
