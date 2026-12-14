# v2.9 개발 기록 (PR ⓪: 템포 가이드 삭제 · PR ⓪b: 기능 정리 삭제 · PR ⓪c: 운동 단계 삭제와 증량·감량 제안 · PR ⓪d: 운동학 보정 · PR ①: DS0 토큰 · PR ②: DS1 부품)

사람 결정(2026-12-11): 템포 가이드를 삭제한다 — "구현 완성도가 매우 낮았다". v2.9 디자인 시안에도 템포 버튼이 없다. v2.9 PR ①(토큰) 전에 먼저 머지해 운동 중 화면(⑤) 작업을 가볍게 한다.
**실기기 빌드·설치·조작은 하지 않았다** — 확인 목록만 아래에 있다.

## 이 환경에서 확인된 제약 (v2.8에서 이어받음)

1. `npm run mutation`(Stryker)은 dry-run 단계에서 죽는다(v2.6~v2.8 제약). 변이 점수 없이 "결함 복원 표"로 대신했다. 이 PR은 `src/core`에서 판정 코드를 **지우기만** 해 새 판정 줄이 없다. ⓪d에서는 커밋하지 않은 임시 설정으로 파일 하나씩 돌려 점수를 냈다(아래 'PR ⓪d › 변이 테스트').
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


## PR ⓪c 운동 단계 삭제와 근거 기반 증량·감량 제안

사람 결정(2026-12-11): 운동 단계(Phase 0~3)와 홈 '디로드 권장'을 지우고, 객관 기록만 보는 증량·감량 제안으로 바꾼다.
작업 중 지휘자 답(1~6 모두 제안대로): 복합 = `plans.ts` 칸에 compound로 적힌 id, 모르는 종목은 고립(분류는 `isCompoundExercise` 한 함수 — ⓪d가 free-exercise-db `mechanic`으로 이 함수만 바꾼다).
판정 대상은 그대로(일반 줄 A그룹, 목표 RIR 줄은 core 빼고 전부 — **B그룹 일반 줄은 제안 없음**), 주차형은 배너를 숨기고 WK5. 회차는 recordKey별 완료 기록 수, "연속"은 직전 두 기록, 디로드·복귀 기록은 연속을 끊는다.
**실기기 빌드·설치·조작은 하지 않았다** — 확인 목록만 아래에 있다.

### 범위 표

| 커밋 | 내용 | 줄(+/−) |
|---|---|---|
| `8719192` 단계 삭제 | `phaseReadiness.ts`, Phase 타입·설정 단계 줄·전환, 분석의 B그룹 Phase 분기(늘 보인다), 운동 화면 단계 표시, 홈 단계 배너·적응 단계 표시, `allowProgressionInPhase0`·`adaptationUntil` 판정, 보류 사유 `phase0`·`adaptation`(RIR 줄 디로드·복귀는 `mode` "보통 세션에서 증량 검토") | +202 / −883 |
| `c492949` 디로드 삭제 | `deloadState`·`earlyDeloadSignal`·`weeklyBestReps`·`BANNER_DELOAD`·닫기 키, 홈 운동 주기 카드, `deloadEveryPerformedWeeks`. '가볍게 시작 · 디로드' 세션 모드는 남김 | +42 / −437 |
| `bd97ece` 제안 규칙 | 아래 규칙 표, `isCompoundExercise`, `pastRecords`, 감량(`down`) 판정·문구, 홈 배너 '증량·감량 제안' 제목, 주차 루틴의 처방 바뀜(`rxChanged`) 감량 막기 | +708 / −177 |
| `452de39` 재제안 | 1회 미달 유지 문구를 회차별 목표 + 쉰 시간 안내로 | +76 / −8 |
| `0cf6266` 설정 스위치 | 설정 › 운동 '증량·감량 제안'(`progressionHints`, 기본 켬) | +82 / −10 |
| `eab7767` 문서 | README·FEATURE-MAP(F3·F12·F20)·이 기록 | |
| `7ef9526` 리뷰 수정 | 아래 `/code-review high` 표 | |
| 이 커밋 | 리뷰 표·실행 결과 | |

### 규칙 표 (`src/core/progression.ts` 머리 주석과 같다)

| 구간 | 조건 | 제안 | 테스트(`v29cProgression.test.ts` describe) |
|---|---|---|---|
| 무게 찾기(첫 1~2회) | 보통 | 없음("무게를 찾는 중이에요 · 이 종목 n회째") | 무게 찾기 — 회차 경계·RIR 없음/2 |
| 〃 | 모든 작업 세트 ≥ repMax, 기록된 RIR 모두 ≥ 3 | 2단위(10% 이내로 자름) | 무게 찾기 — 25kg·50kg 경계 |
| 초보(12회째까지) | 1회 모든 세트 ≥ repMax | 1단위 | 초보 — 3회째·12회째·13회째 |
| 〃 | 모든 세트 ≥ repMax + 2 | 2단위(10% 이내) | 초보 — repMax+2 / +1, 30kg 자름 |
| 초보 이후 | 복합 1회 / 고립 2회 연속(같은 무게) | 1단위 | 초보 이후 — 복합·고립·디로드 끊김·분류 |
| 공통 | 1단위가 지금 무게의 10% 초과(0kg은 늘) | "횟수를 1~2회 더 쌓아 보세요" | 10% 상한 — 20/25kg, 0kg, 사다리, 역방향 |
| 〃 | 그중 모든 작업 세트 ≥ repMax + 2 (0kg 제외) | 1단위("횟수가 충분히 쌓여서, 한 단계 올려 …") | 10% 상한 — repMax+2 / +1 경계, 사다리, 역방향, 2단위 자르기 |
| 〃 | 그 1단위가 가장 약한 세트 e1RM / (1 + repMin/30)보다 무겁다(역방향 제외) | 횟수 쌓기("다음 무게(20kg)와 차이가 커서, 지금 무게로 횟수를 더 쌓아 보세요") | 10% 상한 — 20kg × 14회 → 23.16 경계(23 / 23.5), 약한 세트 기준, 5 → 20kg 사다리, 2.5kg 덤벨 |
| 공통 | 1회 작업 세트 절반 이상 < repMin | 같은 무게 유지 + 회차별 목표 | 미달·감량, 재제안 |
| 공통(무게 찾기 제외) | 2회 연속 위 조건(같은 무게·같은 처방의 보통 세션) | 감량: repMin을 채운 최근 무게, 없으면 약 −10%(단위 반올림, 최소 1단위). 받아들이면 감량 전 기록은 프리필 최고에서 빠진다 | 미달·감량, 감량을 받아들인 뒤의 프리필 |
| 공통 | 마지막 세트 하나만 repMin − 1 | 미달 아님 | 미달·감량 — `missedRepMin` 경계 |
| 저반복 | repMax ≤ 5 (5×5 포함) | 판정 없음 | 저반복·통증·판정 대상 — 경계 5/6 |
| 고정 반복·좁은 범위(repMax > 5) | 일반 규칙 — 모든 세트가 목표 횟수면 상단 도달 | 위 규칙대로 | 고정 반복·좁은 범위 줄 — 3x10, 6~6, 5~6 |
| (재제안) | 1회 미달 | 목표 min(지난 횟수 + 1, repMax), 세트 사이 쉰 시간 중앙값 < 120초면 휴식 안내 | 재제안 |
| (통증) | 통증 기록 | 증량·감량 없음(`통증 있음`) | 저반복·통증·판정 대상 |

속성(`properties.test.ts` '증량·감량 제안'): 증량은 쉬워지지 않고 10%를 넘으면 repMax + 2를 채운 1단위뿐(0kg 제외), 감량은 늘 더 쉬운 무게, 통증이면 증감 없음, 저반복 줄은 판정 없음, 무게 찾기에 감량 없음, 문구에 "실패"·"해야"·NaN 없음.

### 근거와 판단값

- 근거: Plotkin 2022(무게를 올리든 횟수를 올리든 근비대·근력 차이가 작다 → 10%를 넘는 한 단계는 횟수부터), ACSM 2009(한 번에 2~10% — 위쪽 끝 10%를 상한·감량 폭으로), NSCA 2-for-2(같은 조건을 두 번 채우면 올린다 → 고립 2회 연속), Coleman 2024(계획된 디로드의 이득이 작다 → 디로드 권장 삭제), Schoenfeld 2016(세트 사이 3분이 1분보다 근비대·근력이 컸다 → 2~3분 휴식 안내, 줄이라는 제안은 없다).
- **판단값(근거 없음, 한 곳 `progression.ts` 상단):** 무게 찾기 2회(`WEIGHT_FINDING_RECORDS`), 초보 12회(`NOVICE_RECORDS`), 무게 찾기 2단위 RIR 하한 3, 초보 2단위 repMax + 2, 저반복 repMax ≤ 5, 10% 넘는 1단위를 허락하는 반복 repMax + 2(`BIG_STEP_EXTRA_REPS`, 지휘자 결정), 쉰 시간 기준 120초(`SHORT_REST_SEC`, 사람 결정). (범위 폭 < 2 제외는 지휘자 결정으로 뺐다.) 근거 있는 값: 10% 상한·감량 폭(ACSM).

### 데이터 호환 (가장 중요)

- 저장된 설정 `currentPhase`·`phaseChangedAt`, 루틴의 `allowProgressionInPhase0`·`adaptationUntil`, 디로드 배너 닫기 값은 **읽지 않고 그대로 둔다.** 마이그레이션 없음. `APP_ID`·`SCHEMA_VERSION` 그대로. 새 설정 키 `progressionHints`는 다른 설정과 같은 settings 행(같은 동기화 경로).
- 잠금(실제로 도는 경로): `src/db/syncStore.test.ts` 'v2.9 ⓪c 지운 운동 단계·적응 기간 값의 호환' — 옛 단계 설정·적응 기간 루틴과 13회 기록을 동기화로 받고(`runSyncCycle`), `applyLegacyUpgrade`가 깨지지 않으며, 기기 DB에서 읽은 값으로 만든 프리필이 옛 값 없는 루틴과 같고 증량(40 → 42.5)을 제안한다.
- 단위 잠금: `homeModel.test` 옛 단계 키가 있어도 단계 배너 없음, `legacyData.test` 적응 기간 키를 만들지 않음.

