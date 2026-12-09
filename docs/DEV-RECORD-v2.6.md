# v2.6 주차형 루틴과 텍스트로 루틴 가져오기 개발 기록 (PR①: WK0·WK1·WK4·WK2 / PR②: WK3 / PR③: WK5)

PLAN v2.6(`c03b54e`)의 PR①을 구현했다. PR②(WK3 편집 화면)는 "PR② — WK3" 절에, PR③(WK5 e1RM)은 "WK5" 절에 있다.

## 이 환경에서 확인된 제약

1. `npm run mutation`(Stryker)이 이 체크아웃에서 **dry-run 단계에서 죽는다**: 샌드박스(`.stryker-tmp`)에서 vitest가 `drizzle/0000_*.sql`을 JS로 읽어 `PARSE_ERROR`. 내 변경과 무관한 환경 문제라 변이 점수는 없고, 아래 "결함 복원 표"(줄마다 손으로 망가뜨려 보기)로 대신했다.
2. `expo start`는 `tsconfig.json`의 `include`를 자동으로 고친다 → 돌린 뒤 `git status`를 보고 되돌린다(커밋하지 않는다).
3. quality-scan이 **파일이 다른 같은 함수 이름**을 막는다(`lineFor` → 내 것은 `routineLineFor`). ESLint는 안 쓰는 변수(`_w`)도 막는다. `delete obj.필수필드`는 TS가 막는다.
4. macOS `sed -i`는 한글 치환에서 자주 깨진다 → 파이썬으로 고쳤다.
5. **`npm run mutation`이 죽으면 `.stryker-tmp/`가 남고, vitest가 그 안의 `node_modules` 테스트까지 돌려 `npm test`가 58파일 실패한다** → 지운다. 실기기 빌드가 만드는 `ios/`도 같다(gitignore지만 vitest는 읽는다) → 검사 전에 지운다.
6. 이 워크트리에는 `ios/`·`.env.local`이 없다(CNG, gitignore). 실기기 빌드는 메인 체크아웃의 `.env.local`(`EXPO_PUBLIC_*`)을 복사하고 `APPLE_TEAM_ID`를 환경변수로 줘야 한다.

## 범위 표

| 작업 | 커밋 | 내용 |
|---|---|---|
| WK0 | `97c3f1e` | 일반 루틴 판정 골든(`v26.test.ts`·`v26Fixtures.ts`·`v26.golden.json`, 홈 골든 `src/home/v26Home.test.ts`) — 주차형 구현 **전**에 고정 |
| WK1 | `a4d49e9` | `week`·`recordDayId`·`targetRir`·`openReps`·`restartedAt`, `weekly.ts`, `nextWeeklyDay`, 판정 6곳, 홈·시트·운동·루틴 목록·내보내기 표시, README |
| WK4 | `be6a4ad` | 별칭(`exerciseSearch.ts`)·일반 운동 2개(`exercise-library-additions.json`) |
| WK2 | `a65b72b` | `routineText.ts`, `routine-import.tsx`, 루틴 목록 단추, `paste` 아이콘, `DEFAULT_ROUTINE_RULES`·`uniqueRoutineName`, 속성 P4·P5, README |

## 테스트 ↔ PLAN 검증 대응

| PLAN | 테스트 |
|---|---|
| 3절 골든(과거 판정 불변) | `v26.test.ts`(피지크·기본 플랜·짐박스), `v26Home.test.ts` — WK1·WK4·WK2 뒤에도 `v26.golden.json` 변경 없음 |
| 4.5 판정·순서·공백·완료·다시 시작·홈·내보내기·백업 | `weekly.test.ts`(44), `weeklyHome.test.ts` |
| 4.5 속성 P1~P3 | `properties.test.ts` |
| 7.3 별칭·충돌·새 종목·설치 | `v26Catalog.test.ts`(34), `importBackup.test.ts`(installExerciseLibrary) |
| 5.5 파싱·칸·메모·오류표·`matchExerciseName`·`buildImportedRoutine` | `routineText.test.ts`(41) |
| 5.5 속성 P4·P5 | `properties.test.ts` |

## 결함 복원 표 (되살리고 → 실패 확인 → `cmp`로 원상복구)

| 되살린 결함 | 실패한 테스트 |
|---|---|
| `routineExerciseOfEntry`가 세션 Day를 안 봄 | weekly: W3D1 줄 목표 9회, P1 |
| `expectedExposures`를 Day 개수로 셈 | weekly: 7주 Day 1에만 있는 부위는 1 |
| `restartedAt` 무시 | weekly: 다시 시작 → W1D1 |
| 주차형 홈에서 증량 배너를 안 숨김 | weeklyHome |
| 주차 평균 목표를 합계로 | weekly resolveMuscleTargets, P3 |
| `takenDayIds`가 `recordDayId`를 안 포함 | weekly |
| history·analysis 순서표가 뒤 주차 줄로 덮어씀 | weekly(트림한 루틴) |
| 내보내기 RIR 줄 조건 제거 | weekly 내보내기 |
| WK4 별칭 하나 제거 / 충돌 별칭 추가 | v26Catalog 둘 다 |
| WK2 이름 연결을 rank ≤ 1로 넓힘 | routineText: "비슷하다고 잇지 않는다" |
| WK2 `recordDayId` 연결 제거 | routineText: "W2D1의 recordDayId는 W1D1 id" |

