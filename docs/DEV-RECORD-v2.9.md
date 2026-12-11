# v2.9 개발 기록 (PR ⓪: 템포 가이드 삭제 · PR ⓪b: 기능 정리 삭제)

사람 결정(2026-12-11): 템포 가이드를 삭제한다 — "구현 완성도가 매우 낮았다". v2.9 디자인 시안에도 템포 버튼이 없다. v2.9 PR ①(토큰) 전에 먼저 머지해 운동 중 화면(⑤) 작업을 가볍게 한다.
**실기기 빌드·설치·조작은 하지 않았다** — 확인 목록만 아래에 있다.

## 이 환경에서 확인된 제약 (v2.8에서 이어받음)

1. `npm run mutation`(Stryker)은 dry-run 단계에서 죽는다(v2.6~v2.8 제약). 변이 점수 없이 "결함 복원 표"로 대신했다. 이 PR은 `src/core`에서 판정 코드를 **지우기만** 해 새 판정 줄이 없다.
2. macOS `sed -i ''`는 한글 치환에서 깨질 수 있다 → 긴 치환은 파이썬으로 했다. 결함 복원은 백업 → 결함 → 해당 테스트만 → 되돌리고 `cmp`.
3. ESLint는 안 쓰는 변수·import도 막고, knip은 안 쓰는 파일·export를 막는다.
4. 이 워크트리에는 `ios/`·`.env.local`이 없다. `npm run check`의 번들 단계는 `npx expo export`라 이것 없이 돈다. Xcode 27.2 빌드 절차는 v2.8 제약 5.

## PR ⓪ 템포 가이드 삭제

### 범위 표 (커밋: 이 PR의 단일 커밋)

| 구분 | 파일 | 한 일 |
|---|---|---|
| 지움 | `src/session/TempoGuide.tsx`, `src/core/tempo.ts`, `src/core/tempo.test.ts` | 가이드 화면·리듬 계산·소리 값과 그 테스트 |
| 고침 | `src/app/workout.tsx` | 가이드 상태·연결·`replaceSet`의 반복수 인자 제거 |
| 고침 | `src/session/SetInputs.tsx`, `src/ui/Icon.tsx` | 세트 줄 가이드 버튼, `tempo` 아이콘 제거 |
| 고침 | `src/app/(tabs)/settings.tsx` | 템포 스위치·'템포 준비 시간'·'주력 종목 이완 시간' 제거. 구역 이름 "운동 중 소리" |
| 고침 | `src/core/types.ts`, `src/data/exercises.json` | `Exercise.tempo`·`TempoPhaseSeed`·`Settings.tempoGuide` 제거, 레그 컬의 `tempo` 제거 |
| 고침 | `src/onboarding/GettingStarted.tsx`, `src/session/exerciseStyle.ts`, `src/core/soundCancel.test.ts` | 메트로놈 버튼 문구·주석·예시 문자열 |
| 테스트 | `src/core/v18.test.ts`(CC4·CC5·CC16 지움), `scripts/app-scans.test.mjs`(이완 시간 스캔 지움), `src/core/tempoRemoval.test.ts`(새) | |
| 문서 | `README.md`(기능 표·타이밍 줄·v2.2 행·알려진 한계), `docs/FEATURE-MAP.md` F8 | 기능 목록 갱신. 핵심 설계 결정은 안 뒤집는다 |

`git diff --stat HEAD~1`: 아래 "실행 결과"에 숫자.

### 데이터 호환 (가장 중요)

- 남은 설정 키 `tempoGuide`·`tempoCountInSec`·`aEccentricSec`와 종목의 `tempo` 필드는 **읽기만 하고 무시한다.** 지우는 마이그레이션 없음. `APP_ID`·`SCHEMA_VERSION` 그대로.
- 백업 파서(`parseBackup`)·동기화(`syncPlan`)는 설정을 키 허용 목록 없이 행 단위로 다루고, 종목은 필드 검사가 없다 → 코드를 바꿀 필요가 없었다.
- 시험한 것은 백업 경로뿐이다. 동기화는 코드를 읽어 확인했을 뿐 테스트로 잠그지 않았다(설정·종목 행을 키 검사 없이 통째로 다룬다). 화면에 다시 붙지 않는 것은 `app-scans` "템포 가이드는 없다"가 잠근다.
- 잠금: `tempoRemoval.test.ts` "설정에 템포 키가, 종목에 tempo 필드가 있는 옛 백업을 읽는다".

| 되살린 결함 | 실패한 테스트 | 원상복구 |
|---|---|---|
| `parseBackup`이 `tempo` 필드가 있는 종목을 거부 | `tempoRemoval.test.ts` 위 테스트 | `cmp` 일치, `git status` 변화 없음 |