| 되살린 결함 | 실패한 테스트 | 원상복구 |
|---|---|---|
| 프리필이 `adaptationUntil`이 있으면 회차를 비움(옛 적응 기간 판정) | `syncStore.test` ⓪c 호환 | `cmp` 일치 |
| 무게 찾기 1회 / 초보 `<` 12 / 절반 경계 `>` / 저반복 폭 1 / 무게 찾기 RIR 2 | `v29cProgression.test` 3 / 2 / 1 / 1 / 1 | `cmp` 일치 |
| 마지막 세트 예외 없음 / 10% 경계를 미만으로 / 고립 연속에서 디로드 안 끊음 | 1 / 2 / 1 | `cmp` 일치 |
| `rxChanged` 무시(판정) / 프리필이 `rxChanged`를 안 넘김 | `v29cProgression`·`weekShift` 2 / `weekShift` 1 | `cmp` 일치 |
| 10% 상한을 30%로 / 통증 무시 / 역방향 감량 방향 반대 | `properties.test` 각 1 | `cmp` 일치 |
| 재제안 목표 repMax 상한 없음 / 120초 경계 `<=` / 프리필이 doneAt 안 넘김 / 짝수 중앙값 | `v29cProgression` 각 1 | `cmp` 일치 |
| 프리필 `hints` 무시 / 세션 생성이 `hints` 안 넘김 / 홈 스위치 무시 | `v29cProgression` 2 / 2, `homeModel` 1 | `cmp` 일치 |
| (리뷰 수정) 같은 무게 조건 없음 / 직전 rx 비교 없음 / 요약이 routine 안 넘김 / 받아들인 감량 무시 / 0kg 문구 | `v29cProgression`·`weekShift` 1 / 2 / 1 / 1 / 1 | `cmp` 일치 |
| (후속) 폭 < 2 조건 되살림 / repMax 5 경계 `<` / 10% 넘는 1단위 없음 / 0kg 허용 / repMax + 1로 / 문구 | `v29cProgression`·`properties` 2 / 2 / 2 / 1 / 1 / 1 | `cmp` 일치 |
| (후속 리뷰) 증량 프리필 반복 상한 없음 / 고립 문구 반복을 이번 것만 / 역방향 "올려" | `v29cProgression` 각 1 | `cmp` 일치 |

변이 테스트: `node scripts/mutation.mjs src/core/progression.ts`를 돌렸고 제약 1 그대로 dry-run에서 죽었다(Stryker 샌드박스에서 vitest가 `RolldownError: PARSE_ERROR … Expected a semicolon`). 위 결함 복원 표로 대신했다.

### 과거 판정이 바뀌는 곳 (RELIABILITY R18)

**지난 기록·메달·PR 표시는 바뀌지 않는다**(판정은 기록을 고치지 않고 PR·메달은 `progression.ts`를 보지 않는다). 바뀌는 것은 지난 세션을 다시 연 '다음 운동 참고' 문구, 다음 세션 프리필, 홈 배너다.
골든 파일(`v26.golden.json`·`v27.golden.json`)은 고치지 않았다 — 판정이 든 칸만 `v29c-v26.golden.json`·`v29c.golden.json`에 새로 고정했고 `v27.test`는 다음 세션에 실제로 채우는 세트가 옛 골든과 같은지도 본다.

- 짐박스 기록(종목마다 1~2회): 옛 '증량' 다섯 칸(g-1226·g-1227·g-1231)과 '정규 루틴에서 증량 검토' 칸이 '무게를 찾는 중이에요 · 이 종목 n회째'로, g-1225 레그프레스는 RIR 3 이상이라 100 → 102.5가 두 단계 105로. RIR 줄 디로드·복귀(g-1224·g-0120)는 '보통 세션에서 증량 검토'. 짐박스 홈 배너 세 시점 모두 없음(`v29c.golden.json` home).
- v26 피지크 루틴: 판정 22칸 중 증량 7 → 0, 보류(반복) 12 → 5, 무게 찾기 14. 플랜 루틴: 증량 30 → 23, 무게 찾기 24.
- 10% 상한: 40kg → 42.5(6.25%)는 그대로, 20kg 이하(2.5 단위)·15kg 컬·사다리에서 한 칸이 10%를 넘는 곳은 상단 도달이면 횟수 먼저, 모든 세트가 상단 + 2면 1단위(테스트 기대값 F6·weightScale을 50kg 기준으로 옮겼다). 0kg은 늘 횟수 먼저.
- 저반복: repMax ≤ 5(5×5 등)는 제안이 없다(예전엔 상단 완주 +1단위). 고정 반복(8~8회, "3x10")은 예전처럼 판정한다 — 기록 1~2회째만 무게 찾기라 보류(`weekly.test`의 2주차 8회 완주는 기록이 쌓이면 52.5).
- 골든: 위 두 조정(⓪c 후속 커밋)으로 `v29c*.golden.json`은 바뀌지 않았다(고정 반복·10% 넘는 1단위 칸이 골든 이력에 없다).
- 감량은 새 판정이다 — 옛 기록에서도 두 번 연속 미달이면 다음 프리필이 내려간다(RIR 줄은 프리필 무게를 바꾸지 않는 v2.7 규칙 그대로).

### 화면 문구 (원문)

- 횟수 쌓기(먼 다음 무게): "지난번 모든 세트 14회씩 했어요. 다음 무게(20kg)와 차이가 커서, 지금 무게로 횟수를 더 쌓아 보세요"
- 증량: "지난번 모든 세트 12회씩 했어요. 다음엔 62.5kg 해볼까요?" · 10% 넘는 1단위 "지난번 모든 세트 14회씩 했어요. 횟수가 충분히 쌓여서, 한 단계 올려 22.5kg 해볼까요?" · 고립 "지난 두 번 모두 12회씩 했어요. 다음엔 62.5kg 해볼까요?" · 무게 찾기 "지난번 모든 세트 12회씩, 남은 힘도 3회 이상이었어요. 두 단계 올려 65kg 해볼까요?" · 역방향 "… 다음엔 보조 27.5kg 해볼까요?" / "… 한 단계 줄여 보조 12.5kg 해볼까요?" / "… 다음엔 보조 없이 해볼까요?" · 사다리 끝 "… 기구의 가장 무거운 무게라, 횟수를 1~2회 더 쌓아 보세요"
- 감량: "두 번 연속 8회에 못 미쳤어요. 60kg으로 횟수를 다시 쌓아볼까요?"
- 보류: "무게를 찾는 중이에요 · 이 종목 2회째" · "지난번 모든 세트 12회씩 했어요. 한 번 더 채우면 증량을 제안할게요" · "지난번 모든 세트 12회씩 했어요. 한 단계(22.5kg)는 지금 무게의 10%가 넘어서, 횟수를 1~2회 더 쌓아 보세요" · 0kg "지난번 모든 세트 15회씩 했어요. 지금 무게가 0kg이라, 횟수를 1~2회 더 쌓아 보세요" · "지난번 8·7·6회 → 다음엔 9·8·7회 목표. 같은 무게로 해볼까요?" (+ " 쉬는 시간을 2~3분으로 늘리면 횟수가 더 나와요") · "보통 세션에서 증량 검토"
- 그대로인 옛 문구: "통증 있음", "반복 상단(N회) 미달 — S세트 중 R세트 도달", 세트 부족·RIR·세트 무게 문구.
- 홈 배너: 제목은 감량이 하나라도 있으면 "증량·감량 제안", 아니면 "증량 제안". 메시지는 RIR 줄도 "인클라인 프레스 60 → 62.5kg"(옛 "60kg에서 최소 단위 검토"를 바꿨다 — 카드·요약과 같은 목표). 설정 줄: "증량·감량 제안".

### 남긴 것

- 주차형 WK5 e1RM 무게 제안은 루틴 처방이라 설정 스위치를 꺼도 그대로다.
- `missedRepMin`의 '절반'은 세트 수 기준(마지막 세트 예외 뒤)이다. 미달 1회 유지 문구는 새 무게든 아니든 같다.
- RIR 줄은 v2.7 규칙대로 프리필이 무게를 바꾸지 않는다 — 카드·요약·배너가 "62.5kg 해볼까요?"라고 해도 사람이 기구에서 올린다(감량도 같다).
- 1회 미달 "같은 무게로 해볼까요?" 옆의 프리필은 '최근 3세션 최고'(README §5.2)라, 마지막 세션을 일부러 가볍게 한 경우엔 더 무거운 무게가 채워질 수 있다(리뷰 지적 1의 곁가지, 남김).

### `/code-review high` 지적과 처리

| 지적 | 등급 | 처리 |
|---|---|---|
| 감량을 받아들인 다음 세션에 '최근 3세션 최고'가 두 번 놓친 무게를 다시 채운다 | Important | 고침(`7ef9526`): 감량 판정 뒤 무게를 받아들였으면 그 앞 기록을 프리필 최고에서 뺀다. 테스트 '감량을 받아들인 뒤의 프리필' |
| 감량한 무게에서 처음 미달해도 직전(무거운 무게) 미달과 합쳐 다시 감량한다 | Important | 고침: 연속은 같은 무게의 미달만 센다 |
| 세션 요약은 주차형의 다른 처방 미달을 연속으로 세 감량을 말하는데 프리필은 안 한다 | Important | 고침: `PastRecord.rx`를 판정이 비교한다(요약·프리필 같은 답). `weekShift.test` |
| RIR 줄에서 홈 배너 "최소 단위 검토"와 카드 "두 단계 올려 65kg"가 다르다 | Important | 고침: 배너도 `formatProgression`으로 같은 목표 무게. `entryJudgesByRir` 삭제 |
| 고정 반복 줄(5×5 템플릿, "3x10" 텍스트 가져오기)은 제안이 아예 없다 | Important | 지휘자 결정으로 고침(후속 커밋): 저반복은 repMax ≤ 5만. "3x10"·8~8회는 일반 규칙, 5×5는 계속 제외 |
| 0kg·가벼운 무게(2.5 단위로 25kg 미만)·성긴 사다리는 증량 제안이 영영 없다 | Important | 지휘자 결정으로 고침(후속 커밋): 모든 세트 repMax + 2면 10%를 넘어도 1단위. 0kg은 늘 횟수 먼저, 문구 "지금 무게가 0kg이라" |
| 판정 규칙 자체를 바꾼다(REVIEW §3 '사람 필요') | Nit | 사람 결정(2026-12-11). PR 본문에 R18 범위를 적는다(위 '과거 판정이 바뀌는 곳') |
| README 핵심 설계 결정을 뒤집는다(CLAUDE.md 예외 목록에 v2.9 없음) | Nit | 사람 결정. CLAUDE.md 예외 목록 갱신은 규칙 정비자 몫 |