## 변이 테스트

대상 없음 — 환경 제약 1(Stryker dry-run 실패). 시도한 명령: `npm run mutation -- src/core/routineText.ts src/core/weekly.ts src/core/suggestNextDay.ts src/core/validateRoutine.ts`.

## 실행 결과

- `npm run check` 통과(흔적·경계·린트·knip·타입·테스트·iOS 번들). 테스트 **99파일 / 1,763개**.
- `git rev-list --count main..HEAD` = 7 (설계서 2 + 구현 4 + 리뷰 반영·기록 1).
- `SCHEMA_VERSION` 3 그대로, `APP_ID`·Gist 파일 이름·`package.json` 버전 그대로.

## PLAN과 다른 점

| 계획 | 실제 | 이유 |
|---|---|---|
| `nextWeeklyDay`는 `weekly.ts` | `suggestNextDay.ts` | `weekly.ts` ↔ `suggestNextDay.ts` 순환 import |
| `lineFor` 재사용 | `routineLineFor`로 내보냄 | 같은 이름 함수 금지(quality-scan) |
| WK4 `matchExerciseName` 테스트 | WK4는 `exerciseSearchRank` 직접, `matchExerciseName`은 WK2 | `matchExerciseName`이 WK2에 생김 |
| — | `uniqueRoutineName`을 코어로 빼 plans.tsx와 공유 | "(n)" 이름 로직 중복 방지 |
| 골든 한 파일 | `v26.test.ts` + `src/home/v26Home.test.ts` + `v26Fixtures.ts` | 코어가 `homeModel`을 import하면 경계 위반 |
| — | `validateRoutine` 문구 두 개 추가(주차 정수, 일반 루틴의 `recordDayId`) | V1~V5 보강 |
| 유산소 줄도 글의 세트·반복 반영 | 유산소로 연결된 줄은 기본값 | 단순화(`shortcut:` 주석) |
| — | 파서가 오류 줄을 가진 Day에 "종목이 없어요"를 또 내지 않고, 오류는 줄 번호순 | 잡음 제거 |

## `/code-review`(high) 반영

| 지적 | 처리 |
|---|---|
| Important: `벤치 프레스 (덤벨)`이 괄호를 뗀 이름으로 바벨 벤치에 자동 연결됨 | 정확 연결은 원문·괄호 안 이름만. 괄호를 뗀 이름은 부위 추정에만 쓴다(PLAN 5.3의 "괄호를 뺀 이름"에서 벗어남). 테스트 추가 |
| Important: 완료 카드에서 첫 Day를 골라도 카드가 그대로 | `pickedIdFor(..., programDone)` — 완료 상태면 직접 선택으로 남긴다. 테스트 추가 |
| Nit: 이유 문구·시작 단추에 주차 없음 | `dayChoiceReason`·`cta`가 `dayTitle` 사용(기존 테스트 기대값 `Day 2 시작` → `2주차 · Day 2 시작`) |
| Nit: 운동일 0개 글이 통과 | 파서가 "운동일(## …)이 없어요" 문제를 낸다 |
| Nit: 만들기가 원자적이지 않음 | 저장 실패 시 방금 만든 내 종목을 지운다 |
| Nit: 몇 주에만 하는 부위의 평균 목표가 0 | 합이 0보다 크면 최소 1 |

## 실기기 확인 (verify-device, Release 빌드)

기기: iPhone 15 Pro Max(iPhone16,2) / iOS 27.2.1 / Release 구성(`expo run:ios --configuration Release`, 서명 팀 6TA2…) / JS는 `a65b72b`(리뷰 반영 전 — 아래 "리뷰 반영"의 수정은 기기에서 다시 보지 않았다).
시나리오: 지어낸 글 2주 × 2일(벤치 프레스·덤벨 로우·레그 프레스·레그 컬)을 붙여 넣어 가져오기. 증거는 `docs/screenshots/v2.6/device/`.