### 남긴 것 (리뷰 지적, Nit)

- `platform/workoutDevice.ts`의 `stopTone`·`keepScreenAwake`와 Swift `stopTone`·`setAwake`는 가이드만 쓰던 것이라 호출처가 없다. **네이티브(Swift) 변경은 새 빌드가 필요해 이 PR에서 지우지 않았다.** 정리는 v2.9 PR ⑤(운동 중 화면) 때 함께 한다 — 그 전까지 운동 화면은 화면 꺼짐 방지를 하지 않는다(가이드 중에만 켰었다).

### 실행 결과

- `npm run check`: 흔적·경계·린트·knip·타입·테스트·번들 전부 통과. 테스트 109파일 / 1940개.
- `git grep -n -i "tempo\|템포\|이완 시간\|eccentric\|countIn"`: 남은 곳은 이 기록·옛 PLAN/DEV-RECORD/RELIABILITY/INCIDENTS(역사), 데이터 호환 테스트, README의 "삭제" 한 줄, `weightScale.ts` 주석의 일반 코칭 표현("템포·정지 시간으로" — 기능이 아니다), 옛 기록 파일뿐이다.

### 실기기 확인 목록

1. 설정 화면: "운동 중 소리" 구역에 템포 스위치·템포 준비 시간·주력 종목 이완 시간이 없고, "소리 조절"에 운동 알림 음량이 남아 있다. 무음 모드 스위치 정상.
2. 운동 중 세트 줄: 메트로놈 버튼이 없고, 무게·횟수 스테퍼·완료 체크·RIR·밀어서 삭제가 그대로다. 세트 체크 → 휴식 타이머 정상.
3. **템포 가이드가 켜져 있던 기기에서 업데이트 후:** 앱이 정상 실행되고 설정·운동 화면이 열린다. 로그인 동기화·백업 내보내기/가져오기가 정상이다(남은 `tempoGuide` 설정 행은 무시).
4. 레그 컬 종목이 있는 루틴으로 운동을 시작·완료해도 오류가 없다.

## PR ⓪b 기능 정리 삭제

사람 결정(2026-12-11, 기능 감사 `feature-audit-v2.9`): 아래 기능을 지운다. Phase 체계(C2)와 대체 운동 기능 자체는 남긴다.
자극 점수 삭제는 작업 중 지휘자를 거쳐 추가된 결정이고, 판정이 바뀌는 곳(Phase 조건·B그룹 안내)은 지휘자 답을 받아 정했다.
**실기기 빌드·설치·조작은 하지 않았다** — 확인 목록만 아래에 있다. 변이 테스트는 위 제약 1 그대로 돌리지 않았다(이 PR은 판정 줄을 지우기만 한다).

### 범위 표 (기능마다 커밋 하나)

| 기능 | 커밋 | 줄(+/−) | 지운 것 |
|---|---|---|---|
| A1 사용자 등록(커뮤니티) | `9c3c727` | +11 / −344 | 식단 '사용자 등록' 탭, 내 음식·루틴 종목의 '사용자 목록에 공유', 별·댓글·숨기기·신고(`src/community/`), `communityRequest`·`cloudApi.community`. 서버 `community_catalog` 스키마·RPC 마이그레이션은 그대로 |
| A2 분석 › 대체 운동 빈도 | `32c9bc7` | +2 / −47 | 막대 구역과 `substituteUses`. 대체 운동 기능은 그대로 |
| A3 기록 › 종목별 탭 | `8becf93` | +5 / −98 | 탭·필터·지표 상태. 기록 탭은 달력만 |
| A4 설정 › 체중 칸 | `a1d02c2` | +4 / −25 | 설정의 체중 칸. "보조 운동 무게에도 써요" 안내는 분석 › 몸무게로 옮겼다. 구역 이름 "운동 단계" |
| A5 앱 사용법 | `6318d84` | +3 / −59 | 설정 '앱 사용법' 줄, 첫 실행의 사용법 버튼·시트, `supportsWorkoutActivity` |
| C1 Markdown 내보내기·백업 파일 복원 | `a3022c0` | +54 / −3195 | `core/exportMarkdown.ts`, `db/importBackup.ts`, `state/backups.ts`, `cloudRestoreAccount`, `dietDayStatusText`·`dietMarkLegend`, `shareTextFile`·`pickJson`·`shareFile` JS 쪽, 각 테스트의 Markdown 단정. `AppDb` 타입은 `db/appDb.ts`로 옮겼다 |
| C3 보상작용 | `0cdfe0b` | +181 / −938 | 운동 화면 칩·직접 입력·반복 경고, 홈 보상작용 배너(`BANNER_COMPENSATION`), 요약 표시, `compensation.ts`·`compensationWatch.ts`, 증량 보류 사유·Phase 조건, `SessionEntry.compensation`·`Exercise.compensationSigns`·`NO_COMPENSATION`, 시드 JSON의 `compensationSigns`(42곳). 새 루틴 기본 증량 메모 "모든 세트 상단 도달 → 소폭 증량" |
| 자극 점수(감각 0~3) | `27b30ce` | +56 / −768 | 운동 화면 감각 0~3 버튼, 분석 '최근 4주 감각 점수'(`sensoryTrend`·`ScoreCells`), `bGroupGuide.ts`(회복 힌트·감각 저하 복귀)와 프리필 자동 복귀, `applySensoryScore`, `SessionEntry.sensoryScore`. '감각' 방식 이름(주력·감각·코어)은 그대로, 설명만 "목표 근육 느낌에 집중하는 고립 종목" |
| 문서 | 이 커밋 | | README(소개·Why·기능 표·핵심 설계 결정·백업·구조·내보내기·한계), `docs/FEATURE-MAP.md` F2·F5·F10, 이 기록 |