### 후속(저반복 범위·10% 출구) `/code-review high` 지적과 처리

| 지적 | 등급 | 처리 |
|---|---|---|
| 판정 규칙 변경(폭 < 2 제외 삭제, 10% 출구)이 사람이 아니라 지휘자 결정이다(REVIEW §3 사람 필요) | Important | 지휘자가 "사람 확인 2·3번은 의도와 달라서 지휘자가 정한다"고 내렸다. **PR에서 사람 승인을 받아야 한다** — 보고에 올렸다 |
| 10% 넘는 1단위 뒤 프리필이 새 무게에 repMax + 2 이상 반복을 그대로 채운다 | Important | 고침: 증량을 채우면 반복은 repMax까지만(`defaultSetFor`) |
| 고립 문구 "지난 두 번 모두 N회"의 N이 이번 세션 것뿐이다 | Pre-existing | 고침: 두 세션 중 작은 쪽 |
| 역방향에 "한 단계 올려 보조 12.5kg" | Nit | 고침: 역방향은 "줄여" |
| 10% 출구에 증가 폭 상한이 없다(사다리 [5, 20]의 5kg → 20kg, 2.5kg 덤벨 → 5kg) | Nit | 지휘자 결정으로 고침(후속 커밋): 다음 무게가 e1RM으로 본 repMin회 무게 이하일 때만. 결함 복원 3건(검사 없음 / 가장 강한 세트 기준 / 경계 엄격) 모두 실패 확인 |
| "3x10" 고정 반복은 가벼운 무게에서 12회를 해야 오른다(10%를 넘으면 repMax + 2) | Nit | 남김 — 규칙 그대로. README에 고정 반복도 일반 규칙이라고 적었다 |

### 실행 결과

- `npm run check`(번들 포함): 흔적·경계·린트·knip·타입·테스트·번들 전부 통과. `npx vitest run` 103파일 / 1683개(후속 커밋 뒤. 그 전 1676, ⓪b 뒤 104 / 1674 — `phaseReadiness`·`phaseGate` 테스트 파일이 빠지고 `v29cProgression.test.ts`가 들었다).
- 변이 테스트: 위 '결함 복원 표' 아래 문단(dry-run 실패).

### 실기기 확인 목록

1. 설정: '운동 단계' 구역·전환 버튼이 없고, 운동 구역에 '루틴 관리' 아래 '증량·감량 제안' 스위치(기본 켬).
2. 홈: 운동 주기 카드·'디로드 권장'·Phase 배너가 없다. 기록이 쌓인 종목을 상단까지 하면 다음 날 '증량 제안' 배너("인클라인 프레스 40 → 42.5kg"), 두 번 연속 하단 미달이면 '증량·감량 제안'.
3. 운동 화면 종목 카드: 지난 판정 한 줄이 위 문구 원문대로(증량·감량은 강조색, 보류는 보조색). 첫 1~2회 종목은 "무게를 찾는 중이에요 · 이 종목 n회째".
4. 운동 종료 요약 '다음 운동 참고': 카드 문구와 같다. 세트 사이를 1분씩 쉬고 미달하면 휴식 안내가 붙는다.
5. 설정 스위치를 끄고 새 운동 시작: 지난 기록 무게·횟수 그대로 채워지고 카드·요약·홈에 제안 문구가 없다. 다시 켜면 돌아온다. 두 기기에서 같은 계정이면 스위치 값이 동기화된다.
6. 분석: B그룹 종목 추이가 단계와 상관없이 보인다. 운동 화면에 단계 표시가 없다.
7. **옛 기록이 있는 기기에서 업데이트 후:** 옛 Phase 설정·적응 기간이 있어도 앱이 열리고, 지난 세션 상세·메달·PR 표시가 그대로다.

## PR ⓪d 운동학 보정

사람 결정(2026-12-11): "운동학적으로 검증된 것만" 바꾼다. 출처는 **원문(초록·본문)을 웹에서 직접 열어 확인한 것만** 적었다. PubMed 화면이 자동 접속을 막아 같은 PMID를 NCBI E-utilities(efetch)로, PMC 본문은 Europe PMC full text로 읽었다.
확인 못 했거나 전문가 의견뿐인 것은 아래 '보류'에 이유와 함께 둔다. 코드 주석에는 출처 한 줄만 달았다.
README 핵심 설계 결정과 부딪친 문장은 "(v2.9 ⓪d, 사람 결정 2026-12-11)"로 고쳤다. 저장 데이터·`APP_ID`·`SCHEMA_VERSION`은 그대로다.
**실기기 빌드·설치·조작은 하지 않았다** — 확인 목록만 아래에 있다. 항목 2는 지시대로 건너뛰었다.

### 근거 표