| 확인 | 결과 | 증거 |
|---|---|---|
| 가져오기: 213자 입력에 잘림 없음 → 읽기 → "2주 · 주 2일 · 운동일 4개 · 종목 4가지", 종목 연결 행 | 통과 | `import-review-light.png`(저장 실패 — 디렉터리 없음, 화면 확인만) |
| 새 내 종목 행(덤벨 로우) → 시트에서 앱 종목(원암 덤벨 로우)으로 바꾸기 → "앱 종목 4 · 새 내 종목 0" | 통과 | 화면 확인 |
| 루틴 만들기 → 오늘 탭 "1주차 · Day 1 / 상체", 이번 주 목표 2회 | 통과 | `home-w1d1-light.png` |
| 운동 제목 "1주차 · Day 1", 배지 "목표 8~8회"·"RIR 3"·"휴식 1:30", 남은 반복수 칸 | 통과 | `workout-w1d1-light.png` |
| 마침 후 다음 운동 "1주차 · Day 2 / 하체", 홈 카드도 같음 | 통과 | `finish-next-w1d2-light.png`, `home-w1d2-light.png` |
| Day 고르기 시트 "1주차 · 지금 차례"(추천 표시) + "다른 주차" 펼침 → 2주차 Day 1 선택 → 카드가 "2주차 · Day 1" | 통과 | `day-picker-light.png` |
| 2주차 Day 1: 목표 "6~6회"·"RIR 2", 세트 4개, 벤치 프리필 "지난번 …8회"가 1주차 기록에서 이어짐 | 통과 | `workout-w2d1-prefill-light.png` |
| 2주차 Day 1 마침 → 다음 "2주차 · Day 2" | 통과 | 화면 확인 |
| 마지막 Day 마침 → 마침 보고 "프로그램을 끝까지 마쳤어요", 홈 완료 카드 + [다시 시작] | 통과 | `home-program-done-light.png` |
| [다시 시작] → "1주차 · Day 1" 카드 | 통과 | 화면 확인 |
| 기록 탭 세션 제목 "2주차 · Day 2" 등, 루틴 목록 "2주 · 주 2일" | 통과 | 화면 확인 |

**되돌림:** 테스트 세션 3개를 기록 탭에서 삭제(운동 일수 3→2, 세트 47→44), 원래 루틴(피지크형 상체 루틴 v2.4)을 다시 사용 중으로, 시험 루틴을 삭제, 홈이 시작 때와 같은 "Day 4 — 피지크 보완 · 이번 주 2/4회". 로그인 상태라 [지금 동기화]로 삭제를 계정에도 반영했다.
**예상 밖 부작용:** 첫 세션이 Apple 건강에 "근력 강화 운동 16초"로 저장됐다 → 이후 세션은 설정의 Apple 건강 저장을 잠시 끄고 했고(끝에 켬), 그 항목은 건강 앱 → 모든 데이터에서 "운동만 삭제"로 지웠다(다른 운동 기록은 그대로). 가져온 테스트 시간의 건강 데이터는 이왜들이 만든 한 건뿐이었다.
**설치본 교체:** 이 검증이 사용자 폰의 이왜들을 이 브랜치의 Release 빌드로 교체했다(기록은 그대로).
**사람이 볼 것:** 큰 글자·다크 모드, 300줄 붙여넣기 스크롤, 오류 5개 배너(화면 검증자 항목), 분석 탭 벤치 차트가 한 줄인지.

## 실기기 검증 버그 2건 수정 (`bcba8dc`)

GM369를 텍스트로 가져온 실기기 검증에서 나온 둘. PLAN v2.6 380행("names[0]이 표시 이름")과 7절 표 13번("힙 어덕션 (이너 타이) → 정확")을 코드가 지키지 못했다.

| 버그 | 원인(확인) | 고친 곳 |
|---|---|---|
| 1. 라이브러리 종목이 영어로 보임 | 시드가 라이브러리 항목을 `name`·`shortName` = 영어로 만든다. 한국어 표시 이름은 검색 화면(`exerciseCatalogName`)만 썼고, 가져오기·운동 중·대체 목록·기록 등 `.shortName`을 직접 읽는 곳이 다수. **저장된 행도 영어**라 시드만 바꾸면 이미 설치된 기기는 안 고쳐진다 | `exerciseSearch.ts`의 `localizeExercise`(한국어 이름이 있는 번들 종목의 `name`·`shortName`을 `names[0]`로, 영어 원래 이름은 `catalog.aliases`에 남김, 내 종목은 그대로, 멱등). **두 곳에 건다:** `seed.ts`(새 설치·테스트) · `store.ts` `refreshRecords`(저장된 행을 읽을 때 — 화면은 모두 이 스냅샷을 읽는다) |
| 2. 힙 어덕션 (이너 타이)가 new | 모호 판정이 **아니다**(모호하면 첫 종목에 붙는다). `exactNames`는 원문과 괄호 안 "이너 타이"만 재는데 **어느 종목에도 "이너 타이"라는 이름이 없었다** → exact 0개 → new(내전근). PLAN 표 13번은 "정확"이라고 잘못 적었다(아웃 타이만 `names`에 별칭이 있었다) | 별칭 `이너 타이`·`힙 인`·`고관절 내전`·`어덕터`·`Thigh Adductor`를 `hip-adduction`에만 둔다(`otherNames`). 같은 머신인 `library-thigh-adductor`는 `catalogHidden`으로 숨겨(목록에 같은 이름 두 개 → 한 개), 이름 표엔 `힙 어덕션 머신`만 남긴다 |