### 데이터 호환 (가장 중요)

- 저장된 `entry.compensation`·`entry.sensoryScore`, 종목의 `compensationSigns`는 **읽지 않고 그대로 둔다.** 지우는 마이그레이션 없음. `APP_ID`·`SCHEMA_VERSION`·백업 파일 이름 그대로. 설정 키는 없었다(보상작용 배너 닫기는 메모리 상태였다).
- 백업 형식 코드(`core/backup.ts`의 `parseBackup`·`makeBackup`)는 남겼다 — 동기화·테스트가 쓴다.
- 잠금(실제로 도는 경로): `src/db/syncStore.test.ts` "옛 값이 든 세션·종목 행을 받아 기기 DB에서 읽고, 판정은 그 값을 무시한다" — 옛 값이 든 세션·종목 행을 동기화로 받고(`runSyncCycle`), 기기 SQLite에서 읽고(`readAllTables`), `applyLegacyUpgrade`가 깨지지 않으며, 프리필이 옛 값 없는 세션과 같고 메모 이력에 들어가지 않는다.
- 단위 잠금: `prefill.test` "옛 보상작용 값이 저장돼 있어도 증량을 제안한다", `v18.test` "옛 보상작용 값만 있는 세션은 이력이 아니다", `homeModel.test` 보상작용 배너 없음, `phaseReadiness.test` "옛 자극 점수는 읽지 않는다", `v114.test` 앱 코드에 `.compensation`·`compensationSigns`·`NO_COMPENSATION`이 없다는 소스 스캔.

| 되살린 결함 | 실패한 테스트 | 원상복구 |
|---|---|---|
| `noteHistory`가 옛 `compensation`을 메모로 읽음 | `syncStore.test` 호환 테스트, `v18.test` "옛 보상작용 값만 있는 세션은 이력이 아니다" | `cmp` 일치 |
| 프리필이 옛 `compensation`이 있으면 증량 제안을 거둠 | `syncStore.test` 호환 테스트, `prefill.test` "옛 보상작용 값이 저장돼 있어도 증량을 제안한다" | `cmp` 일치 |
| `deleteRoutine`이 기록 있는 루틴을 지움(연결 기록 검사 삭제) | `records.test` "GR1 … 연결된 운동 기록 오류가 난다" | `cmp` 일치 |

### 과거 판정이 바뀌는 곳 (RELIABILITY R18)

사람 결정의 결과다. 골든 파일(`v26.golden.json`·`v27.golden.json`)은 고치지 않았다 — 지운 키(`exportMarkdown`)는 비교에서 빼고, 프리필 넷째 칸(옛 B그룹 안내)은 빈 칸으로 둬 모양을 지켰다.

- **증량 판정:** 보상작용이 적힌 세션의 다음 판정이 '보류(보상작용)'에서 반복·세트 조건 판정으로 바뀐다. 테스트 기대값으로 드러난 곳: LL 고정 기록의 08-28 레그 컬(→ `hold`, 반복 미달 0/3), GG1의 보상작용 칸(→ 정상 칸). 운동 화면 '다음 운동 참고'·홈 증량 제안도 같은 판정을 따른다.
- **Phase 1→2:** 조건 없음(설정에서 원할 때 전환, `allMet: true`). 조건 충족 알림이 아니므로 홈 'Phase 전환' 배너는 Phase 1에서 띄우지 않는다(`homeModel.ts`).
- **Phase 2→3:** 무게 증가 3회·6개월 공백 없음 두 조건만 본다(옛 "B그룹 2/3 감각 안정"·"최근 4주 보상작용 없음" 삭제). 전보다 일찍 충족될 수 있다.
- **B그룹 안내:** Phase와 상관없이 회복 힌트·감각 저하 자동 복귀(프리필을 이전 무게로 내림)가 없다.

