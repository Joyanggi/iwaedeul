Pod::Spec.new do |spec|
  spec.name = 'IwaedeulWorkoutDevice'
  spec.version = '1.0.0'
  spec.summary = 'Local workout notifications, audio and file sharing'
  spec.homepage = 'https://github.com/Joyanggi/iwaedeul'
  spec.license = { :type => 'MIT' }
  spec.author = 'Joyanggi'
  spec.source = { :git => 'https://github.com/Joyanggi/iwaedeul.git' }
  spec.platform = :ios, '16.4'
  spec.swift_version = '5.9'
  spec.static_framework = true
  spec.dependency 'ExpoModulesCore'
  spec.source_files = '*.swift'
end
