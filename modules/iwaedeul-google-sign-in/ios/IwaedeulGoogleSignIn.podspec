Pod::Spec.new do |spec|
  spec.name = 'IwaedeulGoogleSignIn'
  spec.version = '1.0.0'
  spec.summary = 'Passes the sign-in nonce to the native Google SDK'
  spec.homepage = 'https://github.com/Joyanggi/iwaedeul'
  spec.license = { :type => 'MIT' }
  spec.author = 'Joyanggi'
  spec.source = { :git => 'https://github.com/Joyanggi/iwaedeul.git' }
  spec.platform = :ios, '16.4'
  spec.swift_version = '5.9'
  spec.static_framework = true
  spec.dependency 'ExpoModulesCore'
  spec.dependency 'GoogleSignIn', '>= 9.0'
  spec.source_files = '*.swift'
end