### 남긴 것

- `exerciseHistory`·`allRecordKeys`·`noteHistory`(A3 이후 테스트만 쓴다) — v2.9 ⑧에서 분석으로 옮길 때 쓴다. knip은 export를 보지 않는다.
- C1 후 테스트만 쓰는 함수: `painText`·`formatClock`·`entrySetLine`·`entryWeightLine`·`logEntryText`. `saveDietPlan`(store.ts)은 원래 호출처가 없었다.
- 동기화 엔진의 `replaceRemote` 경로와 `markSyncRestore`는 남겼다 — 앱에서 여는 곳은 없어졌고 테스트가 직접 연다. 지울지는 동기화 정리 때 정한다.
- 네이티브(Swift)의 `pickJson`·`shareFile`은 새 빌드가 필요해 지우지 않았다(PR ⓪의 `stopTone`과 같은 이유). JS 쪽 호출처는 없다.
- 테스트 입력 루틴(`fixtures/routine-physique.json`)의 `progressionNote` 글("+ 보상작용 없음")은 사용자가 쓴 루틴 글이라 그대로 뒀다.

### `/code-review high` 지적과 처리

| 지적 | 등급 | 처리 |
|---|---|---|
| 보상작용이 적힌 옛 세션의 증량 판정이 '보류'에서 바뀐다 | Important | 사람 결정의 결과(지휘자 확인). 위 "과거 판정이 바뀌는 곳"에 범위를 적었다 |
| `importBackup.test.ts`를 지우며 `deleteRoutine`·`installExerciseLibrary`·`seedNewInstall`·승격 열·인덱스 테스트도 사라졌다 | Important | `src/db/records.test.ts`로 옮겼다(기록 넣기만 행 직접 쓰기로 바꿈, 단정 그대로) |
| Phase 1 '전환 가능'을 `phaseReadiness`와 `homeModel` 두 곳이 판단한다 | Nit | 남김. 홈 배너만 예외이고 테스트가 잠근다 |
| README 핵심 설계 결정을 뒤집는다(CLAUDE.md 예외 목록에 없음) | Nit | 사람 결정(2026-12-11). CLAUDE.md 예외 목록 갱신은 규칙 정비자 몫으로 넘긴다 |
| 체중 기록 없이 옛 `bodyWeightKg`만 있으면 지울 길이 없다 | Nit | 남김(A4 결정 범위 밖). 남은 위험으로 보고 |

### 실행 결과

- `npm run check`: 흔적·경계·린트·knip·타입·테스트·번들 전부 통과. 테스트 104파일 / 1674개(PR ⓪ 뒤 109 / 1940 — 지운 기능의 테스트가 빠졌다).
- `git grep -n -i "compensation\|보상작용\|sensoryScore\|bGroupGuide\|exportMarkdown\|importBackup\|community"`(src·scripts): 남은 곳은 삭제 사유 주석, 옛 값 호환 테스트, 골든 JSON(고치지 않는다), 테스트 입력 루틴 글, `weightScale.ts`·`bannerQueue.ts` 주석의 역사 서술뿐이다.

### 실기기 확인 목록

1. 식단 › 음식 고르기: '공용·최근·직접' 세 칸이고 '사용자 등록'이 없다. 내 음식 편집·루틴 종목 추가에 '사용자 목록에 공유'가 없다.
2. 분석: 대체 운동 빈도 막대·'최근 4주 감각 점수'가 없고, 몸무게 구역에 "기록한 체중은 보조 운동 무게를 셀 때도 써요."가 보인다.
3. 기록 탭: 달력만 있고 '종목별' 탭이 없다. 날짜를 눌러 운동·식단 상세가 열린다.
4. 설정: 체중 칸·'앱 사용법' 줄이 없다. 구역 이름 "운동 단계"·"운동". Phase 1이면 전환 조건 줄이 "조건 없음 · 원할 때 전환"이고 전환 버튼이 눌린다. Phase 2면 조건 두 줄.
5. 첫 실행(빈 기기): 사용법 버튼이 없고 플랜 찾기·직접 만들기·텍스트로 가져오기가 그대로다.
6. 운동 중 카드: 보상작용 칩·직접 입력·반복 경고, 감각 0~3 버튼, '감각 저하로 이전 무게 권장'·'다음 무게 회복 검토' 줄이 없다. 컨디션 › 통증 표시·통증 메모가 정상. 운동 종료 요약에 보상작용 구역이 없다.
7. 홈: 보상작용 배너가 없고, Phase 1에서 Phase 전환 배너가 뜨지 않는다.
8. **옛 기록이 있는 기기에서 업데이트 후:** 보상작용·감각 점수가 적힌 지난 세션이 기록 상세에서 열리고, 로그인 동기화가 정상이다(옛 값은 무시).