**왜 시드만이 아니라 읽을 때도 바꾸나:** `installExerciseLibrary`는 없는 id만 넣고 있는 행의 이름은 안 고친다(`onConflictDoNothing`). 마이그레이션으로 저장 값을 다시 쓰면 동기화·백업 행이 바뀐다 → 읽는 한 지점에서 바꾸는 쪽이 부작용이 작다. 번들 종목은 동기화 대상이 아니고(`isSyncedKey`), 루틴 저장(`writeRoutine`)이 카탈로그 스냅샷을 쓸 때 한국어 이름이 같이 저장되는 것은 무해하다. 종목 `name`을 식별자·비교 키로 쓰는 곳은 없다(키는 id, 기록 라벨은 카탈로그에서 읽음) — 내 종목 이름 중복 검사(`validateExercise`)만 이제 한국어 이름과도 겹침을 막는다.

| 테스트 | 파일 | 고정하는 것 |
|---|---|---|
| 다섯 종목(Thigh Abductor·Underhand Cable Pulldowns·Lying Triceps Press·Straight-Arm Pulldown·Tricep Dumbbell Kickback) 저장된 영어 → 한국어 표시, 영어·한국어로 모두 rank 0 | `exerciseSearch.test.ts` | 버그 1 |
| 번들 시드도 한국어이고 영어 이름이 별칭에 남는다(다섯 종목) | 같은 파일 | 버그 1, 영어 검색 |
| 멱등·내 종목 불변·표에 없는 종목 불변 | 같은 파일 | 안전 |
| 힙 어덕션 숨김·별칭은 `hip-adduction` 하나 | 같은 파일 | 버그 2·중복 정리 |
| `WK4 샘플 33종목 전부 exact`(번들 카탈로그 / 저장된 영어 이름을 읽을 때 바꾼 기기 카탈로그) | `routineText.test.ts` | PLAN 33/33 — 종목 이름만, 샘플 파일은 커밋하지 않음 |
| 7.2 표 테스트에 힙 어덕션 (이너 타이) → `hip-adduction` | 같은 파일 | 버그 2 |

수정표 밖: `exerciseSearch.test.ts` "기존 종목을 한국어로 표시하고…" — `abductor.shortName`이 `Thigh Abductor` → `힙 어브덕션 머신`(PLAN 변경의 기계적 결과).

| 결함 복원 | 실패한 테스트 | 원상복구 |
|---|---|---|
| `이너 타이` 별칭 제거 | `33개 모두 exact` 2개 · 7.2 표 · 힙 어덕션 숨김/별칭 (4건) | `cmp` 일치 |
| `localizeExercise`가 항상 바꾸게(조기 반환 제거) | 멱등 · 표에 없는 종목 불변 (2건) | `cmp` 일치 |

**변이 테스트:** 제약 1 그대로(`.stryker-tmp`의 `drizzle/0001_sync_ledger.sql`을 vitest가 JS로 읽다 dry-run에서 죽음) — 점수 없음, 위 결함 복원으로 대신했다.
**라이브러리 한국어 이름 현황(범위 밖, 번역하지 않음):** 727개 중 한국어 표시 이름이 없는 것 **646개**(한글이 없고 `names`·`otherNames`에도 없는 것). 가져오기 이름이 이 종목에 영어로 걸릴 일은 없지만(별칭이 없으니 exact가 안 된다) 화면엔 영어로 남는다.

**실기기 확인(버그 수정 `bcba8dc`):** iPhone 15 Pro Max / iOS 27.2.1 / Release 구성(`expo run:ios --configuration Release`, 팀 6TA2…, 서명 만료 12-11 19:24 — 이 일 직후 7일 재서명 날이다) / JS `bcba8dc`.

| 확인 | 결과 | 증거 |
|---|---|---|
| 텍스트로 가져오기에 GM369 일부(힙 어브덕션 (아웃 타이)·힙 어덕션 (이너 타이)·언더 그립 랫 풀다운·라잉 트라이셉스 익스텐션 (스컬 크러셔)·케이블 암 풀다운·덤벨 킥백) → "종목 연결 · 앱 종목 6 · 새 내 종목 0", 오른쪽 이름이 전부 한국어(힙 어브덕션 머신·힙 어덕션 머신·언더그립 랫풀다운·라잉 트라이셉스 익스텐션·스트레이트 암 풀다운·덤벨 킥백) | 통과(고치기 전엔 이너 타이가 새 내 종목, 나머지가 영어) | `import-korean-names-light.png` |
| 기기에 있는 GM369로 Day 2 운동 시작 → 마치기 시트의 종목 목록에 "힙 어브덕션 머신" | 통과 | `finish-day2-korean-names-light.png` |
| Day 3 → 운동 중 화면(전체 종목 접기 목록)에 "언더그립 랫풀다운"·"라잉 트라이셉스 익스텐션" | 통과 | `workout-day3-korean-names-light.png` |
| Day 6 → "스트레이트 암 풀다운"·"라잉 트라이셉스 익스텐션"·"덤벨 킥백" | 통과 | `workout-day6-korean-names-light.png` |