| 변경 | 출처 링크 | 근거 수준 | 한 줄 요약 |
|---|---|---|---|
| ⓪d-1 보조 부위는 세트당 0.5 (주간 볼륨·회복·Day 제안 예산. 업적은 주 부위만) | [Pelland 외, Sports Med 2026;56(2):481-505](https://pubmed.ncbi.nlm.nih.gov/41343037/) (doi 10.1007/s40279-025-02344-w) | 메타분석·메타회귀 | 간접 세트를 1(total)·0.5(fractional)·0(direct)으로 셌을 때 "fractional의 상대 근거가 가장 강했다" |
| ⓪d-3 e1RM: 1회 세트는 무게 그대로 | 1RM의 정의(1회 최대 무게) — 추정식 문헌은 아래 Reynolds 2006 | 정의 | Epley를 1회에 쓰면 실제로 든 무게보다 3.3% 크게 나온다 → 들었던 무게가 곧 1RM |
| ⓪d-3 12회 넘는 세트는 신기록(`pr.ts`)·차트 최고 세트(`analysis.ts`)에서 뺀다 | [Reynolds·Gordon·Robergs, JSCR 2006;20(3):584-92](https://pubmed.ncbi.nlm.nih.gov/16937972/) (doi 10.1519/R-15304.1) | 실험 연구(반복 횟수별 추정 정확도 비교) | 5RM이 가장 정확하고 "선형 추정식에는 10회 넘는 반복을 쓰지 말라". **12는 prefill·WK5와 맞춘 사람 결정**이고 원문 숫자는 10이다 |
| ⓪d-4 '감량' 목표 근력 처방 = 근비대(8~12회·2분) | [Helms 외, J Sports Med Phys Fitness 2015;55(3):164-78](https://pubmed.ncbi.nlm.nih.gov/24998610/) · [ACSM Position Stand, MSSE 2009;41(3):687-708](https://pubmed.ncbi.nlm.nih.gov/19204579/) | 서술 리뷰 · 학회 지침 | 감량기(대회 준비)에도 근육을 지키려면 근비대와 같은 저항 운동(대부분 6~12회, 70~80% 1RM, 휴식 1~3분)을 유지하고 유산소는 필요한 만큼만 |
| ⓪d-4 문구 "걷기 포함 주 150분" | [WHO 2020 지침 — Bull 외, BJSM 2020;54(24):1451-62](https://pubmed.ncbi.nlm.nih.gov/33239350/) (doi 10.1136/bjsports-2020-102955) · [WHO 신체활동 fact sheet](https://www.who.int/news-room/fact-sheets/detail/physical-activity) | 국제 지침(체계적 고찰 기반) | 성인 중강도 주 150~300분, 흔한 방법으로 걷기를 든다 |
| ⓪d-5 회복은 세 단계 + '추정', 퍼센트·시간을 내보내지 않는다 | 없음 — 24시간 + 세트당 4시간 모델의 검증 문헌을 찾지 못했다 | 근거 없음 → 표시를 낮춤 | 숫자(%·남은 시간)가 정밀한 측정처럼 보이지 않게 단계만, "세트 수와 지난 시간으로 어림" 표기 |
| ⓪d-5 '빈도 미달' 경고를 지우고 "이번 주 N회" 사실만 | [Schoenfeld·Grgic·Krieger, J Sports Sci 2019;37(11):1286-95](https://pubmed.ncbi.nlm.nih.gov/30558493/) (doi 10.1080/02640414.2018.1555906) · Pelland 2026(위) | 메타분석 둘 | 볼륨이 같으면 빈도는 근비대에 "유의하거나 의미 있는 영향이 없다" / 빈도 효과는 "무시할 만한 크기와 양립" |
| ⓪d-6 런지·딥스를 복합으로 | `src/data/exercise-library.sources.md`의 Free Exercise DB 고정판 `mechanic` | 운동 분류 데이터(다관절 정의) | 두 종목 모두 `compound` |
| ⓪d-6 전신 B에 RDL (experienced 고립 3세트안 대신) | [Schoenfeld·Ogborn·Krieger, J Sports Sci 2017;35(11):1073-82](https://pubmed.ncbi.nlm.nih.gov/27433992/) (doi 10.1080/02640414.2016.1210197) | 메타분석 | 세트 수와 근비대는 용량-반응(세트당 ES 0.023). experienced 고립은 이미 3세트라 그 안은 바꿀 것이 없고, 햄스트링 주간 세트가 A의 레그 컬뿐이라 RDL을 넣었다 |
| ⓪d-6 새 줄 기본 휴식: 바벨 복합 120초 | ACSM 2009(위) · [Schoenfeld 외, JSCR 2016;30(7):1805-12](https://pubmed.ncbi.nlm.nih.gov/26605807/) · [Singer 외, Front Sports Act Living 2024;6:1429789](https://pubmed.ncbi.nlm.nih.gov/39205815/) | 학회 지침 · 무작위 실험 · 메타분석 | 무거운 복합은 1분보다 긴 휴식(근비대 1~2분, 고강도 3~5분). 3분이 1분보다 근력·근비대 모두 낫고, 60초 넘는 휴식에 작은 근비대 이득 |
| ⓪d-7 픽스처 펙덱 상부가슴 → 가슴 | [Pinto 외, JSCR 2025;39(5):523-30](https://pubmed.ncbi.nlm.nih.gov/40266636/) (doi 10.1519/JSC.0000000000005045) | 무작위 실험(12주) | 쇄골부 17~18%·흉늑부 21%로 비슷 — "펙덱 뒤 부위별 근비대를 지지하지 않는다" |
| ⓪d-8 복합·고립 분류는 카탈로그 `mechanic`, 없으면 고립 | Free Exercise DB(위) | 분류 데이터 | 코드에 적힌 복합 id 목록(`COMPOUND_IDS`)을 지우고 한 함수 `isCompound`로 |

### 범위 표 (항목마다 커밋 하나)

| 커밋 | 항목 | 내용 | 줄(+/−) |
|---|---|---|---|
| `24b9c6e` | ⓪d-1 | `types.muscleShares`(주 1·보조 0.5), `weeklyVolume`·`muscleRecovery`·`resolveMuscleTargets`(auto 목표)·`suggestNextDay` 예산이 같은 셈. 저장된 `muscleSets`(정수 합)는 그대로 두고 예산은 운동 목록에서 바로 센다 | +139 / −15 |
| `ce96e03` | ⓪d-3 | `e1rm` 1회 = 무게, `E1RM_MAX_REPS = 12`(prefill의 옛 `WEEK_SHIFT_MAX_REPS`와 하나로), `pr.ts` 규칙 날(`E1RM_PR_RULE_SINCE = '2026-12-12'`)부터 12회 초과 세트 제외, `analysis.strengthTrend` 최고 세트, `substitute.weightForReps` | +96 / −20 |
| `1665cb9` | ⓪d-4 | `plans.ts` fatloss = hypertrophy 처방, 설명 문구 | +23 / −3 |
| `6bb5a67` | ⓪d-5 | `recovery.ts` 세 단계(`RecoveryStage`)만 내보냄, 지도 문구 '(추정)', `dashboard` `underFrequency` 삭제, 볼륨 목록 "이번 주 N회" | +105 / −131 |
| `29c013d` | ⓪d-8 | `isCompound(exercise)` = `catalog.mechanic === 'compound'`, 진행 판정·프리필·세션 시작이 이 값을 받는다(`COMPOUND_IDS`·`isCompoundExercise` 삭제) | +62 / −31 |
| `0d89f37` | ⓪d-6 | `gym.lunge`·`bw.dip` 복합, 전신 B 슬롯에 RDL, `defaultLineFor` 바벨 복합 120초 | +54 / −13 |
| `9be6eff` | ⓪d-7 | `fixtures/routine-physique.json` 펙덱 둘 → 가슴, d1·fallback-push의 `muscleSets`·목표(상부가슴 10→7, 가슴 3→6). 골든 입력은 옛 모양(`ROUTINE_BEFORE_V29D`)으로 고정 | +95 / −47 |
| `1b80e8f` | — | 변이 테스트에서 살아남은 바뀐 줄을 잡는 테스트(recovery·pr·routineEdit) | |
| 이 커밋 | — | 이 기록, `pr.ts` 시작일 `shortcut:` 주석(`/code-review high` 처리) | |

### 테스트 ↔ 항목

- ⓪d-1·3·4·6·7·8: `src/core/v29dKinesiology.test.ts`(describe가 항목 번호). 속성 테스트 하나 — 주간 볼륨 합 = Σ 세트 × (1 + 0.5 × 보조 수).
- ⓪d-5: `recovery.test.ts`(단계 경계·문구·정렬·셈하지 않는 줄), `properties.test.ts`(`recoveryStage` 단조), `dashboard.test.ts`(빈도는 사실만), `scripts/app-scans.test.mjs`(화면 문구).
- 수정표 밖에서 기대값이 바뀐 테스트(셈이 바뀐 결과를 옮긴 것): `history.test`·`suggestNextDay.test`(d1 주 부위가 ['가슴','측면어깨'], fallback 부위 {상부가슴 3, 가슴 2, 측면어깨 3})·`v18.test`·`warmup.test`(상부가슴 4)·`v111.test`(프리필에 `compound: true`)·`v29cProgression.test`(카탈로그 `isCompound`).
- 골든: `v26.golden.json`·`v116` NN0는 고치지 않았다. 바뀐 칸만 `src/core/v29d-v26.golden.json`(플랜 루틴 키·홈 플랜)에 새로 고정했고, 개인 루틴 칸은 `ROUTINE_BEFORE_V29D`(⓪d 전 픽스처)를 입력으로 써 옛 골든과 그대로 비교한다. `v116`은 `underFrequency`를 뺀 모양(`NN_BARS_NOW`)으로 비교한다.

### 결함 복원 (백업 → 결함 → 해당 테스트만 → 되돌리고 `cmp`)

| 결함 | 실패한 테스트 |
|---|---|
| `suggestNextDay`가 `resolveMuscleTargets` 없이 저장된 목표를 그대로 씀 | ⓪d-1 '볼륨 예산' |
| `prE1rm`이 12회 초과를 빼지 않음 | ⓪d-3 신기록 2개 |
| `sessionFactory`가 `compound`를 넘기지 않음 | ⓪d-8 'isCompound가 참이면' |
| `plans.ts` fatloss 복합 휴식 120 → 60(옛 감량 처방 모양) | ⓪d-4 '근력 줄이 근비대 플랜과 같다' |
| fatloss 설명에서 "걷기를 포함해 주 150분" 빼기 | ⓪d-4 '설명은 … 주 150분' |
| `recovery.ts` 회복됨 경계 90 → 80 | `recovery.test` 경계 테스트 |
| `MuscleMap.tsx` 상세 문구에서 '(추정)' 빼기 | `scripts/app-scans.test.mjs` 1개 |
| `plans.ts` 헬스장 런지 compound → isolation | ⓪d-6 '런지·딥스는 복합' |
| `routineEdit.ts` 바벨 복합 휴식 120 → 90 | ⓪d-6 '새 줄 기본 휴식' |
| 픽스처 펙덱 하나를 가슴 → 상부가슴 | ⓪d-7 테스트 2개 |
| 변이 생존 보강: `recovery.ts` 정렬 `\|\|`→`&&`, `n > 0` → 참, `if (planned)` → 참, 단계 문구 빈 값 / `pr.ts` `>` → `>=`(12회 경계), `Math.max` → `Math.min` / `routineEdit.ts` `catalog?.` → `catalog.` | 새 테스트(`recovery.test` 1개, `v29dKinesiology` 1개 + 1줄)가 각각 실패 |

### 변이 테스트

`npm run mutation`은 이 환경에서 여전히 dry-run에서 죽는다(제약 1 — Stryker 샌드박스에서 drizzle `.sql` 파싱). **커밋하지 않은 임시 설정**(vitest include를 `src/core`·`src/home` 테스트로 좁히고 json 보고서만)으로 바뀐 `src/core` 파일을 **하나씩** 돌렸다. `derive.ts`는 소스 문자열을 읽는 `v112.test`(JJ1 소스 스캔)가 계측된 코드에서 깨져 그 파일만 빼고 돌렸다(그래서 '테스트 없음' 21). 임시 파일은 지웠다. `src/home/homeModel.ts`(필드 삭제·필터 한 줄)는 돌리지 않았다.

| 파일 | 점수 | 잡음 | 살아남음 | 테스트 없음 | 바뀐 줄에서 살아남음 |
|---|---|---|---|---|---|
| types.ts | 100% | 31 | 0 | 0 | 0 |
| derive.ts | 78% | 123 | 14 | 21 | 0 |
| recovery.ts | 99% | 71 | 1 | 0 | 0 |
| pr.ts | 88% | 120 | 16 | 0 | 1 |
| analysis.ts | 88% | 115 | 14 | 1 | 1 |
| substitute.ts | 91% | 107 | 7 | 4 | 0 |
| prefill.ts | 83% | 282 | 51 | 6 | 3 |
| sessionFactory.ts | 96% | 78 | 3 | 0 | 0 |
| progression.ts | 92% | 611 | 47 | 5 | 0 |
| routineEdit.ts | 81% | 412 | 69 | 26 | 2 |
| suggestNextDay.ts | 85% | 213 | 38 | 1 | 0 |
| dashboard.ts | 86% | 73 | 12 | 0 | 0 |
| plans.ts | 56% | 484 | 378 | 8 | 8 |

recovery·pr·routineEdit는 생존 보강 테스트를 넣은 뒤 다시 돌린 값이다(처음 recovery 88% / 9 생존, pr 87% / 18). 바뀐 줄에 남은 생존 변이는 모두 같은 값 또는 옛 줄이다.
- `pr.ts:121` `topE1rm > prev.e1rm + EPS` → `>=`: 정확히 `+ EPS`인 값만 다르다(같은 값 변이).
- `analysis.ts:45` 최고 세트 비교 `>` → `>=`: e1RM이 똑같은 두 세트 중 어느 것을 고르나만 다르다.
- `routineEdit.ts:344` `exercise?.catalog?.equipment`의 `?.` 둘: 앞의 `isCompound(exercise)`가 참이면 `catalog`가 있다(같은 값 변이).
- `prefill.ts:300` 세 개: 옛 `WEEK_SHIFT_MAX_REPS`를 `E1RM_MAX_REPS`로 이름만 바꾼 줄(판정은 ⓪c 그대로, 경계 테스트가 없던 옛 줄).
- `plans.ts:71·111·129` 여덟 개: 종류(`compound`)만 바꾼 줄에 함께 있는 옛 `swap`·`note`·부제 문자열(옛 줄).

### 과거 표시가 바뀌는 곳 (RELIABILITY R18)

- **이미 딴 메달·업적·PR은 그대로다.** PR 규칙은 세션 날짜가 `2026-12-12` 이상일 때만 새 셈(12회 초과 제외·1회 = 무게)을 쓰고, 그 전 세션은 옛 Epley 그대로 판정한다(테스트 '과거 불변(R18)' 둘: 같은 20회 세트가 규칙 날 전이면 신기록으로 남고, 새 기록 업적 수도 ⓪d 전과 같다). 업적은 주 부위만 세는 그대로다.
- 위험: 규칙 날은 커밋에 박힌 날짜라, **앱을 실제로 설치한 날보다 앞선 12-12 이후 세션은 다시 판정된다**(그 사이 20회 세트로 딴 신기록이 사라질 수 있다). 머지·배포가 늦어지면 날짜를 옮겨야 한다.
- 분석 차트의 '최고 세트' 점은 지난 세션도 새 셈으로 다시 고른다(표시만. 그날 세트가 전부 12회를 넘으면 그중에서 골라 점은 남는다).
- 홈 부위별 볼륨 숫자는 보조 부위가 0.5로 줄어 지난주 값도 작아진다. 회복 지도는 %·시간 대신 단계와 '(추정)', 볼륨 목록은 '빈도 미달' 대신 "이번 주 N회".
- 복합·고립 분류가 카탈로그 `mechanic`을 따라, 플랜 칸에 없던 카탈로그 복합 종목(스미스 인클라인 등)과 딥스는 지난 세션을 다시 열면 '한 번 상단이면 증량'으로 판정 문구가 바뀔 수 있다(PR·메달과 무관).
- 개인 루틴 픽스처는 테스트 데이터라 사용자 기록과 무관하다. 사용자가 저장한 루틴의 부위 지정은 바꾸지 않았다.

### 보류

| 항목 | 이유 |
|---|---|
| 머신 숄더프레스 측면어깨 → 전면어깨 | [Campos 외, J Hum Kinet 2020;75](https://pmc.ncbi.nlm.nih.gov/articles/PMC7706677/)는 프레스에서 전면 삼각근 활성(33.3% MVIC)이 가장 높지만 측면(27.9%)도 레터럴 레이즈(30.3%)와 차이가 없었고, **프리웨이트·EMG**라 머신·근비대 근거가 아니다. [Coratella 외, Front Physiol 2022](https://pubmed.ncbi.nlm.nih.gov/35936912/)(머신 vs 바벨)도 옮길 근거가 못 된다. 픽스처에 전면어깨 목표도 없다 |
| LeSuer 1997(반복 수별 1RM 식 비교) | PubMed에 없고 PDF를 열지 못해 출처로 쓰지 않았다 |
| `suggestNextDay`의 첫 노출 보너스 ×1.5 주석 "주 2회 > 주 1회(빈도 메타분석)" | Schoenfeld 2019·Pelland 2026과 어긋나지만 Day 제안 동작이라 이번 범위(문구·색) 밖. 남김 |
| `history.ts` `bestE1rm`(종목 기록 화면 최고 e1RM) | 지시 범위가 `pr.ts`·차트라 손대지 않았다. 12회 초과 세트가 여기서는 최고로 남을 수 있다 |
| `suggestNextDay` 주 부위 판정(회복 감점 ×0.3)·`dashboard.expectedExposures` | 저장된 `muscleSets`(보조 1세트)를 그대로 읽는다. ⓪d-1 범위(볼륨·회복·예산) 밖이라 남김 |
| `progression.ts`의 `/ (1 + repMin / 30)` | ⓪c 영역(진행 로직)이라 그대로 |
| 12회 기준 | Reynolds 원문은 10회. 12는 사람 결정(prefill·WK5 통일) |

### `/code-review high` 지적과 처리

| 지적 | 등급 | 처리 |
|---|---|---|
| PR 새 셈 시작일 `2026-12-12`이 코드에 박혀 있어, 그날부터 새 빌드 설치 전까지 한 세션의 신기록·업적이 업데이트 뒤 바뀔 수 있다 | Important | **사람 결정 필요로 올림.** 저장 데이터를 바꾸지 말라는 조건이라 세션에 규칙 판을 적는 방법은 쓰지 않았다. `pr.ts`에 `shortcut:` 주석(배포가 늦어지면 배포 날로 옮긴다)을 달았다 — 테스트는 상수를 읽어 날짜만 옮기면 된다 |
| 분석 차트 최고 세트(12회 초과 제외)·1회 e1RM이 날짜 구분 없이 지난 세션 점도 바꾼다 | Important | 남김 — 지시(⓪d-3 "차트 최고 세트", "1회는 무게 그대로")대로이고 표시만 바뀐다. 위 '과거 표시가 바뀌는 곳'에 적었다. **PR 본문에서 사람 확인** |
| 복합·고립 분류를 카탈로그 `mechanic`으로 바꿔 지난 세션의 증량 판정 문구·홈 배너가 바뀔 수 있다(딥스, 플랜 칸이 아니던 카탈로그 복합 종목) | Important | 남김 — 지시(⓪d-8)대로. 판정은 기록을 고치지 않아 PR·메달은 그대로. '과거 표시가 바뀌는 곳'에 추가했다. 데드버그(`mechanic: compound`)는 코어 줄이라 판정 대상이 아니다(픽스처 d3 core 확인) |
| `suggestNextDay`의 주 부위(×0.3 회복 감점)·`expectedExposures`는 아직 저장된 `muscleSets`(보조 1세트)로 센다 | Nit | 남김 — ⓪d-1 범위는 볼륨·회복·예산. 보류에 추가 |
| 보조 0.5로 화면에 '1.5', '4.5/7.5세트' 같은 소수 세트가 나온다 | Nit | 남김 — 셈의 직접 결과. 표시 방식(반올림·표기)은 v2.9 디자인 단계에서 정한다. 실기기 확인 목록 2에 넣었다 |
| `progression.ts`의 `/ (1 + repMin / 30)`이 새 `e1rm`(1회 = 무게)의 역이 아니다 | Nit | 남김 — ⓪c 영역(진행 로직은 이 PR 밖). 보류에 이미 있다 |

### 실행 결과

- `npm run check`(번들 포함): 흔적·경계·린트·knip·타입·테스트·번들 전부 통과. `npx vitest run` 106파일 / 1763개(⓪c 뒤 103 / 1683 — 사이에 운동 목록 보강 커밋과 `v29dKinesiology.test.ts`가 들었다).
- 변이 테스트: 위 표(임시 설정, 파일별).
- 결함 복원: 위 표 — 모두 해당 테스트가 실패했고 되돌린 뒤 `cmp` 같음.

### 실기기 확인 목록

1. 홈 회복 지도: 칩이 '방금 / 회복 중 / 회복됨(추정)', 부위를 누르면 "가슴 · 회복 중(추정) · 세트 수와 지난 시간으로 어림했어요", 아래 각주 "세트 수와 지난 시간으로 어림한 추정이에요. 실제 회복은 사람마다 달라요." %·남은 시간 숫자가 없다.
2. 홈 볼륨 목록: '빈도 미달' 문구·경고색이 없고 "이번 주 N회". 보조 부위(예: 플랫 프레스 뒤 삼두)가 세트의 반으로 찬다 — '1.5/…세트'처럼 소수가 보이는지와 줄 넘침을 본다.
3. 플랜 만들기 → 목표 '감량': 근력 줄이 근비대와 같은 8~12회·2분, 설명 "감량은 식단으로 하고, 운동은 근육을 지키도록 … 걷기를 포함해 주 150분이 기준이에요."
4. 플랜 전신 B에 루마니안 데드리프트가 있다. 헬스장 런지·맨몸 딥스 줄이 복합 처방(세트·휴식)이다.
5. 루틴 편집에서 바벨 복합 종목(예: 바벨 스쿼트)을 새로 넣으면 휴식 120초, 덤벨 런지(덤벨 복합)·바벨 슈러그(바벨 고립)는 90초.
6. 12-12 이후 세션에서 13회 이상 세트는 e1RM 신기록 축하가 뜨지 않고, 1회 세트는 무게 그대로가 신기록 기준이다. 12-11 이전 세션의 PR·메달 표시는 그대로.
7. 분석 차트: 12회 이하 세트가 있는 날은 그중 최고 세트가 점이 된다.
8. 고립 종목은 두 번 연속 상단이어야, 복합 종목(카탈로그 mechanic)은 한 번이면 증량 제안이 뜬다.

## PR ① DS0 토큰 체계·Astryx 정리·UI-STANDARD

PLAN v2.9 10절 DS0, 3.1~3.7, 12절. 기준: `main`(#131·#132 머지 뒤). **실기기 빌드·설치·조작은 하지 않았다** — 확인 목록만 아래에 있다.

| 커밋 | 내용 | 바뀐 파일 |
|---|---|---|
| `c8836f4` | `src/ui/tokens.ts`(새), `theme.ts`·`motion.ts`, Astryx 삭제(`palette.generated.ts`·`palette.ios.ts`·`scripts/theme-tokens.mjs`·`.test.mjs`·의존성 2), `app-scans` 예외 → `tokens.ts`, `boundary.test` Astryx 줄 삭제, `palette.test.ts` 새로, `t.colors.accent` → `.accent.fill` 25곳(15파일) | 28 |
| `c8f4f2f` | `docs/UI-STANDARD.md` 12절대로 새로, README 테마 줄(DS0 "README 반영" 문장 그대로) | 2 |
| `82cc2e4` | 이 기록 | 1 |
| (리뷰 반영 커밋) | `/code-review high` 반영 — 아래 "리뷰 반영" | 3 |

**PLAN 표와 다르게 한 것(지휘자 결정 A, 2026-12-11).** 10절 표는 옛 `accent`(문자열)를 이름 그대로 두고 `accent.fill`의 별칭으로 하라고 했지만 같은 `colors.accent`에 문자열과 `{ fill, text, soft }`를 함께 둘 수 없다. `colors.accent`를 역할 객체로 만들고 `t.colors.accent` 25곳을 `t.colors.accent.fill`로 기계적으로 옮겼다(값 같음, 화면 diff는 이름뿐). `textAccent`·`accentMuted`는 별칭으로 남겼다.
**PLAN에 이름이 없어 정한 키.** `size`(`button.large/medium/small`·`iconButton`·`setField.height/radius`·`stepGlyph.field/small`·`badge`·`textField`·`listRow`·`weekDay`), `motion`(`press.duration/scale`·`quick.duration`·`settle.duration/friction/tension`·`celebrate.maxDuration`), `font.rounded`. 값은 3.4·3.5·3.3 그대로. `usePressScale`은 `motion.press`를 읽는다(값 같음). `shadow.float`·`weight` 800은 3.2·3.3에 있지만 DS0 표에 없어 넣지 않았다(DS1에서 쓰는 부품과 같이).
**그대로 둔 값.** `info`·`borderAccent`·`accessoryTint`(②에서 지움)는 v2.8 값 그대로 — `accessoryTint`는 옛 강조 `#1E66E0` 기반이다. `heat`·`recovery`·`muscleBase`·`medal`·`ribbon` 그대로. `radius` 옛 키(`element` 14·`container` 20)·`type.title3` 20 그대로.

### 검증 대응

| PLAN DS0 검증 | 테스트 |
|---|---|
| 3.1 대비 표 모든 줄, 라이트·다크, 역할을 반복문으로 | `palette.test.ts` "palette: %s 대비 (v2.9 3.1)" — 역할은 `roles()`가 `{fill,text,soft}`를 찾아 돈다. "역할 찾기가 3.1의 역할을 모두 찾는다"가 헛도는 반복문을 막는다 |
| 지금 검사가 모두 남았다(옛 이름 목록과 대조) | 아래 표 |
| 속성: 두 테마 키 모양이 같다(재귀) | "tokens: 두 테마의 모양 › 라이트에 있는 키 경로는 다크에도 있고 그 반대도 같다" (+ 타입 `dark: typeof light`) |
| 옛 이름 = 새 값의 별칭 | "옛 이름은 새 값의 별칭이다" |
| `chart.past` 미리 계산 | "chart.past = accent.fill을 bgCard 위에 42% 섞은 값" |
| app-scans가 `tokens.ts`만 예외 | `scripts/app-scans.test.mjs:48` + 결함 복원 1 |
| knip이 지운 의존성·파일 확인 | `npm run check` 안 쓰는 파일·의존성 통과 |

| 옛 검사(v2.1 VV6·v2.8) | 옮긴 곳 |
|---|---|
| 다크 면 ①②③④(Astryx 값, ②③ 하한 1.5) | "다크 면 구분 (VV6 → v2.9 화면 값)" ①~④ — 화면 값을 재고 ②③ 하한 1.25(3.1), ⑤ `bgSurface` vs `bgCard` ≥ 1.15 추가 |
| 글자 대비 textPrimary ≥ 7, textSecondary ≥ 4.5, onAccent, textAccent vs bgCard, 상태 onMuted on muted, textPrimary on fillNeutral | "대비 (v2.9 3.1)"의 ≥ 7 줄, 모든 글자 역할 × 면 다섯, onAccent, 상태 줄 |
| iOS 가독성: 면 다섯에서 본문·보조·강조 글 | 같은 이름 그대로("%s에서 본문·보조·강조 글 ≥ 4.5") |
| 강조 버튼 글자, 비활성 글자·입력칸 테두리 | onAccent 줄, textDisabled(+bgCard), borderEmphasized(+fillNeutral) |
| 상태색 4종(info·success·warning·error) 배경·옅은 면 | 같은 이름 그대로 |
| 회복 지도 색(GR2)·메달 색(GR6) | 그대로 |
| `theme-tokens.test.mjs` 4개(생성물 = 생성 결과 등) | 생성물이 없어져 함께 지웠다 |

### 결함 복원

| 되살린 결함 | 실패한 테스트 | 복구 |
|---|---|---|
| `src/home/WeekDots.tsx`에 `color: '#2763EE'` (11절 관례) | app-scans "src/app·src/home에 # hex 색 …" | `cmp` 같음 |
| 다크 `chart` 키 삭제 | "두 테마의 모양 › 키 경로…" (+ chart.past) | `cmp` 같음 |
| 라이트 `part.arms.text` = fill 값 | "모든 글자 역할 … vs 면 다섯" 5개, "text vs 자기 soft" | `cmp` 같음 |
| 다크 `bgSurface` = `bgCard` | "⑤ 다크 bgSurface vs bgCard ≥ 1.15" | `cmp` 같음 |
| 라이트 `chart.past` 한 자리 틀림 | "chart.past = … 42% 섞은 값" | `cmp` 같음, `git status` 깨끗 |

변이 테스트: `src/core`를 바꾸지 않아 대상 없음. 판정 골든(`src/core/*.golden.json`)은 고치지 않았고 그대로 통과한다.

### 실행 결과

`npm run check` 통과(흔적·경계·린트·knip·타입·테스트·번들). `Test Files 105 passed (105)`, `Tests 1774 passed (1774)`(`theme-tokens.test.mjs` 한 파일을 지웠다). `npm run typecheck` 통과. `git rev-list --count origin/main..HEAD` = 3(main 합침 1 + 작업 2, 이 기록 전).

### 화면에 보이는 변화(값만, 모양은 그대로)

강조 `#1E66E0` → `#2763EE`(주 버튼·선택·스위치·차트·세트 완료·기록 달력), 면·글자 값(3.1), 다크 `cardEdge` `1F` → `0F`, 상태색 `success`·`warning`·`error`의 글자·옅은 면(Astryx 값 → 3.1 값: `Badge`·`Banner`·`ProgressBar`·`Text` 톤).

### 실기기 확인 목록(지휘자)

1. R12: 오늘·운동·분석·식단·설정 첫 화면을 **라이트·다크**로 — 면(카드/바탕/칸)·경계·입력칸 테두리가 읽히는지, 다크 카드 테두리(`0F`)가 너무 흐리지 않은지.
2. 강조 `#2763EE`: 주 버튼 흰 글자, 기록 달력 선택 날, 세트 완료 칸.
3. 상태 칩·배너(복귀·증량 제안·경고)의 새 글자·옅은 면 색.
4. 루틴 순서 시트(다크): 끌어 올린 줄 밑으로 아래 줄이 비치지 않는지(리뷰 반영 1).
5. 잠금 화면·다이나믹 아일랜드 휴식 위젯(네이티브 — 다시 빌드해야 보인다): 파랑·카드·글자 색이 앱 휴식 막대와 같은지(리뷰 반영 2).
6. 라이트 운동 중 세트 줄: 끝내지 않은 세트의 완료 칸(`fillNeutral`)이 줄 면(`bgSurface`)과 같은 `#EBEEF4`라 원 아이콘만 보인다 — 3.1 값 그대로이고 세트 줄은 DS4(⑤b)에서 바뀐다. 실기기에서 누를 자리가 읽히는지 본다.
7. `fontFamily: 'ui-rounded'`: 아직 화면에서 쓰는 곳이 없다(DS1 `Text`가 쓴다). 확인하려면 숫자 하나에 임시로 걸어 찍고 되돌린다 — 안 되면 기본 글꼴 800으로 하고 여기 적는다.

### 리뷰 반영(`/code-review high`, Important 1 · Nit 3)

| 지적 | 처리 |
|---|---|
| Important: 다크 `accentMuted`(`#2763EE38`)가 반투명이 되어 루틴 순서 시트의 떠 있는 줄 밑으로 아래 줄이 비친다 | `RoutineOrderSheet.tsx` 떠 있는 줄 아래 `bgCard` 층을 깔았다. 다른 `accentMuted` 자리(배너·칩·섹션·휴식 막대 등)는 떠 있지 않아 카드·바탕 위에 얹힌다(대비 테스트는 카드 위 합성으로 잰다) |
| Nit: 휴식 위젯(Swift)이 지운 `palette.ios.ts`를 가리키고 옛 값을 쓴다 | 주석을 `tokens.ts`로, 값을 `accent.text`·`bgCard`·`textPrimary` 새 값으로 |
| Nit: 라이트 세트 완료 칸 = 줄 면 같은 색 | 3.1 값 그대로 두고 실기기 확인 6에 넣었다(DS4에서 세트 줄이 바뀐다) |
| Nit: `borderAccent`·`accessoryTint`가 옛 파랑 기반 | 3.1 "②에서 지운다 — 값 그대로"라 두었다. 외곽선 버튼·탭 바 위 운동 줄의 파랑이 조금 다르다 |

### 규칙 정비자에게 넘길 문장(3.7)

- `CLAUDE.md:70`·`agents/DESIGNER.md:27`·`agents/IMPLEMENTER.md:35`: "(웹·Astryx는 `WEB_FINAL`에만 있다)" → "(웹 화면은 `WEB_FINAL`에만 있다)" + "값은 `src/ui/tokens.ts`".
- `docs/RELIABILITY.md` R12 방아쇠: "`scripts/theme-tokens.mjs`, `src/ui/palette.generated.ts` — PR 2에서 생김" → "`src/ui/tokens.ts`(v2.9 DS0)". 지운 두 파일이 방아쇠라 그대로 두면 토큰 변경에서 R12가 걸리지 않는다.

## PR ② DS1 부품을 새 모양으로

기준 `main` `abb97a4`(① #133 머지 뒤). 설계서 PLAN v2.9 10절 DS1, 3.1 "지우는 것", 3.2~3.4, 11절 ②. 20절 H1~H4는 추천안(B·A·가·가)으로 확정. **실기기 빌드·설치·조작은 하지 않았다** — 확인 목록만 아래에 있다.

### 범위 표

| 커밋 | 한 일 | 파일 |
|---|---|---|
| `515258c` | 부품을 새 모양으로: `Button size`·outline 지움·hero 모양, `IconButton`(새, `iconOnly` 30곳 옮김), `Section` 톤·반경, `Panel` 18, `Text` 3.3 위계·`rounded`, `Badge` 28·부위·식단 키·점, `ProgressBar segments`, `NumberField onStep`(세트 숫자 칸), 토큰 `info`·`accessoryTint`·`borderAccent` 지움, 부품이 새 이름(`accent.*`·`danger`·`radius.*`), 3.4 `large` 자리 7곳 | `src/ui` 22, 화면 14, 테스트 4 |
| `b80152a` | 새 부품 `Flame`·`PartIcon`·`StatTile`·`Bubble`·`HelpSheet`(화면에서는 ③~⑫가 쓴다) | `src/ui` 6, `app-scans` |
| `64ffb7f` | 리뷰 반영(아래) — `SurfaceContext`, 보조 면, 세트 칸은 ⑤b까지 옛 증감 칸, 시트가 면 문맥을 끊음 | `src/ui` 10, `SetInputs`, 테스트 2 |
| (이 기록) | DEV-RECORD PR ② 절, `UI-STANDARD.md` 4절 버튼 줄(outline 지움·보조 면·hero 버튼) | 문서 2 |

`git diff --stat main...HEAD -- src scripts`: 46 files changed, 638 insertions(+), 179 deletions(-). `src/core`는 테스트 기대값 한 줄(`v27Seed.test.ts`)만 — 판정 함수·골든 파일은 건드리지 않았다.

### PLAN에 없어 정한 것 · 지휘자 결정

| 자리 | 정한 것 | 이유 |
|---|---|---|
| hero 안 보조 버튼(`onHero` 반투명 면) | **흰 1.5pt 테두리 + 흰색 6% 면**(`onAccentSoft #FFFFFF0F`) — 지휘자 결정 | **시안과 다르다**: 시안은 흰색 약 16%인데 그 위 흰 글자 대비가 3.86이라 3.1 "어떤 글자도 4.5"를 어긴다. 6%(4.61)가 최대치라 면이 옅어 모양은 테두리로 낸다. `palette.test.ts`에 두 줄(6% 면 위 `onAccent` ≥ 4.5, 흰 면 위 `accent.fill` ≥ 4.5) |
| `onHero` 변형 | prop이 아니라 **면 문맥**(`SurfaceContext`): `Section tone="hero"` 안의 `Button`·`IconButton`·`Text`·`Icon`이 스스로 흰 글자·흰 면이 된다 | 잘못 쓸 수 없고 hero 카드 하나에 버튼마다 적을 필요가 없다. 시트(`PageSheet`)는 문맥을 끊는다(리뷰 Nit) |
| `Section` 안쪽 여백 `space.card` | `Panel`이 맡는다(16 → 18) | `Section` 안에 `ListRow` 목록이 카드 끝까지 닿아야 한다 — `Section`에 여백을 주면 모든 `<Section><Panel>`이 두 겹이 된다 |
| `NumberField` 64 칸 | `onStep`을 줄 때만 세트 숫자 칸(64·`title1` 둥근·양 끝 기호). 다른 숫자 입력은 `TextField` 48 그대로 | 3.4가 "세트 숫자 칸"과 `TextField`를 나눈다. 루틴 목표·유산소 시간 같은 칸까지 64로 키우지 않는다 |
| `SetInputs`가 새 칸을 쓰는 시점 | **⑤b**(리뷰 Important 1) | 새 칸의 누름 44 × 2는 결정 20(완료 버튼을 칸 아래로)과 같이 와야 숫자 자리가 75pt다. 지금 줄(완료 원이 오른쪽)에서는 31pt라 "102.5"가 넘친다. 그래서 이 PR의 `SetInputs`는 옛 증감 칸(반경만 `tile` 16)이고 `NumberField onStep`은 ⑤b가 처음 쓴다 |
| 보조(`secondary`) 버튼 면 | 카드(`bgCard`) 위 `fillNeutral`, 화면 바탕·옅은 색 카드 위 `bgCard`(리뷰 Important 3) | outline을 secondary로 옮기자 `accent.soft` 카드·`bgBody` 위에서 `fillNeutral` 면이 1.0~1.1:1로 사라졌다. 지운 outline의 흰 면 자리다 |
| `Text` 굵기 | 3.3 표대로 제목 다섯은 고정(display·largeTitle 800, title1~3 700), 나머지는 `strong` 400/600. display·largeTitle은 둥근 글꼴 기본, 숫자는 `rounded`로 | 3.3 "글꼴" 칸. 한글은 시스템 글꼴로 떨어져 탭 제목 모양은 굵기만 바뀐다 |
| 새 토큰 키 | `weight.heavy` 800, `size.smallButtonInset` 14, `colors.onAccentSoft` | 3.3·3.4에 값은 있는데 이름이 없었다(PR ①이 "DS1에서 쓰는 부품과 같이"로 미룸) |
| `Badge` 상태 키 | 3.1 이름(`danger`·`streak` 등). `Text`·`Banner`의 `error` 톤 이름은 그대로(색은 `danger`) | 화면 호출부를 바꾸지 않으려고. 별칭 정리(⑨) 때 같이 바꿀 수 있다 |
| `Flame` 색 | `type="multicolor"`(9.3의 첫째 안) | 시스템 불꽃이 주황 + 노란 속불로 시안과 같다. 테마 색을 따르지 않는다 |
| `PartIcon` 자르기 | 그림을 칸의 1.3배로, 창 가운데 = 부위 층 알파 범위의 가운데(PNG를 읽어 잰 값: 가슴 0.23·등 0.30·어깨 0.21·팔 0.36·코어 0.38·하체 0.67). 유산소는 달리기 기호 | 몸 레이어에 유산소 층이 없다. `src/ui`가 `src/home/muscleMapAssets`를 import한다(근육 지도 층을 한 곳에서) |
| `large` 자리 | 오늘 "운동 시작"·"다시 시작"·가볍게 시트 "가벼운 운동 시작", 운동 중 휴식 시트 확인·"운동 저장" 시트, 식단 담은 음식 기록 시트, 완료 화면 "완료" | 3.4 "운동 시작, 완료 화면 확인, 시트의 저장". 그 밖의 primary는 52 → 48(`medium`) |
| `Badge`를 hero 위에 | 넣지 않았다(④) | 시안의 흰 칩 + 어두운 글자는 다크에서 테마와 무관한 어두운 글자 색이 필요하다 — hero 화면 PR에서 |

### 테스트 ↔ 항목

| PLAN DS1 항목 | 테스트 |
|---|---|
| `Section` 톤·hero 흰 글자 | `tones.test.ts` "DS1 Section 톤"(라이트·다크), `app-scans` "Section은 자기 톤을 면 문맥…", "시트는 새 면이다…" |
| `Button` size·outline 지움·`onHero` | `tones.test.ts` "DS1 Button 모양"(5 + 보조 면 1), "DS1 크기 고정표", `app-scans` "아이콘만 있는 버튼은 IconButton이다…", "Button small은 보이는 36에 누름 44…", GR3 "선택은 ✓ 글자 대신…"(높이는 size로만) |
| `IconButton` | `app-scans` "IconButton은 44 원…" |
| `Badge` | `tones.test.ts` "DS1 Badge 색"(부위·식단·상태·중립, `info` 지움), `app-scans` "Badge의 아이콘은 글자 크기·글자 색…" |
| `Text` | `tones.test.ts` "DS1 Text 위계(3.3)" |
| `Flame`·`PartIcon`·`StatTile`·`Bubble`·`HelpSheet` | `app-scans` 각 한 줄 |
| `ProgressBar segments` | `tones.test.ts` "DS1 ProgressBar 값" |
| `NumberField` 세트 칸 | `app-scans` "세트 숫자 칸(NumberField onStep)…" |
| hero 대비 | `palette.test.ts` "hero 보조 버튼…", "hero 흰 버튼…" |
| 부품이 옛 이름을 안 쓴다 | `app-scans` "부품은 옛 색·반경 이름…을 쓰지 않는다" |

### 결함 복원 (백업 → 결함 → 해당 테스트만 → 되돌리고 `cmp`)

| 되살린 결함 | 실패한 테스트 | 원상복구 |
|---|---|---|
| `toneRole`이 `{ part }`를 무시(가슴으로) | "부위·식단·상태 키를 받는다…"(라이트·다크) | `cmp` 일치 |
| `sectionFace` hero = `bgCard` | "neutral = bgCard, hero = accent.fill…" | 일치 |
| largeTitle 굵기 700 | "display·largeTitle은 800…" | 일치 |
| hero 보조 버튼 테두리 없음 | "hero 안(onHero): primary = 흰 면…" | 일치 |
| `size.button.large` 52 | "버튼 large 56 · medium 48 · small 36…" | 일치 |
| `clampRatio`가 NaN을 통과 | "0~1로 자르고 NaN·무한은 0" | 일치 |
| `onAccentSoft` 흰색 16%(시안 값) | "hero 보조 버튼: onAccent vs onAccentSoft ≥ 4.5"(라이트) | 일치 |
| `Charts.tsx`에 `<Button iconOnly` | "아이콘만 있는 버튼은 IconButton이다…" | 일치 |
| `Section`이 문맥에 늘 false | "Section … 면 문맥…"(리뷰 반영 전 이름으로 확인) | 일치 |
| 세트 칸 기호 크기 `type.body` | "세트 숫자 칸…" | 일치 |
| `Flame`이 동작 줄이기에서도 튐 | "Flame: …튀기는 동작 줄이기면 끈다…" | 일치 |
| `Bubble` 안에 닫기 버튼 | "Bubble: …버튼이 없다…" | 일치 |

12건 모두 잡혔고 `git status` 변화 없음. 리뷰 반영(`64ffb7f`)의 새 줄(보조 면·시트 문맥)은 같은 describe에 들어가 결함 복원을 다시 하지 않았다.

### 변이 테스트

대상 없음 — `src/core`는 `v27Seed.test.ts` 기대값 한 줄만 바뀌었다(코드 0줄).

### `/code-review high` 지적과 처리

| 지적 | 처리 |
|---|---|
| Important: `SetInputs`가 새 64 칸을 쓰면 지금 줄에서 숫자 자리 31pt — "102.5"가 넘친다 | 위 표 "SetInputs가 새 칸을 쓰는 시점". ⑤b까지 옛 증감 칸 |
| Important: 세트 칸 `height: 64` + `overflow: hidden`이 큰 글자에서 단위를 자른다 | `minHeight`로 |
| Important: outline → secondary 버튼이 `accent.soft` 카드(오늘 "운동 변경"·"가볍게 시작", 첫 실행 "루틴 직접 만들기") 위에서 면이 사라진다 | 위 표 "보조 버튼 면". `tones.test.ts` 한 줄 |
| Pre-existing: 입력 중에 −/+를 누르면 입력하던 글이 남는다 | 새 `NumberField onStep`에서 고쳤다(`setDraft(null)`). 옛 `SetInputs` 증감 칸에는 그대로 남는다(⑤b에서 새 칸으로 바뀌며 없어진다) |
| Nit: hero 문맥이 시트까지 번진다 | `PageSheet`가 문맥을 끊는다(`neutral`/`body`) |
| Nit: hero 안 꺼진 `IconButton`이 회색 기호 | hero 안에서는 `buttonLook` 보조 모양(꺼지면 테두리 없이 흰 기호) |
| Nit: `Badge` 위아래 여백 없음 | `paddingVertical: space[0.5]` |

### 실행 결과

`npm run check` 통과(흔적·경계·린트·knip·타입·테스트·번들). `Test Files 106 passed (106)`, `Tests 1815 passed (1815)`(① 대비 +1 파일 `tones.test.ts`, +41). `npm run typecheck` 통과. `git rev-list --count main..HEAD` = 4(이 기록 포함).

### 화면에 보이는 변화

| 부품 | 바뀐 것 | 보이는 화면 |
|---|---|---|
| `Button` | primary 52 → 48(`large` 자리는 56), 보조 44 → 48, 알약. 테두리 버튼이 없어졌다 — 옅은 색 카드·바탕 위 보조 버튼은 흰 면, 카드 위는 회색 면 | 모든 화면. 오늘 "운동 시작" 56·"운동 변경"·"가볍게 시작" 흰 면, 첫 실행 카드, 운동 중 "종목 목록"(흰 면), "운동 저장"·휴식 시트·완료 화면 "완료" 56 |
| `IconButton` | 44 원, `bgCard` 면, 기호 `textPrimary`(옛 plain은 파랑 기호, secondary는 회색 원) | 운동 중 헤더(휴식 직접 시작·공유)·이전/다음 종목(바탕 위 흰 원)·휴식 막대 −/+/건너뛰기·대체 운동, 시트 닫기, 루틴 목록 바꾸기·편집, 루틴 편집기 주차·운동일 추가·설정·순서, 체중 ±·삭제, 식단 분량 ±·담은 음식 빼기, 기록 식단 바로가기, 차트 이전·다음, 오늘 알림 닫기 — **카드 위에서는 원이 안 보이고 기호만** |
| `Section`·`Panel` | 반경 20 → 22, 안쪽 여백 16 → 18, 제목 20/600 → 19/700 | 모든 카드 |
| `Text` | 탭 제목 700 → 800(한글은 기본 글꼴), `largeTitle` 숫자 둥근 글꼴(체중 kg, 휴식 시간 시트, 식단 kcal), 제목 굵기 600 → 700 | 모든 탭 제목, 체중·식단·운동 중 휴식 시트 |
| `Badge` | 높이 28, 글자 12 → 13, 좌우 12 | 운동 중 목표·휴식·방식·새 기록 칩, 완료 화면 칩, 루틴 "사용 중", 이번 주·발자취 "n주 연속" |
| `ProgressBar` | 바탕 `fillNeutral` → `bgSurface`, 두께 3 → 4(얇은 것), 알약 끝, 경고 채움은 `warning.fill` | 운동 중 진행, 식단 목표, 메달 진행, 플랜 질문 |
| `TextField`·`ListRow` | 최소 높이 44 → 48 · 44 → 52 | 입력칸 전부, 목록 줄 전부 |
| `Banner` | 반경 22, 여백 18, `error` 색이 `danger` | 설정 계정, 텍스트로 루틴 가져오기, 오늘 알림 |
| `PageSheet` | 닫기가 `IconButton`, 작은 시트 위 모서리 22 | 모든 시트 |
| 세트 줄(`SetInputs`) | 반경 20 → 16(스와이프 삭제 모서리도 16) | 운동 중·기록 편집 |
| `WorkoutAccessory` | 면 `accessoryTint`(파랑 12%) → `accent.soft`(라이트는 불투명 `#E6EEFF`) | 다른 탭에서 운동 중일 때 탭 바 위 줄 |
| `Flame`·`PartIcon`·`StatTile`·`Bubble`·`HelpSheet` | 새로 만들었지만 화면에서 아직 안 쓴다 | ④⑤⑥⑧⑨에서 |

### 실기기 확인 목록(지휘자)

라이트·다크 · 글자 크기 최대 · 동작 줄이기 켬(10절). 버튼 높이는 UI 트리(`mobile_list_elements_on_screen`)로 잰다.

1. **버튼 높이(DS1 검증)**: 오늘 "운동 시작" 56 · "운동 변경"/"가볍게 시작" 48, 운동 중 이전/다음 종목 44, 완료 화면 "완료" 56, 설정 "지금 동기화" 48. 오늘 카드(`accent.soft`) 위 흰 보조 버튼 면이 라이트·다크에서 보이는지.
2. **hero 보조 버튼(흰 1.5pt 테두리 + 흰색 6%)**: 이 PR에는 hero 카드를 쓰는 화면이 없다 — ④에서 오늘 hero "다른 Day"·"가볍게 하기"로 본다(테두리가 버튼으로 읽히는지, 꺼진 "가볍게 하기"가 구분되는지).
3. **IconButton**: 운동 중 헤더·이전/다음 종목(바탕 위 흰 원), 루틴 목록 바꾸기·편집·체중 ±·식단 분량 ±(카드 위 기호만 — 누를 자리로 읽히는지), 시트 닫기. 누름 영역 44.
4. **둥근 글꼴**(① 확인 7과 같이): 탭 제목·체중 kg·휴식 시간 시트 숫자가 SF Pro Rounded로 그려지는지, 한글은 기본 글꼴로 떨어지는지. 안 되면 기본 글꼴 800으로 두고 기록.
5. **Badge 28**: 운동 중 목표·휴식 칩, 완료 화면 칩. 글자 최대에서 긴 칩이 두 줄일 때 위아래가 잘리지 않는지.
6. **ProgressBar**: 운동 중 진행 막대(4), 식단 목표 막대 — `bgSurface` 바탕이 카드에서 읽히는지(다크).
7. **카드·여백**: 오늘·운동·분석·식단·설정 첫 화면 — 반경 22·여백 18, 다크 카드 테두리.
8. **WorkoutAccessory**(다른 탭에서 운동 중): 라이트 불투명 `accent.soft` 면이 iOS 26 하단 유리 위에서 어색하지 않은지, 글자가 읽히는지.
9. **세트 줄**: 반경 16, 오른쪽으로 밀어 삭제할 때 휴지통 면 모서리가 줄과 맞는지.
10. **입력칸·목록**: `TextField` 48·`ListRow` 52 — 식단 음식 시트, 설정 목록이 너무 늘어지지 않는지.

### 규칙 정비자에게 넘길 문장

- `docs/RELIABILITY.md` R12 방아쇠에 **`src/ui/tones.ts`**(부품 색 규칙 — 버튼·카드·칩의 면·글자 색을 고른다)를 더한다: "바꾸면 다크와 hero 카드 위에서 면·글자를 실기기로 본다". (①이 넘긴 "`scripts/theme-tokens.mjs`, `src/ui/palette.generated.ts` → `src/ui/tokens.ts`"도 아직 반영 전이다.)
- `docs/RELIABILITY.md` 새 줄 후보(R12 확인 칸): "부품의 면 문맥(`SurfaceContext`)은 `Section`·`PageSheet`가 준다. 새 `Modal` 뿌리나 새 면(카드 모양 `View`)을 만들면 `SurfaceContext`를 다시 준다 — 안 주면 hero 안에서 연 화면의 글자가 흰색이 된다."
- `agents/DESIGNER.md:27`: "자리마다 어느 `src/ui` 부품을 쓰는지를 적는다" 뒤에 "버튼은 `size`까지 적는다(`large`는 화면당 하나 — UI-STANDARD 4절). 아이콘만 있는 버튼은 `IconButton`이다."
- (①에서 넘긴 것, 아직 반영 전) `CLAUDE.md:70`·`agents/DESIGNER.md:27`·`agents/IMPLEMENTER.md:35`의 "(웹·Astryx는 `WEB_FINAL`에만 있다)" → "(웹 화면은 `WEB_FINAL`에만 있다)" + "값은 `src/ui/tokens.ts`".

### 하지 않은 것 · 남은 위험

- 실기기 확인(위 목록). 부품 스냅숏은 없다(RTL 없음 — 규칙은 `tones.ts` 순수 함수와 소스 스캔으로 잠갔다).
- `NumberField onStep`은 ⑤b까지 쓰는 곳이 없다. `SetInputs`의 옛 증감 칸과 두 경로가 함께 있다 — ⑤b에서 옛 칸을 지운다.
- 새 부품 다섯은 화면에 아직 없어 기기에서 본 적이 없다. 특히 `PartIcon` 자르기 값과 `Flame` multicolor·bounce는 ④⑤⑥에서 처음 보인다.
- 수정표 밖: `scripts/app-scans.test.mjs` "Badge의 아이콘은 글자 크기·글자 색이고…"(footnote·text로), "선택은 ✓ 글자 대신 채움 색과…"(높이는 size로), `src/core/v27Seed.test.ts` "버튼은 플랜 찾기(primary)·루틴 직접 만들기(secondary)…"(outline 지움) — 모두 PLAN 변경의 기계적 결과.