## 운동 목록 데이터 보강 (2026-12-11 사람 요청)

복합·고립 표시, 부위 정확도, 빠진 종목, 회사별 머신, 모든 종목의 한국어·영어 대표 이름과 별칭. 출처·근거 표는 `src/data/exercise-library.sources.md` "v2.9 보강".

### 범위 표

| 파일 | 바뀐 것 |
|---|---|
| `src/data/exercise-library.json` | 727종목: 한국어 이름(671개 새로), `aliases` 첫 항목 = 영어 원문 이름, 별칭 추가, `mechanic`, 부위 수정 |
| `src/data/exercises.json` · `exercise-library-additions.json` | 기존 42종목에 영어 대표 이름·`mechanic`·별칭. 새 일반 종목 15 + 회사별 머신 34 |
| `src/core/types.ts` | `ExerciseCatalogDetails.mechanic?: 'compound' \| 'isolation'` |
| `src/core/managedCatalog.ts` | 서버 관리 카탈로그 행이 `mechanic`을 잃지 않는다(없으면 번들 값, 범위 밖 값은 버림) |
| `src/core/seed.ts` | JSON 타입 좁히기만 |
| `src/db/records.ts` | `installExerciseLibrary`: 카탈로그 없는 행만 채우던 것을 **이름·짧은 이름·카탈로그가 번들과 다른 번들 행을 새 판으로 맞추기**로. 내 종목(`custom`)은 그대로 |
| `src/core/exerciseSearch.ts` | 정확 일치 이름 목록을 `exerciseSearchNames`로 뺌(동작 같음, 충돌 검사 테스트가 쓴다) |
| 테스트 | `src/core/exerciseCatalogData.test.ts`(새, 22개), `src/db/records.test.ts`(+3), `src/core/routineText.test.ts`(1개 고침) |

| 수치 | 전 | 후 |
|---|---|---|
| 번들 근력 종목(유산소 제외) | 769 | 818 (새 일반 15 · 회사별 34) |
| `mechanic` 채움 | 0 | 816 (비움 2: 정적 버티기·팔 드릴) |
| 원본 `mechanic`을 고친 종목 | — | 25 |
| 부위 수정 | — | 32종목 |

### 판단

- **영어 대표 이름 칸:** 새 칸 대신 `aliases` 첫 항목으로 정했다(라이브러리는 이미 원문 이름이 첫 항목이었다).
- **회사별 머신 ↔ 일반 종목 연결(`variantOf`):** 만들지 않았다. 읽는 기능이 없고, 일반 동작 이름은 별칭으로 검색된다. 대체 후보(`substitutes`)는 시작 무게 계수가 필요해 근거 없이 채우지 않았다.
- **기존 기기 갱신:** 번들 행은 사용자가 고칠 수 없으므로(`writeCustomExercise`가 `custom`만 받는다) 번들과 다르면 새 판으로 덮는다. 서버 관리 카탈로그 행은 읽을 때 위에 얹히므로(`mergeExerciseCatalog`) 그대로 이긴다.
- **데드리프트 주동근:** `['허리','둔근','햄스트링']`. 부위 메달(`achievements.ts`)이 지난 세트를 `primary[0]`으로 세므로 첫 칸을 바꾸면 이미 받은 메달이 바뀐다 — 첫 칸은 허리로 지키고 엉덩관절 신전근을 더했다. 옛 데이터와 비교해 `primary[0]`이 바뀐 종목은 0개다.
- **보이는 중복(손대지 않음):** `library-bodyweight-squat`↔`iwaedeul-bodyweight-squat`, `library-inverted-row`↔`iwaedeul-inverted-row`, `library-cable-rear-delt-fly`↔`cable-rear-delt-fly`, `library-straight-arm-pulldown`↔`arm-pulldown`, `library-butterfly`↔`pec-deck-fly`. 숨기면 목록 동작이 바뀌어 사람 결정으로 넘긴다.

### 테스트 ↔ 요구