**되돌림:** 시험 운동 셋은 **마치기 시트의 "운동 버리기"로 버렸다**(저장하지 않아 기록·Apple 건강에 아무것도 남지 않았다, 이번 주 2/6 그대로). 사용 중 루틴은 "피지크형 상체 루틴 v2.4"로 되돌렸다. 가져오기 화면은 저장 없이 나와 루틴이 새로 생기지 않았다. 설치본은 이 브랜치의 Release 빌드로 교체됐다(기록은 그대로).
**사람이 볼 것:** 다크 모드·큰 글자에서의 긴 한국어 이름 줄바꿈.

## 하지 않은 것 (PR①)

PR③(WK5). RELIABILITY R9의 홈 카드/시트 일치는 `homeCardState` 테스트로만 봤다. (화면 검증자 항목은 PR②에서 봤다.)

## PR② — WK3 편집 화면의 주차

브랜치 `Joyanggi/v2-6-wk3`(기준 `main` `f8ff650`). PLAN 6절.

### 범위 표

| 커밋 | 내용 |
|---|---|
| `cad3d9b` | 새 루틴에서 "주차형" 고르기, 주차 칩·주차 추가(마지막 주차 복사)·이 주차 삭제(마지막 주차만), 주차별 운동일 추가, 종목 시트의 "주차 처방"(횟수 범위/자유, 목표 RIR 최소·최대) |
| 이 기록의 커밋 | `/code-review` 반영(`appendWeekCopy`를 `routineEdit.ts`로 옮김 · 운동일 삭제 뒤 같은 주차에 머묾), 테스트 한 개 추가, README 한 줄, 기기 스크린샷, 이 기록 |

코어: `appendWeekCopy`(`routineEdit.ts`) · `dropLastWeek`·`addDayToWeek`·`rirInputProblem`(`weekly.ts`). 마지막 주차를 지울 때 기록이 있는 Day는 `finalizeRoutine`이 `retiredDays`로 보관한다(새 코드 없음).

### 테스트 ↔ PLAN 검증 대응

| PLAN 6절 | 테스트 |
|---|---|
| 복사한 주차의 id는 `takenDayIds`(보관 id·`recordDayId` 포함)와 겹치지 않는다 | weekly: appendWeekCopy id, 지운 뒤 다시 추가, 연달아 두 번 |
| 같은 자리는 같은 기록 라인(`recordDayId`) | weekly: 자리 목록 같음, 1주차만 있는 루틴 복사 |
| 복사본은 원본과 독립, 보관 종목은 복사하지 않음 | weekly: 원본을 고쳐도 복사본 그대로 |
| 복사 뒤 `validateRoutine` 통과, `weeklySessions` 그대로 | weekly, properties P6(1~4주 × 1~6번 복사) |
| 마지막 주차 삭제: 기록 있으면 보관·`findDayForRecord`가 찾음, 없으면 보관 없음, 한 주차는 안 지움 | weekly: dropLastWeek 3개 |
| 주차별 Day 삽입이 주차 순서를 깨지 않음 | weekly: addDayToWeek |
| RIR 입력 검사(둘 다 비움 · 한쪽만 · min>max · 범위 밖) | weekly: rirInputProblem |

### 결함 복원 표 (되살리고 → 실패 확인 → `cmp`로 원상복구)

| 되살린 결함 | 실패한 테스트 |
|---|---|
| 복사본의 `recordDayId`를 안 넣음 | weekly: 1주차만 있는 루틴 복사 (**처음엔 통과했다** — 고정 데이터의 마지막 주차가 이미 `recordDayId`를 가져서 펼침으로 따라왔다. 위 테스트를 더해 잡았다) |
| 새 id를 `taken` 대신 현재 Day id로만 피함 | weekly: 지운 뒤 다시 추가해도 보관된 Day의 id를 쓰지 않는다 |
| 보관 종목(`retiredExercises`)까지 복사 | weekly: 보관 종목은 복사하지 않는다 |
| 주차가 하나뿐이어도 삭제 | weekly: 주차가 하나뿐이면 지우지 않는다 |

### 변이 테스트

대상 없음 — 환경 제약 1(Stryker dry-run 실패). 위 결함 복원으로 대신했다.

### 실행 결과

- `npm run check` 통과(흔적·경계·린트·knip·타입·테스트·iOS 번들). 테스트 **99파일 / 1,794개**(`/code-review` 반영 뒤 다시 돌린 것).
- `SCHEMA_VERSION` 3 그대로, `APP_ID`·Gist 파일 이름·`package.json` 버전 그대로. WK0 골든 기대값은 안 바꿨다.

### `/code-review`(high) 반영

