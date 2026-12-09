# v2.6 주차형 루틴과 텍스트로 루틴 가져오기 개발 기록 (PR①: WK0·WK1·WK4·WK2)

PLAN v2.6(`c03b54e`)의 PR①을 구현했다. PR②(WK3 편집 화면)·PR③(WK5 e1RM)은 하지 않았다.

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

## 하지 않은 것

PR②(WK3)·PR③(WK5). 화면 검증자 항목(큰 글자·다크 모드 스크린샷). RELIABILITY R9의 홈 카드/시트 일치는 `homeCardState` 테스트로만 봤다.