| 요구 | 테스트 |
|---|---|
| 모든 종목에 primary·부위 이름이 앱 목록 안·id 중복 없음 | `exerciseCatalogData.test.ts` "번들 카탈로그 데이터" |
| mechanic 값 범위 | 같은 묶음 "mechanic은 compound·isolation 둘뿐…" |
| 한국어·영어 대표 이름 | "모든 근력 종목은 한국어 대표 이름과 영어 대표 이름…" |
| 회사별 머신은 별개 종목 | "회사별 머신은 일반 종목과 다른 id의 머신 종목…" |
| 부위 수정 | "부위 수정" 묶음 3개 |
| 검색(한국어·영어·줄임말) | "새 종목 검색" 12개 |
| 기존 기기에 새 목록이 들어감 · 내 종목을 덮지 않음 | `records.test.ts` "v2.9 운동 목록 보강 — 기존 기기 갱신" 3개 |
| 서버 관리 행의 mechanic | "서버 관리 카탈로그 행의 mechanic" |

수정표 밖: `routineText.test.ts` "저장된 영어 이름을 읽을 때 한국어로 바꾼 카탈로그(기기)에서도 33개 모두 exact다" — 번들 JSON 이름이 한국어가 돼 옛 기기 행을 JSON에서 꺼낼 수 없다. 영어 원문(`aliases` 첫 항목)으로 흉내 내고, 읽을 때 한국어로 바꾸는 종목만 그 행으로 둔다(나머지는 `installExerciseLibrary`가 새 판으로 맞춘다).

### 결함 복원

| 되살린 결함 | 실패한 테스트 | 원상복구 |
|---|---|---|
| 갱신 조건을 옛 "카탈로그 없을 때만"으로 | 옛 판 번들 행을 새 판으로 맞추고… | `cmp` 같음 |
| 갱신에서 `!current.custom` 뺌 | 번들 id를 가진 내 종목(custom)은… | `cmp` 같음 |
| `managedExercise`의 mechanic 줄 뺌 | 서버 행에 없으면 번들 값을 이어받고… | `cmp` 같음 |
| 바벨 스쿼트 보조근에 햄스트링 되살림 | 스쿼트·레그프레스 계열에 햄스트링 보조를 두지 않고… | `cmp` 같음 |
| 뉴트럴 랫풀다운 별칭에 "Lat Pulldown" 더함 | 보이는 종목의 이름·별칭이 다른 종목과 정확히 맞지 않는다… | `cmp` 같음 |

변이 테스트: `npm run mutation`이 Stryker dry-run에서 죽는다(위 제약 1). 결함 복원 표로 대신했다.

### `/code-review high` 지적과 처리

| 지적 | 등급 | 처리 |
|---|---|---|
| 데드리프트 `primary[0]`이 허리→둔근으로 바뀌어 기존 부위 메달이 바뀐다 | Important | 고침. 첫 칸 허리 유지, 둔근·햄스트링을 주동근에 더함(테스트로 잠금) |
| 맨몸 스쿼트·인버티드 로우가 번들·라이브러리에 둘 다 있어 영어 이름이 두 종목에 정확히 맞는다 | Important | v2.9 전부터 있던 겹침(라이브러리 영어 이름 = 이왜들 종목 별칭). 새 겹침이 없음을 테스트로 잠그고 알려진 넷은 목록에 적음. 숨길지는 사람 결정 |
| 서버 관리 카탈로그 행이 있는 종목은 새 카탈로그를 못 받는다 | Important | 설계대로(운영자가 고친 행이 번들을 이긴다). 기본 스냅샷은 리비전 0이라 기기로 안 간다. **운영 조치 필요:** 서버 `catalog.items`의 운동 행은 옛 판 데이터라, 운영자가 번들 id 행을 고치면(숨김 포함) 옛 이름·부위가 기기로 간다. 이 버전 배포 뒤 기본 스냅샷을 새 판으로 맞추는 방법을 사람이 정해야 한다 |
| `src/db/**`·부위(판정 입력) 변경은 사람 확인 | Nit | 사람 확인 목록에 올림 |
| 새 한국어 이름이 사용자가 만든 내 종목 이름과 같을 수 있다 | Nit | 남김. 목록에 같은 이름이 둘 보일 수 있다(기록은 id로 묶여 섞이지 않음) |
| "암 풀다운"이 두 종목에 맞는다 | Pre-existing | 남김(위 겹침 목록) |

### 실행 결과

- `npm run check`: 흔적·경계·린트·knip·타입·테스트·번들 전부 통과. 테스트 105파일 / 1699개(PR ⓪b 뒤 104 / 1674).

### 별칭 보강 (2026-12-11 사람 요청 — 같은 브랜치 이어서)