Important 없음, Nit 4개.
- 반영: `weekly.ts`↔`routineEdit.ts` 순환 import → `appendWeekCopy`를 `routineEdit.ts`로 옮겨 없앴다. 같은 일로 NN1(`retiredExercises`는 네 파일에서만 나온다) 허용 목록을 넓혔던 것(`v116.test.ts`)도 되돌렸다 — 수정표 밖 변경이 없어졌다.
- 반영: 뒤 주차에서 운동일을 지우면 1주차로 돌아가던 것 → 같은 주차의 다른 Day를 고른다.
- 반영하지 않음: 종목을 바꾸면 이전 RIR이 남는다는 지적 — 기존 줄의 주 종목은 바꿀 수 없고(대체 운동만), 새 줄은 RIR이 빈 채로 시작해 닿을 수 없다.

### 실기기 확인 (verify-device, Release 빌드)

기기·빌드는 PR①과 같다. 증거는 `docs/screenshots/v2.6/device/wk3-*.png`.
시나리오 6: 새 루틴 → 주차형 → Day 2개 → 주차 추가 2번 → 2주차 벤치 반복 수 바꾸기 → 저장 → 마지막 주차 삭제.

| 확인 | 결과 | 증거 |
|---|---|---|
| 새 루틴에서 "주차형" 고르면 주차 칩이 생김, 주차 추가가 마지막 주차를 복사해 3주차 Day를 만듦 | 통과 | `wk3-editor-week3-light.png` |
| 목표 RIR 최소 > 최대로 저장하면 막고 안내 | 통과 | `wk3-rir-min-gt-max-alert-light.png` |
| 마지막 주차 삭제 확인창 | 통과 | `wk3-drop-week-confirm-light.png` |
| 주차 칩 9개 + 최대 글자 크기(라이트) | 통과(칩이 가로로 스크롤) | `wk3-editor-9weeks-bigtext-light.png` |
| 종목 시트 RIR 칸 + 최대 글자 크기(라이트) | 통과 | `wk3-sheet-rir-bigtext-light.png` |
| 주차 칩 9개 + 최대 글자 크기(다크) | 통과 | `wk3-editor-9weeks-bigtext-dark.png` |

기기 상태는 되돌렸다: 글자 크기(더 큰 텍스트 끔), 테마 라이트, 시험 루틴 삭제, 사용 중 루틴 "피지크형 상체 루틴 v2.4"(홈 "Day 4 — 피지크 보완", "목표 4회 중 2회"). 계정이 로그인돼 있어 삭제는 동기화됐다(마지막 동기화 17:03).

### 관찰 (고치지 않음)

- 종목 고르기 화면은 최대 글자 크기에서 머리글이 화면을 채워 쓸 수 없다. 그래서 종목 시트 RIR 칸의 **다크** 큰 글자 스크린샷은 없다(라이트만).
- 큰 글자에서 Day 칩이 "Da/y 1"로 줄바꿈되고 "운동 종목" 머리글이 세로로 갈라진다.
- 주차가 많을 때 선택한 주차 칩이 자동으로 보이게 스크롤되지는 않는다.
- 폰 조작 중 사고(실수): 알림 배너를 눌러 카드 앱의 알림 상세가 열렸고(읽기만, 아무것도 안 누름) 앱 전환 중 탭이 카카오톡에 닿았다. "볼드체 텍스트"를 한 번 켰다가 껐고(원래 상태는 꺼짐으로 봄), 앱의 "운동 공백"이 3일로 바뀐 것을 7일로 되돌렸다. 사람이 폰의 볼드체 텍스트와 운동 공백 7일을 한 번 확인해 주면 좋다.

### 하지 않은 것

일반 ↔ 주차형 변환, 가운데 주차 삭제·순서 바꾸기(PLAN 밖). WK5(e1RM 제안, PR③).

PR②(WK3). 화면 검증자 항목(큰 글자·다크 모드 스크린샷). RELIABILITY R9의 홈 카드/시트 일치는 `homeCardState` 테스트로만 봤다.

## WK5 — 주차가 바뀔 때 e1RM 무게 제안 (PR③, `a8c61b4`)

