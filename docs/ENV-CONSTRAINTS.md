# 이 환경에서 확인된 제약

구현자·리뷰어가 작업 전에 읽는다. 이 맥북·이 도구에서 실제로 부딪힌 함정만 적는다. 새로 겪으면 구현자가 한 줄 더하고, 풀리면 지운다.
(예전에는 버전마다 DEV-RECORD 맨 위에 이어 적었다 — 옛 판은 태그 `archive/v2-era`)

1. **변이 테스트가 죽는다.** `npm run mutation`(Stryker)은 dry-run 단계에서 `Something went wrong in the initial test run`으로 끝난다. 변이 점수 대신 "결함 복원 표"(일부러 버그를 넣어 테스트가 잡는지 확인)로 대신한다.
   죽으면 `.stryker-tmp/sandbox-*`가 남아 다음 `npm test`가 그 안의 테스트를 주워 실패한다 → `.stryker-tmp`를 지운다(git이 무시하는 임시 폴더).
2. **macOS `sed -i ''`는 한글 치환에서 깨질 수 있다** → 긴 치환은 파이썬으로. 결함 복원은 `cp` 백업 → 결함 → 해당 테스트만 → `cp`로 되돌리고 `cmp`로 확인.
3. **ESLint는 안 쓰는 변수·import를, knip은 안 쓰는 파일·export를, quality-scan은 파일이 다른 같은 함수 이름을 막는다.**
4. **작업 트리에는 `ios/`·`.env.local`이 없다**(CNG, gitignore). `npm run check`의 번들 단계(`npx expo export`)는 이것 없이 돈다. 실기기 빌드는 메인 체크아웃의 `.env.local`을 복사하고 `APPLE_TEAM_ID`를 환경변수로 준다. 빌드가 만든 `ios/`는 vitest가 읽으므로 검사 전에 지운다.
5. **Xcode 27.2 빌드:** `npm ci` 뒤에는 `cd ios && pod install`을 먼저 한다(빠지면 낡은 sqlite 모듈 캐시를 집는다). ExpoSQLite 명시적 모듈 빌드가 `_Builtin_stdarg` 오류로 실패하므로 `SWIFT_ENABLE_EXPLICIT_MODULES = NO`를 넣은 xcconfig를 `-xcconfig`(또는 `XCODE_XCCONFIG_FILE`)로 준다. 레포 설정은 그대로 둔다.
6. **72시간 안에 루틴을 바꾸면 회복 지도가 이전 루틴 부위를 빠뜨린다.** `muscleRecovery`는 지금 루틴에서만 계획 줄을 찾는다. 계산을 바꾸면 RELIABILITY R18 범위라 고치지 않았다(별도 이슈 후보).