"모든 운동은 영어·한국어 이름을 다 갖고, 같은 운동의 다른 이름도 확보한다." 인기 종목 약 190개에 줄임말·다른 부르는 말·표기 차이·영어 다른 이름을 더했다. 출처·판단 근거는 `exercise-library.sources.md` "별칭".

| 수치(보이는 근력 종목 817) | 전 | 후 |
|---|---|---|
| 한국어 별칭(대표 이름 뺀 수, 이름 표·`aliases` 합침) | 161 | 399 |
| 영어 별칭(영어 대표 이름 뺀 수) | 36 | 239 |
| 한국어 별칭이 하나 이상 있는 종목 | 110 | 220 |
| 별칭 둘 이상인 종목 | 54 | 148 |

- 바뀐 파일: `src/data/exercise-library.json` · `exercise-library-additions.json` · `exercises.json`(`aliases`만), `exerciseCatalogData.test.ts`(+26: 검색 24 · 분포 1 · 별칭 중복 금지 1). 코드는 안 바꿨다.
- **검색 정규화는 그대로다.** `normalizeCatalogSearch`는 띄어쓰기·기호·대소문자만 지운다. 렛/랫, 래터럴/레터럴 같은 글자 차이는 처리하지 않아 별칭으로 둔다(공통 접기 규칙을 새로 만들면 초성 검색 음절 수가 달라지는 부작용이 있어 하지 않았다).
- 충돌: 별칭이 다른 종목의 이름·별칭과 겹쳐 처음 두 건 걸렸다(`숄더프레스`는 숄더프레스 머신의 짧은 이름, `크런치`는 머신/케이블 크런치의 짧은 이름). 해당 종목에 두고 덤벨 숄프·복근 크런치로 바꿨다.
- 기존 기기: `installExerciseLibrary`가 번들과 카탈로그가 다른 번들 행을 새 판으로 맞추므로 별칭도 다음 실행 때 들어간다.
- 결함 복원: 풀업에 '풀 업'(이름과 정규화 뒤 같음)을 되살리면 "별칭은 같은 종목의 이름…"이 실패, 원복 `cmp` 같음. 리뷰(`/code-review high`)가 짚은 옛 별칭 중복 10건(풀 업·Knee Push-up 등)을 지웠다.

### 중복 합치기 + 서버 카탈로그 새 판 SQL (2026-12-11 사람 결정 — 같은 브랜치 이어서)

사람 결정: 같은 운동이 여러 종목이면 대표만 목록에 두고 나머지는 별칭으로 합친다. 서버 `catalog.items`는 "최신 걸로 맞춰"(운영 DB 직접 실행은 사람).

| 파일 | 바뀐 것 |
|---|---|
| `src/core/exerciseSearch.ts` | 숨김 id 집합 `duplicateOfBundled`(1개) → `hiddenDuplicateIds`(9개). 어시스트 풀업 별칭을 밴드 보조 풀업에서 뺌 |
| `src/data/*.json` | 대표 8종목의 `aliases`에 숨긴 쪽 이름(옛 표시 이름·영어 이름 포함) 추가 |
| `scripts/export-catalog-baseline.mjs` | 식품 작업이 넣은 `--update --kind=exercise` 위에, 운동 행만 `active`(숨김 = false)도 맞추게 더함. 별도 옵션 없음. id·revision은 안 건드림 |
| `docs/MANAGED-CATALOG.md` · `exercise-library.sources.md` | 실행 순서 · 합친 표(대표 ← 숨긴 것, 고른 이유, 옮긴 별칭) |
| 테스트 | `exerciseCatalogData.test.ts`(겹침 허용 목록 비움, +2), `records.test.ts`(+2), `v26Catalog.test.ts`(별칭 대상 id 1줄) |

판단:
- **숨기는 방법:** 새 칸을 만들지 않고 이미 있던 `localizeExercise`의 숨김 집합(`catalogHidden`)을 늘렸다. 읽을 때 붙으므로 기기 DB 행은 그대로다(루틴·기록·옛 행 모두 id로 열린다). 서버 행이 `active=true`로 와도 숨김이 이긴다(번들이 정한 중복은 서버가 되살리지 않는다).
- **서버 `active=false`:** 같은 종목은 서버에서도 비활성으로 맞춘다(운영자가 서버에서 보는 값과 앱이 같게). 앱은 집합 때문에 어느 쪽이어도 숨긴다.
- **합치지 않은 것(기구·변형이 다름):** 레버/플레이트 로드 체스트·숄더 프레스 ↔ 셀렉터 머신, 밴드 보조 풀업 ↔ 어시스티드 머신, 밴드 스쿼트 ↔ 밴드+바벨 스쿼트, 딥스(삼두형) ↔ 평행봉 딥스(가슴형), 클로즈그립 랫풀다운, 시티드/스탠딩 변형, 회사별 머신 ↔ 일반 종목.
- **가장 판단이 갈린 합침:** V바 랫풀다운 → 뉴트럴그립 랫풀다운. V바 손잡이로 잡는 그립이 뉴트럴이라 같은 운동으로 봤다. 틀렸다면 `hiddenDuplicateIds`에서 `library-v-bar-pulldown` 한 줄을 빼면 된다(서버 SQL을 다시 만들어 실행).