PR①(#104 머지 뒤 `main`)에만 기댔고 WK3(PR②) 코드에는 기대지 않았다.

| 바뀐 곳 | 내용 |
|---|---|
| `prefill.ts` | `weekShiftWeight`(e1RM → 목표 반복의 무게, 기구 단위 **내림**, 12회 상한)·`weekShiftFor`(적용 조건) · `buildPrefill`이 `day`·`allowZeroWeight`를 받아 `RecordPrefill.weekShift`를 돌려줌 · `defaultSetFor`가 `weekShift`를 증량 제안보다 앞세움(디로드·복귀는 그 위에 걸림) |
| `sessionFactory.ts` | 세션 생성 경로만 `day`를 넘김(얹기·대체·운동 화면의 `buildPrefill`은 안 넘겨 제안 없음) · entry에 `weekShift` 저장 · `allowsZeroWeight` 콜백(카탈로그를 모듈이 모르게) |
| `types.ts`·`sessionOps.ts` | `SessionEntry.weekShift`·`WeekShift`·`WeekRx` · 대체로 새 행을 만들면 지움 |
| `weekly.ts` | `weekShiftText(shift) → { text, label }` |
| `workout.tsx`·`startWorkout.ts` | 종목 카드 근거 한 줄(`!editing`, 목표 배지 줄 아래, 줄바꿈 허용, 접근성 라벨) · `allowsZeroWeight` 연결 |
| `README.md` | "운동학 · 루틴 로직"에 한 절 |

**설계 해석 두 가지(PLAN에 한 줄이 없어 정한 것):** ① 직전 Day가 지워진 경우 `routineExerciseOfEntry`가 다른 주차 줄로 되짚어 **틀린 직전 처방**을 만들 수 있다 → `findDayForRecord`로 직전 세션의 Day가 실제로 있을 때만 적용한다(없으면 제안 없음). ② 홈의 주차형 증량 배너 숨김은 PR①(`homeModel.ts`)에서 이미 되어 있어 건드리지 않았다.

### 테스트 ↔ PLAN 8.3

| PLAN 8.3 | 테스트(`weekShift.test.ts` 24 · `properties.test.ts`) |
|---|---|
| 100kg×6(RIR 2) → 3회 RIR 1: e1RM 126.7 → 110, RIR 없으면 120 → 105 | `100kg × 6회(기록 RIR 2) → …` · `기록한 RIR이 없으면 …` |
| 사다리 [35,41,47,53] 50 → 47 | `사다리 … 목표 50 → 47(내림)` |
| 처방이 같으면 없고 프리필이 같다 | `처방이 같으면 …`(102.5 = 지금의 증량 제안 그대로) |
| openReps·B그룹·역방향·맨몸·유산소·기록 없음·직전 Day 삭제·반복+RIR>12 | `적용 조건 밖이면 …` 표(it.each 8) · `직전 Day 삭제 …` · `유산소 줄은 …` |
| 증량 조건을 채워도 `weekShift.weight` · 복귀 `returnWeight.base` · 디로드 | `defaultSetFor 우선순위` 3개 |
| 세션 생성 저장·모든 작업 세트 같음 · 대체하면 지워짐 | 첫 테스트 · `대체하면 weekShift가 지워진다` |
| `weekShiftText` 단일·범위·RIR·주차 모름 | `WK5 weekShiftText` 4개 |
| (P7) 목표 반복+RIR이 커지면 무게가 커지지 않는다 | `properties.test.ts` (P7) |
| (P8) week 없는 루틴은 `weekShift`가 늘 없다 | `properties.test.ts` (P8) + `일반 루틴은 어떤 Day로 …` |

**수정표 밖:** `weekly.test.ts` 두 테스트(`W3D1의 entry 키…` · `증량 판정은 W3D1 줄의 repMax로 한다…`) — W2→W3은 처방이 달라(8회 RIR 2 → 9회 RIR 1) 이제 WK5 e1RM 값(47.5)이 기대값이다(PLAN 변경의 기계적 결과, 이름에 이유를 적음). **WK0 골든(`v26.test.ts`·`v26Home.test.ts`·`v26.golden.json`)은 바뀌지 않았다.**

### 결함 복원

| 되살린 결함 | 실패한 테스트 | 원상복구 |
|---|---|---|
| 처방이 같아도 적용 | `처방이 같으면…` · weekly 증량 판정 | `cmp` 일치 |
| 증량 제안이 weekShift보다 앞섬 | 첫 테스트 · `직전 세션이 증량 조건을…` | `cmp` 일치 |
| 내림 대신 반올림 | 4건 | `cmp` 일치 |
| RIR 무시 | 4건 | `cmp` 일치 |
| 직전 Day 없어도 적용 | `직전 Day 삭제: …`(처음엔 `lastDay &&`가 한 겹 더 막아 살아남았다 → 3주차 루틴으로 반례를 만들어 보강) | `cmp` 일치 |

**변이 테스트:** 환경 제약 1 그대로(Stryker dry-run 실패) — 점수 없음, 위 결함 복원으로 대신했다.

### 실행 결과

`npm run check` 통과(흔적·경계·린트·knip·타입·테스트·iOS 번들). 테스트 **100파일 / 1,807개**.

### 실기기 확인 (verify-device, Release 구성)

iPhone 15 Pro Max / iOS 27.2.1 / `expo run:ios --configuration Release`(팀 6TA2…, 서명 만료 12-11 19:24) / JS `a8c61b4`. 시험 글(`# 시험 WK5`, 2주 × 1일, 벤치 `1 | 6 | RIR 2` → `1 | 3 | RIR 1`, 레그 프레스 `8-10 | RIR 1-2` → `6-8 | RIR 1-2`)을 텍스트로 가져와 1주차를 벤치 100kg × 6회(RIR 2)·레그 프레스 200kg × 8회(RIR 1)로 마치고 2주차를 시작했다.

| 확인 | 결과 | 증거 |
|---|---|---|
| 2주차 벤치: 무게 **110** · 반복 3 · 근거 줄 `1주차 6회 RIR 2 → 2주차 3회 RIR 1 · 기록 e1RM으로 계산한 무게예요` (PLAN 예와 같은 110) · 세트 행에 `지난번 100kg × 6`이 나란히 보임 | 통과 | `wk5-bench-w2d1-light.png` |
| 접근성 라벨(`mobile_list_elements_on_screen`): `무게 계산 근거. 1주차 6회 RIR 2에서 2주차 3회 RIR 1로 바뀌어, 기록으로 추정한 1회 최대 무게로 계산했어요` | 통과 | 요소 트리 |
| 가장 긴 줄(범위 + RIR): `1주차 8~10회 RIR 1~2 → 2주차 6~8회 RIR 1~2 · 기록 e1RM으로 계산한 무게예요`, 무게 **195**(= 260 × 30/40) · 반복 8 | 통과 | `wk5-legpress-range-w2d1-light.png` |
| 큰 글자(더 큰 텍스트 슬라이더 100%) · 라이트/다크: 근거 줄이 두 줄로 줄바꿈, 잘림·겹침 없음 | 통과 | `wk5-legpress-range-large-{light,dark}.png` · `wk5-bench-w2d1-large-dark.png` |

**못 한 것:** "글자 더 크게 조절"(접근성 글자 크기)을 켠 더 큰 크기는 보지 않았다. 일반 루틴이 근거 줄을 안 띄우는 것은 기기에서 보지 않았다(단위 테스트로만). 기록 고치기 화면에서 줄이 안 보이는 것도 기기에서는 보지 않았다.

**기기 원상 복구(바꾼 뒤 `mobile_list_elements_on_screen` 값):** iOS 손쉬운 사용 → 디스플레이 및 텍스트 크기: 볼드체 텍스트 `value=1`(켬), 더 큰 텍스트 `끔`, 슬라이더 `50%`. 앱: 화면 테마 라이트(`selected`), 운동 공백 7일(`selected`), 사용 중 루틴 「피지크형 상체 루틴 v2.4」(루틴 관리 행 라벨). 시험 세션 삭제(운동 일수 3 → 2, 세트 46 → 44) · 시험 루틴 삭제 · 2주차 진행 중 운동은 버림 · 설정 화면 마지막 동기화 17:28 "변경 사항이 없어요."
**사고 하나(되돌림):** 설정을 넘기다 탭이 밀려 **봉 무게가 10kg**로 바뀐 것을 스크린샷으로 알아채 20kg로 되돌렸다(`선택됨` 확인). 설치본은 이 브랜치의 Release 빌드로 교체됐다(기록은 그대로). Apple 건강에 시험 운동 한 건(근력 강화 운동)이 저장됐다(사용자 허락).
**사람이 볼 것:** 접근성 글자 크기를 더 키웠을 때의 줄바꿈.

### WK5 보강 — e1RM 출처는 가장 최근 "보통" 세션 (PR #107 병합 충돌 해결 때 함께)

코드 리뷰가 짚은 위험 1: 직전 세션이 복귀·디로드 세션이면 일부러 가볍게 든 무게로 e1RM을 재서 제안이 낮게 나온다.
**지휘자 결정:** e1RM의 출처(`weekShiftFor`의 직전 세션·줄·세트)는 그 종목의 가장 최근 `mode === 'normal'` 세션이다. 그런 세션이 없으면 직전 세션을 그대로 쓴다(이전 동작).

- 구현: `buildPrefill`이 이미 구한 `history`(`sessionsForRecord`, 최신순)에서 `find(mode === 'normal') ?? history[0]`을 고른다. 새 전체 세션 조회는 없다(R17).
- 처방 비교(`sameRx`)와 "N주차" 표시도 같은 출처 세션의 Day 줄 기준이다.
- 테스트(`weekShift.test.ts` 3건): 직전이 복귀·디로드(60kg)여도 그 앞 보통 세션(100kg)으로 110 · 보통 세션이 없으면 직전 사용(65) · 직전이 보통이면 더 오래된 보통이 아니라 직전. 결함 복원(`history[0]`으로 되돌림) 시 앞의 2건이 실패하는 것을 확인했다.
- **위험 2는 고치지 않았다**: 디로드·복귀가 `weekShift.weight`를 base로 쓰는 것은 PLAN 문구대로다.
- 병합: `origin/main`(#106 WK3)과 `weekly.ts`·`properties.test.ts`·이 문서가 충돌해 둘 다 살렸다(WK3의 `dropLastWeek`·`addDayToWeek`·`rirInputProblem`과 WK5의 `weekShiftText`).