테스트 ↔ 결정:

| 결정 | 테스트 |
|---|---|
| 대표만 보이고 숨긴 쪽 이름으로 찾으면 대표 하나 · 숨김 목록이 정확히 9개 | `exerciseCatalogData.test.ts` "중복 종목은 대표만 보이고…" |
| 같은 이름이 두 종목에 맞는 곳이 없다(옛 "알려진 겹침 4개" 허용 제거) | 같은 파일 "보이는 종목의 이름·별칭이 다른 종목과…" |
| 기구가 다르면 안 합침 · 어시스트 풀업은 머신만 | 같은 파일 "기구가 다르면 합치지 않는다…" |
| 숨긴 종목을 쓰는 기존 루틴·기록이 그대로 열리고 이름이 보인다 | `records.test.ts` "숨긴 종목을 쓰는 기존 루틴·세션 행은 그대로이고 이름이 보인다" |
| 서버가 active=true로 보내도 숨김 유지 | 같은 묶음 "서버 관리 카탈로그가 숨긴 종목을…" |

서버 SQL 생성: `node scripts/export-catalog-baseline.mjs <빈 디렉터리> --update --kind=exercise` → `baseline-000.sql` 1개, 운동 **826행**(이 중 `active=false` 9행). 실제 서버·Postgres가 없어 SQL은 실행해 보지 못했다(트리거 `catalog.mark_change`를 읽고 맞춤: 갱신 행은 `data`·`active`가 달라야 revision이 오르고, 새 행은 리비전 0). 서버에서 실제로 몇 행이 바뀌는지는 실행 전에는 모른다.

## 식품 서버 baseline 다시 내보내기 (2026-12-11 사람 결정)

새 번들 DB(`public-foods-2026-12-brands.db`)로 서버 food 행을 맞춘다. 운영자가 서버에서 고친 행을 덮어써도 된다는 사람 승인을 받았다. **실제 서버에는 실행하지 않았다** — 사람이 SQL Editor에서 실행한다(순서·명령: `docs/MANAGED-CATALOG.md` "식품: 새 번들 DB에 서버 기준 목록 맞추기").

| 바꾼 것 | 내용 |
|---|---|
| `scripts/export-catalog-baseline.mjs` | `--update`(같은 id는 data가 다를 때만 `do update`), `--kind=food\|exercise` 옵션. 옵션이 없으면 예전과 같다 |
| 옵션 검사 | 모르는 `--` 옵션·빈 `--kind=`·`baseline-*.sql`이 남은 디렉터리·한 종류 안의 id 중복은 오류로 멈춘다(`/code-review high` nit 반영) |
| 결과 | `--update --kind=food`: food 98,505행(번들 98,496 + 배달 9), 파일 57개, 한 파일 ≤700KB, id 중복 없음 |

판단: 같은 id 갱신을 `revision = 0`으로 강제하지 않고 트리거에 맡겼다. 트리거(`catalog.mark_change`)는 UPDATE에서 data가 바뀌면 리비전을 올리므로(0 강제는 트리거 끄기가 필요) 갱신된 행은 옛 번들 기기에 변경분으로 간다. 새 id는 INSERT 리비전 0이라 기기로 안 간다. `active`는 안 건드려 숨긴 행이 되살아나지 않는다.
변경 규모(`/code-review high` Important 확인): 옛 번들(74,403행, 커밋 a6be3a4 직전 DB)과 새 번들을 sqlite로 비교하니 같은 id 74,403행은 모든 열이 같고 새 id가 24,093개다. 서버가 옛 번들 그대로면 바뀌는 행은 0, 새 행 24,093개만 리비전 0이라 기기 재다운로드가 생기지 않는다. 운영자가 고친 행만 리비전이 오른다.
확인하지 못한 것: 이 환경에 Postgres가 없어 SQL을 실제로 실행해 보지 못했다(문법은 기존 insert 형식에 `on conflict … do update … where` 한 줄만 더했다).
