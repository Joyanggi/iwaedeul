# v2.9 개발 기록 (PR ⓪: 템포 가이드 삭제 · PR ⓪b: 기능 정리 삭제 · PR ⓪c: 운동 단계 삭제와 증량·감량 제안 · PR ⓪d: 운동학 보정 · PR ①: DS0 토큰 · PR ②: DS1 부품 · PR ③: DS2 쉬운 말 · PR ⑦: DS6 기록·DS8 식단 · PR ⑤a: DS4 운동 중 ① · PR ⑧: DS7 분석 · PR ④: DS3 오늘 · #145 시안 맞추기 · #141 근육 지도 하나로)

사람 결정(2026-12-11): 템포 가이드를 삭제한다 — "구현 완성도가 매우 낮았다". v2.9 디자인 시안에도 템포 버튼이 없다. v2.9 PR ①(토큰) 전에 먼저 머지해 운동 중 화면(⑤) 작업을 가볍게 한다.
**실기기 빌드·설치·조작은 하지 않았다** — 확인 목록만 아래에 있다.

## 사람이 고를 것 — PR ⑨ 플랜 FAQ 답 문장 (질문은 PLAN 7절 그대로, 답은 구현자가 앱 동작에 맞춰 썼다)

`src/onboarding/PlanFaq.tsx`의 문장 그대로다. 사람이 읽고 고르거나 고쳐 준다(고칠 곳은 그 파일 `PLAN_FAQ` 한 곳, 스캔 테스트는 질문 글만 잠근다).

| 질문 | 답 (지금 들어 있는 문장) | 근거(앱이 실제로 하는 일) |
|---|---|---|
| 못 지킨 날이 있어도 돼요 | 그럼요. 오늘 탭은 요일이 아니라 마지막으로 한 운동 다음 순서를 골라 줘요. 오래 쉬었다 오면 첫 운동을 가볍게 하자고 권해요. | `suggestNextDay.ts`는 "요일 개념이 없다 — 실제 수행 이력만 본다", 복귀 말풍선 |
| 플랜과 루틴은 뭐가 달라요 | 플랜은 질문에 맞춰 짜 둔 시작 구성이에요. 시작하면 내 루틴이 되고, 그 뒤에는 루틴 화면에서 종목과 세트를 마음대로 고칠 수 있어요. | `plans.tsx` `start` → `planToRoutine` → `saveRoutine` |
| 무게는 어떻게 정해요 | 첫 무게는 비워 두고 시작해요. 가볍게 해 보며 맞추면 다음부터 지난 기록 무게를 채워 주고, 목표 횟수를 다 채우면 오늘 탭이 올릴 무게를 제안해요. | 결과 화면 안내 글, `buildPrefill`, 증량 제안 |

## 이 환경에서 확인된 제약 (v2.8에서 이어받음)

1. `npm run mutation`(Stryker)은 dry-run 단계에서 죽는다(v2.6~v2.8 제약). 변이 점수 없이 "결함 복원 표"로 대신했다. 이 PR은 `src/core`에서 판정 코드를 **지우기만** 해 새 판정 줄이 없다. ⓪d에서는 커밋하지 않은 임시 설정으로 파일 하나씩 돌려 점수를 냈다(아래 'PR ⓪d › 변이 테스트').
2. macOS `sed -i ''`는 한글 치환에서 깨질 수 있다 → 긴 치환은 파이썬으로 했다. 결함 복원은 백업 → 결함 → 해당 테스트만 → 되돌리고 `cmp`.
3. ESLint는 안 쓰는 변수·import도 막고, knip은 안 쓰는 파일·export를 막는다.
4. 이 워크트리에는 `ios/`·`.env.local`이 없다. `npm run check`의 번들 단계는 `npx expo export`라 이것 없이 돈다. Xcode 27.2 빌드 절차는 v2.8 제약 5.
5. `npm run mutation`이 dry-run에서 죽으면 `.stryker-tmp/sandbox-*`가 남고, 다음 `npm test`가 그 안의 `node_modules` 테스트를 주워 실패한다 → 지운다(`.stryker-tmp`는 git이 무시하는 임시 폴더). PR ③에서 겪었다.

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

## PR ③ DS2 쉬운 말

기준 `Joyanggi/v2.9-pr2-parts-b` `b8027b3`(② #134 — 작업 중에 `main`에 머지됐다(`c4b2cf4`). `b8027b3`이 그 머지의 부모라 `main..HEAD`는 이 PR의 커밋만이다). 설계서 PLAN v2.9 5절 표·10절 DS2·11절 ③·12절 7. 20절 H1~H4는 추천안(B·A·가·가)으로 확정. **문구만 바꿨다** — 배치·부품은 그대로다. **실기기 빌드·설치·조작은 하지 않았다** — 확인 목록만 아래에 있다.

### 범위 표

| 커밋 | 한 일 | 파일 |
|---|---|---|
| `9789d00` | `src/core`의 화면 글: 목표 RIR 배지 `targetRirText`("힘 n회 남기기"), 주차 근거 `weekShiftText`, 여유 횟수 입력 오류 `rirInputProblem`, 복귀 RIR `returnRirText`, 새 기록 이름 `PR_LABEL.e1rm` | core 3, 테스트 6 |
| `5f05f85` | 화면 말 5절 표대로(아래 문구 표), 마치기 시트 조정 줄 머리, 몸무게 화면 "체중" → "몸무게", 설정 '증량·감량 제안' 설명(20절 "설계자가 정한 것"), `app-scans` "쉬운 말 (v2.9 DS2)" 스캔, README 한 줄, UI-STANDARD 7절 용어집 예외 | 화면 18, core 1, 테스트 3, 문서 2 |
| `1682765` | 리뷰 반영(아래) — 좁은 자리 짧은 꼴 '최대 무게(추정)', 세션 방식 이름 `MODE_SCREEN_NAME` 한 곳 | 화면 4, core 2, 테스트 4, 문서 1 |
| (이 기록) | DEV-RECORD PR ③ 절, 제약 5 | 문서 1 |

`git diff --stat b8027b3..HEAD`(이 기록 전): 31 files changed, 165 insertions(+), 118 deletions(-). **골든 파일 diff 0줄**(`git diff b8027b3..HEAD -- 'src/core/*.golden.json'`). 판정 함수는 건드리지 않았다 — `src/core`에서 바뀐 줄은 문자열과 이름 표(`MODE_SCREEN_NAME`)뿐이다.

### 바뀐 문구 (전 → 후)

| 화면 | 전 | 후 |
|---|---|---|
| 오늘 카드 | 다음 운동 / 진행 중인 운동 | 오늘 할 운동 / 하던 운동 이어 하기 |
| 오늘 카드 | 운동 변경 | 다른 Day |
| 오늘 카드 | 가볍게 시작 (VoiceOver "가볍게 시작, 디로드") | 가볍게 하기 (VoiceOver도 "가볍게 하기" — 지휘자 지시) |
| 오늘 › 가볍게 시트 | 가볍게 시작 · 디로드 | 가볍게 하는 날 |
| 오늘 › 복귀 배너 | 복귀 조정 (제목·Segmented 라벨) | 오랜만이라 가볍게 |
| 오늘 › 복귀 배너 | … · 반복 3회 남기기로 복귀할까요? | … · 힘 3회 남기기로 복귀할까요? |
| 오늘(화면에 안 보이는 배너 메시지) | 복귀 조정은 이번 세션에만 적용 | 오랜만이라 가볍게는 이번 운동에만 적용돼요 |
| 오늘 | 추천 근거 | 왜 이 운동이에요? |
| 오늘 › 이번 주 | 운동 5회 중 근력 4회 · 운동 주기에는 근력만 반영 | 근력 4번 · 유산소까지 5번 |
| 오늘 › 근육 지도 | 이번 주 볼륨 | 이번 주 쓴 근육 |
| 운동 중 상태 줄 | 디로드 · 본세트 3/7 / 복귀 조정 · … | 가볍게 하는 날 · 3세트 끝 · 7세트 중 / 오랜만이라 가볍게 · … |
| 운동 중 › 마치기 시트 | 본세트 3/7 · 운동량 | (위 작은 글) 7세트 중 / (큰 숫자) 3세트 끝 · 들어 올린 무게 |
| 운동 중 › 마치기 시트·기록 메모 | 복귀 조정: 세트 −30% · 무게 유지 · 반복 3회 남기기 — 계획 22세트 → 15세트 생성 · 완료 15세트 / 디로드 조정: … | 오랜만이라 가볍게: 세트 −30% · 무게 유지 · 힘 3회 남기기 — 계획 22세트 → 15세트 생성 · 15세트 끝 / 가볍게 하는 날: … |
| 운동 중 카드 | RIR 2 / RIR 1~2 / RIR 3 이상 (배지) | 힘 2회 남기기 / 힘 1~2회 남기기 / 힘 3회 이상 남기기 |
| 운동 중 카드 | 복귀 — 반복 3회 남기기 | 오랜만이라 가볍게 — 힘 3회 남기기 |
| 운동 중 카드(주차 루틴) | 1주차 8~10회 RIR 1~2 → 2주차 6~8회 · 기록 e1RM으로 계산한 무게예요 | 1주차 8~10회, 힘 1~2회 남기기 → 2주차 6~8회 · 한 번에 들 수 있는 무게(추정)로 계산했어요 |
| 운동 중 세트 줄 | RIR (VoiceOver "세트 1 남은 반복수") | 여유 횟수 (VoiceOver "세트 1 여유 횟수") |
| 운동 중 세트 줄 | 지난번 60kg × 8 | 지난번 60kg × 8회 |
| 운동 중 카드 접기 | 자세와 직전 세트 · 직전 60kg×8 · 60kg×8 | 자세와 지난번 세트 · 지난번 60kg × 8회 · 60kg × 8회 |
| 운동 중 | 전체 종목 / 한 종목씩 | 전체 보기 / 하나씩 보기 |
| 운동 중 새 기록 칩·완료 카드 줄·기록 요약 값 | 최고 e1RM | 최대 무게(추정) (짧은 꼴 — 지휘자 결정) |
| 기록 편집 머리 | 완료 세트 · 운동량 | 끝낸 세트 · 들어 올린 무게 |
| 완료 화면 | 총 운동량 / 완료 세트 / 종목 4 / 외 2종목 | 들어 올린 무게 / 끝낸 세트 / 운동 4가지 / 외 2가지 운동 |
| 분석 | 주간 요약 · 종목 추이 · 체중 · 업적 | 한 주 요약 · 운동별 · 몸무게 · 메달 |
| 분석 | 분석할 루틴 / 분석할 운동 (검색 라벨 "분석할 종목 검색") | 볼 루틴 / 볼 운동 ("볼 운동 검색") |
| 분석 › 한 주 요약 지표 | 운동 횟수 · 완료 세트 · 운동량 | 운동 횟수 · 끝낸 세트 · 들어 올린 무게 |
| 분석 › 운동별 지표 | 무게×횟수 · 운동량 · 추정 1RM | 가장 잘한 세트 · 들어 올린 무게 · 최대 무게(추정) |
| 분석 막대 차트 | 점선 · 주 3회 기준 | 점선 · 목표 3회 |
| 분석 › 몸무게 | 체중 (제목·입력 라벨·버튼·알림·VoiceOver 11곳) | 몸무게 |
| 식단 | 끼니별 기록 | 오늘 먹은 것 (오늘이 아닌 날은 "먹은 것") |
| 식단 | 최근 3주 식단과 체중으로 … / 예: 140 · 체중 × 1.6 | 몸무게로 … / 몸무게 × 1.6 |
| 설정 › 운동 | 증량·감량 제안 (설명 없음) | + "끄면 지난 기록 무게·횟수를 그대로 채우고, 카드·홈·기록의 제안 문구를 숨겨요." |
| 설정 › 쉬었다가 운동할 때 | 복귀 운동 조정 추천 / (라벨) 복귀 조정 방식 | 오랜만이라 가볍게 추천 / 오랜만이라 가볍게 방식 |
| 설정 › 기록 알림 | 운동 공백 | 쉰 날 |
| 루틴 목록·편집기·텍스트 가져오기 | 6종목 · 18세트 / 종목 6가지 | 6가지 운동 · 18세트 / 6가지 운동 |
| 루틴 › 종목 시트 | 목표 RIR / 목표 RIR 최소·최대 / 비워 두면 목표 RIR 없이 운동해요. | 여유 횟수 목표 / 여유 횟수 최소·최대 / 비워 두면 여유 횟수 목표 없이 운동해요. |
| 루틴 › 종목 시트 오류 | 목표 RIR 최소와 최대를 … / 목표 RIR 최소가 … / 목표 RIR은 0~10 … | 여유 횟수 최소와 최대를 … / 여유 횟수 최소가 … / 여유 횟수는 0~10 … |
| 루틴 › 텍스트 가져오기 미리보기 | RIR 2 / RIR 3~10 | 힘 2회 남기기 / 힘 3회 이상 남기기 (`targetRirText`를 같이 쓴다) |

38줄(화면 자리 기준). 그대로 둔 말은 5절 "그대로 두는 말"과 아래 모순·예외 표.

### 골든이 잠가 바꾸지 않은 글 (PLAN 5절 표와의 모순 — 지휘자 결정 (가))

바꾸기 전에 골든의 **비교되는 칸**을 찾았다. `exportMarkdown` 칸은 ⓪b 뒤로 비교하지 않는다(`v26.test.ts:80`·`v27.test.ts:30`) — 그 칸에만 있는 글(마치기 시트 조정 줄 `sessionAdjustText`)은 잠기지 않아 바꿨다.

| 글 | 잠근 곳 | PLAN | 처리 |
|---|---|---|---|
| "이 Day는 n일 만이에요 — 복귀 조정은 마지막 운동(m일 전) 기준이라 적용되지 않습니다"(`dayGapNotice`, 오늘 카드 아래 줄) | `v26.golden.json` `home.physique.card.gapNotice`, `v29d-v26.golden.json` `home.plan.card.gapNotice` | 5절 표는 "Pull은 35일 만이에요. 이틀 전에도 운동했으니 평소 무게로 해도 괜찮아요."로 바꾸라 하고, DS2 본문·11절 관례는 골든이 잠근 글은 바꾸지 않는다 — **모순** | 지휘자 결정 (가): 그대로. UI-STANDARD 7절 용어집 예외에 적었다. 오늘 화면에 "복귀 조정"이 이 줄에만 남는다(복귀 배너와 같이 보이지는 않는다 — 배너가 있으면 이 줄을 숨긴다, `index.tsx`) |
| 보류 이유 "모든 작업 세트에 RIR … 기록 필요"·"… · 디로드 세션 / 복귀 세션 — n세트로는 아직 시험 안 됨"·"보통 세션에서 증량 검토" | `progressionVerdicts` 칸 | 5절이 이미 범위 제외 | 그대로(모순 아님). 운동 중 "자세와 지난번 세트" 접기·기록 상세 "다음 운동 참고"에 보인다 |
| "n일 공백 — Day 1로 가볍게 복귀합니다"(주차 루틴 카드 이유) | `v27`·`v29c` `next@…` | 표에 없음 | 그대로 |

### PLAN에 없어 정한 것 · 지휘자 결정

| 자리 | 정한 것 | 이유 |
|---|---|---|
| ⓘ 시트 6개 | **이 PR에서 넣지 않았다** | DS2 본문이 "ⓘ 시트 6개의 글은 10.1절에 둔다"인데 10.1절이 없다. 11절 표는 ⓘ를 ⑨(DS9)에 둔다 — 문구만 바꾸는 PR이라 ⑨로 넘긴다 |
| 좁은 자리의 e1RM 이름 | 짧은 꼴 **최대 무게(추정)** — 분석 지표 칸·새 기록 칩·완료 카드 줄·기록 요약 값(`PR_LABEL`) | 리뷰 Important. 지휘자 결정(2026-12-14) — "1회 최대"는 용어처럼 읽힌다. 설명 글(주차 근거)·용어집은 긴 말 |
| 세션 방식 이름 | `setPlan.ts` `MODE_SCREEN_NAME` 하나(복귀 = 오랜만이라 가볍게, 디로드 = 가볍게 하는 날)를 오늘 배너·가볍게 시트·상태 줄·마치기 시트·카드 줄·홈 배너 메시지가 쓴다 | 리뷰 Nit — 같은 방식을 "복귀 —"와 두 이름으로 불렀다. UI-STANDARD 7 "같은 말이 두 곳 이상이면 한 번 만든다". 화면에 안 나오는 `entrySetLine`은 옛 `MODE_NAME` 그대로 |
| 마치기 시트 진행 | 작은 글 "7세트 중" + 큰 숫자 "3세트 끝" | 표의 "3세트 끝 · 7세트 중"을 지금 숫자 타일(라벨 + 값) 모양에 그대로 나눴다 |
| 조정 줄 끝 | "· 완료 15세트" → "· 15세트 끝" | 표 "완료 세트 → 끝낸 세트"와 상태 줄 "3세트 끝"에 맞췄다(리뷰 Nit) |
| 식단 제목 | 오늘이면 "오늘 먹은 것", 다른 날이면 "먹은 것" | 식단 탭은 날짜를 넘긴다 — 지난날에 "오늘"이라 쓰면 틀린 말이다 |
| 몸무게 화면 | "체중" 11곳 + 식단 두 문장을 "몸무게"로 | 분석 보기 이름이 "몸무게"가 되어 같은 것을 두 말로 부르지 않게(UI-STANDARD 7) |
| 막대 차트 목표 | "점선 · 목표 3회"(단위 `unit` 그대로) | 표는 "목표 3번"(선 위 칩)인데 선 위 칩은 DS7(⑧)의 배치 일이고 `BarChart`는 단위를 받는 공용 부품이다 — ⑧에서 칩과 같이 "번"으로 |
| 접기 제목 | "자세와 직전 세트" → "자세와 지난번 세트" | 표 "직전 → 지난번"의 같은 말. ⑤c가 이 접기를 옮긴다 |
| 그대로 둔 RIR | 텍스트 가져오기 예시 문법 "RIR 2"·오류 "RIR(또는 RPE)을 확인해 주세요", `validateRoutine` "목표 RIR 범위"(id가 붙는 개발 검사 문구) | 사람이 붙여 넣는 글의 문법이다. `app-scans`가 화면 파일 중 RIR을 이 파일에만 허용한다 |
| 접근성 라벨 | "가볍게 시작, 디로드" 지움(버튼 글자 "가볍게 하기"가 라벨) | 지휘자 지시. 화면 파일(주석 빼고)에 "디로드"가 남지 않는다 — 스캔이 잡는다 |

### 테스트 ↔ 항목

| PLAN DS2 검증 | 테스트 |
|---|---|
| 골든(`v26`·`v27`·`v29c`·`v29c-v26`·`v29d-v26`)이 골든 파일을 고치지 않고 통과 | `v26.test.ts`·`v27.test.ts`·`v29*.test.ts`·`src/home/v26Home.test.ts`·`v27Home.test.ts` 그대로 통과, 골든 diff 0줄 |
| 화면 문자열을 기대하는 테스트는 새 문장으로(지우지 않는다) | `v27Rir.test.ts` "PD3 RIR 배지 문구", `weekShift.test.ts` "WK5 weekShiftText", `weekly.test.ts` "rirInputProblem…", `v113.test.ts` "returnStepText 세 단계…"·"KK 1단계 → 오랜만이라 가볍게 — 힘 3회 남기기…", `v112.test.ts` "08-26 픽스처…", `homeModel.test.ts` 복귀 배너, `app-scans` "섹션 근육 지도…" |
| 옛 말이 화면 글자에 돌아오지 않는다(새로) | `app-scans` "쉬운 말 (v2.9 DS2)": 옛 말 스캔 1 · RIR은 가져오기 예시에만 1 · 파일별 새 말 8 |
| 조정 줄 머리(새로) | `v112.test.ts` "v2.9 DS2: 머리는 화면 말 — 디로드 세션은 '가볍게 하는 날:'…" |
| 새 기록 이름(새로) | `pr.test.ts` "새 기록 이름 (v2.9 DS2 쉬운 말)" |
| 화면 검증(오늘 복귀 공백·운동 중 디로드/복귀·분석 네 보기·설정 알림) | 실기기 — 아래 목록(지휘자) |

### 결함 복원 (백업 → 결함 → 해당 테스트만 → 되돌리고 `cmp`)

| 되살린 결함 | 실패한 테스트 | 원상복구 |
|---|---|---|
| 상태 줄 `본세트 3/7` | app-scans 옛 말 스캔, "workout.tsx에 새 말" | 일치 |
| 가볍게 버튼 라벨 "가볍게 시작, 디로드" | app-scans 옛 말 스캔, "index.tsx에 새 말" | 일치 |
| 가져오기 미리보기 `` `RIR ${…}` `` | "RIR은 텍스트로 가져오기의 예시 문법에만…" | 일치 |
| 조정 줄 머리 `${MODE_NAME} 조정:` | v112 "08-26 픽스처…"·"v2.9 DS2: 머리는 화면 말…" | 일치 |
| `targetRirText`가 `RIR n` | v27Rir "PD3 RIR 배지 문구" | 일치 |
| 주차 근거 "기록 e1RM으로 계산한 무게예요" | weekShift 3건 | 일치 |
| 식단 제목이 늘 "오늘 먹은 것" | "FoodLog.tsx에 새 말" | 일치 |
| `returnRirText` "반복 n회 남기기" | v113 "returnStepText 세 단계…" 외 2 | 일치 |
| `PR_LABEL.e1rm` "최고 e1RM" | pr "새 기록 이름…" | 일치 |
| 카드 줄 "복귀 — …" | v113 "KK 1단계 → 오랜만이라 가볍게…" 외 1 | 일치 |
| 상태 줄이 디로드에 "디로드" | app-scans 옛 말 스캔, "workout.tsx에 새 말" | 일치 |

11건 모두 잡혔다. 리뷰 반영 뒤 세 건(아래 셋)은 커밋 전이라 `git diff`가 아니라 백업 파일과 `grep`으로 되돌림을 확인했다.

### 변이 테스트

대상: `weekly.ts`·`setPlan.ts`·`pr.ts` — 바뀐 줄이 모두 문자열(과 이름 표)이다. `npm run mutation`은 제약 1대로 dry-run에서 죽었다(제약 5의 찌꺼기도 남겼다 — 지웠다). 문자열 변이는 표에만 남기는 대상이라 결함 복원 11건으로 대신했다.

### `/code-review high` 지적과 처리

| 지적 | 처리 |
|---|---|
| Important: "한 번에 들 수 있는 무게(추정)"(17자)이 분석 지표 세 칸(375pt에서 "한 번에 들 수…")·완료 카드 줄(운동 이름이 밀림)·새 기록 칩에서 잘린다 | 지휘자에게 물었다 → 그 네 자리만 짧은 꼴 "최대 무게(추정)". UI-STANDARD 용어집에 한 줄 |
| Nit: 같은 복귀 세션을 상태 줄 "오랜만이라 가볍게"·카드 줄 "복귀 —"로 부르고, 조정 줄 끝은 "완료 n세트" — 방식 이름이 네 곳에 따로 | `MODE_SCREEN_NAME` 하나로, "n세트 끝" |
| Nit: 세트 줄 "RIR" → "여유 횟수"로 캡션이 길어져 좁은 폭·큰 글자에서 지난번 칩이 잘릴 수 있다 | 남김 — 세트 줄은 ⑤b(결정 20)가 새로 짓는다. 실기기 확인 6 |
| Nit: dayGapNotice를 바꾸지 않고 UI-STANDARD 예외로 적은 것은 PR 안에서 정할 일이 아니다 | 지휘자에게 물어 정했다(위 모순 표). 리뷰가 본 "배너와 같이 보인다"는 아니다 — 배너가 있으면 그 줄을 숨긴다 |

### 실행 결과

`npm run check` 통과(흔적·경계·린트·knip·타입·테스트·번들). `Test Files 106 passed (106)`, `Tests 1827 passed (1827)`(② 대비 +12: app-scans DS2 10, `v112` 1, `pr` 1). `npm run typecheck` 통과. `git rev-list --count origin/main..HEAD` = 4(이 기록 포함). 골든 파일 diff 0줄.

### 실기기 확인 목록(지휘자)

라이트·다크 · 글자 크기 최대 · VoiceOver(라벨). 375pt 폭 기기.

1. **오늘(복귀 공백 있는 상태)**: 배너 제목 "오랜만이라 가볍게" + 적용/안 함, 배너 글 "n일 공백 — … · 힘 3회 남기기로 복귀할까요?" 줄바꿈. 공백 안내 줄(`dayGapNotice`, 배너가 없을 때)은 **옛 말 그대로**인지(골든 잠금).
2. **오늘 카드**: "오늘 할 운동"/"하던 운동 이어 하기", 버튼 "다른 Day"·"가볍게 하기" — VoiceOver가 "가볍게 하기"라 읽고 "디로드"를 읽지 않는지. 가볍게 시트 제목 "가볍게 하는 날".
3. **오늘 아래**: "왜 이 운동이에요?" 접기, 근육 지도 세그먼트 "이번 주 쓴 근육"이 잘리지 않는지, 유산소를 한 주 "근력 n번 · 유산소까지 n번".
4. **운동 중(디로드 세션)**: 상태 줄 "가볍게 하는 날 · 3세트 끝 · 7세트 중", 마치기 시트 "7세트 중 / 3세트 끝"·"들어 올린 무게"·조정 줄 "가볍게 하는 날: 세트 −50% …".
5. **운동 중(복귀 세션)**: 상태 줄 "오랜만이라 가볍게", 카드 줄 "오랜만이라 가볍게 — 힘 3회 남기기", 마치기 시트 조정 줄 "오랜만이라 가볍게: … · n세트 끝".
6. **세트 줄**: 캡션 "여유 횟수" + 칩 "지난번 102.5kg × 12회" — 좁은 폭·글자 최대에서 칩이 잘리거나 캡션이 두 줄이 되는지(리뷰 Nit, ⑤b가 세트 줄을 새로 짓는다).
7. **목표 배지·주차 근거**: "힘 1~2회 남기기"·"힘 3회 이상 남기기" 칩, 주차 루틴의 근거 줄(긴 문장 줄바꿈).
8. **짧은 꼴 "최대 무게(추정)" 네 자리**(지휘자 지시): 분석 › 운동별 지표 세 번째 칸, 운동 중 새 기록 칩, 완료 카드 새 기록 줄(운동 이름이 남는지), 기록 상세 요약 "새 기록" 줄의 값.
9. **분석 네 보기**: "한 주 요약·운동별·몸무게·메달"(좁은 폭이면 목록으로 바뀐다), 지표 "끝낸 세트·들어 올린 무게"와 "가장 잘한 세트·들어 올린 무게·최대 무게(추정)", 막대 아래 "점선 · 목표 3회", "볼 루틴"/"볼 운동", 몸무게 화면 글자.
10. **설정**: 운동 › '증량·감량 제안' 설명 두 줄, 쉬었다가 운동할 때 "오랜만이라 가볍게 추천", 기록 알림 "쉰 날".
11. **식단**: 오늘 "오늘 먹은 것", 이전 날로 넘기면 "먹은 것".
12. **완료 화면**: "들어 올린 무게", "운동 n가지", "외 n가지 운동".
13. **루틴**: 목록 "n가지 운동 · n세트", 편집기 Day 머리, 종목 시트 "여유 횟수 목표"·최소/최대, 텍스트 가져오기 미리보기 "힘 2회 남기기".

### 규칙 정비자에게 넘길 문장

- `docs/RELIABILITY.md` 새 줄 후보(방아쇠: 화면 문자열을 바꾸는 PR, 특히 `src/core`의 문장): "바꾸기 전에 그 글이 골든의 **비교되는 칸**에 있는지 본다. `exportMarkdown` 칸은 v2.9 ⓪b 뒤로 비교하지 않는다(`v26.test.ts:80`·`v27.test.ts:30`) — 그 칸에만 있는 글은 잠기지 않았다. 잠긴 글을 바꿔야 하면 골든을 고치지 말고 묻는다."
- `agents/DESIGNER.md`: 쉬운 말 표처럼 화면 글을 바꾸는 표를 쓸 때 "'지금' 열의 글이 골든 비교 칸에 있으면 그 줄을 표에 넣지 않거나 골든 재승인을 사람 결정으로 적는다" — DS2 표의 `dayGapNotice` 줄이 골든과 모순이었다.
- `CLAUDE.md` 명령 줄(변이 테스트) 뒤: "dry-run에서 죽으면 `.stryker-tmp`를 지운다 — 남으면 `npm test`가 그 안의 테스트를 줍는다."(또는 `vitest` 설정의 exclude에 `.stryker-tmp`를 더하는 코드 수정 — 규칙 정비자가 고른다)
- (②·①에서 넘긴 것은 그대로 남아 있다.)

### 하지 않은 것 · 남은 위험

- 실기기 확인(위 목록). 긴 말이 들어간 자리(복귀 배너 글·주차 근거·설정 설명)는 줄바꿈만 늘어난다 — 배치 PR(④⑤⑨)에서 다시 본다.
- ⓘ 시트 6개는 ⑨. 지금은 "여유 횟수"·"가볍게 하는 날"을 처음 보는 사람이 뜻을 물을 곳이 없다.
- `dayGapNotice`의 "복귀 조정"과 보류 이유의 "RIR·디로드 세션"이 화면에 남는다(골든 잠금). 바꾸려면 사람이 골든 재승인을 정해야 한다.
- 스캔(`app-scans` DS2)은 화면 폴더만 본다 — `src/core`의 화면 문장(`verdictText` 등)은 단위 테스트가 지킨다. ⑨가 ⓘ 글에 "(전문 용어: RIR)"·"(디로드)"를 넣으면 이 스캔에 예외를 더해야 한다.
- 수정표 밖: `src/core/v27Rir.test.ts` "PD3 RIR 배지 문구", `src/core/weekShift.test.ts` "WK5 weekShiftText" 4건, `src/core/weekly.test.ts` "rirInputProblem…", `src/core/v113.test.ts` "returnStepText 세 단계…"·"KK 1단계 → …", `src/core/v112.test.ts` "08-26 픽스처…", `src/home/homeModel.test.ts` 복귀 배너, `scripts/app-scans.test.mjs` "섹션 근육 지도…" — 모두 5절 표의 기계적 결과(기대 문자열만 바뀜).

## PR ⑦ DS6 기록(달력만) + DS8 식단

기준 `main` `c4b2cf4`(② #134 머지 뒤). 작업 중 ③ #135가 머지돼 `ad67f2b`로 합쳤다(충돌은 `app-scans` 하나 — 두 describe를 모두 살림. ③이 바꾼 목표 시트 문구 "체중 → 몸무게"는 옮긴 시트에 그대로 들어왔다). 설계서 PLAN v2.9 10절 DS6·DS8(B15), 8절 "기록"·"식단", 4절 끼니 아이콘, 11절 ⑦. **실기기 빌드·설치·조작은 하지 않았다** — 확인 목록만 아래에 있다.

### 범위 표

| 커밋 | 한 일 | 파일 |
|---|---|---|
| `1574fe7` | DS6: `partOf`·`PART_LABEL`·`dayParts`(`src/home/bodyRegions.ts`), 달력 칸 부위 점·유산소 점·식단 속 빈 점·오늘 고리, 범례 줄 지움, 달력 아래 한 문장, 날 카드 부위 칩 | `bodyRegions.ts`·테스트, `history.tsx`, `app-scans` |
| `6b15e87` | DS8: 합계 카드를 날짜 줄 아래로, "목표" small 글자 버튼 → 하루 목표 시트, 탄단지 막대(`macroShares`), "목표보다 n kcal 더", 끼니 아이콘 원(`mealIcon`)·small "음식 추가"·"아직 안 먹었어요", `ListRow leading`·`ProgressBar` 칸 `share`·`Icon` 끼니 넷 | `diet.tsx`, `FoodLog.tsx`, `src/diet/mealLook.ts`·테스트, `dietGoals.ts`·테스트, `src/ui` 3, `app-scans` |
| `8ae133c` | 리뷰 반영(아래) | `history.tsx`, `diet.tsx`, `ProgressBar.tsx`, `mealLook.ts`·테스트, `app-scans` |
| `ad67f2b` | `origin/main`(③) 합침 | `app-scans` 충돌 해결 |
| (이 기록) | DEV-RECORD PR ⑦ 절 | 문서 1 |

`git diff --stat origin/main...HEAD -- src scripts`: 13 files changed, 305 insertions(+), 70 deletions(-). `src/core`는 `dietGoals.ts` 문구 한 줄(넘친 열량)과 그 테스트 기대값 한 줄 — 판정 함수·골든 파일은 건드리지 않았다. 새 테스트 22개(`bodyRegions.test.ts` 9 → 20, `mealLook.test.ts` 6, `app-scans` 기록·식단 5 + 옛 범례 스캔 1개를 DS6 스캔으로 바꿈).

### 설계서와 다르게·설계서에 없어 정한 것

지휘자 결정(질문 `msg_a6ad050a327c`) 1~5는 설계서와 다르거나 설계서가 비어 있던 곳이다.

| # | 자리 | 정한 것 | 이유 |
|---|---|---|---|
| 1 | `partOf` | **이 PR에서 DS3 명세 그대로 만든다**(`src/home/bodyRegions.ts`, `partOf(muscle): PartKey \| undefined` = 근육 지도 `bodyRegion` 영역 → 부위, DS3 검증의 속성 셋). ④는 이것을 쓴다 — 지휘자 결정 | DS6 부위 점에 필요한데 11절은 DS3(④)가 만든다고 적고 ⑦의 선행 칸은 ②뿐이다 |
| 2 | 달력 식단 표시 | **식단 = `success` 색 속 빈 고리 점, 오늘 = `accent` 고리**, 유산소 = `part.cardio` 점, 부위 점 = 주 부위 세트 많은 순 3개 — 지휘자 결정 | 8절 "식단 초록 점은 지금처럼"과 "오늘 강조 고리"가 겹친다(지금 식단 표시는 점이 아니라 칸 고리). 찬 초록 점은 하체 점(`part.legs`)과 6pt에서 구분되지 않아 모양으로 가른다 |
| 3 | 달력 아래 문장 | **"12월엔 3일 운동했어요 · 64세트"**(운동한 날 수, 세트가 0이면 "· 0세트"를 뺀다) — 지휘자 결정 | 설계서 예시는 "3번"인데 쓰라는 값(이미 있는 월 요약)은 날 수라 하루 두 번 운동하면 어긋난다. 새 계산 없음 |
| 4 | 탄단지 막대 | **열량 비율(g × 4·4·9) 한 줄 막대**를 `macro` 색 칸으로, 아래에 점 + 이름 + g 글자 — 지휘자 결정. `ProgressBar segments`에 칸 너비 `share`만 더했다 | 무엇의 비율인지 적혀 있지 않았다. 막대는 늘 같은 값을 글자로 같이 둔다(3.1) |
| 5 | 끼니 아이콘 원 | **네 끼니 모두 `bgSurface` 원 + `textSecondary` 아이콘**, 아침·점심·저녁·간식이 아닌 이름(그리고 "기타 음식")은 포크 — 지휘자 결정 | 원 색이 정해지지 않았다. 의미색을 쓰지 않는다(원칙 2) |
| 6 | 날 카드 부위 칩 | 그날 전체(세션 합)에서 많은 순 3개를 날 제목 아래 한 줄로. 세션 줄(이름·세트·kg·총 n분·유산소)은 그대로 | "날 카드: 부위 칩 + 시간 + 세트 + 들어 올린 무게" — 하루 두 번 운동해도 칩 줄은 하나 |
| 7 | 고른 날 칸 | 파란 면 위라 점을 모두 흰색으로 | 부위 색은 `accent.fill` 위에서 구분되지 않는다. 이름은 날 카드 칩이 말한다 |
| 8 | 부위를 못 고른 근력 날 | 회색(`textSecondary`) 점 하나(리뷰 Important 1) | 지운 루틴·"전신"·자유 입력 부위면 `dayParts`가 비어 점이 없는데 문장은 그날을 센다 |
| 9 | "+ 음식" | 보이는 글자는 **"음식 추가"**(`small` + `+` 아이콘) | 빈 상태 글 "끼니의 ‘음식 추가’로 …"와 맞추고, 새 말을 만들지 않으려고(③이 문구를 맡았다) |
| 10 | "목표" 글자 버튼 | 목표가 있으면 "목표"(+ 연필), 없으면 "목표 정하기" — 둘 다 `small` `plain`, 카드 머리 "하루 섭취 열량" 오른쪽. 보이스오버는 지금 말 "하루 목표 바꾸기/정하기" | B15 ① |
| 11 | 목표 시트 | 제목은 지금 버튼 글("하루 목표 바꾸기/정하기"), "목표 저장"은 시트 아래 `large`(3.4 "시트의 저장"), 시트 안 "취소" 버튼은 지웠다(머리의 ✕가 닫기) | `PageSheet` 관례 |
| 12 | 넘친 열량 글 | "목표보다 120 kcal 더" — kcal 앞 띄어쓰기는 화면의 다른 kcal 표기("500 kcal 남았어요")와 같게 | DS8 검증 "목표보다 120kcal 더"를 띄어쓰기만 맞췄다 |
| 13 | 옛 식단표 칸이 있는 날 | 탄단지 막대를 그리지 않는다(리뷰 Important 2) | 옛 칸(`priorSlots`)은 탄수·지방을 몰라 단백질만 100%로 보인다 |
| 14 | 이미 된 것 | B15 ② 메모·삭제(맨 아래 `Collapsible`, `destructive` 글자 버튼 + 확인)와 ③ 음식 시트 세 칸(공용 `public`·최근 `recent`(보관함)·직접 `direct`, ⓪b가 사용자 등록을 지움)은 지금 코드가 이미 그렇다 — 스캔으로 잠그기만 했다 | |

### 테스트 ↔ 항목

| PLAN 항목 | 테스트 |
|---|---|
| DS3 `partOf` 속성 셋(빈 값 없음·결정적·같은 영역 = 같은 부위) | `bodyRegions.test.ts` "partOf — …" 4 |
| DS6 부위 점: 주 부위만·세트 많은 순 3개, 하루 두 번 운동, 보조 부위만 겹치는 날 | `bodyRegions.test.ts` "dayParts — …" 7(대체 수행은 원 종목, 끝내지 않은 세트·지운 루틴 제외, 순서 무관 속성 포함) |
| DS6 범례 지움·점·오늘 고리·문장·날 카드 칩 | `app-scans` "기록 달력: 범례 줄이 없고 …" |
| R17 새 전체 조회 없음 | 달력·`dayParts`는 이미 읽은 `tables.sessions`·`calendarCells`에서 파생(코드 확인 — 새 `db` 호출 없음) |
| DS8 합계 카드 위·메모·삭제 맨 아래 | `app-scans` "식단: 합계 카드가 날짜 줄 바로 아래 …" |
| DS8 "목표" → 시트, 오늘만 | `app-scans` "식단: 하루 목표는 …" |
| DS8 목표 넘김 글 | `dietGoals.test.ts` "열량은 남은 양과 넘친 양을 …"(기대값 "목표보다 300 kcal 더"), 막대는 `clampRatio`로 넘치지 않음(DS1 `tones.test.ts`) |
| DS8 탄단지 막대 | `mealLook.test.ts` "macroShares — …" 3, `app-scans` "식단: 합계 카드의 탄단지 막대 …" |
| DS8 끼니 아이콘(이름으로 고른다)·small 버튼·빈 끼니 | `mealLook.test.ts` "mealIcon — …" 3, `app-scans` "식단 끼니 줄: …" |
| DS8 음식 시트 세 칸 | `app-scans` "음식 고르기 시트는 공용·최근·직접 세 칸이다 …" |

### 결함 복원

| 되살린 결함 | 실패한 테스트 | 원상복구 |
|---|---|---|
| `dayParts`가 보조 부위도 센다 | `bodyRegions` 1 실패 | `cmp` 일치 |
| `partOf` 매핑에서 둔근(hips) 빠짐 | `bodyRegions` 1 실패 | `cmp` 일치 |
| `dayParts`가 적은 순 | `bodyRegions` 2 실패 | `cmp` 일치 |
| `macroShares` 지방 × 4 | `mealLook` 1 실패 | `cmp` 일치 |
| `macroShares` 합 100 맞춤 빠짐 | `mealLook` 2 실패 | `cmp` 일치 |
| `mealIcon` 저녁 빠짐 | `mealLook` 1 실패 | `cmp` 일치 |
| 넘친 열량 옛 글("n kcal 넘었어요") | `dietGoals` 1 실패 | `cmp` 일치 |
| 목표 버튼이 지난날에도 | `app-scans` 1 실패 | `cmp` 일치 |
| 달력 고리가 오늘 대신 식단 | `app-scans` 1 실패 | `cmp` 일치 |

`git status`는 결함 복원 뒤 변화 없음.

### 변이 테스트

`npm run mutation`은 이번에도 dry-run에서 죽었다(제약 1, 남은 `.stryker-tmp`는 제약 5대로 지움). 바꾼 `src/core` 줄은 `dietGoals.ts`의 문자열 한 줄이라 문구 변이만 나온다 — 결함 복원 "넘친 열량 옛 글"이 같은 줄을 잡는다. `partOf`·`dayParts`·`macroShares`·`mealIcon`은 `src/core` 밖(`src/home`·`src/diet`)이라 변이 대상이 아니다 — 위 결함 복원 6건으로 대신했다.

### 과거 판정 불변

판정 함수·골든 파일은 건드리지 않았고 그대로 통과한다. `dietGoalProgress`는 넘쳤을 때 글자만 바뀌고 `ratio`·`over`는 같다. 달력 점은 표시뿐이라 저장 값이 없다.

### 리뷰 반영(`/code-review high`)

| 지적 | 등급 | 반영 |
|---|---|---|
| 부위를 못 고른 근력 날(지운 루틴·"전신"·자유 입력)은 달력에 점이 없는데 문장·보이스오버는 센다 | Important | 회색 점 하나(정한 것 8), 스캔 한 줄 |
| 탄단지 막대가 옛 식단표 칸의 단백질과 기록의 탄수·지방을 섞는다 | Important | 옛 칸이 있는 날은 막대 숨김, 단백질도 기록에서(정한 것 13), 스캔 한 줄 |
| 구성 막대가 보이스오버에 늘 "100%" | Nit | 칸에 `share`가 있으면 `accessibilityValue`를 주지 않는다(값은 label이 말한다) |
| "저녁 간식"이 달 아이콘 | Nit | 간식을 먼저 본다, 테스트 한 줄 |
| 지난 날 부위 점이 지금 루틴의 부위를 따른다(루틴을 고치면 지난 점 색이 바뀐다) | Nit | 고치지 않음 — 주간 볼륨(`weeklyVolume`)·날 카드 이름(`summarize`)과 같은 기존 동작이고 판정이 아니라 표시다. 세션에 부위 사본이 없다 |
| (리뷰어가 Nit 상한으로 뺀 것) 지난날 빈 끼니도 "아직 안 먹었어요" | — | 설계서 문장 그대로 둠 — 아래 "리뷰어에게 묻는 것" |

### 실행 결과

- `npm run check` 통과(흔적·경계·린트·knip·타입·테스트·번들) — `Test Files  107 passed (107)`, `Tests  1849 passed (1849)`(③ 합친 뒤).
- `git rev-list --count origin/main..HEAD`: 5(기능 2 · 리뷰 반영 1 · main 합침 1 · 이 기록 1).

### 실기기 확인 목록(지휘자)

라이트·다크 · 글자 크기 최대 · 동작 줄이기 켬(11절 관례). 지휘자 결정 2·4·5는 ★.

**기록(DS6 화면 검증)**
1. 운동 없는 달: 점 없음, 문장 "n월엔 0일 운동했어요".
2. 하루 두 번 운동한 날: 두 세션 세트를 합친 부위 점(최대 3) · 날 카드 칩 한 줄 · 세션 줄 둘.
3. 유산소만 한 날: 하늘 점 하나, 칩 없음, 세션 줄에 유산소 글.
4. 식단만 기록한 날: ★ 초록 속 빈 고리 점만.
5. 보조 부위만 겹치는 날: 점이 주 부위로만(예: 랫풀다운만 → 등 점 하나).
6. ★ 하체 점(찬 초록)과 식단 점(속 빈 초록)이 6pt에서 구분되는지 — 라이트·다크.
7. 오늘 강조 고리, 오늘을 고르면 파란 면 + 흰 점, 다른 날을 고르면 오늘 고리가 남는지.
8. 점 다섯(부위 3 + 유산소 + 식단)이 좁은 칸(375pt·글자 최대)에서 넘치지 않는지.
9. 다크: 부위 점 색이 카드(`bgCard`) 위에서 읽히는지.

**식단(DS8 화면 검증)**
10. 목표 없음: 합계만 + "목표 정하기"(small) → 시트 → 저장 → 카드에 "/ 2,000 kcal"·막대.
11. 목표 넘김: 막대가 넘치지 않고 "목표보다 120 kcal 더"(`warning` 글자).
12. ★ 탄단지 막대: 세 칸 너비가 열량 비율로 보이는지, 아래 점 + 이름 + g 글자와 색이 맞는지, 옛 식단표 날에는 막대가 없는지. 보이스오버가 "탄수화물 n%, …"만 읽고 "100%"를 읽지 않는지.
13. ★ 끼니 아이콘: 아침 해 뜸·점심 해·저녁 달·간식 찻잔이 회색 원 안에, 끼니 시간을 바꿔도 아이콘이 그대로(이름으로 고름), 이름을 "야식"으로 바꾸면 포크.
14. 빈 끼니 "08:00 · 아직 안 먹었어요", small "음식 추가"가 줄 오른쪽(좁은 폭·글자 최대에서는 줄 아래).
15. 지난날: 목표 줄·"목표" 버튼 없음.
16. 메모·이날 기록 삭제가 맨 아래, 삭제는 빨간 글자 + 확인 창(이 단계는 기기에서 누르지 말고 확인 창이 뜨는 것까지만).
17. 음식 시트 세 칸(검색·보관함·직접 입력), 사용자 등록 없음.
18. 다크·글자 최대: 합계 카드 머리 줄("하루 섭취 열량" + "목표")이 겹치지 않는지.

### 규칙 정비자에게 넘길 문장

- `agents/PLAN-REVIEWER.md`(11절 순서 점검 자리): "11절 '먼저 끝나야 하는 것' 칸은 그 PR이 **쓰는 함수·부품이 어느 PR에서 생기는지**까지 대조한다 — v2.9 ⑦(DS6)은 ④(DS3)가 만드는 `partOf`를 써야 했는데 선행 칸에는 ②뿐이었다."
- `agents/IMPLEMENTER.md` 3절 검사 루프 앞: "마무리 검사 전에 `git fetch -q origin` 뒤 `origin/main`이 움직였으면 합치고 검사를 다시 돌린다 — 병렬 PR(v2.9 ③)이 작업 중에 머지됐다."

### 하지 않은 것 · 남은 위험 · 리뷰어에게 묻는 것

- 실기기 확인(위 목록). 화면 스냅숏은 없다(RTL 없음 — 규칙은 순수 함수와 소스 스캔으로 잠갔다).
- 지난날 빈 끼니도 "아직 안 먹었어요"다(설계서 문장 그대로). ③이 끼니 목록 제목을 지난날 "먹은 것"으로 나눈 것처럼 지난날 문구를 나눌지 정해 주면 한 줄로 바꾼다.
- 지난 날 부위 점은 지금 루틴의 부위로 그린다(리뷰 Nit, 기존 동작과 같음).
- `partOf`를 ④보다 먼저 만들었다 — ④는 새로 만들지 말고 이것을 쓴다(DS3 hero 부위 칩·회복 타일).
- 수정표 밖: `scripts/app-scans.test.mjs` "기록 달력 범례는 글자 기호 대신 달력 칸과 같은 도형(CalendarMark)을 쓴다"(8절이 범례를 지워 DS6 달력 스캔으로 바꿈), `src/core/dietGoals.test.ts` "열량은 남은 양과 넘친 양을 …"(DS8 검증 문구로 기대값 한 줄) — 모두 PLAN 변경의 기계적 결과.

## PR ⑤a DS4 운동 중 ① — 진행 막대·헤더·종목 목록 시트·유산소 카드

기준 `main` `47b46ad`(③ #135 머지 뒤). 작업 중 ⑦ #136이 머지돼 `372c970`으로 합쳤다(충돌 둘: `ListRow`의 `leading`을 ⑦도 같은 뜻으로 더해 main 쪽을 그대로 씀, `app-scans`는 두 describe를 모두 살림). 설계서 PLAN v2.9 10절 DS4 중 11절 ⑤a 줄(진행 막대·헤더 B9·목록 시트 B10·유산소 카드 B11·1.4 보충의 목록 ✓), 8절 "운동 중" ①②⑥. 세트 줄·휴식 막대·키보드 도구 줄·원판 줄은 ⑤b, 카드 머리·안내 줄·⋯ 시트는 ⑤c다. **실기기 빌드·설치·조작은 하지 않았다** — 확인 목록만 아래에 있다.

### 범위 표

| 커밋 | 한 일 | 파일 |
|---|---|---|
| `db27af7` | `partOf`·`PART_LABEL`·`dayParts`를 ⑦ `1574fe7`에서 글자 그대로 가져옴(지휘자 결정 — 머지 때 충돌 없게). ⑦ 머지 뒤 main과 같은 내용이라 diff에서 사라졌다 | `bodyRegions.ts`·테스트 |
| `897a031` | 진행 막대·헤더·목록 시트·유산소 카드·다음 운동 카드, 같은 셈 `workoutProgress`, 새 부품 `ProgressRing`, `size.doneMark`, 아이콘 `single`, `ListRow leading` | `workout.tsx`, `src/session/progress.ts`·테스트, `src/ui` 5, `UI-STANDARD.md`, `app-scans` |
| `0b00b57` | 리뷰 반영 ①: 마친 뒤 헤더 제목 비우기 | `workout.tsx`, `app-scans` |
| `c2fdd10` | 리뷰 반영 ②: `isPendingExercise` 본세트 기준(지휘자 결정 (가)) | `focusNavigation.ts`·테스트, `progress.test.ts` |
| `372c970` | `origin/main`(⑦) 합침 | `ListRow`·`app-scans` 충돌 해결 |
| (이 기록) | DEV-RECORD PR ⑤a 절 | 문서 1 |

`git diff --stat origin/main...HEAD`: 11 files changed, 359 insertions(+), 88 deletions(-). 새 테스트 20개(`progress.test.ts` 9, `focusNavigation.test.ts` 2, `app-scans` 운동 중 ① 9). `src/core`는 `focusNavigation.ts`의 `isPendingExercise` 한 함수 — 판정 함수·골든 파일은 건드리지 않았다.

### 화면에 보이는 변화

| 자리 | 전 | 후 |
|---|---|---|
| 헤더 | 제목 = Day 이름, 오른쪽 휴식 타이머·"마치기"(plain) | 제목 = Day 이름 + ⏱ 운동한 시간(1초마다), 오른쪽 보기 전환(종목 둘 이상)·휴식 직접 시작(근력 세트가 있을 때, B9)·"마치기"(`small` primary). 뒤로는 시스템 그대로 |
| 첫 줄 | 얇은 한 칸 막대 + 상태 글, `Segmented` "전체 보기/하나씩 보기", "종목 목록 n/m" 큰 버튼 + 이전/다음 화살표, "다음 · 이름" 글 | **종목별 진행 막대**(칸 = 종목, 색 = 주 부위, 채움 = 끝낸 본세트/계획 본세트, 유산소는 끝내면 가득, 건너뛴 종목은 빈 칸) + "가볍게 하는 날 · 4세트 끝 · 18세트 중 / 6가지 중 2번째". 막대를 누르면 종목 목록 시트 |
| 종목 목록 시트 | "운동할 종목 선택", 라디오 + "n번째 · 완료/대기 중" | 제목 "종목 6가지", 위에 상태 글, 줄마다 앞 고리(끝 = 초록 원 + ✓, 하는 중 = 부위 색 고리, 아직 = 빈 고리) · 이름 · "끝/하는 중/아직/건너뜀" · "3/4" · 부위 칩. 보고 있는 종목은 강조 줄. 맨 아래 `medium` "종목 추가"(B10) — 같은 시트 안에서 루틴 종목/유산소 고르기로 바뀐다 |
| 화면 맨 아래 | "종목 추가" 버튼 | 없음(목록 시트로) |
| 유산소 카드(B11) | 이름 + "유산소/완료" 글, 보통 크기 "완료", 글자 버튼 "건너뛰기" | 이름 + 유산소 칩(+ 완료·건너뜀 칩), 꽉 찬 `large` "완료"(끝내면 같은 크기 "완료 취소"), `small` "건너뛰기" |
| 다음 운동 카드(8절 ⑥) | — | 하나씩 보기에서 카드 아래 부위 그림 + 다음 종목 이름 + "다음 운동" + ›, 누르면 그 종목 |
| 동작 | 마지막 본세트를 끝내도 안 누른 워밍업이 있으면 그 종목에 머묾 | **다음 종목으로 넘어간다**(지휘자 결정 (가) — 아래) |

### 설계서에 없어 정한 것 · 지휘자 결정

| # | 자리 | 정한 것 | 이유 |
|---|---|---|---|
| 1 | `partOf` | ⑦이 만든 것을 글자 그대로 가져와 첫 커밋으로(지휘자 결정, 질문 1) | ④가 만들 함수라 main에 없었다 |
| 2 | 전체 보기에서 목록 줄 누름 | 하나씩 보기로 바꾸고 그 종목(지휘자 결정, 질문 1) | 목록 시트가 막대에서 열려 두 보기 모두에서 열린다 |
| 3 | 이전/다음 화살표·다음 운동 카드 | 화살표를 지우고(시안에도 없음) "다음 · 이름"을 ⑥ 다음 운동 카드로(지휘자 결정, 질문 1) | ⑥은 ⑤a·b·c 어디에도 배정되지 않았다 |
| 4 | 헤더 | 시스템 헤더 유지(UI-STANDARD 2절, 뒤로 = 시스템), 제목 자리에 Day 이름 + 운동한 시간(`startedAt`에서 파생, 저장 없음) | 8절 "뒤로(`IconButton`)"와 UI-STANDARD "내비게이션 헤더는 시스템"이 겹친다 — 지휘자에게 알리고 그대로 감 |
| 5 | 보기 전환 아이콘 | 라벨 = 누르면 될 보기("전체 보기"/"하나씩 보기"), 아이콘 = 목록(`list.bullet`)/카드 한 장(`rectangle.portrait`, 새 `Icon` `single`) | R11: 라벨은 늘 동작을 말하고 결과는 화면 전체로 남는다 |
| 6 | 진행 막대 칸 | 건너뛴 종목은 빈 칸(0/0), 유산소는 끝내면 가득, 부위를 모르면(자유 입력·루틴 없음) 회색(`neutral`)이고 칩 없음 | "6가지"가 종목 수라 칸 수와 맞춘다. 14절 위험 표 "partOf가 undefined면 회색" |
| 7 | "n가지 중 k번째" | 하나씩 보기는 보고 있는 종목, 전체 보기는 첫 남은 종목. 남은 종목이 없으면 "n가지 모두 끝" | 설계서 예시만 있었다 |
| 8 | 목록 시트 고리 | 새 부품 `ProgressRing`(SVG 없이 반원 고리 둘을 반쪽 창에 넣고 돌림), 크기 `size.doneMark` 26·두께 3(결정 20의 작은 초록 원), UI-STANDARD 4절 표에 한 줄 | 의존성을 더하지 않는다. ⑤b의 끝낸 세트 ✓ 원·휴식 고리가 같은 부품을 쓸 수 있다 |
| 9 | 종목 추가 흐름 | 목록 시트의 내용만 바꿔 같은 시트 안에서 연다 | 닫히는 시트 위에 새 시트를 띄우면 iOS가 두 번째를 못 띄울 수 있다 |
| 10 | 유산소 숫자 칸 | 시간·거리 칸은 지금 입력칸 그대로(증감 버튼을 새로 만들지 않음) | B11 "지금 `CardioFields`" — 증감 폭이 설계서에 없다 |
| 11 | 유산소 "완료 취소" | 끝낸 뒤에도 `large` 크기 그대로, 면만 secondary | 누른 뒤 버튼 높이가 바뀌어 줄이 흔들리지 않게(UI-STANDARD 4절) |
| 12 | 다음 운동 카드 글 순서 | `ListRow` 그대로 — 이름이 위, "다음 운동"이 아래(시안은 반대) | 부품을 새로 만들지 않았다 |
| 13 | **'끝난 종목' 한 규칙**(리뷰 Important 2) | `isPendingExercise`가 본세트만 본다 — 본세트를 다 끝냈으면 남은 워밍업은 붙잡지 않고, 워밍업뿐인 종목은 전처럼 다 끝내야 끝(지휘자 결정 (가), 질문 2) | 목록 시트 "끝"·가득 찬 칸(본세트 기준)과 첫 화면 종목·"k번째"·다음 운동 카드·완료 뒤 넘어가기·탭 바 위 줄·휴식 끝 알림이 어긋났다 |

### 테스트 ↔ 항목

| PLAN 항목 | 테스트 |
|---|---|
| DS4 검증 "진행 막대의 끝낸 세트 합 = 헤더 'n세트 끝'의 n(같은 함수)" | `progress.test.ts` "속성: 칸 채움의 끝낸 세트 합 = 헤더 …", `app-scans` "진행 막대·헤더 숫자·목록 시트가 같은 셈 …" |
| DS4 검증 "목록 시트: 끝난 종목 수 = 진행 막대에서 가득 찬 칸 수" | `progress.test.ts` "속성: 목록 시트의 끝난 종목 수 = …" |
| 바꾸기 전 화면의 셈과 같다(숫자가 바뀌지 않음) | `progress.test.ts` "속성: 헤더 숫자가 바꾸기 전 운동 화면의 셈 …과 같다" |
| 끝낸 본세트/계획 본세트(워밍업 제외)·건너뜀·유산소·끝/하는 중/아직 | `progress.test.ts` 예시 5 |
| '끝난 종목' 한 규칙(결정 13) | `progress.test.ts` "속성: 화면이 다음 종목을 고르는 규칙(isPendingExercise)과 목록 시트 '끝'이 같다 …", `focusNavigation.test.ts` "본세트를 다 끝냈으면 남은 워밍업이 있어도 끝 …"·"워밍업뿐인 종목은 …" |
| 칸 색 = 주 부위(대체는 원 종목), 부위 색 옆 이름 칩 | `app-scans` "칸·고리 색은 주 부위 …" |
| 지우는 것(보기 `Segmented`·"종목 목록 n/m"·화살표) | `app-scans` "진행 막대를 누르면 목록 시트 — 옛 …이 없다" |
| 헤더 ①·B9 | `app-scans` "헤더: 보기 전환 …"(마친 뒤 제목 비우기 포함) |
| B10 | `app-scans` "종목 추가는 목록 시트 맨 아래 하나뿐 …" |
| 결정 2 | `app-scans` "목록 시트에서 줄을 누르면 하나씩 보기로 …" |
| B11 | `app-scans` "유산소 카드(B11) …" |
| ⑥ | `app-scans` "다음 운동 카드(8절 ⑥) …" |
| 고리 접근성·크기 토큰 | `app-scans` "진행 고리는 꾸밈 그림 …" |
| 화면 검증 목록(첫 세트 전·중간·워밍업·건너뜀·유산소·디로드·복귀·8개 이상·보기 전환·휴식·글자 최대·다크) | 실기기 확인 목록(아래) — RTL이 없다 |

### 결함 복원 (백업 → 결함 → 해당 테스트만 → 되돌리고 `cmp`)

| 되살린 결함 | 실패한 테스트 | 원상복구 |
|---|---|---|
| `entryProgress`가 워밍업도 셈 | `progress` 3 실패 | `cmp` 일치 |
| 건너뛴 종목도 계획에 넣음 | `progress` 3 실패 | `cmp` 일치 |
| 목록 줄을 눌러도 보기 그대로 | `app-scans` 1 실패 | `cmp` 일치 |
| 진행 막대가 따로 센 한 칸 값 | `app-scans` 1 실패 | `cmp` 일치 |
| 화면 맨 아래 "종목 추가" 되살림 | `app-scans` 1 실패 | `cmp` 일치 |
| 고리를 보이스오버에 노출 | `app-scans` 1 실패 | `cmp` 일치 |
| 완료 화면의 `headerTitle: undefined` 빠짐 | `app-scans` 1 실패 | `cmp` 일치 |
| `isPendingExercise` 옛 규칙(워밍업도 붙잡음) | `focusNavigation` 1 + `progress` 1 실패 | `cmp` 일치 |

`git status`는 결함 복원 뒤 변화 없음.

### 변이 테스트

`npm run mutation`은 이 환경에서 dry-run에서 죽는다(제약 1). ⓪d처럼 **커밋하지 않은 임시 설정**(vitest include = `src/core` 테스트 + `src/session/progress.test.ts`, mutate = `src/core/focusNavigation.ts`)으로 돌리고 임시 파일·`.stryker-tmp`는 지웠다. `src/session/progress.ts`는 `src/core` 밖이라 대상이 아니다 — 결함 복원 2건과 속성 4개로 대신했다.

| 파일 | 점수 | 잡음 | 살아남음 | 테스트 없음 | 바뀐 줄(7~12)에서 살아남음 |
|---|---|---|---|---|---|
| focusNavigation.ts | 85.51% | 59 | 10 | 0 | 0 |

살아남은 10개는 모두 이번에 안 건드린 `nextSetOf`(38~42행 — 같은 시각 `>=`, `anchor <= 0`, `at === null` 방어)다.

### 과거 판정 불변 · RELIABILITY

- 판정 함수·골든 파일은 건드리지 않았고 골든 테스트가 그대로 통과한다. `isPendingExercise`는 "다음에 무엇을 할까"만 고르고 저장 값·판정에 들어가지 않는다(R18 밖) — 바뀌는 것은 결정 13의 넘어가기 하나다.
- R7(세트 수 계산): `workoutProgress`는 세션의 세트를 셀 뿐 계획 세트를 바꾸지 않는다 — "바꾸기 전 셈과 같다" 속성.
- R11(토글 라벨): 보기 전환 라벨은 늘 동작(누르면 될 보기)이고 결과는 화면 전체로 남는다.
- R12(토큰): `size.doneMark` 크기만 더했다(색 없음). 고리·✓ 원 색은 기존 역할(`success.fill`·`onAccent`·`part.*`·`bgSurface`).

### 리뷰 반영(`/code-review high`)

| 지적 | 등급 | 반영 |
|---|---|---|
| 마친 뒤 완료 화면 헤더에 Day 이름·운동한 시간이 남는다(옵션이 합쳐짐) | Important | 고침 `0b00b57` — 완료·운동 없음 화면에서 `headerTitle: undefined` |
| '끝'이 두 규칙(목록 시트는 본세트, 다음 종목 고르기는 워밍업도) | Important | 고침 `c2fdd10` — 지휘자 결정 (가), 결정 13 |
| 막대가 종목마다 같은 폭이라 건너뛴 종목이 있으면 덜 찬 것처럼 보이고, 보이스오버 값이 칸 평균 | Nit | 남김 — 칸 = 종목은 설계서 그대로. 누르는 줄의 보이스오버 이름에 상태 글("4세트 끝 · 4세트 중")이 들어간다. 실기기 목록 |
| 막대를 누를 수 있다는 표시가 없어 종목 추가·종목 이동을 못 찾을 수 있다 | Nit | 남김 — 시안 그대로. 실기기 목록(사람이 볼 것) |
| 헤더 오른쪽 셋 + 긴 Day 이름이면 제목이 겹칠 수 있다 | Nit | 남김 — 실기기 목록 |
| 전체 보기에서 종목을 추가하면 새 종목이 화면 밖 | Pre-existing | 남김(전과 같은 동작) |

### 실행 결과

- `npm run check` 통과 — 흔적·경계·린트·knip·타입·테스트·번들 전부(머지 `372c970` 뒤).
- `Test Files  108 passed (108)` / `Tests  1869 passed (1869)` (main 1849 + 이번 20).
- `git rev-list --count origin/main..HEAD` = 6(이 기록 커밋·머지 커밋 포함).

### 실기기 확인 목록(지휘자)

라이트·다크 · 글자 크기 최대 · VoiceOver · 375pt 폭.

1. **헤더**: 제목 "Day 이름 + ⏱ 0:00"이 1초마다 오르는지, 긴 Day 이름(주차형 "3주차 · Day 2 — 하체")에서 오른쪽 버튼 셋(보기 전환·휴식·마치기)과 겹치지 않고 "…"로 끝나는지(리뷰 Nit). 마치기가 파란 알약인지. 종목이 하나면 보기 전환이 없고, 유산소만 있으면 휴식 버튼이 없는지.
2. **보기 전환**: 하나씩 ↔ 전체가 헤더 아이콘으로 바뀌는지, VoiceOver가 "전체 보기"/"하나씩 보기"를 읽는지(지휘자 결정).
3. **진행 막대**: 첫 세트 전(모두 빈 칸)·중간·워밍업 줄이 있을 때(워밍업은 채움에 안 들어감)·건너뛴 종목(빈 칸)·유산소 종목(하늘, 끝내면 가득)·디로드/복귀 세션("가볍게 하는 날 · …" 파란 글)·**종목 8개 이상**(칸이 좁아져도 보이는지)·다크에서 부위 색 칸이 바탕과 구분되는지. "n세트 끝 · m세트 중 / k가지 중 j번째"가 글자 최대에서 두 줄로 감싸지는지.
4. **목록 시트**(막대를 누름 — 누를 수 있다는 걸 알아볼 수 있는지도 사람이 본다, 리뷰 Nit): 끝 = 초록 원 ✓, 하는 중 = 부위 색 고리가 12시부터 시계 방향으로 "3/4"만큼, 아직 = 빈 고리. **고리 모양이 매끄러운지**(SVG 없이 그린 부품 — 1/4·1/2·3/4·4/5에서), 다크. 부위 칩, 보고 있는 종목 강조. 끝난 종목 수 = 가득 찬 칸 수, 시트 위 상태 글 = 막대 아래 글.
5. **목록 시트 → 줄 누름**: 하나씩 보기에서는 그 종목, **전체 보기에서는 하나씩 보기로 바뀌며 그 종목**(지휘자 결정).
6. **목록 시트 → 종목 추가**(B10): 같은 시트가 "종목 추가"(루틴 종목/유산소)로 바뀌고, 고르면 시트가 닫히며 새 종목이 보이는지. 시트가 두 번 뜨거나 안 뜨는 일이 없는지.
7. **다음 운동 카드**: 하나씩 보기에서 카드 아래 부위 그림 + 이름 + "다음 운동", 누르면 그 종목으로 가고 맨 위로 올라가는지. 마지막 남은 종목에서는 카드가 없는지. 이전/다음 화살표가 없어진 것이 불편하지 않은지(지휘자 결정).
8. **유산소 카드**(B11): 유산소 칩, 꽉 찬 56 "완료" → 누르면 "완료 취소"(같은 크기)·완료 칩, `small` "건너뛰기" → "건너뛰기 해제". 대체 후보가 있으면 머리에 교체 버튼.
9. **휴식 직접 시작**(B9): 헤더 타이머 → "휴식 직접 시작" 시트 → 휴식 막대.
10. **워밍업을 안 누른 채 마지막 본세트 완료**(결정 13 — 바뀐 동작): 하나씩 보기에서 **다음 종목으로 넘어가는지**, 목록 시트에서 그 종목이 "끝 ✓"인지, 탭 바 위 줄·휴식 끝 알림의 "다음"이 다음 종목인지.
11. **운동 마치기 → 완료 화면**: 헤더 제목이 "운동 완료"이고 Day 이름·시간이 남지 않는지(리뷰 Important 1), 오른쪽 버튼이 없는지.
12. **기록 탭에서 지난 운동 열기**(편집): 헤더 제목 "운동 기록"·공유 버튼, 진행 막대·목록 시트가 없는지(편집 화면은 그대로).

### 규칙 정비자에게 넘길 문장

- `docs/RELIABILITY.md` 새 줄 후보(방아쇠: `<Stack.Screen options>`에 새 키를 더하는 diff): "같은 화면의 다른 분기(완료·빈 화면)가 그 키를 비우는가. 옵션은 합쳐져 남는다 — `headerRight`에 이어 `headerTitle`에서 두 번째로 났다(⑤a 리뷰)."
- `agents/DESIGNER.md`: "'끝'·'완료' 같은 상태를 새 화면 표시에 정할 때, 이미 같은 말을 고르는 함수(`isPendingExercise` 등)가 있으면 그 함수와 같은 규칙인지 PLAN에 적는다" — DS4는 본세트 기준을 정했지만 다음 종목 고르기가 워밍업을 세어 리뷰에서 어긋났다.
- `agents/DESIGNER.md`: "11절 PR 나누기에서 8절 배치의 번호(①~⑦)가 모두 어느 PR에 들어가는지 확인한다" — ⑥ 다음 운동 카드가 ⑤a·b·c 어디에도 없었다.

### 하지 않은 것 · 남은 위험

- 실기기 확인(위 목록). 특히 `ProgressRing`은 그려 보지 않았다(반원 고리 두 개를 돌리는 방식 — 안드로이드 포함).
- 워밍업뿐인 종목(본세트 0)은 칸 0/0·목록 "아직"인데, 워밍업을 다 끝내면 다음 종목 고르기는 끝으로 본다 — 드문 경우라 남김.
- 흰 ✓ on `success.fill`은 다크에서 대비가 낮다(결정 20의 모양 그대로, "끝" 글자가 같이 있다).
- ⑤b·⑤c가 같은 `workout.tsx`를 고친다. 카드 머리·세트 줄은 이번에 안 건드렸다(유산소 카드 머리만 칩으로).
- 수정표 밖: `scripts/app-scans.test.mjs` "src/app/workout.tsx에 5절 표의 새 말이 있다"의 `['전체 보기', '하나씩 보기']`를 `const viewLabel = focus ? '전체 보기' : '하나씩 보기'`로 — 보기 `Segmented`를 헤더 버튼으로 옮긴 기계적 결과(말은 같다).

## PR ⑧ DS7 분석 화면 — 한 주 요약·부위 균형·운동별 추이·날짜별 기록

기준 `main` `47b46ad`(②·③ 머지) → 작업 중 `origin/main` `1e343a4`(⑦ #136·⑤a #137) 합침. `src/core`·판정 골든은 고치지 않았다(diff 0줄).

### 범위 표

| 커밋 | 한 일 | 파일 |
|---|---|---|
| `57d6154` | 선행: `partOf`·`PART_LABEL`·`dayParts`를 ⑦ `1574fe7`에서 글자 그대로(`git show 1574fe7:<경로>`) — 지휘자 지시 | `src/home/bodyRegions.ts`·테스트(합친 뒤 `main`과 diff 0) |
| `68558bd` | DS7 화면: 한 주 요약 카드·타일 둘·부위 균형·발자취 불꽃, 운동별(고르는 목록 넓히기·추이 선 하나·ⓘ·날짜별 기록 B14), `WeekBars`·`TrendChart` 세로축 지움 | `analysis.tsx`, `src/records/` `analysisModel.ts`·테스트·`ExerciseDays.tsx`(새)·`Charts.tsx`·`Footprint.tsx`, `app-scans` 한 줄 |
| `d3cdcaa` | `/code-review high` 반영(아래) | `analysisModel.ts`·테스트, `Charts.tsx` |
| `40fd3ec` | `origin/main`(⑦·⑤a) 합침 | `app-scans` 충돌 해결(DS2 낱말 줄: ⑤a의 workout 줄 + 이 PR의 analysis 줄) |
| (이 기록) | DEV-RECORD PR ⑧ 절 | 문서 1 |

순수 값은 `src/records/analysisModel.ts` 한 곳: `partBalance`·`weekChange`·`setSummary`·`exerciseDays`(+`DAY_PAGE` 12)·`analysisExercises`·`trendTitle`. 화면 소스 스캔도 `analysisModel.test.ts`에 두었다 — 동시에 도는 ④·⑤a와 `app-scans` 끝부분이 겹치지 않게.

### 화면에 보이는 변화

| 자리 | 전 | 후 |
|---|---|---|
| 한 주 요약 머리 | "최근 8주 운동 / 운동 6회" + 기간·지표 `Segmented` 두 줄 | "이번 주" + **"3번 운동했어요"** + 칩(늘면 초록 ↑ "지난주보다 1번 더", 같으면 회색 "지난주와 같아요", 줄면 없음) + "8주 동안 목표(주 3번)를 4번 채웠어요", 오른쪽 ⓘ |
| 주별 막대 | 모두 같은 파랑, 세로축 눈금, 위 선택 칸, 아래 "점선 · 목표 3회" | 이번 주만 `accent.fill`, 지난 주 `chart.past`, 값은 막대 위 숫자, 0인 주 낮은 회색 줄, 차트 왼쪽 위 칩 "목표 3번" + 점선, 마지막 눈금 "이번 주". 세로축·선택 칸 없음 |
| 기간 | `Segmented` "최근 4주·8주·12주" | 카드 아래 `small` 버튼 세 개 "4주·8주·12주"(고른 것 채움 + 선택 상태) |
| 세트·무게 | 지표 `Segmented`로 막대를 바꿔 봄 | `StatTile` 둘 "끝낸 세트 64 ↑12세트" · "들어 올린 무게 18,486kg ↑1,250kg", 아래 비유 한 줄(`volumeAnalogy`) |
| 부위 균형(새) | 없음 | "등 운동을 가장 많이 했어요" + 부위 색 가로 누적 막대 + 부위 칩(점 + "등 38%"). 이번 주 끝낸 세트가 없으면 카드 없음 |
| 발자취 | 칩 "n주 연속"(accent) | 같은 칩에 작은 불꽃(`streak` 톤 + flame 아이콘), 카드는 맨 아래로 |
| 운동별 고르기 | 근력 A·B 종목만 | 기록이 있는 모든 종목(유산소·코어 방식·대체 수행·루틴에서 빠진 종목) — 루틴 순서 |
| 운동별 추이 | 지표 `Segmented` 세 개(가장 잘한 세트·들어 올린 무게·최대 무게(추정)) | 제목 문장("벤치프레스 최대 무게(추정)가 4.7kg 늘었어요") + ⓘ + 선 하나(**최대 무게(추정)** — 후속 `28223c1`, 사람 결정). 점 설명은 그날 e1RM이 가장 큰 실제 세트("90kg × 10회"). 세로축 없음, 처음·가장 높은·마지막 점에만 값 글자. e1RM 점이 하나도 없는 종목(늘 13회 이상만 한 무게 운동)은 예전 가장 잘한 세트 무게 선(후속 `ea160e7`). 유산소·코어 방식·어시스티드·맨몸 종목은 차트 없음 |
| 날짜별 기록(새, B14) | 없음(⓪b가 기록 '종목별' 탭을 지움) | `Section` "날짜별 기록": 날짜(caption) · 세트 요약("60kg × 8 · 8 · 7", 유산소 "30분 · 5km") · 통증 날 빨간 점 + "통증" · 메모 한 줄. 누르면 그날 기록 상세(기록 탭과 같은 `/workout?id=`). 최근 12줄, `small` "더 보기"로 12줄씩 |
| 몸무게 탭 | 추이 차트에 세로축 눈금 | 같은 `TrendChart`라 세로축이 없어지고 처음·가장 높은·마지막 점에만 값(6절 규칙이 부품에 있다) |

### 설계서와 다르게·설계서에 없어 정한 것 (지휘자 답 `msg_69e1d926c46f` — 세 곳 모두 추천안)

| # | 자리 | 정한 것 | 이유 |
|---|---|---|---|
| Q1 | 운동별 추이 선의 값 | **사람 결정(2026-12-14, 후속 `28223c1`·`51a99de`)**: 선 = **최대 무게(추정)** — ⓪d `strengthTrend` 점의 e1RM(`derive.e1rm` 그대로, 12회 상한·1회 = 무게, 새 식 없음). 점 설명은 그날 e1RM이 가장 큰 실제 세트 "90kg × 10회". 13회 이상만 한 날·0kg만 한 날은 점을 뺀다(`e1rmTrend`). e1RM 점이 하나도 없으면 예전 가장 잘한 세트 무게 선(`exerciseTrend` — `strengthTrend` `topWeight` 그대로, 0kg 날 뺌, 후속 `ea160e7`), 그것도 없으면 카드 없이 날짜별 기록만. 제목: e1RM이 늘면 "벤치프레스 최대 무게(추정)가 nkg 늘었어요", 아니면 판단 없이 마지막 점 설명 "벤치프레스 90kg × 10회". ⓘ "최대 무게(추정)가 뭔가요?" | 처음(PR #138)은 지휘자 답대로 최고 세트의 무게(`topWeight`)로 그렸는데, 사람이 Q1을 다시 골랐다. 6절 제목 예는 kg인데 옛 '가장 잘한 세트' 지표는 `topLoad`(kg·회)였던 모순은 이 결정으로 풀렸다 |
| Q2 | 감각(B) 종목 차트 | **주력·감각 모두 차트**, 유산소·코어 방식·어시스티드만 목록만(+ 리뷰 반영: 늘 0kg인 맨몸 종목도 목록만) | DS7 "유산소·B 종목은 목록만"보다 사람 결정(2026-12-11, ⓪c — B 추이 늘 보임)이 우선 |
| Q3 | 한 주 요약의 ⓘ·비유 | **`StatTile`(src/ui)은 고치지 않는다.** ⓘ는 한 주 요약 카드 머리("이번 주" 오른쪽) → "들어 올린 무게가 뭔가요?"(칩 `세트 × 횟수 × 무게`, "줄어드는 주도 있어요. 쉬어 가는 주예요."). 비유는 타일 줄 바로 아래 한 줄, 두 타일 모두 변화 칩 | `StatTile`에 제목 옆 ⓘ·추가 줄 자리가 없고, ④·⑤a와 `src/ui`가 겹치지 않게 |
| 4 | 추이 카드 ⓘ("나머지 둘은 ⓘ 안에서") | "가장 잘한 세트가 뭔가요?" — 칩 `들어 올린 무게 = 세트 × 횟수 × 무게`·`최대 무게(추정)`, 문장 ① 고르는 규칙(⓪d) ② 마지막 날의 들어 올린 무게·최대 무게(추정) 값 | 지운 지표 둘을 정의와 값으로 ⓘ에 남긴다 |
| 5 | 목표 칩 자리 | 점선 바로 위가 아니라 **차트 왼쪽 위 자기 줄**(리뷰 Important 3) | 점선 위에 두면 목표만큼 한 첫 주들의 막대 위 숫자를 가리고 그림 밖으로 나간다 |
| 6 | 부위 균형 0% 칸 | 반올림해 0%가 되는 부위는 칩·막대를 그리지 않는다(합 100 그대로, 리뷰 Nit) | "코어 0%" 칩은 코어를 했다는 사실과 어긋나 보인다 |
| 7 | 세트 요약 꼴 | 무게가 같은 세트는 횟수만 이어 "60kg × 8 · 8 · 7", 무게가 바뀌면 " / ", 0kg은 "12 · 10회", 어시스티드는 "보조 20kg × 8" | 설계서 예시 한 꼴만 있었다. 기존 표기(완료 보고 "보조"·0kg 무게 생략)를 따름 |
| 8 | 통증 점 | 빨간 점 + "통증" 글자 | 의미색은 글자와 같이(UI-STANDARD 3) |
| 9 | 기본 종목 | 고른 적이 없으면 차트가 있는 첫 종목(없으면 첫 종목) | 루틴 첫 줄이 유산소면 차트 없는 화면부터 보이게 된다 |

### 테스트 ↔ 항목

| PLAN 항목(DS7 검증) | 테스트(`src/records/analysisModel.test.ts`, 40) |
|---|---|
| 부위 비율의 합은 언제나 100(0.5 세트 섞여도), 순서를 바꿔도 같다, 빈 주는 카드 숨김 | "partBalance — …" 7(속성 2 — fast-check, weeklyVolume 실제 값 2, 0% 칸, 나머지) + 스캔 "부위 균형은 이번 주 끝낸 세트 …" |
| 부위 균형 = `weeklyVolume(...).sets`(계획 `muscleSets` 아님) | 스캔 "부위 균형은 이번 주 끝낸 세트(weeklyVolume(...).sets)에서 …" |
| "지난주보다" 칩: 늘면 초록 ↑, 같으면 회색, 줄면 없음 | "weekChange — …" 4 |
| B14 줄 수 = `exerciseHistory` 길이(최근 12, 더 보기) | "exerciseDays — …" "줄 수 = …", "더 보기는 12줄씩 …" |
| 통증 점·메모 줄이 그날 기록과 맞다 | "통증 점·메모 줄은 그날 기록과 맞다" |
| 유산소 종목 → 차트 없이 목록만 | "analysisExercises — …" "유산소·코어 방식 종목도 고를 수 있다 …", "유산소는 30분 · 5km …" |
| 대체 운동으로 한 날도 그 대체 종목 목록에(기록 키 기준) | "대체 운동으로 한 날도 그 대체 종목 목록에 있다 …" |
| 운동별 추이 점 = ⓪d `strengthTrend` 그대로, 선 하나 | 스캔 "운동별: 고르는 목록은 analysisExercises …"(`picked.chart ? strengthTrend(...)`·`value: point.topWeight`·지표 없음) |
| 제목은 결론 문장 | "trendTitle — …" 6(속성: "늘었어요"는 언제나 e1rm이 는 때만) |
| 한 카드에 선택 하나·기간 칩·이번 것만 진하게·0인 주·목표 칩·세로축 없음 | 스캔 "한 주 요약: …", "제목은 결론 문장 …", "WeekBars: …", "TrendChart: …" |
| 타일 둘 + 비유 | 스캔 "끝낸 세트·들어 올린 무게는 차트 없이 StatTile 둘 …" |
| 날짜 줄 누르기 → 기록 상세 | 스캔 "날짜별 기록: …"(기록 탭과 같은 `router.push({ pathname: '/workout', params: { id } })`) |
| 발자취 연속 주 불꽃 | 스캔 "발자취: 연속 주 칩에 작은 불꽃" |
| R17 새 전체 세션 조회 없음 | 스캔 "R17: …"(화면·모델이 `db`·`platform`을 가져오지 않는다 — `useRecords`의 `tables`만) |
| 화면 검증(기록 1주뿐·12주 모두 0·목표선 위아래·다크·글자 최대·날짜 줄 → 상세 → 뒤로) | 실기기 확인 목록(아래) |

### 결함 복원 (백업 → 결함 → 해당 테스트만 → 되돌리고 `cmp`)

| 되살린 결함 | 실패한 테스트 | 원상복구 |
|---|---|---|
| `partBalance` 나머지 줄 지움 | 합 100 속성, "1:1:1 → 34·33·33" | `cmp` 같음 |
| 줄어도 "지난주와 같아요" 칩 | "줄면 칩 없음" | 같음 |
| 세트 요약에서 같은 무게 묶기 없음 | `setSummary` 3 | 같음 |
| 날짜 줄에 메모 안 붙임 | "통증 점·메모 줄은 그날 기록과 맞다" | 같음 |
| 모든 종목 `chart: true` | 유산소·코어, 어시스티드 | 같음 |
| 제목이 첫 점 대신 직전 점과 비교 | "무게가 늘면 …2.5kg 늘었어요" | 같음 |
| 제목의 e1rm 잣대 지움(리뷰 반영분) | "60kg × 12 → 62.5kg × 3", "늘었어요는 언제나 …" 속성 | 같음 |
| 맨몸 종목 차트 막이 지움 | "무게를 단 적이 없는 맨몸 종목 …" | 같음 |
| 0% 칸 남김 | "0%로 반올림되는 칸은 그리지 않는다" | 같음 |
| 화면: 부위 균형을 루틴 `muscleSets`로 | 스캔 "부위 균형은 이번 주 끝낸 세트 …" | 같음 |
| `WeekBars` 모든 막대 같은 파랑 | 스캔 "WeekBars: 이번 주만 accent.fill …" | 같음 |

변이 테스트: 대상 없음(`src/core`를 바꾸지 않았다). 과거 판정 불변: 판정 함수·골든 파일 diff 0줄, 골든 테스트 그대로 통과.

### `/code-review high` 지적과 처리

| 등급 | 지적 | 처리 |
|---|---|---|
| Important | 제목이 무게만 비교해, e1rm으로 고른 최고 세트가 나빠졌는데 "늘었어요"라 할 수 있다(60×12 → 62.5×3) | 고침(`d3cdcaa`) — "늘었다"는 e1rm이 늘 때만. **선**은 Q1 결정대로 무게라 100×3 → 90×10은 선이 내려간다(남은 위험) |
| Important | 맨몸(0kg) 종목에 쓸모없는 0kg 선·틀린 제목 | 고침 — 무게를 단 적이 없으면 목록만 |
| Important | "목표" 칩이 점선 위에서 막대 위 숫자를 가리고 그림 밖으로 나감 | 고침 — 차트 왼쪽 위 자기 줄 |
| Nit | 0% 부위 칩 | 고침 |
| Nit | ⓘ가 들어 올린 무게 타일이 아니라 횟수 카드 머리에 있다 | 그대로 — Q3 지휘자 결정. 실기기에서 본다 |
| Nit | 타일 칩 "↑12세트"에 "지난주보다"가 없다(보이스오버에서 뜻이 모호) | 그대로 — 시안 꼴(좁은 타일). 실기기에서 본다 |
| Pre-existing | 한 주 요약은 고른 루틴의 세션만, 발자취는 모든 세션 | 그대로 — 지금 동작(옛 "운동 N회"도 루틴별). 아래 남은 위험 |

### 실행 결과

- `npm run check` 통과: 흔적·경계·린트·knip·타입·테스트·번들 7개 모두 통과.
- 테스트: `Test Files  109 passed (109)` · `Tests  1909 passed (1909)`(합친 뒤). 이 PR이 더한 테스트: `analysisModel.test.ts` 40, `bodyRegions.test.ts` 11(⑦과 같은 내용).
- `npm run typecheck` 통과. `git rev-list --count origin/main..HEAD` = 5(커밋 4 + 합침 1, 이 기록 포함).

### 실기기 확인 목록 (지휘자)

**한 주 요약**
1. ★ 제목 "n번 운동했어요" + 칩 세 갈래: 지난주보다 늘었을 때 초록 ↑ "지난주보다 1번 더", 같을 때 회색 "지난주와 같아요", 줄었을 때 칩 없음.
2. 주별 막대: 이번 주만 진한 파랑, 지난 주 옅은 파랑, 값은 막대 위, 0인 주 낮은 회색 줄, 마지막 눈금 "이번 주". 세로축 숫자 없음.
3. ★ 목표 칩 "목표 3번"이 차트 왼쪽 위 자기 줄에 있고 막대 위 숫자를 가리지 않는다. 점선이 목표 높이에 있다 — 목표보다 높은 주·낮은 주가 섞인 데이터에서.
4. 기록 1주뿐 / 12주 모두 0(막대가 모두 회색 줄, "0번 운동했어요", 칩 "지난주와 같아요").
5. 기간 칩 4주·8주·12주: 고른 것 채움, 12주에서 막대·눈금 글자가 겹치지 않는다.
6. ★ ⓘ 자리(Q3): "이번 주" 오른쪽 ⓘ → "들어 올린 무게가 뭔가요?" 시트(칩 `세트 × 횟수 × 무게`, 문장 둘, 닫기). 카드와 시트 제목이 엇갈려 보이지 않는지 사람이 본다.
7. ★ 타일 둘(Q3): "끝낸 세트" · "들어 올린 무게 …kg" + 변화 칩, 그 아래 비유 한 줄. 좁은 폭(375pt)·글자 최대에서 칩·숫자가 넘치지 않는지. 보이스오버가 칩을 "↑12세트"로만 읽는 것이 괜찮은지.
8. 부위 균형: 제목 "등 운동을 가장 많이 했어요", 누적 막대 색과 칩(점 + "등 38%") 순서가 맞는지, 이번 주 운동이 없으면 카드가 없는지. 보조 부위가 섞인 주(소수 세트)에서도 합이 100인지.
9. 발자취 맨 아래, 2주 이상 연속이면 칩에 작은 불꽃.

**운동별**
10. 고르는 목록에 유산소·코어 방식·대체 수행 종목이 보인다(검색 포함). 처음 열면 차트가 있는 첫 종목.
11. ★ 추이 제목 두 갈래(Q1 사람 결정): 최대 무게(추정)가 는 종목 "…최대 무게(추정)가 nkg 늘었어요"(무게를 내리고 횟수를 늘린 경우 포함), 그 밖 "벤치프레스 90kg × 10회".
12. 추이 선 하나(최대 무게(추정), 단위 kg), 세로축 없음, 처음·가장 높은·마지막 점에만 값. 점을 누르면 위 칸에 그날 e1RM과 "90kg × 10회".
13. 추이 ⓘ "최대 무게(추정)가 뭔가요?" — 공식 칩 둘, 마지막 날 가장 잘한 세트·들어 올린 무게.
14. 유산소 종목 → 차트 없이 날짜별 기록만("30분 · 5km"). 맨몸·코어 방식 종목도 목록만.
15. 날짜별 기록: 세트 요약, 통증 날 빨간 점 + "통증", 메모 한 줄. 13개 이상이면 "더 보기" → 12줄 더.
16. ★ 날짜 줄 누르기 → 그날 기록 상세(운동 화면) → 뒤로 → 분석 운동별로 돌아온다.
17. 몸무게 탭: 추이 차트에 세로축이 없어지고 값 글자 셋 — 예전보다 읽기 어렵지 않은지.
18. 다크·글자 최대·동작 줄이기: 막대 위 숫자 겹침, `chart.past` 막대가 다크 카드에서 읽히는지.

### 규칙 정비자에게 넘길 문장

- `agents/PLAN-REVIEWER.md`(설계 검토 점검 목록): "화면 설계가 기존 지표 이름(예: '가장 잘한 세트')을 새 단위의 문장(예: 'kg 늘었어요')에 쓰면, 그 지표가 지금 코드에서 무엇을 재는지(`topLoad` = kg·회)와 단위가 맞는지 대조한다 — v2.9 DS7 6절."
- `agents/PLAN-REVIEWER.md`: "설계서 문장이 사람 결정(16절·⓪ 시리즈 결정)과 다른 동작을 적으면(예: DS7 'B 종목은 목록만' vs ⓪c 'B 추이 늘 보임') 검토에서 Important로 잡는다."

### 하지 않은 것 · 남은 위험

- 실기기 확인(위 목록). 화면 스냅숏은 없다(RTL 없음 — 순수 함수와 소스 스캔으로 잠갔다).
- ~~추이 선은 최고 세트의 무게라 100kg × 3 → 90kg × 10에서 내려간다~~ — 후속에서 선을 최대 무게(추정)로 바꿔 풀렸다(사람 결정).
- 한 주 요약·부위 균형·운동별은 고른 루틴의 세션만, 발자취는 모든 세션(기존 동작). 이번 주에 루틴을 바꾸면 "n번 운동했어요"와 발자취 칸 수가 다를 수 있다.
- 날짜 줄 날짜는 "12월 7일 (일)"로 해를 적지 않는다(`calendarDayLabel`) — 1년 넘은 기록은 해가 안 보인다.
- 수정표 밖: `scripts/app-scans.test.mjs` "… 5절 표의 새 말이 있다"의 analysis 줄에서 `'가장 잘한 세트'` → `title="가장 잘한 세트가 뭔가요?"`(DS7이 지표 `Segmented`를 지워 ⓘ로 옮김 — PLAN 변경의 기계적 결과).

### PR ⑧ 후속 — 추이 선 = 최대 무게(추정)(사람 결정) · 분석 주 목표 = 오늘 탭 값

#138이 머지된 뒤 같은 브랜치에 더한 커밋(지휘자가 후속 PR로 연다).

| 커밋 | 한 일 | 파일 |
|---|---|---|
| `28223c1` | Q1 사람 결정: 추이 선 = 최대 무게(추정), 13회 이상만 한 날 점 빼기(`e1rmTrend` — `strengthTrend`를 걸러내기만, 새 식 없음), 제목 두 갈래, 점 설명 `bestSetText`("90kg × 10회"), ⓘ 글. 한 주 요약 주 목표를 `routine.weeklySessions ?? routine.days.length`로 | `src/core/analysis.ts`(함수 하나 더함), `analysisModel.ts`·테스트, `analysis.tsx`, `app-scans` 한 줄 |
| `51a99de` | `/code-review high` Important: 0kg(맨몸)만 한 날도 점을 뺀다(띠를 찬 날과 섞이면 "띠 무게만큼 늘었어요"가 되던 것) | `analysis.ts`, `analysisModel.ts`·테스트 |
| (이 기록) | 이 절과 위 Q1 줄·화면 변화·실기기 목록 고침 | 문서 1 |

**주 목표 어긋남(실기기, 지휘자 전달).** 분석은 "목표 3번"인데 오늘 탭 이번 주 카드는 "0 / 4회"였다. 코드로 본 값: 오늘 탭(`homeModel.ts` `week.target`)과 완료 화면(`weekGoal`)은 `routine.weeklySessions ?? routine.days.length`(루틴 타입 주석: "없으면 Day 수를 주 목표로 본다"), 분석은 `routine.rules.deloadMinSessionsPerWeek`(디로드 셈에서 빼는 주의 기준 3 — 판정 규칙 값)를 목표선·"목표를 n번 채웠어요"에 쓰고 있었다. 오늘 탭 쪽이 앱의 주 목표라 분석을 그 식으로 고쳤다. 분석에서 이 값은 표시(목표선·`weeklyBars.met` 셈)에만 쓰이고 판정 함수(`deloadMinSessionsPerWeek`를 쓰는 디로드 셈)는 그대로다. `homeModel.ts`는 ④가 고치는 중이라 건드리지 않고 같은 식을 옮겼다(스캔이 두 곳의 식이 같은지 본다).

**과거 표시가 바뀌는 곳(R18 성격, 판정은 불변).** 지난 주들의 "목표(주 n번)를 k번 채웠어요"와 목표선 높이가 새 목표로 다시 계산된다 — 예: Day 5개·`weeklySessions` 없는 루틴에서 주 3번 한 사람은 "목표(주 3번)를 8번" → "목표(주 5번)를 0번". 오늘 탭이 처음부터 이 목표로 "0 / 5회"를 보여 왔으므로 두 화면이 맞춰지는 것이다. 저장 값·판정은 바뀌지 않는다.

**테스트 ↔ 항목**

| 항목 | 테스트(`analysisModel.test.ts`, 44) |
|---|---|
| 점 = ⓪d 최고 세트와 그 e1RM(`derive.e1rm` 그대로), 1회 = 무게 | "e1rmTrend — …" "점은 ⓪d 최고 세트 …", "1회 세트는 …" |
| 13회 이상만 한 날 점 빼기(12회 세트가 있으면 남음) | "13회 이상만 한 날은 점을 뺀다 …" |
| 0kg만 한 날 점 빼기(리뷰) | "0kg(맨몸)만 한 날은 점을 뺀다 …" |
| 점이 없으면 차트 없이 목록만 | "무게를 단 적이 없는 맨몸 종목 …"(13회 이상만 한 종목은 아래 `ea160e7`로 무게 선) |
| 제목: e1RM이 늘면 "…nkg 늘었어요", 아니면 마지막 점 설명 | "trendTitle — …" 4(속성: "늘었어요" ⇔ e1RM이 늘었다) |
| 선 = e1RM·점 설명·ⓘ 글 | 스캔 "운동별: …"(`value: point.e1rm, detail: bestSetText(point)`·공식 칩), `app-scans` DS2 줄 |
| 주 목표 = 오늘 탭 값 | 스캔 "주 목표는 오늘 탭 이번 주 카드와 같은 값 …"(`analysis.tsx`·`homeModel.ts` 두 식, `deloadMinSessionsPerWeek` 없음) |

**결함 복원**

| 되살린 결함 | 실패한 테스트 | 원상복구 |
|---|---|---|
| `e1rmTrend` 걸러내기 지움 | "13회 이상만 한 날 …"(당시 "13회 이상만 한 종목 …"도 — `ea160e7`에서 무게 선 테스트로 바뀜) | `cmp` 같음 |
| 12회 경계 `<=` → `<` | "13회 이상만 한 날 …", "근력 종목은 추이 차트가 있다"(감각 종목 12회) | 같음 |
| 0kg 걸러내기 지움 | "0kg(맨몸)만 한 날 …", "무게를 단 적이 없는 맨몸 종목 …" | 같음 |
| 제목 `>` → `>=` | "같거나 줄면 …", "늘었어요는 언제나 …" 속성 | 같음 |
| 주 목표를 `deloadMinSessionsPerWeek`로 | 스캔 "주 목표는 오늘 탭 …" | 같음 |
| 선을 `topWeight`로 | 스캔 "운동별: …" | 같음 |

**변이 테스트.** `npm run mutation`은 제약 1대로 dry-run에서 죽었다(drizzle `.sql` 파싱). ⓪d·⑤a처럼 **커밋하지 않은 임시 설정**(vitest include = `src/core` 테스트 + `src/records/analysisModel.test.ts`, mutate = `src/core/analysis.ts`, `ignorePatterns`에 drizzle)으로 돌리고 임시 파일·`.stryker-tmp`는 지웠다.

| 파일 | 점수 | 잡음 | 살아남음 | 테스트 없음 | 바뀐 줄(60~67)에서 살아남음 |
|---|---|---|---|---|---|
| analysis.ts | 90.71% | 126(+timeout 1) | 12 | 1 | 0 |

살아남은 12개는 이번에 안 건드린 줄(45 최고 세트 `>`/`>=` 같은 값, 98~113 `strengthRecordKeys` 방어·정렬, 129·138, 171~182 `weeklyWorkload`)이다.

**`/code-review high` 지적과 처리**

| 등급 | 지적 | 처리 |
|---|---|---|
| Important | 맨몸 날과 띠를 찬 날이 섞이면 선이 0으로 떨어지고 제목이 "띠 무게만큼 늘었어요" | 고침(`51a99de`) |
| Important | 지난 주들의 "목표를 n번 채웠어요"가 새 목표로 다시 계산된다(REVIEW 1.2) | 지휘자 지시(오늘 탭 값으로 맞춘다)대로 두고 위 "과거 표시가 바뀌는 곳"에 적었다 — 판정 함수·저장 값은 그대로 |
| Nit | 주 목표 식이 세 곳(`analysis.tsx`·`homeModel.ts`·`routines.tsx`)에 복사돼 있다 | 그대로 — `homeModel.ts`는 ④가 고치는 중. ④ 머지 뒤 core 함수 하나(`weeklyTarget(routine)`)로 모으기를 남은 일로 |
| Nit | 늘 12회를 넘게 하는 무게 운동(사이드 레이즈 7kg × 15)은 차트가 없어진다 | 사람 결정으로 고침 — `ea160e7` 무게 선(아래) |
| Pre-existing | 모든 세트 e1RM이 같으면(0kg) 첫 세트를 최고 세트로 고른다 | 0kg 날을 빼서 이 선에서는 나오지 않는다. `strengthTrend`는 판정 쪽이라 그대로 |

**실행 결과.** `npm run check` 통과(흔적·경계·린트·knip·타입·테스트·번들 7개). `Test Files  109 passed (109)` · `Tests  1913 passed (1913)`. `git rev-list --count origin/main..HEAD` = 3(이 기록 포함). `origin/main`(#138 머지 `7c281f4`)의 트리는 `dcf472a`와 같아 합치지 않았다.

**실기기 확인 목록(더함)**
19. ★ 주 목표: 분석 한 주 요약의 "목표 n번"·"목표(주 n번)"가 오늘 탭 이번 주 카드 "0 / n회"의 n과 같다(같은 루틴을 고른 상태).
20. ★ 추이 선이 최대 무게(추정)이고 단위 kg — 100kg × 3 → 90kg × 10처럼 무게를 내리고 횟수를 늘린 기록에서 선이 오르고 제목이 "…최대 무게(추정)가 nkg 늘었어요".
21. 13회 이상만 한 날은 최대 무게(추정) 선에 점이 없고 날짜별 기록에는 그날이 있다. 늘 13회 이상만 하는 종목(사이드 레이즈 등)은 가장 잘한 세트 무게 선(아래 22).

**남은 위험**
- ~~늘 12회를 넘게 하는 무게 운동은 추이 차트를 잃는다~~ — `ea160e7`에서 무게 선으로 풀렸다.
- 주 목표 식이 세 곳에 있다(위 Nit) — ④ 뒤에 한 함수로.
- 지난 주의 "목표를 채운 주" 수가 바뀌어 보인다(위 "과거 표시").

### PR ⑧ 후속 2 — e1RM 점이 없는 종목은 가장 잘한 세트 무게 선(사람 결정)

| 커밋 | 한 일 | 파일 |
|---|---|---|
| `ea160e7` | `exerciseTrend`: e1RM 점(`e1rmTrend`)이 하나라도 있으면 최대 무게(추정)만, 하나도 없으면(늘 13회 이상만 한 무게 운동) 예전 선 — `strengthTrend`의 `topWeight` 그대로(새 식 없음), 0kg 날 뺌. 제목: 무게 선은 무게가 늘 때만 "…가장 잘한 세트 무게가 nkg 늘었어요", 아니면 마지막 점 설명 "12kg × 15회". ⓘ "가장 잘한 세트 무게가 뭔가요?" — "12회 넘게 한 세트만 있어 무게로 보여 줘요." 한 줄(처음 커밋은 "13회 넘게" — 지휘자가 바로잡음, 후속 3) | `analysisModel.ts`·테스트, `analysis.tsx`, `app-scans` 한 줄(ⓘ 제목이 상수로 옮겨 `'최대 무게(추정)가 뭔가요?'`로) |
| (이 기록) | 이 절과 위 Q1·화면 변화·실기기·남은 위험 줄 | 문서 1 |

**테스트 ↔ 항목**(`analysisModel.test.ts` 48): "exerciseTrend — …" 4(e1RM 점이 있으면 e1RM만·없으면 무게 선 = `strengthTrend` 그대로·무게 선도 0kg 날 뺌·13회 이상만 한 무게 운동도 차트 있음), "trendTitle — …" "무게 선: …"(늘면 / 같으면 / 무게가 줄고 횟수가 늘면 마지막 점 설명), 스캔 "운동별: …"(`value: byWeight ? point.topWeight : point.e1rm`·ⓘ 한 줄).

**결함 복원**

| 되살린 결함 | 실패한 테스트 | 원상복구 |
|---|---|---|
| 무게 선 대체 없음(점 `[]`) | "하나도 없으면 … 무게 선", "무게 선에서도 0kg 날은 뺀다", "13회 이상만 한 무게 운동도 차트가 있다" | `cmp` 같음 |
| 무게 선에 0kg 날 남김 | "무게를 단 적이 없는 맨몸 종목 …", "무게 선에서도 0kg 날은 뺀다" | 같음 |
| 무게 선 제목을 e1RM으로 판단 | "무게 선: …" | 같음 |
| 화면이 무게 선에서도 e1RM 값 | 스캔 "운동별: …" | 같음 |

변이 테스트: 대상 없음(`src/core`를 이번에 바꾸지 않았다 — `exerciseTrend`는 `src/records`).

**`/code-review high` 지적과 처리**

| 등급 | 지적 | 처리 |
|---|---|---|
| Important | 기록 전체에 12회 이하 날이 하루라도 있으면 e1RM 선으로 바뀌어, 그 하루(1년 전 8kg × 12)만 점으로 남고 최근 40번의 15회 기록이 선에 없다 | 그대로 — 사람 결정 문장("e1RM 점이 하나라도 있으면 지금대로 e1RM만") 그대로다. 지휘자에게 알렸다(남은 위험) |
| Important | 표시하지 않은 0kg 세트(≤12회) + 무게 세트(13회 이상)인 날은 `strengthTrend`가 0kg 세트를 최고 세트로 골라 두 선 모두에서 빠진다 | 그대로 — 최고 세트는 ⓪d `strengthTrend`가 고르고 화면이 다시 고르지 않는다(DS7). 남은 위험 |
| Nit | ⓘ 글 "13회 넘게"는 실제 기준(13회 이상 = 12회 초과)과 한 끗 다르고, 무게 값을 설명하지 않는다 | 글은 고침(후속 3 — "12회 넘게"). 무게 값 설명은 더하지 않음(한 줄 지시) |
| Nit | 주 목표 식이 두 곳 | ④ 뒤로(지휘자 지시) |
| Nit | 무게 선의 점은 그날 e1RM 최고 세트의 무게라 그날 가장 무거운 무게보다 낮을 수 있다(13kg × 13, 10kg × 30 → 10kg) | 그대로 — "전에 쓰던 `topWeight` 계산을 다시 쓴다"(사람 결정) |

**실행 결과.** `npm run check` 통과(7개). `Test Files  109 passed (109)` · `Tests  1917 passed (1917)`.

**실기기 확인(더함)**
22. ★ 늘 13회 이상만 하는 무게 운동(사이드 레이즈 7kg × 15 등): 차트가 가장 잘한 세트 무게 선(kg), 제목 "…가장 잘한 세트 무게가 nkg 늘었어요" 또는 "12kg × 15회", ⓘ 한 줄.
23. 같은 종목에 12회 이하 날이 하루 생기면 선이 최대 무게(추정)로 바뀌고 13회 이상 날이 선에서 빠진다 — 사람이 괜찮은지 본다(리뷰 Important 1).

**남은 위험**
- 12회 이하 날이 하루만 있어도 그 종목 선 전체가 최대 무게(추정)가 되어 13회 이상 날들이 선에서 사라진다(사람 결정 문장대로, 위 Important 1).
- 0kg 세트(워밍업 표시 없이 ≤12회) + 무게 세트(13회 이상)를 한 날은 두 선 모두에서 빠진다(⓪d 최고 세트 고르기, 위 Important 2).
- ~~ⓘ "13회 넘게"는 기준과 한 끗 다르다~~ — 후속 3에서 "12회 넘게"로 고쳤다.

### PR ⑧ 후속 3 — ⓘ 글 기준 맞춤

지휘자가 준 ⓘ 글 "13회 넘게"가 실제 기준(13회 이상 = 12회 초과, `E1RM_MAX_REPS`)과 어긋나 **"12회 넘게 한 세트만 있어 무게로 보여 줘요."**로 고쳤다(`analysis.tsx` 한 줄, 스캔 `analysisModel.test.ts` "운동별: …" 기대값 한 줄). 리뷰 Important 둘(12회 이하 날 하루로 선 전체가 e1RM이 됨 · 0kg 세트 섞인 날 빠짐)은 지휘자 지시대로 남은 위험으로 둔다.


## PR ④ DS3 오늘 화면 — hero·말풍선·이번 주 카드·백업 작은 카드·회복·식단 타일·"왜 이 운동이에요?"

기준 `Joyanggi/v2.9-pr3-words` `6185ed9`(③ — 작업 중 `main`에 머지됐다). 작업 중 `origin/main`을 두 번 합쳤다: `6f9e75c`(⑦ #136 — 지휘자 결정 4의 탄단지 막대를 붙이려고, 지휘자 승인), `a0adc45`(⑤a #137·⑧ #138 — `app-scans` 충돌을 풀려고). 설계서 PLAN v2.9 8절 "오늘"·10절 DS3·11절 ④·12절, 20절 H1 = B. **11절의 ④a/④b로 나누지 않았다** — hero·말풍선(④a)과 회복 타일·지도·시트(④b)가 같은 `homeModel.ts`·`index.tsx`를 고쳐 나누면 같은 줄을 두 번 고친다. 대신 커밋을 core → 부위 → 화면 → 테스트로 나눴다. **실기기 빌드·설치·조작은 하지 않았다** — 확인 목록만 아래에 있다.

### 범위 표

| 커밋 | 한 일 | 파일 |
|---|---|---|
| `506eec0` | `dayPlanSummary(day, setPct)` — hero "n가지 운동 · n세트 · 약 n분"(분 공식은 `bd05295`에서 바꿈) | `src/core/setPlan.ts`, 테스트(새) |
| `2db1e4c` | `partOf`·`PART_LABEL`·`dayParts`를 ⑦ `1574fe7`에서 글자 그대로(**⑦과 겹침** — 지휘자 지시, 합친 뒤 `main`과 diff 0) | `src/home/bodyRegions.ts`·테스트 |
| `985a95e` | 오늘 화면 전체(아래 "화면에 보이는 변화"), `homeModel` 새 칸(`plan`·`bubbles`·`backup`·`diet`·`recoveryTile`), `dayPlanParts`(hero 부위 칩), `WeekDots` 새 모양, 근육 지도 범례 세 칸·`setCountText`, 부품 손질(`badgeLook` hero 칩·`Badge leading`·`PartIcon tint`·`Bubble mascot`·`Screen subtitle`), UI-STANDARD 두 줄 | 화면 1, `src/home` 6, `src/ui` 7, 테스트 4, 문서 1 |
| `99e431b` | 테스트 보강(볼륨 소수 세트·섞인 증량·감량 제목·다 회복된 부위·부위 칩 세트 순서) | 테스트 2 |
| `5abaa00` | 1차 리뷰 반영(아래) — 식단 타일 모르는 값 "–", 운동을 끝까지 한 루틴에서 "왜 이 운동이에요?" 숨김, "0세트" 생략 | 화면 1, `homeModel`·테스트, `app-scans` |
| `6f9e75c` | `origin/main`(⑦) 합침 | — |
| `4c78401` | 오늘 식단 타일 탄단지 막대 — 지휘자 결정 4(⑦이 먼저 머지됨) | 화면 2(`diet.tsx`는 `MACRO_LABEL` 옮김만), `mealLook.ts`, `homeModel`·테스트, `app-scans` |
| `5fe6ae4` | 2차 리뷰 반영: 아는 값·막대 숨김 판단을 `src/core/diet.ts` `dietDayKnown` 한 곳으로(식단 탭·오늘 타일 공용) | core 1·테스트, 화면 1, `homeModel`, `app-scans` |
| `bd05295` | 2차 리뷰 반영: hero "약 n분"을 플랜 화면과 같은 `estimateDayMinutes`로(지휘자 결정 (나)) | `setPlan.ts`, `plans.ts`(매개변수 타입만), 테스트 2 |
| `ab7023c` | hero 분 = 플랜 화면 분을 모든 템플릿 조합으로(리뷰 Nit) | 테스트 1 |
| `a0adc45` | `origin/main`(⑤a·⑧) 합침 — `app-scans` DS2 낱말 줄 충돌: 이 PR의 index 줄 + ⑤a의 workout 줄 + ⑧의 analysis 줄 | `app-scans` |
| `a46bd30` | PLAN DS3 검증 속성 둘(빠뜨렸던 것) | 테스트 1 |
| (이 기록) | DEV-RECORD PR ④ 절 | 문서 1 |

`git diff --stat origin/main...HEAD`(이 기록 전): 23 files changed, 728 insertions(+), 178 deletions(-) — 그 뒤 `a46bd30` 테스트 1파일 +19. **판정 골든 diff 0줄**(`git diff origin/main...HEAD -- 'src/core/*.golden.json'`). 판정 함수는 고치지 않았다 — `bannerQueue`·`homeCardState`·`suggestNextDay`·회복 판정 그대로, 화면이 결과를 나눠 보일 뿐이다. 골든이 잠근 `card`·`week`·`scores`·`queue`와 증량 배너 모양은 그대로 두고 새 값은 `HomeModel` 맨 위 칸에 더했다(`banners`는 골든 비교용으로 남김).

### 화면에 보이는 변화

| 자리 | 전 | 후 |
|---|---|---|
| 헤더 | "오늘" + 동기화 표시 | "오늘" + 아래 날짜 "12월 14일 일요일"(`Screen subtitle`), 오른쪽 동기화 표시 + 불꽃 칩 "n주 연속"(2주 이상일 때, 좁으면 "n주" — B3). 칩을 누르면 기록 탭 |
| hero | 흰 카드 "오늘 할 운동"·Day 이름·종목 줄 | 강조색 면(`Section tone="hero"`): 작은 "오늘 할 운동" + 루틴 이름 칩(누르면 루틴 화면), `largeTitle` Day 이름, 부위 칩 최대 3개(흰 면 + 강조색 글자 + 부위 색 점), "7가지 운동 · 22세트 · 약 n분"(복귀를 고르면 깎인 세트·분), 흰 "운동 시작" + 반투명 "다른 Day"·"가볍게 하기". 진행 중이면 "하던 운동 이어 하기", 주차형 끝이면 "루틴을 끝까지 했어요" + "다시 시작"(B2) |
| 알림 | `Banner` 카드 큐(복귀 `Segmented`, 증량, 백업) | 마스코트 말풍선 하나 — 복귀 선택(동작 버튼 "평소대로 할게요"/"가볍게 할게요", 고른 쪽이 선택 상태) > 공백 안내 > 증량·감량 제안(종목 줄 3개 + "외 n가지", ↑ 초록 원 / ↓ 회색 원). 둘 이상이면 "다른 알림 n개"로 펼침, "알림 접기" |
| 이번 주 | 점 7개 + 연속 주 | 카드: 큰 불꽃 + "이번 주 n번 했어요" + "목표 n번까지 n번 남았어요"/"목표 n번을 채웠어요", "기록" 글자 버튼, 요일 원 7개(한 날 = 불꽃, 오늘 = 강조 테두리). "근력 n번 · 유산소까지 n번" 줄은 그대로 |
| 백업 | `Banner` 카드 | 이번 주 카드 아래 작은 카드: 아이콘 + 제목·글 + small "계정 설정" + 닫기(H1 B) |
| 타일 둘 | 식단 한 줄(▸) | **근육 회복**: 부위 미니 그림(회복 색) + "광배는 방금 운동했어요 외 3곳"/"…는 아직 회복 중이에요"/"모든 부위가 회복됐어요" + "(추정)". **오늘 식단**: kcal 큰 숫자 "/ 목표 kcal", 탄단지 막대(식단 탭과 같은 값·같은 숨김), 점 + "단백질 n g · 탄수화물 n g · 지방 n g"(모르면 "–"), "+"(식단 탭) |
| 근육 지도 | 회복 범례 그라데이션 "옅은 색은 회복됨, 진한 색은 지침" | 범례 칸 셋 "회복됨 · 회복 중 · 방금", 제목 "회복(추정)". 볼륨 값은 "4.5/10세트"처럼 소수 한 자리(반올림 안 함) |
| 추천 근거 | `Collapsible` "추천 근거" | small 글자 버튼 "왜 이 운동이에요?" → 시트: 근거 한 문장·오래 안 한 Day 줄·Day별 점수 목록("· 회복 우선")·각주 "★ 이번 주 아직 운동하지 않은 부위"(B4). 운동을 끝까지 한 루틴에서는 버튼이 없다 |

### PLAN에 없어 정한 것 · 지휘자 결정

| # | 무엇 | 정한 것 | 이유 |
|---|---|---|---|
| 1 | 첫 주 안내 말풍선 | **넣지 않았다 — 빈 자리**(지휘자 결정 1). `bubbles` 순서에 자리만 있다(복귀 > 공백 > 첫 주 > 증량) | 판정 함수가 없다. 문구·조건은 설계자 몫 |
| 2 | 부위 칩 3개를 고르는 기준 | 계획 세트 수 합이 많은 순, 같으면 부위 색 순서(`PART_LABEL` 순 = `colors.part` 순 — 테스트로 잠금), 주 부위만(지휘자 결정 2) | PLAN은 "많은 순"만 |
| 3 | hero 위 부위 칩 색 | 흰 면 + `accent.fill` 글자 + 부위 색 점(`badgeLook` hero 갈래, 지휘자 결정 3) | ②가 미룬 자리(② 절 "Badge를 hero 위에") |
| 4 | 식단 타일 | kcal·단백질·추가 → **⑦이 먼저 머지돼 탄단지 막대까지**(결정 4 "나중에 머지되는 쪽이 붙인다", 지휘자 승인 후 `main` 합침). 계산·숨김은 식단 탭과 같은 `dietDayKnown`, 막대 대비 하한 2.5는 같은 값을 글자로 같이 둘 때만이라(3.1) 점 + 이름 + g 줄을 같이 둔다 | PLAN DS3 "kcal + 탄단지 막대 + 추가" |
| 5 | 이번 주 카드 | ④에 넣었다(지휘자 결정 5). "이번 주 n번"은 **끝낸 운동 횟수**(`weekDots` count 합)이고 목표는 루틴의 주당 운동 횟수(`weeklySessions`, 없으면 Day 수) — 둘 다 "번"으로 같은 것을 센다 | 지휘자가 말과 값이 맞는지 확인하라고 했다 |
| 6 | `partOf` | ⑦ `1574fe7`을 글자 그대로(지휘자 지시) — **⑦과 겹침**. ⑤a·⑧도 같은 내용이라 합쳐도 diff 0 | 머지 충돌 방지 |
| 7 | hero 부위 칩 함수 | `src/home/dayPlanParts.ts`(새) — `homeModel`은 `../core`만 가져올 수 있어 화면이 `findDay` → `dayPlanParts`로 센다 | 경계 검사 |
| 8 | 루틴 이름 칩 | `Button size="small" variant="secondary"`, 끝 꺾쇠 없음, 최대 너비 62% | 긴 루틴 이름이 Day 이름 줄을 밀지 않게 |
| 9 | **hero "약 n분" 공식** | PLAN DS3 669줄 "세트 × (45초 + 휴식), 5분 단위" 대신 **플랜 화면과 같은 `estimateDayMinutes`**(준비 5분 + 종목마다 1분 + 세트 40초 + 세트 사이 휴식, 1분 단위)에 조정한 세트 수 — 지휘자 결정 (나). PLAN DS3 검증 "minutes는 5의 배수"와 다르다. 종목 0개 Day는 0분(준비 5분만 보이지 않게) | 2차 리뷰 Important: 같은 Day가 두 화면에서 5~10분 달랐다 |
| 10 | 식단 타일 모르는 값 | 영양값 없는 직접 기록뿐이면 0 대신 "–"(식단 탭과 같은 판단) | 1차 리뷰 Important |
| 11 | 운동을 끝까지 한 루틴 | "왜 이 운동이에요?"를 숨긴다 — 시트가 옛 근거 "프로그램을 끝까지 마쳤어요"를 보였다 | 1차 리뷰 Nit |
| 12 | `MACRO_LABEL` | `diet.tsx`의 상수를 `src/diet/mealLook.ts`로 옮겨 두 화면이 같이 쓴다(식단 탭 동작 그대로) | 흔적 검사(중복 정의) |

### 테스트 ↔ 항목

| PLAN DS3 검증·결정 | 테스트 |
|---|---|
| `partOf` 속성 셋 | `bodyRegions.test.ts`(⑦ 그대로) |
| `dayPlanSummary` 복귀 −30 = `buildSession(return)` 세트 줄, 0이면 루틴 합, 종목 0개 0, 속성(세트 + 1 → 줄지 않음, setPct ↓ → sets 늘지 않음) | `dayPlanSummary.test.ts` 9개 |
| 결정 9: hero 분 = 플랜 화면 분 | `dayPlanSummary.test.ts` "같은 Day에 두 숫자가 보이지 않는다"(장소 3 × 목표 4 × 수준 3 × 주당 5) |
| R7·R9: hero 세트 수 = 시작 세션, "평소대로" = 루틴 합, 고른 Day d3, 진행 중이면 `plan` 없음 | `homeModel.test.ts` "DS3 hero … (R7·R9)" |
| B1 말풍선 일곱 경우(가림·공백 + 증량·백업 + 증량·감량 제목·섞인 줄·설정 끔·4종목 → 3줄 + 외 1가지) | `homeModel.test.ts` "DS3 말풍선(B1)", 주차형 `weeklyHome.test.ts` `bubbles` [] |
| 회복 타일 다섯 경우 + `%`·"시간" 없음 | `homeModel.test.ts` "DS3 회복 타일 문장" |
| 볼륨 소수 한 자리 | `homeModel.test.ts` "DS3 볼륨 목록 세트 수"(`setCountText` 속성 포함) |
| R11 복귀 두 버튼·선택 상태, 범례 세 칸, hero 하나, 백업 카드, 불꽃 칩, 시트, 식단 타일 막대 | `app-scans` "오늘 화면 (v2.9 DS3)" 10개 |
| 결정 2 부위 칩 | `dayPlanParts.test.ts` |
| 결정 3 hero 칩 색 | `tones.test.ts` `badgeLook` |
| 결정 4·10 식단 아는 값·막대 | `diet.test.ts` "dietDayKnown" 3개, `homeModel.test.ts` 식단 7개 |

### 결함 복원 (백업 → 결함 → 해당 테스트만 → 되돌리고 `cmp`)

24건 모두 잡혔다. 1~17은 첫 구현 때, 18~24는 리뷰 반영 뒤.

| # | 넣은 결함 | 잡은 테스트 |
|---|---|---|
| 1 | `dayPlanSummary`가 setPct 무시 | `dayPlanSummary` 복귀 |
| 2 | 분을 5분 단위로 안 맞춤(옛 공식 때) | `dayPlanSummary` Push |
| 3 | 부위 칩 같은 세트 순서 뒤집음 | `dayPlanParts` |
| 4 | 보조 부위도 셈 | `dayPlanParts` |
| 5 | `setPct`가 `applyReturn` 무시 | `homeModel` "평소대로" |
| 6 | 증량 말풍선이 큐 무시(복귀가 안 가림) | `homeModel` B1 가림 |
| 7 | 줄 4개 | `homeModel` 4종목 |
| 8 | 조사 늘 "는" | 회복 타일 just |
| 9 | "외 n곳" 빠짐 | 회복 타일 여럿 |
| 10 | `backup` 늘 null | B1 백업 + 증량 |
| 11 | `setCountText` 반올림 | 볼륨 세트 수 |
| 12 | 옛 programDone 문구 | `weeklyHome` |
| 13 | `badgeLook` hero가 soft 색 | `tones.test` |
| 14 | 복귀 버튼 `selected` 지움 | `app-scans` |
| 15 | `WeekDots` 한 날이 `bgSurface` | `app-scans` |
| 16 | 볼륨 값에 `setCountText` 안 씀 | `app-scans` |
| 17 | 옛 범례 | `app-scans` |
| 18 | 아는 값 판단 늘 true | `homeModel` 식단 타일 4개 |
| 19 | 옛 식단표 칸 날에도 막대 | `homeModel` 식단 3개 |
| 20 | 타일 막대 지움 | `app-scans` 식단 타일 |
| 21 | 분을 5분 단위로 반올림 | `dayPlanSummary` 3개(플랜 화면과 같음 포함) |
| 22 | 분에 조정 전 세트 | `dayPlanSummary` 복귀 분 |
| 23 | 빈 Day 준비 5분 | `dayPlanSummary` 종목 0개 |
| 24 | setPct 부호 뒤집음 | `dayPlanSummary` 4개(속성 포함) |

### 변이 테스트

`npm run mutation`은 제약 1대로 dry-run에서 죽는다 — ⓪d처럼 커밋하지 않은 임시 설정(좁힌 vitest 설정 + stryker JSON, 줄 범위)으로 돌리고 지웠다(`.stryker-tmp` 포함).

| 대상 | 결과 |
|---|---|
| `setPlan.ts` `dayPlanSummary`(지금 식, 41~45줄) | 이 줄의 변이 전부 죽음. 범위에 같이 들어간 옛 `returnWeightRuleOf` 49~50줄에서 생존 2·무커버 1(이 PR이 안 고친 줄) |
| `diet.ts` `dietDayKnown` | 35 / 35 죽음(100%) |
| `src/home/dayPlanParts.ts` | 16 / 16 죽음(100%) |
| `src/home/homeModel.ts`(첫 구현 때, 파일 전체) | 86%(죽음 233·생존 31·무커버 7). 이 PR 줄의 생존은 163줄 `'normal'` → `""` 하나 — `modeAdjustFor`는 deload·return이 아니면 조정이 없어 빈 문자열도 normal과 같다 — 동치. 그 뒤 바뀐 식단 칸은 `dietDayKnown` 값 옮기기뿐이다 |

### `/code-review high` 지적과 처리

| 지적 | 처리 |
|---|---|
| 1차 Important: 영양값 없는 직접 기록만 있으면 타일이 "0 kcal · 단백질 0 g" | 식단 탭과 같은 판단으로 null → "–"(`5abaa00`) |
| 1차 Nit: 운동을 끝까지 한 루틴의 시트가 옛 근거 문구 | 버튼 숨김(`5abaa00`) |
| 1차 Nit: 유산소만 있는 Day "0세트" | 0이면 뺀다(`5abaa00`) |
| 1차 Nit: `dayPlanParts`가 `dayParts`의 순위 규칙을 따로 | 남김 — `bodyRegions.ts`는 ⑦·⑤a·⑧과 글자 그대로 같아야 했다. 지금은 셋 다 머지됐으니 후속 PR이 `rankParts` 하나로 묶을 수 있다(남은 위험) |
| 2차 Important: 같은 Day의 "약 n분"이 플랜 화면과 다르다 | 지휘자에게 물었다(PLAN 공식과 모순) → (나) `estimateDayMinutes`(`bd05295`) |
| 2차 Important: 아는 값·막대 숨김 판단이 `homeModel`과 `diet.tsx`에 두 벌 | `dietDayKnown` 하나로(`5fe6ae4`) |
| 2차 Nit: "+"(음식 기록)가 음식 추가가 아니라 식단 탭을 연다 | 남김 — 식단 탭에 끼니를 고르는 추가 경로가 없어 탭을 연다. 실기기 확인 11 |
| 2차 Nit: 말풍선 "가볍게 할게요"(복귀)와 hero "가볍게 하기"(디로드)가 비슷하다 | 남김 — 둘 다 PLAN 글(R11·③). 설계자 몫(남은 위험) |
| 3차(`4c78401..HEAD`) Nit: PLAN DS3 669줄 공식이 코드와 다르다 | 설계자 몫(규칙 정비자 문장). 코드 주석에 지휘자 결정을 적었다 |
| 3차 Nit: 화면 같음 테스트가 기본 답만 | 모든 조합으로(`ab7023c`) |

### 실행 결과

`npm run check` 통과(흔적·경계·린트·knip·타입·테스트·번들). `Test Files 111 passed (111)`, `Tests 1960 passed (1960)`(⑤a·⑧ 합친 뒤). `npm run typecheck` 통과. 골든 diff 0줄. `git merge-tree origin/main HEAD` 충돌 없음. `git rev-list --count origin/main..HEAD` = 13(합치기 2 포함, 이 기록 포함).
한 번, 2차 리뷰 fork가 같은 때 테스트를 돌리던 중 `npm run check`의 테스트 단계가 실패했다(17초, 평소 7~13초). 실패 이름은 남기지 못했고 곧바로 `npm test` 4번·`npm run check` 3번 모두 통과했다 — 부하로 인한 시간 초과로 본다(남은 위험).

### 실기기 확인 목록(지휘자)

라이트·다크 · 글자 크기 최대 · VoiceOver(라벨) · 375pt 폭.

1. **첫 실행(루틴 없음)**: 시작 화면이 그대로인지.
2. **hero 기본**: 강조색 면, 작은 "오늘 할 운동" + 루틴 이름 칩(긴 루틴 이름에서 잘림·Day 이름 줄이 밀리지 않는지), `largeTitle` Day 이름(긴 이름 줄바꿈), 부위 칩 3개 — **다크에서 흰 면 + 강조색 글자가 읽히는지**, "7가지 운동 · 22세트 · 약 n분"이 플랜 화면(루틴 › 플랜)의 같은 Day 분과 같은지.
3. **hero 버튼**: 흰 "운동 시작", 반투명 "다른 Day"·"가볍게 하기"(**흰 1.5pt 테두리 + 흰색 6%** — ② 확인 2가 미룬 것): 버튼으로 읽히는지, 꺼진 "가볍게 하기"가 구분되는지.
4. **진행 중 운동 있음**: "하던 운동 이어 하기" + 완료 n/m세트, 부위 칩·계획 줄 없음.
5. **복귀 대상(공백 21일)**: 말풍선 "오랜만이라 가볍게" + 글 + "평소대로 할게요"/"가볍게 할게요" — 고른 쪽이 선택 상태로 남는지, 375pt·글자 최대에서 두 버튼이 세로로 쌓이는지, hero 세트·분이 고르는 대로 바뀌는지, 시작한 세션 세트 수와 같은지.
6. **말풍선 여럿**: 공백 안내 + 증량 → "다른 알림 1개" 펼치기·"알림 접기", 마스코트는 첫 말풍선에만. 증량·감량 줄의 ↑ 초록 원·↓ 회색 원, 4종목 이상 "외 n가지". 설정 '증량·감량 제안' 끔 → 증량 말풍선 없음.
7. **증량 + 백업 동시**: 말풍선 하나 + 이번 주 카드 아래 백업 작은 카드(아이콘·"계정 설정"·닫기, 닫으면 사라짐).
8. **헤더**: 날짜 "12월 14일 일요일", 불꽃 칩 "n주 연속"(2주 이상) — 글자 최대에서 "n주"만, 동기화 중이면 회전 아이콘과 함께(B3). 칩 누르면 기록 탭.
9. **이번 주 카드**: 0번("이번 주 0번 했어요", 불꽃 꺼짐)·목표 달성("목표 n번을 채웠어요"), 요일 원 7개가 **375pt에서 한 줄**에 들어가는지, 한 날 불꽃·오늘 테두리, "기록" 버튼.
10. **주차형 루틴 끝**: "루틴을 끝까지 했어요" + "다시 시작", "가볍게 하기"·"왜 이 운동이에요?" 없음.
11. **오늘 식단 타일**: 식단 미설정("–"·"단백질 – · 탄수화물 – · 지방 –"), 직접 기록(kcal·탄단지 막대·g 글자, 막대 칸 너비가 식단 탭과 같은지), 옛 식단표 끼니를 기록한 날(막대 없음), 목표 있을 때 "/ 2,200 kcal". "+"가 식단 탭을 여는 것이 어색하지 않은지(리뷰 Nit). 375pt에서 두 타일이 나란히 들어가는지(좁으면 위아래).
12. **근육 회복 타일**: "광배는 방금 운동했어요 외 3곳"(조사·줄바꿈), "…는 아직 회복 중이에요", "모든 부위가 회복됐어요", 기록 없을 때 "운동을 마치면 회복이 여기에 보여요". 미니 그림 색이 단계 색인지, "(추정)".
13. **근육 지도**: 회복 범례 칸 셋 "회복됨 · 회복 중 · 방금" + "회복(추정)", 볼륨 보기 "4.5/10세트"가 줄을 넘기지 않는지, 범례 끝 "n세트".
14. **"왜 이 운동이에요?" 시트**: 근거 한 문장(복귀 말풍선이 있으면 빠짐), 오래 안 한 Day 줄, 점수 목록 끝까지 스크롤, "· 회복 우선", 각주 ★.
15. **VoiceOver**: 부위 칩, 루틴 칩 "루틴 변경 · 현재 …", 식단 "칼로리 미입력"·"탄수화물 n%, …"(막대가 "100%"를 읽지 않는지), 불꽃 칩.

### 규칙 정비자에게 넘길 문장

- `REVIEW.md` 2절(지휘자 지시): "**같은 값을 두 공식으로 계산하지 않는다.** 화면 둘이 같은 것(한 Day의 시간, 하루 식단의 아는 값)을 보이면 같은 함수 하나를 부른다 — v2.9 ④에서 hero '약 n분'(새 식)과 플랜 화면(`estimateDayMinutes`)이, 오늘 식단 타일과 식단 탭이 같은 판단을 따로 적었다."
- `agents/DESIGNER.md`·`agents/PLAN-REVIEWER.md`: "새 순수 함수의 공식을 적기 전에 같은 값을 이미 세는 함수가 있는지 찾는다(`grep -rn 'Minutes\|estimate' src/core`). 있으면 그것을 쓰라고 적는다 — DS3 `dayPlanSummary`의 분 공식이 `plans.ts` `estimateDayMinutes`와 달랐다." 그리고 설계자에게: PLAN DS3 669줄·691줄("minutes는 5의 배수")을 지휘자 결정 (나)로 고친다.
- `docs/RELIABILITY.md` 새 줄 후보(방아쇠: `src/ui`의 부품을 `Section tone="hero"` 안에 새로 넣는 diff): "hero 안 글자·칩은 `useSurface()`로 흰 글자 갈래를 탄다(`badgeLook`·`Text`). 말풍선(`Bubble`)은 `SurfaceContext` neutral을 다시 깐다 — hero 안에 다른 면을 두는 새 부품도 그래야 한다."
- `agents/IMPLEMENTER.md`(마무리 절): "기준 브랜치가 머지되는 사이 다른 PR이 `main`에 들어오면, DEV-RECORD를 쓰기 전에 `git merge-tree --write-tree origin/main HEAD`로 충돌을 본다. 같은 문서 끝에 절을 더하는 PR끼리는 늘 겹친다." — ④는 이 확인으로 `app-scans` 충돌을 찾았다.
- (①②③에서 넘긴 것은 그대로 남아 있다.)

### 하지 않은 것 · 남은 위험

- 실기기 확인(위 목록). 화면 스냅숏은 없다 — 순수 함수(`homeModel`·`dayPlanSummary`·`dayPlanParts`·`dietDayKnown`)와 소스 스캔으로 잠갔다.
- 첫 주 안내 말풍선은 빈 자리(결정 1).
- 회복 타일 "{부위}는 … 외 n곳"은 PLAN 글 그대로라 "광배는 방금 운동했어요 외 3곳"처럼 어색하게 읽힐 수 있다.
- hero 분이 PLAN DS3 글과 다르다(결정 9) — PLAN을 고치기 전까지 PLAN만 읽는 사람이 되돌릴 수 있다(코드 주석·테스트 이름에 결정을 적었다).
- `dayPlanParts`와 `dayParts`(bodyRegions)가 같은 순위 규칙을 따로 갖는다(리뷰 Nit). 순서 원천은 둘 다 부위 색 순서다(`PART_LABEL` 순 = `colors.part` 순 — 테스트가 잠근다).
- 말풍선 "가볍게 할게요"(복귀)와 hero "가볍게 하기"(디로드)가 비슷하다(리뷰 Nit, PLAN 글).
- `HomeModel.banners`는 골든 비교용으로만 남았다(화면은 `bubbles`·`backup`을 쓴다).
- 오늘 화면만 고치라는 범위 밖: `diet.tsx`에서 `MACRO_LABEL`을 옮기고 아는 값 판단을 `dietDayKnown` 호출로 바꿨다(동작 그대로, 리뷰 Important). `plans.ts` `estimateDayMinutes`는 매개변수 타입만 넓혔다.
- `npm run check` 테스트 단계 한 번 실패(위 "실행 결과") — 원인 테스트를 못 찾았다.
- 수정표 밖: `src/home/weeklyHome.test.ts` programDone("루틴을 끝까지 했어요"·`plan` 없음), `src/home/homeModel.test.ts` 식단 줄 → 식단 타일(모양 바뀜)과 hero 분 35 → 32(결정 9), `scripts/app-scans.test.mjs`의 `Badge`(`look.ink`)·`PartIcon`(`tint ?? role.fill`)·근육 지도 범례 글·DS2 낱말(index 줄 `title={MODE_SCREEN_NAME.return}` → 두 동작 버튼)·⑦ 식단 막대 스캔(`dietDayKnown` 한 줄) — 모두 DS3·결정의 기계적 결과.

## PR ⑥ DS5 축하 연출

기준 `main` `ac9c4d8`(⑦ 머지 뒤). 작업 중 ⑤a #137이 머지돼 `0ad7635`로 합쳤다(충돌 없음 — ⑤a는 `workout.tsx`의 운동 중 부분, 이 PR은 완료 화면 부품). 설계서 PLAN v2.9 9절, 10절 DS5, 11절 ⑥(H3 가 — 완료 화면에 제안 없음), 12절 9. **실기기 빌드·설치·조작은 하지 않았다** — 확인 목록만 아래에 있다.

### 범위 표

| 커밋 | 한 일 | 파일 |
|---|---|---|
| `8965c32` | `src/ui/celebrate.ts`(장면 시계 `SCENE`·`confettiParticles`·`countUpValue`), `Confetti`·`CountUp` 부품, `Badge leading`, `finishCheer`, 완료 화면 연출·제목·숫자 이름, 설정 "화면" 묶음 + "축하 연출", 기기 설정 키 `celebrations`, README·UI-STANDARD 한 줄 | `src/ui` 6, `FinishReport.tsx`, `medalText.ts`, `settings.tsx`, `syncPlan.ts`, 테스트 4, 문서 2 |
| `96665d5` | 결함 복원에서 찾은 테스트 구멍: 숫자 세기 속성의 목표값 생성기 | `celebrate.test.ts` |
| `0ad7635` | `origin/main`(⑤a) 합침 | — |
| `6e8e9ce` | 리뷰 반영(아래) | `FinishReport.tsx`, `finishReport.test.ts`, `celebrate.ts` |
| `ab67bfa`·`db68fd5` | DEV-RECORD PR ⑥ 절 | 문서 1 |
| `e6c4ac2` | (지휘자) `origin/main`(⑧) 합침 — DEV-RECORD 충돌: ⑧ 절 뒤에 ⑥ 절 | 문서 1 |
| `71ee3c7` | **사람 결정 Q1 A·B**(아래 "맨 위 그림"): `finishFigure`, `SCENE` 불꽃 장면 넷, 마스코트 → 불꽃 + 숫자 배지, "n주 연속" 칩 지움, `Badge leading` 되돌림 | `FinishReport.tsx`, `celebrate.ts`, `medalText.ts`, `Badge.tsx`, 테스트 3 |
| `c92c0b6` | 2차 리뷰 반영(아래) + 공유 카드 서명 줄 마스코트 뺌(지휘자 전달, ⑫ 리뷰) | `FinishReport.tsx`, `medalText.ts`, `README.md`, `finishReport.test.ts` |
| `c297a3f` | DEV-RECORD 2차. 지휘자가 이 작업 트리에서 시작한 `origin/main`(④ #140) 합침을 이 커밋이 함께 마쳤다(충돌은 DEV-RECORD 하나 — ⑥ 절을 ④ 절 뒤로, 지휘자가 풂) | 문서 1 |
| (이 기록) | 합친 뒤 숫자 맞춤 | 문서 1 |

`git diff --stat origin/main...HEAD -- src scripts`: 13 files changed, 513 insertions(+), 59 deletions(-). `src/core`는 `syncPlan.ts`의 기기 설정 키 한 줄 — 판정 함수·골든 파일은 건드리지 않았다. `Badge.tsx`는 `main`과 같다(되돌림). 새 테스트 29개(`src/ui/celebrate.test.ts` 7, `src/session/finishReport.test.ts` 15, `medalText.test.ts` finishCheer 3 + finishFigure 2, `palette.test.ts` 배지 숫자 대비 1 × 라이트·다크 2) + `syncStore.test.ts` 기존 테스트에 한 줄.

### 시안과 다른 점 · 설계서에 없어 정한 것

지휘자 결정(질문 `msg_1fe1c3930bfc`): Q1 (가), Q2 (가), 나머지 넷도 그대로.

| # | 자리 | 정한 것 | 이유 |
|---|---|---|---|
| 1 | ① 맨 위 그림 | ~~마스코트만 남긴다(Q1 가)~~ → **사람 결정 Q1 A·B 섞음**(2026-12-14 지휘자 전달): 마스코트 등장 → 사라짐 → 같은 자리에 불꽃 + 연속 주 숫자 배지. 아래 "맨 위 그림" 절 | 사람이 시안과 첫 구현을 보고 정했다 |
| 2 | 불꽃(`Flame`) | ~~칩 "n주 연속" 앞 작은 불꽃~~ → 맨 위 큰 불꽃(시계로 일렁임, SF 심볼 `bounce`는 쓰지 않는다). **"n주 연속" 칩은 지웠다**(숫자 배지와 겹침 — 사람 결정 규칙 6). 공유 카드 머리 글자 "… · n주 연속"은 남는다(공유 이미지에는 배지가 없다) | 사람 결정 |
| 3 | `Badge leading` | 칩을 지워 쓰는 곳이 없어져 **`main` 판으로 되돌렸다**. ④가 같은 것을 더한다 | 안 쓰는 코드를 남기지 않는다 |
| 4 | 9.1 "이번 주 불꽃 켜짐"(오늘 요일 불꽃 회색→색) | 요일 줄을 **더하지 않았다** — 지휘자 결정 Q2 (가) | 완료 화면에 요일 줄이 없고 DS5 본문·8절·시안에 더한다는 말이 없다 |
| 5 | 색종이 층 자리 | `FinishReport` 안 0×0 닻에서 `measureInWindow`로 창 왼쪽 위를 찾아 창 크기로 덮는다. `workout.tsx`는 안 건드렸다 | ⑤a·⑤b와 같은 파일을 피했다. `ScrollView` 안이라 헤더 위로 나간 입자는 잘린다 |
| 6 | 설정 자리 | "화면 테마" 묶음 이름 → **"화면"**(8절), 테마 고르기 아래 "축하 연출" 스위치 + 설명 "끄면 운동을 마친 화면이 움직이지 않고 바로 보여요." | 설명 글은 설계서에 없어 정했다(R11 — 라벨은 동작, 스위치 값이 화면에 남는다) |
| 7 | 비유 문장 | core `volumeAnalogy`는 그대로, 완료 화면에서 "이 운동으로 " 앞말만 붙인다 | ⑧ 분석 "들어 올린 무게" 타일이 같은 함수를 쓴다(기간 숫자) |
| 8 | 아래 묶음 | 숫자 카드·건강 저장 줄·공유·다음 운동·완료 버튼·안내 글이 450ms에 카드와 함께 나타난다(시안 프레임에서 확인 버튼이 800ms에 보인다). 투명한 동안에도 누를 수 있다 — 누르면 마지막 장면 + 그 동작 | 9.1 ④ |
| 9 | 평범한 날 제목 | 숫자(`12`)만 `accent` 글자, "번째 운동을 마쳤어요"는 보통 글자. 누적 횟수가 없는 운동(`workoutOrdinal` null)은 옛 제목 "오늘 운동 완료!" | DS5 "(숫자만 강조색)" |
| 10 | 숫자 세기 | 주인공 숫자가 kg·분·세트 무엇이든 센다. 세는 동안은 정수 내림, 끝은 0.1kg 값 그대로 | 9.1 ④ |
| 11 | 설정 끔 · 동작 줄이기 | 설정 끔 = 처음부터 마지막 장면(페이드 없음). 동작 줄이기 = 마지막 장면 + 200ms 페이드. 둘 다 색종이·세기·튀기기 없음, 성공 진동은 `cheer`면 그대로 | 9.1 표 두 열 |
| 12 | 새 메달 | `PopIn` 대신 연출 시계로 300→600ms에 0.8 → 1.08 → 1(리뷰 Important — 아래) | `PopIn`은 설정을 모른다 |
| 13 | 버튼 글 | "완료" 그대로(시안·검증 ⑨의 "확인"으로 바꾸지 않았다) | 문구는 ③의 몫이고 DS5 본문에 바꾸라는 말이 없다 |
| 14 | 레벨 오름 | `finishCheer`에 `levelUp?`(기본 false)만 두고 완료 화면은 넘기지 않는다 | ⑪(DS10)이 넘긴다 |

### 맨 위 그림 — 사람 결정 Q1 A·B 섞음 (`71ee3c7`)

규칙(사람 결정): (1) 연속 주 2 미만이면 불꽃으로 넘어가지 않고 마스코트가 남는다 (2) 레벨이 오른 날도 마스코트가 남는다 (3) 동작 줄이기·축하 연출 끔·기록 탭 다시 보기는 마지막 장면만 (4) 화면을 누르면 마지막 장면 (5) 새 메달 튐은 그대로 (6) "n주 연속" 칩은 지운다.

- **판단 한 곳**: `finishFigure({ streak, levelUp })`(`src/records/medalText.ts`, `finishCheer` 옆) → `'flame'`(연속 ≥ 2이고 레벨 오름 아님) / `'mascot'`. **⑪은 레벨이 오른 날 `finishFigure({ streak, levelUp: true })`를 넘기면 된다** — 그날은 마스코트가 남아 힘자랑 포즈 자리가 된다. `finishCheer({ …, levelUp })`와 같은 값을 넘긴다.
- **마지막 장면**: 불꽃 날 = `streak.soft` 동그라미(마스코트와 같은 96pt) 안 큰 `Flame`(48pt) + 오른쪽 아래 주황(`streak.fill`) 동그라미 숫자(36pt, 바탕색 테두리 2pt, 숫자 `title3` 굵은 둥근 글꼴). 마스코트 날 = 지금 마스코트. 시계가 1이면 이 장면이라 동작 줄이기(200ms 페이드)·설정 끔·건너뛰기가 모두 같은 그림에 닿는다. 기록 탭 다시 보기(공유 시트)에는 맨 위 그림이 원래 없다.
- **숫자 색**: 시안의 흰 숫자는 다크 `streak.fill`(#FF7A3D) 위 2.6이라 큰 글자 하한 3을 못 넘는다. 숫자와 테두리를 **바탕색(`bgBody`)** 으로 했다 — 라이트에서는 흰색에 가깝고(대비 약 3.3), 다크에서는 어두운 숫자(약 6.7). `palette.test.ts` "bgBody vs streak.fill ≥ 3"이 두 테마를 잰다.
- **보이스오버**: 불꽃 날은 그림 묶음이 "n주 연속"으로 읽힌다(칩을 지웠으므로). 마스코트 날은 그림을 읽지 않는다(전과 같음).

**연출 시계(`SCENE`, 전체 1.6초 그대로 — `motion.celebrate`)**

| 장면 | 시각 | 값 |
|---|---|---|
| `mascot` — 마스코트 등장 | 0 → 160 → 280 → 400ms | 크기 0.5 → 1.08 → 0.97 → 1, 투명도 0 → 1(0~160ms) |
| `mascotOut` — 마스코트 사라짐(불꽃 날만) | 600 → 850ms | 투명도 1 → 0, 크기 1 → 0.8 |
| `confetti` — 색종이(특별한 날만) | 150ms → 1.6s(1.25s부터 사라짐) | 입자 8점 포물선 |
| `title` — 제목 묶음 떠오름 | 250 → 450ms | 투명도 0 → 1, 아래 16pt → 0 |
| `medal` — 새 메달 튐 | 300 → 480 → 600ms | 크기 0.8 → 1.08 → 1 |
| `card` — 숫자 카드·아래 묶음 | 450 → 850ms | 투명도 0 → 1, 크기 0.92 → 1 |
| `count` — 주인공 숫자 세기 | 450 → 1150ms | 0 → 값 |
| `flame` — 불꽃 등장(불꽃 날만) | 750 → 950 → 1050ms | 크기 0.4 → 1.12 → 1, 투명도 0 → 1(750~950ms) |
| `streakBadge` — 숫자 배지 튐 | 950 → 1100 → 1200ms | 크기 0 → 1.15 → 1 |
| `flicker` — 불꽃 일렁임 세 번, 멈춤 | 1050 → 1140 → 1230 → 1320 → 1410 → 1500 → 1600ms | 세로 1 → 1.07 → 0.97 → 1.05 → 0.98 → 1.03 → 1(아래 기준), 가로는 반대로 조금 |

마스코트가 사라지는 600~850ms와 불꽃이 나타나는 750~950ms가 100ms 겹쳐 같은 자리에서 바뀐다. 반복은 없다 — 1.6초에 시계가 멈추면 그대로다.

### 화면에 보이는 변화

- 막 마친 운동(연출 켬·동작 줄이기 끔): 마스코트가 작게 → 커짐(0~400ms) → 연속 2주 이상이면 사라지고 같은 자리에 불꽃이 커지며 세 번 일렁이고 주황 숫자 배지가 튐(600~1600ms, 위 표), 특별한 날만 아래 두 모서리에서 색종이 44개(150ms~1.6s, 1.25초부터 사라짐), 제목 묶음이 위로 떠오름(250~450ms), 새 메달 튐(300~600ms), 숫자 카드와 아래 묶음 등장(450~850ms), 주인공 숫자 0 → 값(450~1150ms). 화면 어디를 눌러도 마지막 장면.
- 평범한 날(새 기록·이정표·주 목표·연속 주 아님) 제목 "**12**번째 운동을 마쳤어요", 칩 "누적 12번째" 없음.
- 숫자 이름 "들어 올린 무게" → "이 운동에서 들어 올린 무게", 비유 "이 운동으로 경차 1.6대를 들어 올린 셈이에요".
- 칩 "n주 연속"은 없다(맨 위 숫자 배지가 말한다).
- 공유 카드 맨 아래 서명 줄은 "이왜들" 글자만(작은 마스코트를 뺐다 — ⑫ 번쩍이 몸이 강조 파랑이라 파란 카드 위 24pt에서 묻히고, 4.1 "44pt보다 작은 자리에 두지 않는다").
- 설정: 묶음 "화면 테마" → "화면", 그 안에 "축하 연출" 스위치(기본 켬).
- 기록 탭 › 기록 공유 시트의 카드: 처음부터 마지막 장면(전과 달리 튀지 않는다). 숫자 이름·비유 글은 위와 같이 바뀐다.

### 테스트 ↔ 항목

| PLAN 검증 | 테스트 |
|---|---|
| `confettiParticles` 속성: 같은 씨앗 = 같은 결과, 개수 n, 시작점은 아래 모서리 안, 마지막은 화면 아래 밖 또는 투명도 0 | `celebrate.test.ts` "DS5 confettiParticles" 4(쏘기 전 투명·위로 날았다 떨어짐·8점, 색종이 층 `pointerEvents="none"`·보이스오버에서 빠짐·JS 프레임 계산 없음 포함) |
| `CountUp`: 마지막 표시값 = 목표값, 동작 줄이기면 처음부터 목표값, 값이 오기 전에는 그리지 않는다 | `celebrate.test.ts` "DS5 countUpValue" 3(넘지 않음·줄지 않음 속성, 보이스오버 최종 값 스캔 포함) |
| `finishCheer`: 연속 3주 평범한 날 false, 넷 중 하나라도 true, 레벨 오름만 true | `medalText.test.ts` "색종이·성공 진동 판정 finishCheer" 3(다섯 불리언 속성 포함) |
| 설정 `celebrations` 기기 전용(동기화 안 함) | `syncStore.test.ts` "TT1 행과 계정 판정 › 번들 종목, …" 한 줄 |
| 맨 위 그림 규칙 1·2(연속 2 미만·레벨 오름 = 마스코트) | `medalText.test.ts` "완료 화면 맨 위 그림 finishFigure" 2(속성 포함) |
| 숫자 배지 대비(바탕색 숫자 vs 주황 ≥ 3) | `palette.test.ts` "bgBody vs streak.fill ≥ 3" × 라이트·다크 |
| 연출 조건(막 마친 운동 + 설정 켬), 동작 줄이기 첫 값 뒤 시작, 줄이기 = 마지막 장면 + 200ms 페이드, 색종이 = cheer + play, 건너뛰기(멈춘 값이 돌아온 뒤 1), 평범한 날 제목(제목 사슬 한 곳)·칩, 숫자 이름·비유, H3 제안 없음, 운동 화면 색종이 없음, 설정 스위치 자리, 새 메달 시계, 마운트 뒤 설정 끔, **맨 위 그림 순서·배지·보이스오버, 일렁임은 시계로(반복 효과 없음), "n주 연속" 칩 없음, 서명 줄 마스코트 없음** | `src/session/finishReport.test.ts` "DS5 완료 화면 연출" 15(소스 스캔 — RTL 없음) |
| 화면 검증 ①~⑬ | 아래 실기기 확인 목록 |

### 결함 복원 (백업 → 결함 → 해당 테스트만 → 되돌리고 `cmp`)

| 되살린 결함 | 실패한 테스트 | 원상복구 |
|---|---|---|
| 색종이 시작점이 화면 중간(0.5h~) | `celebrate` 1 실패 | `cmp` 일치 |
| 색종이가 사라지지 않음(투명도 늘 1) | `celebrate` 1 실패 | `cmp` 일치 |
| 숫자 세기 반올림(목표 넘김) | **처음엔 통과** → 생성기 고침(`96665d5`) 뒤 `celebrate` 1 실패 | `cmp` 일치 |
| 숫자 세기 끝값 내림(`progress > 1`) | **처음엔 통과** → 생성기 고침 뒤 `celebrate` 1 실패 | `cmp` 일치 |
| 동작 줄이기 값이 오기 전에도 숫자를 그림 | `celebrate` 1 실패 | `cmp` 일치 |
| `finishCheer`에서 레벨 오름 빠짐 | `medalText` 2 실패 | `cmp` 일치 |
| 색종이가 동작 줄이기 값을 안 기다림(`cheer &&`만) | `finishReport` 1 실패 | `cmp` 일치 |
| 평범한 날에도 칩 "누적 n번째" | `finishReport` 1 실패 | `cmp` 일치 |
| 기록 탭 다시 보기에도 연출(`finish &&` 빠짐) | `finishReport` 1 실패 | `cmp` 일치 |
| `celebrations`가 동기화됨(기기 키에서 빠짐) | `syncStore` 1 실패 | `cmp` 일치 |
| 건너뛰기가 `play`를 안 끔(리뷰 Important 1) | `finishReport` 1 실패 | `cmp` 일치 |
| 마운트 뒤 설정 끔에 빈 화면(리뷰 Nit) | `finishReport` 1 실패 | `cmp` 일치 |
| 연속 1주도 불꽃(`streak >= 1`) | `medalText` 1 실패 | `cmp` 일치 |
| 레벨 오른 날도 불꽃(`!levelUp` 빠짐) | `medalText` 1 실패 | `cmp` 일치 |
| 마스코트 날에도 마스코트가 사라짐 | `finishReport` 1 실패 | `cmp` 일치 |
| 불꽃 날에 마스코트가 안 사라짐(둘이 겹침) | `finishReport` 1 실패 | `cmp` 일치 |
| 불꽃에 SF `bounce`(반복 효과) | `finishReport` 1 실패 | `cmp` 일치 |
| "n주 연속" 칩이 남음 | `finishReport` 1 실패 | `cmp` 일치 |
| 배지 숫자 흰색(다크 2.6) | `finishReport` 1 실패 | `cmp` 일치 |
| 건너뛰기가 바로 `setValue(1)`(2차 리뷰 Important) | `finishReport` 1 실패 | `cmp` 일치 |
| 평범한 날 판단을 제목 사슬 밖에서 따로(2차 리뷰 Nit) | `finishReport` 1 실패 | `cmp` 일치 |
| 서명 줄에 마스코트 되살림 | `finishReport` 1 실패 | `cmp` 일치 |

테스트 구멍 하나: `fc.double({ min: 0, max: 200_000 })`이 0·극값 근처로 쏠려(표본 30개 중 25개가 0) 소수 목표를 거의 만들지 않았다. `fc.integer(…).map((n) => n / 10)`(0.1kg 단위)로 바꾸고 끝값·반올림 예시를 더했다 — 예시를 빼고 속성만으로도 두 결함을 잡는 것을 확인했다. `git status`는 결함 복원 뒤 변화 없음.

### 변이 테스트

`npm run mutation`은 이번에도 dry-run에서 죽었다(제약 1, 남은 `.stryker-tmp`는 제약 5대로 지움). 바꾼 `src/core` 줄은 `syncPlan.ts`의 기기 설정 키 문자열 한 줄이라 문구 변이만 나온다 — 결함 복원 "`celebrations`가 동기화됨"이 같은 줄을 잡는다. `confettiParticles`·`countUpValue`(`src/ui`)·`finishCheer`(`src/records`)는 `src/core` 밖이라 변이 대상이 아니다 — 위 결함 복원으로 대신했다.

### 과거 판정 불변

판정 함수·골든 파일은 건드리지 않았고 그대로 통과한다. `cheer`는 같은 식을 `finishCheer`로 꺼냈을 뿐이다(`levelUp` 기본 false). 저장은 기기 설정 키 `celebrations` 하나(0절 결정 8), 동기화하지 않는다(`themePreference`와 같은 경로).

### 리뷰 반영(`/code-review high`, `main` 판본 REVIEW.md)

| 지적 | 등급 | 반영 |
|---|---|---|
| 세는 중에 화면을 누르면(예: "이미지로 공유") 네이티브 애니메이션을 멈춘 끝 콜백이 중간 값을 늦게 돌려줘 숫자가 중간에 멈출 수 있다 — 공유 이미지에 찍힌다 | Important | `skip`이 `setPlay(false)`도 한다 — 숫자는 리스너가 아니라 `countUpValue(value, false, 1)`, 색종이도 내려간다. 스캔 한 줄 |
| 설정 "축하 연출" 끔에도 새 메달이 `PopIn`으로 튄다(`PopIn`은 동작 줄이기만 안다) | Important | 새 메달을 연출 시계(`SCENE.medal`)로 튀긴다 — 설정 끔·동작 줄이기·다시 보기는 시계가 1이라 제자리. 완료 화면에서 `PopIn`을 뺐다. 스캔 한 줄 |
| 마운트 뒤 `animate`가 꺼지면 화면이 투명한 채로 남는다 | Nit | `play = animate ? moving : false`, effect가 시계를 1로. 스캔 한 줄(지금 흐름에서는 일어나지 않는다) |
| 연출 중 새 메달 `PopIn` 튐이 제목 묶음 페이드(250~450ms)에 가려 거의 안 보인다 | Nit | 위 Important와 같은 수정으로 300~600ms에 튄다 |
| 연속 주 제목 날 제목 "n주째 …"와 칩 "n주 연속"이 같은 말 | Pre-existing | 그때는 고치지 않음 → 사람 결정 규칙 6으로 칩을 지웠다 |

**2차(`/code-review high`, `71ee3c7` 뒤)**

| 지적 | 등급 | 반영 |
|---|---|---|
| 연출 중 누르면 `scene.setValue(1)` 뒤에 멈춘 네이티브 애니메이션의 중간 값이 JS로 늦게 돌아와, 다음 렌더(공유 버튼의 `setSharing`)에 카드·제목이 반쯤 투명하게 그려질 수 있다 | Important | `scene`·`fade.stopAnimation(() => setValue(1))` — 네이티브가 멈춘 값을 돌려준 뒤에 1로 맞춘다. 스캔 한 줄 |
| 평범한 날 판단(`!hasPr && !milestone && !weekDone && streak < 2`)이 제목 사슬과 두 곳 — ⑪이 사슬에만 레벨 오름을 더하면 레벨 날 제목이 "n번째 운동을 마쳤어요"로 덮인다 | Nit | 제목 사슬이 `null`이면 평범한 날(`plainOrdinal = headline === null ? total : null`). 스캔 한 줄 |
| README가 "레벨 오름일 때 색종이"라고 적지만 아직 레벨이 없다 | Nit | "레벨 오름은 PLAN v2.9 ⑪에서 더한다"로 고쳤다(PLAN의 README 문장과 이 부분만 다르다) |
| `src/db/**`(`syncStore.test.ts` 한 줄)·동기화 키 목록(`syncPlan.ts` `celebrations`)을 바꿔 REVIEW.md 3절상 **사람 확인 필요** | Nit | 고칠 것 없음 — 기기 설정 키 하나를 올리지 않게 더한 것뿐. **PR에 "사람 필요"로 적어 달라**(지휘자) |
| (리뷰어가 Nit 상한으로 뺀 것) `finishCheer` 주석이 `finishFigure` 위에 있음 | — | 바로잡음 |

### 실행 결과

- 1차: `npm run check` 통과 — `Test Files  110 passed (110)`, `Tests  1891 passed (1891)`(⑤a 합친 뒤).
- 2차: `npm run check` 통과(흔적·경계·린트·knip·타입·테스트·번들) — `Test Files  111 passed (111)`, `Tests  1938 passed (1938)`(⑧ 합친 뒤), ④ 합친 뒤 다시 `Test Files  113 passed (113)`, `Tests  1989 passed (1989)`.
- `git rev-list --count origin/main..HEAD`: 11(기능 2 · 테스트 보강 1 · 리뷰 반영 2 · 기록 4 · main 합침 3 — `c297a3f`는 기록이자 ④ 합침).

### 실기기 확인 목록(지휘자)

**맨 앞 — 시안 비교용 스크린샷(사람 결정 Q1 A·B).** 연속 2주 이상인 날 완료 화면의 마지막 장면(큰 불꽃 + 주황 숫자 배지)을 라이트 · 다크 · 동작 줄이기 켬 세 장, 연속 1주인 날(마스코트가 남음) 한 장. `docs/screenshots/v2.9/compare-celebrate-frames.png`와 비교한다. 화면 녹화로 마스코트 → 불꽃 바뀜(600~1050ms)과 일렁임 세 번 뒤 멈춤을 본다.

그 밖에 라이트·다크 · 글자 크기 최대 · 동작 줄이기 켬(11절 관례). 화면 녹화는 mobile MCP `mobile_start_screen_recording`.

1. ① 평범한 날 완료: 색종이 없음, 마스코트 커짐·제목 떠오름·숫자 세기는 있음.
2. ② 새 기록: 색종이 + 성공 진동, 숫자 카드 줄 트로피.
3. ③ 첫 운동: 제목 "첫 운동을 완료했어요!", 색종이.
4. ④ 주 목표 달성: 제목 "이번 주 목표 n회 달성!", 색종이.
5. ⑤ **프레임**: 색종이 1.6초 동안 끊김이 없는지(화면 녹화). 끊기면 `Confetti.tsx`의 `COUNT`를 24로(9.4 뒤집는 조건).
6. ⑥ 동작 줄이기 켬: 움직임 없이 마지막 장면이 200ms 페이드로, 색종이·숫자 세기 없음, 새 기록이면 진동은 있음.
7. ⑦ 설정 › 화면 › 축하 연출 끔: 처음부터 마지막 장면(페이드도 없음), 새 메달도 제자리. 켜면 다음 완료부터 다시 연출.
8. ⑧ 기록 탭 › 지난 운동 › 기록 공유: 카드가 처음부터 마지막 장면, 색종이·진동 없음.
9. ⑨ 연출 중 "완료"를 누르면 바로 닫힌다. 연출 중 "이미지로 공유"를 누르면 숫자가 최종 값으로 바뀐 이미지가 만들어진다(리뷰 Important 1).
10. ⑩ 평범한 날 제목 "**12**번째 운동을 마쳤어요"(숫자만 파랑)와 칩 "누적 12번째"가 함께 나오지 않는다. 주인공 숫자 이름 "이 운동에서 들어 올린 무게", 비유 "이 운동으로 …".
11. ⑪ **연속 3주인 평범한 날**(새 기록·이정표·주 목표·새 메달 없음): 색종이·성공 진동 없음, 마스코트 → 불꽃 + 숫자 3·제목·숫자 세기만. "3주 연속" 칩은 없다.
12. ⑫ 연출이 켜진 기기의 화면 녹화 첫 프레임에 최종 숫자·마지막 장면이 비치지 않는다(빈 화면 한두 프레임은 정상).
13. ⑬ 증량 판정이 난 운동을 마쳐도 완료 화면에 제안 글이 없다(H3 가).
14. 색종이가 **창의 아래 두 모서리**에서 나오는지(닻 `measureInWindow` 위치 — 헤더 높이만큼 어긋나지 않는지), 연출 중 스크롤해도 앱이 멈추지 않는지.
15. 숫자 세기가 중간에 멈추지 않고 끝에 정확한 값(예: 16,175.5)으로 끝나는지 — 네이티브 드라이버 값의 리스너로 센다.
16. 새 메달이 있는 날: 제목이 보인 뒤 메달이 톡 튀는지, 메달 셋 + "외 n개".
17. 보이스오버: 숫자 카드가 처음부터 최종 값("16,175.5kg")을 읽는지, 색종이는 읽지 않는지.
18. 설정 › 화면 묶음: 테마 고르기 아래 "축하 연출" 스위치와 설명 한 줄, 다크·글자 최대에서 줄이 겹치지 않는지.
19. 다크: 색종이 색(부위·불꽃·강조)이 `bgBody` 위에서 보이는지, 숫자 배지(어두운 숫자 on 주황)와 `streak.soft` 동그라미가 바탕에서 읽히는지.
20. 숫자 배지: 두 자리(12)·세 자리(100) 연속 주에서 동그라미가 알약으로 늘어나 숫자가 잘리지 않는지, 글자 크기 최대에서 배지가 넘치지 않는지.
21. 마스코트 → 불꽃 바뀜 중(600~950ms) 화면을 누르면 바로 불꽃 + 배지 마지막 장면, 반쯤 투명한 그림이 남지 않는지(2차 리뷰 Important).
22. 보이스오버: 불꽃 날 맨 위 그림이 "3주 연속"으로 읽히는지.
23. 공유 이미지(이미지로 공유): 맨 아래 서명이 "이왜들" 글자만인지.

### 규칙 정비자에게 넘길 문장

- `agents/IMPLEMENTER.md` 2절 "속성 테스트를 더한다" 뒤: "fast-check `fc.double`은 0·극값 근처로 쏠린다(v2.9 ⑥ 표본 30개 중 25개가 0). 소수 자리가 뜻이 있는 값(0.1kg 등)은 `fc.integer(…).map((n) => n / 10)`처럼 만든다 — `fc.double` 속성이 '끝값 내림'·'반올림 넘김' 결함을 놓쳤다."
- `agents/PLAN-REVIEWER.md`(시안 대조 자리): "시안 그림과 본문·다른 절의 표가 다른 요소를 그리면 검토에서 잡는다 — v2.9 ⑥ 완료 화면 맨 위(시안 큰 불꽃 vs 4.1·DS5·DS10 마스코트)와 9.1 '이번 주 불꽃 켜짐'(없는 요일 줄)에서 구현자가 ask로 멈췄다."
- `REVIEW.md`(화면 숫자 자리): "Animated 네이티브 드라이버 값의 리스너로 화면 숫자를 정하는 곳은, 중간에 `setValue`로 끊을 때 멈춘 애니메이션이 늦게 돌려주는 중간 값까지 본다 — 마지막 값은 리스너가 아니라 상태로 정한다(v2.9 ⑥ 리뷰 Important)."

### 하지 않은 것 · 남은 위험

- 실기기 확인(위 목록). 숫자 세기(네이티브 값 리스너)·색종이 위치(`measureInWindow`)·프레임은 기기에서만 확인된다. 화면 스냅숏은 없다(RTL 없음 — 순수 함수와 소스 스캔으로 잠갔다).
- 일렁임은 `transformOrigin: 'bottom'`의 세로·가로 크기 바꿈이라 SF 심볼 글자 상자 아래를 기준으로 한다 — 불꽃 그림의 밑동과 상자 아래가 다르면 살짝 떠 보일 수 있다(목록 맨 앞 녹화).
- **⑪에게**: 레벨이 오른 날 `finishFigure({ streak, levelUp: true })`·`finishCheer({ …, levelUp: true })`를 넘기고, 제목 사슬(`headline`)에 레벨 오름을 더하면 평범한 날 판단이 따라온다(한 곳). 레벨 한 줄·핀 연출은 `SCENE`에 장면을 더해 같은 시계로.
- `PopIn`은 `useReduceMotion`의 첫 값이 true라 첫 마운트에 튀지 않는다(9.3이 적은 문제). 완료 화면에서는 뺐지만 운동 중 새 기록 칩(`workout.tsx`)에는 남아 있다 — DS4(⑤b) 몫이라 손대지 않았다.
- `Badge.tsx`는 `main`과 같다(되돌림) — ④와 겹치지 않는다.
- PR에 REVIEW.md 3절 "사람 필요"(동기화 키 목록·`src/db` 테스트 한 줄)를 적어야 한다.
- 수정표 밖: `src/records/medalText.test.ts` "진동(celebrate)은 한 곳에서 한 번 — …"의 정규식(`const cheer = .*medals\.length > 0` → `finishCheer({ hasPr, milestone, weekDone, medals })`) — DS5가 `cheer`를 꺼내라고 한 기계적 결과(판정은 같다).

## PR ⑫ 4.1 앱 아이콘·마스코트 그림

기준 `main` `7c281f4`. `src/core`·판정 골든은 고치지 않았다(diff 0줄). 화면 파일(④·⑤b·⑥ 작업 중)도 고치지 않았다 — `src/`에서 바뀐 것은 `src/ui/Mascot.tsx` 하나.

### 범위 표

| 커밋 | 한 일 | 파일 |
|---|---|---|
| `ce1ea70` | 마스코트 포즈 3장 + `Mascot` `pose="level"` | `scripts/blender/mascot.py`(새), `assets/mascot.png`·`mascot-best.png`·`mascot-level.png`(새), `src/ui/Mascot.tsx` |
| `b040e0b` | 앱 아이콘 라이트·다크·틴트·안드로이드 판, 미리보기, 앱 설정 | `scripts/blender/app_icon.py`, `assets/icon.png`·`icon-dark.png`(새)·`icon-tinted.png`(새)·`adaptive-icon.png`·`adaptive-icon-background.png`(새)·`splash-icon.png`, `app.config.ts`, `docs/screenshots/v2.9/pr12-icon-preview.png`(새) |
| `4fa8746` | `/code-review high` 반영(아래) — 다시 구운 PNG 10장이 앞 커밋과 바이트까지 같다 | `mascot.py`, `app.config.ts` |
| `d1f20e0` | DEV-RECORD PR ⑫ 절 | 문서 1 |
| (합침) | `origin/main`(④ #140) 합침 — 이 기록만 충돌(두 절이 끝에 같이 붙음, ④ 절 다음에 ⑫ 절) | 문서 1 |
| (이 기록 보강) | 지휘자 답(Important → ⑥) · 파란 면 위 마스코트 자리 목록 | 문서 1 |

굽기(이 맥북, Blender 5.3.0): `/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python scripts/blender/mascot.py -- assets`(약 40초) → `… app_icon.py -- assets docs/screenshots/v2.9/pr12-icon-preview.png`(약 20초). 같은 입력이면 바이트까지 같은 PNG가 나온다.

### 만든 그림

| 파일 | 형식 | 무엇 | 쓰는 곳 |
|---|---|---|---|
| `assets/mascot.png` | 1024 RGBA | 기본 포즈(A안 원본) | `<Mascot />` — 빈 상태·첫 실행·오늘 탭 말풍선 |
| `assets/mascot-best.png` | 1024 RGBA | **환호** — 팔 바깥 위로, 웃는 반달 눈, 벌린 입(분홍 혀) | **`<Mascot pose="best" />`** — 완료 화면(⑥이 쓰는 포즈 이름은 `best`, 파일 이름 유지) |
| `assets/mascot-level.png` | 1024 RGBA | **힘자랑** — 오른팔 알통, 오른쪽 윙크, 벌린 입 | **`<Mascot pose="level" />`** — 레벨 오름 카드(⑪) |
| `assets/icon.png` | 1024 RGB | 번쩍이 기본 + 크림 `#FFF3DC`(왼쪽 위) → 하늘 `#DCEBFF`(오른쪽 아래) 대각선 그라데이션 | `ios.icon.light`, 위쪽 `icon` |
| `assets/icon-dark.png` | 1024 RGBA | 배경 없는 번쩍이(그라데이션 없음) — iOS가 어두운 바탕을 깐다 | `ios.icon.dark` |
| `assets/icon-tinted.png` | 1024 RGB | 흑백 판(몸 `#EDEDED`·팔 `#CFCFCF`·발 `#B8B8B8`·눈·입 `#1A1A1A`, 광택 60%) + **검은 바탕** | `ios.icon.tinted` |
| `assets/adaptive-icon.png` | 1024 RGBA | 번쩍이 기본, 아이콘의 0.62배 — 66dp 안전 원 안(스크립트가 assert) | 안드로이드 `foregroundImage`, 시작 화면 마크(`launchMark`) |
| `assets/adaptive-icon-background.png` | 1024 RGB | 아이콘과 같은 그라데이션 | 안드로이드 `backgroundImage` |
| `assets/splash-icon.png` | 1024 RGBA(흰색 + 알파) | 흑백 판의 밝기를 알파로(단색) | 안드로이드 `monochromeImage`(테마 아이콘) |
| `docs/screenshots/v2.9/pr12-icon-preview.png` | 600×800 | **29·40·60pt(@3x 87·120·180px) 미리보기** — 줄: 라이트 아이콘/밝은 배경화면, 라이트 아이콘/어두운 배경화면, 다크 아이콘, 틴트 아이콘(주황 틴트) | 지휘자 29pt 실기기 확인용 |

### 정한 것 (PLAN 문장 → 구현)

- **치수**: `mascot.py`가 A안 `bell()`(`.drafts/design-research/mock/mascot.html`)의 SVG `d` 문자열·`rect`·`ellipse` 값을 글자 그대로 옮기고, 작은 SVG 경로 해석기(M H V C Q A Z, 호는 SVG 1.1 F.6.5)로 읽는다. 1px = 200/1024 SVG 단위. 기존 `mascot.png`(외곽선 판)는 읽지 않는다.
- **A안 시안과 같은 모양인지(4.1 검증)**: 구운 1024px을 512px로 면적 평균해 시안 초안 `docs/screenshots/v2.9/mascot-bell-*.png`(512, Chrome 렌더)와 비교 — 세 포즈 모두 알파 평균 차 0.0004~0.0005, 알파가 0.5 넘게 다른 픽셀 **0개**(덮인 픽셀 9.2만~9.7만 중), 색(미리 곱한 RGB) 평균 차 0.0004. 몸 픽셀 = `(39, 99, 238)` = `#2763EE`. 아이콘 왼쪽 위·오른쪽 아래 = `(255,243,220)`·`(220,235,255)`.
- **아이콘 배치**: 시안 `iconMascot()`와 같다 — SVG 점 (100, 113)이 아이콘 52% 높이, 1단위 = 5.12px.
- **틴트 판은 검은 바탕을 구워 넣는다**: Expo SDK 58 `withIosIcons`가 라이트·틴트 판의 투명을 **흰색**으로 채운다(`removeTransparency`, `backgroundColor: '#ffffff'`). 투명 틴트 판이면 아이콘 전체가 밝게 틴트된다. 시안 틴트 칸도 검은 바탕이다.
- **안드로이드 테마 아이콘 = 같은 흑백 판, 안드로이드 형식으로**: 안드로이드는 `monochromeImage`의 알파만 읽고 테마 색으로 칠하며, 적응형 캔버스라 안전 영역 크기여야 한다 → iOS 틴트 파일을 그대로 쓸 수 없다. 흑백 판(같은 모양·같은 회색값)을 전경과 같은 크기로 그려 밝기를 알파로 옮긴 것이 `splash-icon.png`(PLAN의 "단색")다 — 눈·입(`#1A1A1A`)이 알파 0.1이라 테마 아이콘에서도 얼굴이 보인다.
- **키 이름(SDK 58 확인)**: `ios.icon: { light, dark, tinted }`(`@expo/config-types` `IOSIcons`), `android.adaptiveIcon.backgroundImage`(있으면 `backgroundColor`를 덮어써 지웠다). `npx expo config --type prebuild`로 값이 그대로 나오는 것을 확인했다.
- **시작 화면 바탕** `#2F6FE4` → `#FFF3DC`. 마크는 `adaptive-icon.png`라 함께 바뀌었다.
- **`ios.buildNumber` 2 → 3**: 그 줄의 주석("아이콘을 바꾸면 올린다 — 빌드 번호가 같으면 알림에 예전 아이콘")대로. `package.json` 버전은 그대로.
- **29pt·하늘 끝**: `#DCEBFF` 그대로 뒀다(PR ⑫ 할 일 1 — 실기기 29pt를 보고 정한다). 미리보기 87px에서 그라데이션은 거의 크림·흰색으로 보이고, 손잡이·몸·눈은 실루엣으로 읽힌다(자물쇠 인상 남음 — 4.1대로 모양은 바꾸지 않음).
- **밴딩 노이즈 안 넣음**: G 채널이 243→235(8단계), R·B가 35단계라 1단계 차이의 넓은 띠뿐이다. 실기기에서 띠가 보이면 넣는다(PR ⑫ 할 일 2).
- 파일 크기: `mascot.png` 79→52KB, `mascot-best.png` 93→53KB, `icon.png` 276→90KB(1024로 커져도 외곽선·질감이 없어 작아졌다).

### 검증 — 결함 복원 (그림 스크립트의 assert)

`mascot.py` `self_check()`(호 중심·경로 끝점·손잡이 꼭대기 38·몸 안팎·타원 경계)와 `app_icon.py`의 안전 영역 assert가 굽기 전에 돈다.

| 되살린 결함 | 잡은 곳 | 원상복구 |
|---|---|---|
| 호 중심 방향 뒤집기(`large == sweep` 부호) | `self_check` 호 끝점 assert(`AssertionError`, PNG를 쓰지 않음) | `cp` 백업 → `cmp` 같음 |
| 3차 곡선 조종점을 상대 좌표로 읽지 않기 | `self_check` 몸 안팎 assert | 같음 |
| 안드로이드 전경을 0.75배로 키우기 | `app_icon.py` "mark leaves the safe zone" | 같음, `git status` 깨끗 |

`Mascot.tsx`는 표 한 줄(포즈 → 그림)이라 결함 복원 대상이 없다(호출하는 화면이 아직 `level`을 쓰지 않는다 — ⑪이 쓴다). `grep -rn "assets/mascot" src` → `src/ui/Mascot.tsx` 세 줄뿐(4.1 "한 곳에서만").

### `/code-review high` 지적과 처리

| 지적 | 등급 | 처리 |
|---|---|---|
| 완료 카드 서명 줄 `FinishReport.tsx:195`의 `<Mascot size={t.space[6]} />`(24pt)가 `accent.fill`(#2763EE) 카드 위에서 몸이 묻힌다 — 새 그림은 외곽선이 없고 몸색이 카드와 같다. 4.1 "44pt보다 작은 자리에 두지 않는다"에도 어긋난다 | Important | **지휘자 결정 (a): 이 PR에서 고치지 않고 지휘자가 ⑥에 넘긴다**(⑥이 완료 카드를 다시 짓는 중). 아래 "파란 면 위 마스코트 자리" |
| 다크 모드에서 시작 화면이 크림으로 번쩍인다 — `expo-splash-screen`은 `dark: { backgroundColor }`를 받는다 | Nit | PLAN 4.1대로 크림 하나로 뒀다. 주석의 "단색만 된다"를 "그라데이션이 안 된다"로 바로잡음(`4fa8746`). 다크 시작 화면 색은 사람이 정할 일 |
| `ellipse()`가 타원 한가운데에서 0/0 → 0 | Nit | 고침(`4fa8746`) — 지금 배치에선 그 픽셀이 없어 그림은 같다 |
| `flatten()`이 하위 경로 둘 이상을 잘못 닫는다 | Nit | 하위 경로 하나만 받도록 assert(`4fa8746`) — 시안 경로는 모두 하나 |

### 실행 결과

- `npm run check` 통과 — 흔적·경계·린트·knip·타입·테스트·번들(`expo export`) 모두 통과. `Test Files 109 passed (109)` / `Tests 1909 passed (1909)`.
- `git rev-list --count main..HEAD` = 3(이 기록 커밋 전). `origin/main`(④) 합친 뒤 `npm run check` 다시 통과 — `Test Files 111 passed (111)` / `Tests 1960 passed (1960)`.

### 실기기 확인 목록 (지휘자)

**홈 화면 아이콘** — 새 빌드(`buildNumber` 3)를 깐 뒤:
1. ★ 라이트 아이콘 60pt: 밝은 배경화면·어두운 배경화면에서 그라데이션(크림→하늘)과 가장자리가 보이는지.
2. ★ 다크 아이콘(설정 › 홈 화면 › 어둡게): 배경 없는 번쩍이, 손잡이 위쪽이 시스템 어두운 바탕에 묻히지 않는지(시안 기준 2.8~3.8). 묻히면 다크 판만 몸색을 밝힐지 사람에게 묻는다(4.1 할 일 3).
3. ★ 틴트 아이콘(색조): 검은 바탕에 밝은 몸, 검은 눈·입이 보이는지. 바탕이 하얗게 틴트되면 실패다(Expo가 투명을 흰색으로 채운 것).
4. ★ 29pt — 설정 앱 목록·스포트라이트: 크림과 같아 보이는지 기록(4.1 할 일 1). 하늘 끝을 진하게 하려면 `#D2E4FF`(3.97)·`#C8DDFF`(3.71)까지만. 비교용 `docs/screenshots/v2.9/pr12-icon-preview.png`.
5. 시작 화면: 크림 바탕 + 가운데 번쩍이(라이트·다크 모드 둘 다 — 다크에서 크림 번쩍임이 거슬리는지).
6. 밴딩: 60pt 아이콘 그라데이션에 띠가 보이는지.

**마스코트**(4.1 검증) — 라이트·다크·글자 최대:
7. 빈 상태(`EmptyState`)·첫 실행(`GettingStarted`)·오늘 탭 말풍선(`Bubble`, 기본 포즈): 외곽선 없는 파란 몸이 흰 카드·다크 카드(`#1A1B21`, 3.36)에서 읽히는지.
8. 완료 화면 환호(`pose="best"`) — ⑥ 머지 뒤 그 화면 그대로. 서명 줄 24pt 번쩍이(위 Important)가 파란 카드에서 어떻게 보이는지.
9. 레벨 오름 힘자랑(`pose="level"`) — ⑪이 화면을 만든 뒤.

### 파란 면 위 마스코트 자리 (지휘자 요청 — `origin/main` `44f771c` grep, 고치지 않음)

`git grep -n "<Mascot" origin/main -- src` 다섯 자리의 바탕을 따라가 봤다. 몸 `#2763EE`·팔 `#1F55D6` 대비(WCAG, 그래픽 3:1 기준).

| 자리 | 바탕 | 몸 / 팔 대비 | 판단 |
|---|---|---|---|
| `src/session/FinishReport.tsx:195` 완료 카드 서명 줄, 24pt | `accent.fill` `#2763EE`(라이트·다크 같음) | **1.00 / 1.23** | **묻힌다** — 위 Important, ⑥ |
| `src/onboarding/GettingStarted.tsx:14` 첫 실행, 96pt | `Section tone="accent"` = `accent.soft` — 라이트 `#E6EEFF`, 다크 `#2763EE38`(bgBody 위 ≈ `#132143`) | 라이트 4.39 / 5.42 · **다크 3.10 / 2.51** | 파란 면은 아니지만 다크에서 팔이 3 아래 — 실기기 확인 목록 7에서 본다 |
| `src/session/FinishReport.tsx:140` 완료 화면 위, 96pt | 화면 바탕 `bgBody` — 라이트 `#F2F4F8`, 다크 `#0E0F13` | 라이트 4.65 / 5.73 · 다크 3.74 / 3.04 | 문제 없음 |
| `src/ui/Bubble.tsx:16` 오늘 탭 말풍선, 48pt | 말풍선 카드 바깥 = 화면 바탕(`index.tsx`에서 hero `Section` 다음 형제) | 같음 | 문제 없음. hero(`accent.fill`) 안에는 마스코트가 없다 |
| `src/ui/EmptyState.tsx:11` 빈 상태(식단·기록), 64pt | 화면 바탕 | 같음 | 문제 없음 |

### 규칙 정비자에게 넘길 문장

- `agents/PLAN-REVIEWER.md`: "설계가 그림(마스코트·아이콘)의 색·외곽선을 바꾸면, 그 그림이 놓인 **모든 자리의 바탕색**과 크기를 `grep`으로 찾아 대비를 다시 본다 — v2.9 4.1에서 외곽선을 없앤 번쩍이가 완료 카드 서명 줄(파란 `accent.fill` 위 24pt)에서 묻혔다."
- `agents/PLAN-REVIEWER.md`: "설계가 플랫폼마다 쓰는 그림 파일을 '같은 그림'으로 묶으면, 각 플랫폼이 그 파일을 어떻게 읽는지(iOS 틴트 = 밝기, Expo가 투명을 흰색으로 채움 / 안드로이드 테마 = 알파만, 안전 영역 크기) 확인하고 파일을 나눈다 — v2.9 4.1 '틴트 판 = monochromeImage'."

### 하지 않은 것 · 남은 위험

- 실기기 빌드·설치·확인(위 목록, 지휘자). 안드로이드 기기 확인은 없다.
- **Important 하나를 고치지 않았다**: 완료 카드 서명 줄 24pt 번쩍이(⑥ 화면 파일) — 지휘자 결정 (a)로 ⑥에 넘김.
- 마스코트 PNG가 512 → 1024px(4.1 "1024 RGBA")이라 화면에서 디코딩 메모리가 장당 커진다(가장 큰 자리 96pt).
- 상표·디자인 검색은 하지 않았다(4.1 — 출시 전에 사람이 한 번).

## PR ⑤b DS4 운동 중 ② — 세트 줄·휴식 막대·키보드 도구 줄·원판·0kg·새 기록·미리 채운 값

기준 ⑤a 브랜치 `7d3595a` 위에서 시작했다. 작업 중 `origin/main`을 두 번 합쳤다: `72ab002`(⑤a #137·⑧ #138, 충돌 없음), 기록 뒤 ④ #140(이 기록 절 자리만 충돌 — ④ 절 뒤에 붙임). 설계서 PLAN v2.9 10절 DS4 중 11절 ⑤b 줄, 8절 "운동 중" ④⑦. 카드 머리·안내 줄·⋯ 시트는 ⑤c다. **실기기 빌드·설치·조작은 하지 않았다** — 첫 단계(도구 줄)만 지휘자가 실기기로 봤고, 나머지는 확인 목록이 아래에 있다.

### 범위 표

| 커밋 | 한 일 | 파일 |
|---|---|---|
| `70fcbec` | **첫 단계**: 숫자 키보드 위 도구 줄 최소 구현(RN 0.88 `InputAccessoryView`, 새 부품 `KeyboardBar` — 플랫폼 분기는 `src/ui`만, 경계 검사). 지휘자 실기기 (a) 붙음 (b) [다음 칸] (c) [세트 완료] 통과, 다크는 못 봄 | `SetInputs`, `src/ui` 4, `workout.tsx` |
| `4f39486` | ⑤a 실기기 지적: 보고 있는 줄(`accent.soft`)에서 빈 고리가 사라짐 → 빈 고리 `borderEmphasized` | `ProgressRing`, `palette.test`, `app-scans` |
| `a626631` | 세트 줄 결정 20, 미리 채운 값(`prefillMarks`), 0kg `warning`, 새 기록 칩 `streak`·불꽃, 원판 줄을 현재 세트 안으로, 도구 줄 자리를 0 크기 창에 가둠(첫 빌드의 빈 띠) | `SetInputs`, `workout.tsx`, `Fields`, `KeyboardBar`, `prefillMarks`(+테스트), `app-scans` |
| `0e5df2b` | 새 기록 글 전 → 후 + 차이(`prValue` 본문만) | `FinishReport`, `app-scans` |
| `39a9093` | 휴식 막대: 어두운 알약·남은 시간 고리·초과 시간(5분까지), 토큰 `inverse`·`shadow.float` | `workout.tsx`, `rest`, `restClock`(+테스트), `tokens`, `palette.test`, `UI-STANDARD`, `app-scans` |
| `02eb203` | 입력 중에 세트를 완료해도 뒤 세트가 따라간다(칸이 사라질 때 입력을 마침) | `Fields`, `workout.tsx`, `app-scans` |
| `72ab002` | `origin/main`(⑤a·⑧) 합침 | — |
| `4cf304e` | 리뷰 반영 Nit 둘(아래) | `rest`, `workout.tsx`, `app-scans` |
| `70b43fc` | DEV-RECORD PR ⑤b 절 | 문서 1 |
| `6082bf4` | `origin/main`(④ #140) 합침 — DEV-RECORD 제목 줄·절 자리만 충돌 | — |
| (다음 커밋) | 합친 뒤 검사 숫자 | 문서 1 |

`git diff --stat origin/main...HEAD`(이 기록 전): 17 files changed, 552 insertions(+), 113 deletions(-). 새 테스트 35개(`prefillMarks.test` 10, `restClock.test` 5, `app-scans` 운동 중 ② 12, `palette.test` 4 × 두 테마 8). **`src/core`는 건드리지 않았다** — 판정 함수·골든 파일 그대로.

### 화면에 보이는 변화

| 자리 | 전 | 후 |
|---|---|---|
| 현재 세트 | 모든 줄이 같은 모양(작은 −/+ 원 + 숫자 + 오른쪽 64 ○) | **현재 세트만** 파란 테두리 + "3세트째 · 지난번 60kg × 7회" + 64 숫자 칸 둘(−/+ 기호만, 단위 kg·회) + "힘이 2회 더 남았어요"(±) + 원판 줄 + 꽉 찬 56 "✓ 3세트 완료"(워밍업은 "워밍업 1 완료") |
| 끝낸 세트 | 연파랑 면, 숫자 칸 그대로, 파란 ✓ 원 | 한 줄: 번호 · "60kg × 8회"(굵게, 여유 횟수가 있으면 " · 힘 2회 남김") · 오른쪽 작은 초록 원 ✓(26). 카드 면 + 아래 구분선. ✓를 누르면 완료 취소 |
| 다음 세트 | 숫자 칸 그대로 | 한 줄: `bgSurface` 줄 · 흐린 "60kg × 8회" · 빈 고리 ○(누르면 그 값으로 완료) |
| 미리 채운 값 | 늘 진함 | 손대지 않은 값은 회색·보통 굵기, 보이스오버 "…, 미리 채운 값". ±·입력·지난번 채우기로 바꾸면 진하고, 뒤 세트로 따라간 값도 진하다 |
| 여유 횟수 | 머리 줄 캡션 "여유 횟수" + 입력칸 | 숫자 칸 아래 "힘이 n회 더 남았어요"(값이 없으면 "–") + ±(기호 16, 누름 44). 직접 입력칸 없음 |
| 원판 줄(B8) | 세트 줄 아래 footnote | 현재 세트 카드 안, 완료 버튼 위 `caption` |
| 0kg 경고 | 빨강 "무게가 0kg으로 기록됐어요." | `warning`(주황) "무게가 0kg으로 기록됐어요" |
| 새 기록 칩 | 파란 칩 "새 기록 · 최대 무게(추정) 74kg (+2.5)" | 주황 칩 + 불꽃 "새 기록 · 최대 무게(추정) 71.5 → 74kg +2.5"(지난 기록이 없으면 "74kg"). 완료 화면·공유 이미지의 글도 같다 |
| 휴식 막대 | 화면 아래 연파랑 띠: 큰 시간 + ✎, "−10초"·"+10초" 글자 버튼, 건너뛰기 아이콘 | 아래 떠 있는 어두운 알약(그림자): 남은 시간 고리 + "쉬는 중 / 1:23"(누르면 휴식 시간 시트) · `small` −10초 · +10초 · 흰 "그만 쉬기" |
| 휴식이 끝난 뒤 | 막대가 사라짐 | 남아서 "쉬는 시간이 끝났어요 / +0:12 더 쉬는 중"(주황 원 시계, 그만 쉬기만). 다음 세트 완료·그만 쉬기·끝난 뒤 5분이면 사라짐 |
| 키보드 | 시스템 숫자 키보드만 | 위에 도구 줄: 왼쪽 "쉬는 중 0:42"(쉬는 중일 때), 오른쪽 [다음 칸](무게 칸) · [✓ 세트 완료](iOS) |
| 기록 상세(편집) 세트 줄 | 운동 중과 같은 줄 | 모든 줄이 64 숫자 칸 + 머리 오른쪽 ✓ 원(완료 버튼 없음) |
| 종목 목록 시트 빈 고리 | 보고 있는 줄에서 안 보임 | 회색 테두리 고리 |

### 설계서와 다르게·설계서에 없어 정한 것 · 지휘자 결정

| # | 자리 | 정한 것 | 이유 |
|---|---|---|---|
| 1 | 끝낸·다음 세트 줄 편집(지휘자 결정 ⑤b-2 (가)) | 운동 중에는 현재 세트(첫 안 끝낸 세트)만 숫자 칸. 끝낸 줄 ✓ = 완료 취소 → 첫 안 끝낸 세트가 되면 현재 세트로 열려 고친다. 다음 줄 ○ = 채워진 값 그대로 완료. 밀어 삭제는 모든 줄. 기록 상세는 모든 줄 숫자 칸 | 시안은 현재 세트만 칸이고 다른 줄 편집 방법이 설계서에 없었다. 잃는 것: 다음 줄 값을 미리 따로 바꾸기(현재 세트 값이 뒤로 따라가는 것은 그대로) |
| 2 | "↑ 지난번보다 1회 더"(8절 ④) | 하지 않음(지휘자 결정 ⑤b-3) | 11절 ⑤b 줄·DS4 본문에 없고 비교 규칙도 없다 — 후속 |
| 3 | 새 기록 칩 자리 | **설계서와 다르다**: 지금 자리(종목 카드 맨 위 `PopIn`) 그대로, 모양만 `streak` 면 + 불꽃 + 전 → 후(지휘자 결정 ⑤b-4 (가)) | DS4 "지금처럼 그 세트 줄 안"은 지금 코드와 다르고 `PrHit`에 세트 번호가 없다 |
| 4 | `prValue` | `FinishReport.tsx`에서 옮기지 않고 함수 본문만(지휘자 결정 ⑤b-5) | ⑥이 같은 파일을 고친다 |
| 5 | 휴식 막대 면(지휘자 결정 ⑤b-6 (가)) | 토큰 `colors.inverse`(라이트 `#14161B`, 다크 `#2E3039`) **면 하나** — 물을 때 적은 `{ face, text }`의 text 키는 두지 않았다. 위 글자·버튼은 `SurfaceContext` `hero` 규칙(흰 글자 `onAccent`, 주 버튼 흰 면, 보조 6% 흰 면 + 흰 테두리)을 그대로 쓴다. 그림자 `colors.shadow.float`(3.2 값, RN `boxShadow` 문자열) | 새 면 문맥을 만들지 않고 부품 규칙을 다시 쓴다. 대비: 흰 글자 18.1/13.1, 보조 버튼 글자 15.6/11.0 |
| 6 | 초과 시계 | `warning.fill` 원 + **`inverse` 색 시계**(물을 때는 "흰 시계") | 흰 시계는 다크 `warning.fill`(#F2B124) 위에서 대비가 낮다. `inverse`와 `warning.fill`은 5.3/6.9 |
| 7 | 빈 고리(지휘자 결정 ⑤b-7) | 0일 때만 `borderEmphasized`, 채운 고리의 남은 바탕은 `bgSurface`. 다음 세트 ○도 같은 빈 고리 | 대비 bgCard 4.19/4.41 · accent.soft 3.60/3.58 |
| 8 | 여유 횟수 줄(지휘자 결정 ⑤b-8) | "힘이 – 회 더 남았어요", +는 1부터, −는 0부터, 0~10, ±만 | — |
| 9 | 다음 세트 줄의 숫자 색 | 손대지 않은 값은 흐리게(8절 "다음 세트 = textSecondary"), 손댄 값·뒤로 따라간 값은 진하게 | DS4 "그 값이 뒤 세트로 따라간 경우도 진하게"와 8절을 둘 다 지킨다 |
| 10 | 손댄 칸을 드는 법 | 종목 기록 키 → 세트 번째 → 칸. 편집 앞뒤 세트를 견줘 바뀐 칸을 표시(뒤로 따라간 값 포함). 세트 삭제·앞에 워밍업 추가 때 번째를 같이 민다, 대체 운동으로 바꾸면 버린다, 뒤에 붙인 세트(세트 추가)는 흐리다 | 세트에 고유 id가 없다. 화면 상태로만 든다(PLAN "저장하지 않는다") |
| 11 | 고리의 전체 길이 | `RestState.seconds`(이번에 정한 길이)를 같이 적는다. ±10초는 처음 길이에 더한다(리뷰 Nit), 시트에서 고른 시간은 새 휴식. 옛 값에는 없어 가득 | `nativeRestTimer`는 동기화·백업 밖 기기 키(`SYNC_BOOKKEEPING_KEYS`) |
| 12 | 그림자 자리 | 휴식 막대에만. UI-STANDARD의 "주 버튼·세트 완료 버튼"은 `Button`에 그림자가 아직 없어 문장을 고쳤다 | `Button`을 고치면 모든 주 버튼이 바뀐다 — 부품 PR에서 |
| 13 | 끝낸 세트 줄 글 | 무게가 0이면 "12회"만(0kg 경고 줄이 따로 말한다) | `FinishReport` `topSetText`와 같은 규칙 |
| 14 | 휴식 막대 보이는 글 | 시안대로 "쉬는 중 / 시간"만, 종목 이름·남은 세트는 보이스오버 이름에만 | 진행 막대·카드가 같은 것을 보인다 |
| 15 | 도구 줄 자리 | `InputAccessoryView`를 0 크기 절대 위치 창(`overflow: hidden`)에 넣는다 | 첫 빌드에서 세트 1을 도구 줄로 끝낸 뒤 세트 2 줄 머리를 빈 띠(약 35pt)가 덮었다(지휘자 실기기). RN 소스를 보면 ID를 지운 칸이 옛 도구 줄을 계속 들고, 재활용된 뷰가 세트 2에 다시 쓰인다. 새 줄은 지난 세트 칸이 사라져 그 경로가 없고, 창은 남은 경우를 가린다 — **실기기로 다시 본다** |
| 16 | 입력 중 완료 | `NumberField`가 사라질 때 마치지 않은 입력을 한 번 마친다(`onCommit`). 그새 세트 수가 바뀌었으면 따라가기를 버린다 | 현재 세트 칸이 완료와 함께 한 줄로 접혀 blur가 오지 않았다 — 직접 입력한 값이 뒤 세트로 따라가지 않았다 |
| 17 | ③ 세트 줄 캡션 폭 Nit | 캡션 "여유 횟수"가 숫자 칸 아래 자기 줄로 옮겨 머리 줄에는 "n세트째"와 지난번 칩만 남는다 | 375pt·글자 최대에서 칩이 잘리는지는 실기기 목록 5 |

### 테스트 ↔ 항목

| PLAN DS4 항목 | 테스트 |
|---|---|
| 세트 카드(결정 20): 끝낸 세트 색 면 없음·초록은 ✓ 원뿐·파랑은 현재 세트 테두리·완료 버튼 | `app-scans` "결정 20: 끝낸 세트는 색 면 없이 …" |
| "n세트 완료" large·워밍업 이름, 도구 줄 [세트 완료]와 같은 함수 | `app-scans` "결정 20: 현재 세트 아래 꽉 찬 large …" |
| 무게·횟수 증감 누름 44 × 64(NumberField onStep), 옛 칸 지움 | `app-scans` "세트 숫자 칸은 NumberField onStep …", DS1 "세트 숫자 칸(NumberField onStep) …" |
| 여유 횟수 증감 누름 44 | `app-scans` "여유 횟수는 ±만 …" |
| 도구 줄(결정 19): iOS·현재 세트만·[다음 칸] 무게 칸만·small | `app-scans` "결정 19: …" |
| 휴식 초과: +0:01부터, 다음 세트 완료·그만 쉬기·5분에 사라짐, 종료 시각에서 파생 | `restClock.test` 4 + 속성 1, `app-scans` "휴식 막대: …" |
| `prValue`: "71.5 → 74kg +2.5" / "74kg" / 횟수 그대로, 칩과 완료 화면이 같은 함수 | `app-scans` "새 기록 글(prValue 하나 …)" |
| 미리 채운 값: 흐림·보이스오버, ± 한 번이면 진함, 뒤로 따라가면 진함, 끝낸 세트는 진함 | `prefillMarks.test` 10, `app-scans` "미리 채운 값: …" |
| 원판 줄(B8)·0kg(`warning`)·새 기록 칩 | `app-scans` "원판 줄(B8)은 …" |
| 세트 줄 모양(지휘자 결정 ⑤b-2) | `app-scans` "세트 줄 모양: …" |
| 입력 중 완료 → 따라가기 | `app-scans` "입력 중에 세트를 완료해 칸이 사라져도 …" |
| ⑤a 빈 고리 | `palette.test` "빈 고리(borderEmphasized) vs …", `app-scans` "빈 고리(0)는 …" |
| 휴식 막대 대비 | `palette.test` "휴식 막대: onAccent vs inverse …"·"초과 시계 원 …"·"면이 화면 바탕에서 떨어진다" |
| 손가락 기준(UI 트리)·글자 최대 "62.5"·다크·화면 검증 상태 | 실기기 확인 목록(아래) — RTL이 없다 |

### 결함 복원 (백업 → 결함 → 해당 테스트만 → 되돌리고 `cmp`)

| 되살린 결함 | 실패한 테스트 | 원상복구 |
|---|---|---|
| `markEdited`가 첫 세트만 표시(뒤로 따라간 값 놓침) | `prefillMarks` 2 실패 | `cmp` 일치 |
| 워밍업을 앞에 넣어도 표시를 안 밂 | `prefillMarks` 1 실패 | `cmp` 일치 |
| 초과 시간을 내림으로 셈("+0:00"부터) | `restClock` 2 실패 | `cmp` 일치 |
| 초과 한도 10분 | `restClock` 1 실패 | `cmp` 일치 |
| 끝낸 세트에 `success.soft` 면 | `app-scans` 1 실패 | `cmp` 일치 |
| 도구 줄 자리를 0 크기 창에 가두지 않음 | `app-scans` 1 실패 | `cmp` 일치 |
| 미리 채운 값 흐림·"미리 채운 값" 빠짐 | `app-scans` 1 실패 | `cmp` 일치 |
| 도구 줄 [세트 완료]가 키보드를 안 닫음 | `app-scans` 1 실패 | `cmp` 일치 |
| 모든 세트 줄에 도구 줄 | `app-scans` 1 실패 | `cmp` 일치 |
| 휴식이 0이 되면 막대가 사라짐(옛 동작) | `app-scans` 1 실패 | `cmp` 일치 |
| `prValue` 지난 기록 없을 때 "(+0)" | `app-scans` 1 실패 | `cmp` 일치 |
| 칸이 사라질 때 입력을 안 마침 | `app-scans` 1 실패 | `cmp` 일치 |
| 빈 고리를 `bgSurface`로 되돌림 | `app-scans` 1 실패 | `cmp` 일치 |
| ±10초가 고리 전체 길이를 남은 시간으로 덮음 | `app-scans` 1 실패 | `cmp` 일치 |
| 다크 `inverse`를 밝은 회색으로 | `palette` 2 실패 | `cmp` 일치 |
| 빈 고리 검사를 옛 색(`bgSurface`)으로 — ⑤a 버그를 잡는가 | `palette` 2 실패 | `cmp` 일치 |

`git status`는 결함 복원 뒤 변화 없음.

### 변이 테스트

대상 없음 — `src/core`를 바꾸지 않았다. 새 순수 함수 `src/session/prefillMarks.ts`·`restClock.ts`는 `src/core` 밖이라 ⑤a처럼 결함 복원 4건과 속성 1개로 대신했다.

### 과거 판정 불변 · RELIABILITY

- 판정 함수(`pr.ts`·`progression.ts` 등)·골든 파일은 건드리지 않았고 골든 테스트가 그대로 통과한다. `prValue`는 글만 바꾼다(판정 값은 같다).
- R12(토큰): `inverse`·`shadow.float`를 더했다 — 대비는 `palette.test`가 두 테마로 재고, **다크 실기기**는 아래 목록 3·4.
- R11(토글 라벨): 세트 줄 ✓·○ 체크박스 이름은 늘 "세트 n 완료"이고 상태는 `checked`로 알린다. 결과는 줄 모양(한 줄 ↔ 현재 세트)으로 남는다.
- R7(세트 수): 세트 수·계획을 바꾸지 않는다 — 세트 줄 모양과 표시만.

### 리뷰 반영(`/code-review high`, Important 0 · Nit 2 · Pre-existing 1)

| 지적 | 등급 | 반영 |
|---|---|---|
| 남은 휴식 초를 두 식이 센다(`useRestCountdown`과 `restClock`) | Nit | 고침 `4cf304e` — `useRestCountdown`도 `restClock` |
| ±10초를 누르면 고리가 가득으로 튄다(전체 = 남은 시간) | Nit | 고침 `4cf304e` — 처음 길이에 ±를 더한 값을 전체로(`startRest` `total`) |
| 추정 최대 무게 새 기록이 "100 → 100kg +0"으로 보일 수 있다(`pr.ts` EPS 0.01 vs 소수 한 자리 반올림) | Pre-existing | 남김 — 판정 함수라 이 PR에서 고치지 않는다. 옛 글도 "(+0)"이었다. 후속: EPS를 0.05로 올릴지 사람이 정할 일 |

### 실행 결과

- `npm run check` 통과 — 흔적·경계·린트·knip·타입·테스트·번들 전부(`72ab002` 합친 뒤, 리뷰 반영 뒤 `--fast` 다시 통과).
- `Test Files  111 passed (111)` / `Tests  1944 passed (1944)` (main 1909 + 이번 35).
- ④ #140을 `6082bf4`로 합친 뒤 `npm run check` 다시 통과(번들 포함): `Test Files  113 passed (113)` / `Tests  1995 passed (1995)` (main 1960 + 이번 35). `git diff --stat origin/main...HEAD` 18 files changed, 716 insertions(+), 114 deletions(-)(이 기록 포함). `git rev-list --count origin/main..HEAD` = 11(이 숫자 고침 커밋까지).

### 실기기 확인 목록(지휘자)

라이트·다크 · 글자 크기 최대 · VoiceOver · 375pt 폭.

1. **도구 줄 빈 띠(첫 빌드 버그)**: 세트 1을 도구 줄 [세트 완료]로 끝낸 뒤, 세트 2(이제 현재 세트) 머리 "2세트째 · 지난번 …"을 빈 띠가 덮지 않는지. 세트 2 무게 칸을 누르면 도구 줄이 다시 붙는지(새 줄은 칸을 새로 만든다). 전체 보기(종목마다 현재 세트)에서도.
2. **도구 줄 다크**: 다크에서 도구 줄 바탕·[다음 칸](카드색)·[세트 완료](파랑)가 보이는지. 글자 최대에서 버튼 글자가 잘리지 않는지, VoiceOver가 "다음 칸, 횟수"·"3세트 완료"를 읽는지.
3. **세트 카드(결정 20)**: 끝낸 줄에 색 면이 없고 초록은 ✓ 원뿐, 파랑은 현재 세트 테두리·완료 버튼뿐(라이트·다크). 글자 최대에서 "62.5"가 −/+와 겹치지 않는지(숫자는 1.4배까지). UI 트리로: "n세트 완료" 높이 56·카드 폭 꽉, 무게·횟수 −/+ 누름 44 × 64, 여유 횟수 −/+ 누름 44, ✓·○ 누름 44.
4. **휴식 막대(라이트·다크)**: 어두운 알약·그림자, 고리가 줄어드는지, ±10초 뒤 고리가 가득으로 튀지 않는지, 고리·시간을 누르면 "휴식 시간 바꾸기" 시트. 0초가 되면 "+0:01"부터 오르고 주황 원 시계·그만 쉬기만 남는지, 다음 세트 완료·그만 쉬기·5분 뒤 사라지는지, **앱을 껐다 켜도 초과 시간이 같은지**. 휴식 종료 알림·차임·탭 바 위 줄은 그대로인지. 글자 최대에서 막대가 두 줄로 감싸지는지.
5. **현재 세트 머리**: "3세트째"와 "지난번 102.5kg × 12회" 칩이 375pt·글자 최대에서 잘리거나 겹치지 않는지(③ 리뷰 Nit). 칩을 누르면 그 값으로 채워지고 진해지는지.
6. **미리 채운 값**: 운동 시작 직후 현재 세트 숫자가 회색·보통 굵기이고(밝은 곳에서 읽히는지), VoiceOver가 "세트 1 무게(kg), 미리 채운 값"을 읽는지. ± 한 번이면 진해지고, 그 값이 뒤 세트로 따라가면 다음 세트 줄 값도 진한지. 끝낸 세트는 진한지.
7. **입력 중 완료**: 세트 1 횟수 칸에 직접 10을 넣고 바로 도구 줄 [세트 완료](또는 스크롤해 "1세트 완료") → 세트 2·3도 10회가 되는지(뒤 세트가 모두 같은 값이던 경우).
8. **한 줄 세트**: 끝낸 줄 ✓를 누르면 완료 취소되어 그 줄이 현재 세트로 열리는지(첫 안 끝낸 세트일 때). 다음 줄 ○를 누르면 그 값으로 완료되는지. 모든 줄을 밀어 삭제할 수 있는지.
9. **여유 횟수 줄**(목표 여유 횟수가 있는 종목): "힘이 – 회 더 남았어요" → + → "1회", − → 0, 10에서 멈춤. 끝낸 줄에 " · 힘 n회 남김".
10. **원판 줄**: 바벨 종목 현재 세트 안 완료 버튼 위에 "한쪽 25 + 2.5 kg (봉 20)", 이지바·스미스에는 없음.
11. **0kg**: 0kg으로 끝낸 세트 아래 주황 "무게가 0kg으로 기록됐어요", 끝낸 줄 글은 "12회".
12. **새 기록 칩**: 주황 칩 + 불꽃 "새 기록 · 최대 무게(추정) 71.5 → 74kg +2.5", 첫 기록 종목은 "74kg", 횟수 기록은 "60kg × 9회". **완료 화면·공유 이미지의 글이 같은지**(⑥과 합친 뒤에도).
13. **기록 상세(편집)**: 기록 탭에서 지난 운동 → 세트 줄이 모두 숫자 칸 + 오른쪽 ✓, 값을 고칠 수 있는지, 완료 버튼·도구 줄이 없는지.
14. **종목 목록 시트**: 보고 있는 종목 줄(파란 바탕)의 빈 고리가 보이는지(⑤a 지적), 다크.

### 규칙 정비자에게 넘길 문장

- `docs/RELIABILITY.md` R12 방아쇠에 **`src/ui/tokens.ts`**를 다시 적는다(①·②가 넘긴 문장과 같다 — 이번에도 `inverse`·`shadow.float`를 이 파일에 더했다).
- `docs/RELIABILITY.md` 새 줄 후보(방아쇠: `InputAccessoryView`·`inputAccessoryViewID`·`accessoryId`를 바꾸는 diff): "칸이 남은 채 ID만 지우면 RN이 옛 도구 줄을 그 칸에 남긴다(Fabric `setDefaultInputAccessoryView`가 ID가 없을 때 되돌리지 않는다). 도구 줄은 칸과 같이 생기고 같이 사라지게 하고, 제자리 뷰는 0 크기 창에 가둔다 — ⑤b 첫 빌드에서 다음 세트 줄 머리를 빈 띠가 덮었다."
- `docs/RELIABILITY.md` 새 줄 후보(방아쇠: 입력칸이 들어 있는 줄을 조건으로 접거나 지우는 diff): "입력 중에 칸이 사라지면 blur가 오지 않는다 — blur에서 하던 일(따라가기 `onCommit`)을 사라질 때도 하는가, 그때 번째가 어긋나지 않는가."
- `agents/DESIGNER.md`: "시안이 줄을 한 줄 글로 줄여 그리면 그 줄의 값을 고치는 방법(운동 중·기록 고치기 둘 다)을 PLAN에 적는다" — DS4 결정 20 시안은 현재 세트만 칸이었고 다른 줄 편집이 비어 지휘자에게 물었다.

### 하지 않은 것 · 남은 위험

- 실기기 확인(위 목록). 특히 도구 줄 빈 띠가 새 줄에서 없어졌는지는 원인을 소스로만 추정했다(목록 1).
- "↑ 지난번보다 n회 더"(8절 ④)는 하지 않았다(지휘자 결정) — 후속.
- `Button`에 `shadow.float`가 없어 세트 완료 버튼·주 버튼은 그림자가 없다(3.2·UI-STANDARD 4절 문장 고침).
- 추정 최대 무게 새 기록 "100 → 100kg +0"(리뷰 Pre-existing) — `pr.ts` EPS, 판정 함수라 남김.
- 손댄 칸 표시는 화면을 떠났다 오면(운동 화면을 닫았다 열면) 다시 흐려진다 — PLAN "화면 상태로만"대로.
- ⑤c가 같은 `workout.tsx`의 카드 머리·안내 줄·접기 넷을 고친다. 이번에는 세트 줄·휴식 막대·새 기록 칩만 건드렸다. ⑥과는 `FinishReport.tsx`의 `prValue` 본문이 겹칠 수 있다.
- 수정표 밖: `scripts/app-scans.test.mjs` 쉬운 말(DS2) "src/session/SetInputs.tsx에 5절 표의 새 말이 있다"의 `'>여유 횟수</Text>'`를 `'> 더 남았어요'`·`여유 횟수 올리기/줄이기`·`' · 힘 n회 남김'`으로 — 결정 20(8절 ④)으로 캡션이 "힘이 n회 더 남았어요" 줄로 옮긴 기계적 결과. DS1 "세트 숫자 칸 …" 위 주석 한 줄(⑤b부터 씀).

## PR ⑤c DS4 운동 중 ③ — 카드 머리·목표 줄·안내 줄·⋯ 종목 시트·다음 운동 참고 + ⑤b 시안 차이

기준 `main` `4a6fa9c`(⑤a #137·⑤b #144 머지 뒤). 설계서 PLAN v2.9 8절 "운동 중" ③·③-1, 10절 DS4 중 11절 ⑤c 줄. 시안은 사람 지시(2026-12-14)대로 세트 카드 = `compare-set-card.png` ★(1-4·2-2·3-3), 카드 머리·목표 줄·다음 운동 카드 = `compare-workout.png`, 제안 줄 = `compare-progression.png` A. 값은 `.drafts/design-research/mock/`(`mock.html`·`setcard.html`)에서 읽었다(복사하지 않음). **실기기 빌드·설치·조작은 하지 않았다** — 확인 목록이 아래에 있다. **`src/core`는 건드리지 않았다** — 판정 함수·골든 파일 그대로.

### 범위 표

| 커밋 | 한 일 | 파일 |
|---|---|---|
| `0fe0359` | 카드 머리·목표 줄·안내 줄·⋯ 종목 시트(`ExerciseSheet`)·제안 줄(`VerdictLine`)·다음 운동 참고 표시 + ⑤b 시안 차이(끝낸 세트 줄·새 기록 칩 자리 `prSetIndex`·small 버튼 줄·휴식 고리 44 `restRing`·다음 운동 카드 `overline`) | `workout.tsx`, `SetInputs`, `WorkoutSummary`, 새 `ExerciseSheet`·`VerdictLine`·`prSet`(+테스트), `src/ui` 5(`tokens`·`ProgressRing`·`ListRow`·`Icon` warning·`Fields` ButtonRow size), `palette.test`, `app-scans` |
| `ee8c43d` | 결함 복원에서 못 잡은 구멍(횟수 기록 무게 확인) 테스트 보강, UI-STANDARD 색 표에 `restRing` | `prSet.test`, `UI-STANDARD` |
| `d983bb2` | 리뷰 반영(아래): 제안 줄 보통 세션만(지휘자 결정 ⑤c-1), 칩 e1RM 셈 하나, 시트 묶음 이름 | `workout.tsx`, `prSet`(+테스트), `ExerciseSheet`, `app-scans` |
| (다음 커밋) | 이 기록 | 문서 1 |

`git diff --stat origin/main...HEAD`(이 기록 전): 15 files changed, 413 insertions(+), 91 deletions(-). 새 테스트 25개(`prSet.test` 8, `app-scans` 운동 중 ③ 13, `palette.test` 2 × 두 테마 4).

### 화면에 보이는 변화

| 자리 | 전 | 후 |
|---|---|---|
| 카드 머리(하나씩 보기) | 이름 + 파란 "0/4세트", 아래 자세 팁 칸, 오른쪽 대체(있을 때) | 부위 미니 그림 52 + 이름(title2) + 칩 줄(부위 · 방식(섞였을 때) · "○○ 대체" · "추가 종목" · 빨간 "통증 있음"), 적은 메모가 있으면 이름 아래 한 줄, 오른쪽 대체(후보가 있을 때)·⋯ |
| 목표 줄 | 칩 줄 "목표 6~8회"·"힘 2회 남기기"·"⏱ 휴식 1:30" | 글 한 줄 "목표 **6~8**회  힘 **2**회 남기기  ⏱ 쉬기 **1:30**"(숫자만 굵게) |
| 안내 줄(B7) | 통증 다음 날 빨강 글, 복귀·주차 글, 제안 글은 "자세와 지난번 세트" 접기 안 | 목표 줄 아래 이 순서: ⚠︎ 주황 통증 다음 날 → 제안 칸(증량 연초록 칸 + 초록 원 ↑ / 감량 회색 칸 + 원 ↓ / 보류 면 없이 회색 글 + ○) → 복귀 문구 → 주차 근거 |
| 카드 아래 | 종목 메모 입력칸 + 접기 넷(자세와 지난번 세트·컨디션·지난 기록·기구 설정) | 없음 — ⋯ 종목 시트로 |
| ⋯ 종목 시트(B5, 새) | — | 제목 = 종목 이름. 컨디션(통증 ✓·통증 메모) → 종목 메모(이번 메모 200자·루틴 메모·지난 메모) → 지난 기록 → 기구 설정 · n kg(메모·증감 단위) → 자세 팁(없으면 "수행 순서")·"이 운동에서 n번째로 했어요" |
| 끝낸 세트 줄 | "60kg × 8회" 한 크기 굵게 | "**60** kg × **8** 회" — 숫자 title3 둥근 굵게, kg·회 작은 회색. 번호 subhead 회색 굵게. 다음 세트 줄은 숫자 body |
| 새 기록 칩 | 카드 맨 위 | 기록을 깬 세트 줄 바로 아래(구분선 위). 그 세트를 못 찾을 때만 카드 맨 위 |
| 세트 추가·워밍업·건너뛰기 | medium(48) | small(36) |
| 휴식 막대 고리 | 26 파랑 고리 + 밝은 회색 바탕 | 44 청록 고리 + 반투명 흰 바탕 + 가운데 흰 시계. 끝난 뒤 주황 원도 44 |
| 다음 운동 카드 | 이름(위) · "다음 운동"(아래 설명) | "다음 운동"(위 작은 글) · 이름(아래, 굵게) |
| 전체 보기·기록 상세 카드 | 접기 제목 + 오른쪽 대체 | 접기 제목 + 오른쪽 대체·⋯, 접기 안 맨 위에 칩 줄·메모 한 줄 |
| 기록 상세 "다음 운동 참고"(B12) | 이름 + 판정 글 | 줄 앞에 같은 표시(↑ 초록 원·↓ 회색 원·○), 보이스오버는 "증량 제안"·"감량 제안"·"참고"를 먼저 읽는다 |

### 설계서·시안과 다르게 정한 것 · 지휘자 결정

| # | 자리 | 정한 것 | 이유 |
|---|---|---|---|
| 1 | 제안 줄 조건(지휘자 결정 ⑤c-1 (나)) | **설계서와 다르다**: 보통(normal) 세션에서만 보인다. 가볍게 하는 날·오랜만이라 가볍게는 숨긴다 | PLAN DS4는 "조건은 지금 그대로"(편집 아님·주차 근거 없음·설정 켜짐)였지만 프리필(`defaultSetFor`)은 normal에서만 새 무게를 채운다 — 디로드 날 칸은 60kg인데 초록 "다음엔 62.5kg" 칸이 크게 뜬다(리뷰 Important). 판정은 그대로, R8의 디로드 뒤 판정(hold)은 다음 보통 세션에 보인다 |
| 2 | 방식 칩 글 | **시안과 다르다**: 시안의 "무게 올리기" 대신 `EXERCISE_STYLE` 이름(주력·감각·코어), 섞인 운동에서만 | PLAN 8절 "방식 칩(섞였을 때)", 5절 "그대로 두는 말: 운동 방식 주력·감각·코어(GR5)" |
| 3 | 카드 머리 "n/m세트" | **지움**(하나씩 보기). 전체 보기 접기 제목에는 남는다 | 시안·PLAN ③ 머리에 없다. 진행 막대·세트 줄이 같은 것을 보인다(리뷰 Nit — 시안 따름) |
| 4 | 새 기록 칩이 붙을 세트(⑤b #3을 이번에 맞춤) | 끝낸 본세트 중 기록 값을 만든 첫 세트(`prSetIndex` — 무게 = 그 무게, 횟수 = 그 무게에서 그 횟수, 추정 = 그 운동 날의 셈 하나). 못 찾으면 카드 맨 위 | 판정 함수를 고치지 않고 화면 쪽에서 세트를 고른다(사람 지시) |
| 5 | 통증 다음 날 줄 | `warning` 글 + 주황 ⚠︎(새 아이콘 `warning`), 보이스오버 앞말 "주의" | PLAN B7·3.1 |
| 6 | 휴식 고리 색 | 새 토큰 `colors.restRing`(채움 `#5CCDB9`, 바탕 흰 14%) — 두 테마 같은 값 | 막대 면(`inverse`)이 두 테마 모두 어둡다. 대비 `palette.test`(채움 vs 면·바탕 ≥ 3) |
| 7 | ⋯ 시트 다섯째 묶음 이름 | 자세 팁이 있으면 "자세 팁", 없으면 "수행 순서" | 팁 없이 수행 순서만 있을 때 빈 제목이 된다(리뷰 Nit) |
| 8 | ⋯ 시트의 루틴·지난 메모 | "루틴 메모 · …"·"지난 메모 · …" 앞말을 붙인 읽기 글 | PLAN ② "읽기"만 정해 두 줄을 가를 말이 필요했다 |
| 9 | ⋯ 는 기록 상세에도 | 기록 상세(편집) 카드 접기 오른쪽에도 ⋯ — 통증·메모·기구 설정을 고치는 길이 시트 하나 | 전에는 기록 상세 카드에 접기 넷·메모 칸이 있었다. 지난 메모는 편집에서 그대로 비운다(옛 동작) |
| 10 | "자세와 지난번 세트"의 "지난번 60kg × 8회 · …" 줄 | 지움 | 현재 세트 머리 "지난번 60kg × 7회"(⑤b)가 세트마다 말한다 |
| 11 | −10초·+10초 모양 | 손대지 않음 | #145에서 바꾼다(사람 결정 B) |
| 12 | 통증 다음 날 + 보류(통증) 제안 줄(실기기 build98 지적) | 통증 다음 날 경고가 보일 때 보류 이유가 `pain`인 제안 줄을 숨긴다. 판정 함수·문구(`holdReasonText`·`lastPainChipText`)는 그대로 | 경고 줄이 이미 "· 증량 보류"까지 말하는데 아래 "○ 통증 있음"이 같은 말을 되풀이하고 체크칸처럼 보였다 |
| 13 | 휴식 막대 한 줄(실기기 build99 지적 — 430pt 라이트·다크에서 "그만 쉬기"가 둘째 줄) | 시간 묶음의 고정 최소 폭(118)을 없애고 제 폭(`flexGrow`, 기준 폭 = 내용)으로, 버튼 셋(−10초·+10초·그만 쉬기 그대로)은 `Button tight`(small 좌우 14 → 8), 막대 왼쪽 여백 16 → 12(시안 12), 칸 사이 8 → 6, 고리·시간 사이 12 → 8. 어림 폭: 375pt 기본 글자에서 내용 약 304 / 쓸 수 있는 폭 315 | 시안은 한 줄 알약이다. 버튼 셋은 PLAN 8절 ⑦대로 두고 여백만 줄였다. 글자가 아주 클 때(또는 쉬는 시간 10분 이상)만 꺾인다 — 실기기 375pt로 다시 본다 |

### 시안 대조 (지휘자가 실기기 화면과 나란히 보이는 표)

| 요소 | 시안 | 구현 | 같음/다름 |
|---|---|---|---|
| 카드 머리 그림 | 부위 미니 그림 52(`mock.html`), 48(`setcard.html`) | `PartIcon` 52 | 같음 |
| 이름 | 22 굵게 | `title2`(22) strong | 같음 |
| 칩 줄 | 부위 점 칩 + "무게 올리기" 칩 | 부위 점 칩 + 방식 칩(섞였을 때 "주력" 등) + 대체·추가·통증 칩 | 다름 — 위 표 #2(PLAN 5절) |
| ⋯ | 오른쪽 위 | `IconButton` more, 위 정렬, 대체 아이콘 왼쪽 | 같음 |
| 목표 줄 | "목표 **6~8**회 힘 **2**회 남기기 ⏱ 쉬기 **1:30**", 14, 칸 사이 16 | `subhead`(15) 회색 + 숫자 굵게, 칸 사이 16, 시계 13 | 같음(글자 1pt 큼 — 3.3 위계 subhead) |
| 제안 칸 증량 | 연초록 칸 + 초록 원 ↑ + 글 | `success.soft` 칸(radius.tile) + `success.fill` 원 26 + 흰 ↑ + `textPrimary` | 같음 |
| 제안 칸 감량 | 회색 칸 + 원 ↓ | `bgSurface` 칸 + `bgCard` 원 + 회색 ↓ | 같음 |
| 제안 보류 | 면 없이 ○ + 회색 글 | 면 없이 ○ + `textSecondary` footnote | 같음 |
| 끝낸 세트 줄 | 번호 15 굵게 회색 · "60 kg × 8 회"(숫자 20 굵게 둥근, 단위 작은 회색) · 초록 원 26 ✓ · 아래 구분선 | 번호 subhead(15) 굵게 회색 · 숫자 title3(19) 둥근 · 단위 footnote 회색 · `ProgressRing done` 26 · `border` 구분선 | 같음(숫자 1pt 작음 — 3.3 위계 title3) |
| 다음 세트 줄 | 회색 칸, 숫자 18 | `bgSurface` 칸, 숫자 body(17), 손대지 않으면 흐림(⑤b) | 같음 |
| 새 기록 칩 | 깬 세트 줄 바로 아래, 왼쪽 28 들임, `streakSoft` + 불꽃 | 그 줄 아래 구분선 위, 왼쪽 28 들임, `Badge streak` + 불꽃 | 같음 |
| 세트 추가·워밍업·건너뛰기 | 40 알약 | `small`(36) | 다름 — PLAN 3.4·8절 ⑤가 small(36)로 정했다(사람 지시도 small) |
| 휴식 고리 | 44 청록 고리 + 흰 14% 바탕 + 가운데 34 원 안 흰 시계 16 | `restRing` 44, 두께 5, 가운데 흰 시계 15(subhead) | 같음 |
| 끝난 뒤 시계 | (시안 없음) | 주황 원 44 + `inverse` 시계 | 같은 크기(사람 지시) |
| −10초·+10초 | "+15초" 흰 12% 면 | ⑤b 그대로 | 다름 — #145에서(사람 결정 B) |
| 다음 운동 카드 | 미니 그림 40 · "다음 운동"(작은 글) 위 · 이름 16 굵게 아래 · › | `PartIcon` 40 · `overline` caption · 제목 body 굵게 · › | 같음 |
| ⋯ 종목 시트 | (시안 없음 — PLAN B5) | `PageSheet` + `Section` 다섯 | 시안 없음 |
| 기록 상세 다음 운동 참고 | 줄 앞 ↑ 초록 원·↓ 회색 원·○ | `VerdictMark`(같은 부품) | 같음 |

### 테스트 ↔ 항목

| PLAN 항목 | 테스트 |
|---|---|
| 카드 머리: 미니 그림·이름·대체(후보가 있을 때만)·⋯ | `app-scans` 운동 중 ③ "카드 머리(③) …" |
| 칩: 부위·방식(섞였을 때)·대체·추가·통증 있음 | `app-scans` "머리 칩 순서 …", GR5 "방식 배지는 섞인 운동 …"(옮김) |
| 메모 한 줄·카드에 메모 칸 없음(B5) | `app-scans` "이번 메모는 이름 아래 한 줄 …" |
| 목표 줄 | `app-scans` "목표 줄(시안) …", GR3 "휴식 … timer 아이콘"(옮김) |
| 안내 줄 순서·통증 `warning`·조건(+ 보통 세션만, ⑤c-1) | `app-scans` "안내 줄(③-1, B7) 순서 …" |
| 제안 줄 모양·글 그대로·자르지 않음·보이스오버 앞말·받아들이기 버튼 없음 | `app-scans` "증량·감량 제안 줄(20절 H2 A) …", `palette.test` "제안 칸 …" |
| 접기 넷이 없다 / ⋯ 시트 다섯 묶음 순서·자극 점수 없음 | `app-scans` "카드 안 접기 넷 …"·"⋯ 종목 시트(B5) 순서 …" |
| 기록 상세 다음 운동 참고 표시(B12)·같은 `verdictText` | `app-scans` "기록 상세 \"다음 운동 참고\"(B12) …" |
| 새 기록 칩 자리 | `prSet.test` 8, `app-scans` "새 기록 칩은 기록을 깬 세트 줄 바로 아래 …" |
| 끝낸 세트 줄 "60 kg × 8 회" | `app-scans` "끝낸 세트 줄(시안 ★ …)" |
| 버튼 줄 small | `app-scans` "세트 추가·워밍업·건너뛰기 줄은 small" |
| 휴식 고리 44·청록·끝난 뒤 같은 크기 | `app-scans` "휴식 막대 고리 …"·⑤b "휴식 막대 …"(옮김), `palette.test` "휴식 고리 …" |
| 다음 운동 카드 순서 | `app-scans` ⑤a "다음 운동 카드(8절 ⑥) …"(옮김) |
| 화면 검증 상태·손가락 기준·다크·글자 최대 | 실기기 확인 목록(아래) — RTL이 없다 |

### 결함 복원 (백업 → 결함 → 해당 테스트만 → 되돌리고 `cmp`)

| 되살린 결함 | 실패한 테스트 | 원상복구 |
|---|---|---|
| `prSetIndex`가 워밍업 세트도 고름 | `prSet` 1 실패 | `cmp` 일치 |
| 횟수 기록에서 무게를 안 봄 | 처음엔 **안 잡힘**(구멍) → 테스트 보강 `ee8c43d` 뒤 `prSet` 1 실패 | `cmp` 일치 |
| 새 셈 날에도 옛 셈으로 셈 | `prSet` 1 실패 | `cmp` 일치 |
| 증량 칸에 초록 면 없음 | `app-scans` 1 실패 | `cmp` 일치 |
| 주차형에도 제안 줄 | `app-scans` 1 실패 | `cmp` 일치 |
| 디로드·복귀 날에도 제안 줄(⑤c-1) | `app-scans` 1 실패 | `cmp` 일치 |
| 버튼 줄 medium | `app-scans` 1 실패 | `cmp` 일치 |
| 새 기록 칩이 세트 아래에 안 붙음 | `app-scans` 1 실패 | `cmp` 일치 |
| 시트 묶음 이름·순서 깨짐 | `app-scans` 1 실패 | `cmp` 일치 |
| 다크 고리 채움을 막대 면 색으로 | `palette` 1 실패 | `cmp` 일치 |
| 통증 다음 날에 보류(통증) 줄을 숨기는 조건을 다른 이유(reps)로 | `app-scans` 1 실패 | `cmp` 일치 |
| 휴식 막대 시간 묶음에 고정 최소 폭 118을 되돌림 | `app-scans` 1 실패 | `cmp` 일치 |

`git status`는 결함 복원 뒤 변화 없음.

### 변이 테스트

대상 없음 — `src/core`를 바꾸지 않았다. 새 순수 함수 `src/session/prSet.ts`는 `src/core` 밖이라 결함 복원 3건으로 대신했다.

### 과거 판정 불변 · RELIABILITY

- 판정 함수(`pr.ts`·`progression.ts`)·골든 파일은 건드리지 않았고 골든 테스트가 그대로 통과한다. `prSetIndex`는 칩 자리만 고르고 기록 값은 `detectPrs` 그대로다. 제안 줄 숨김(⑤c-1)은 표시만 — `lastVerdict` 셈은 같다.
- R8: 디로드·복귀 세션 **뒤** 판정("보통 세션에서 증량 검토"·세트 부족)은 다음 보통 세션 카드에 `hold`로 보인다(숨기는 것은 디로드·복귀 **날** 화면뿐). 실기기 목록 6.
- R11: ⋯ 시트의 통증 줄은 옛 `ListRow` 체크 그대로(라벨 "통증", 상태는 checked·설명 글). 누른 결과는 카드 머리 "통증 있음" 칩으로 남는다.
- R12: `restRing` 토큰을 더했다 — 대비는 `palette.test`가 두 테마로 잰다. **다크 실기기**는 아래 목록 4.

### 리뷰 반영(`/code-review high`, `main` 판본 REVIEW.md — Important 1 · Nit 3)

| 지적 | 등급 | 반영 |
|---|---|---|
| 제안 줄이 디로드·복귀 날에도 보여 칸 값과 어긋난다(`defaultSetFor`는 normal만) | Important | 지휘자에게 물어 (나) — 보통 세션에서만. `d983bb2`, 테스트 한 줄 |
| `prSetIndex` e1RM이 옛 셈도 받아 12회 넘는 세트를 고를 수 있다 | Nit | 고침 `d983bb2` — 운동 날짜로 셈 하나(`E1RM_PR_RULE_SINCE`), 테스트 2 |
| 자세 팁이 없는데 "자세 팁" 제목 | Nit | 고침 `d983bb2` — "수행 순서" |
| 하나씩 보기 머리에서 "n/m세트"가 사라짐 | Nit | 남김 — 시안·PLAN ③ 머리에 없다(위 표 #3) |

### 실행 결과

- `npm run check` 통과 — 흔적·경계·린트·knip·타입·테스트·번들 전부(`d983bb2`).
- `Test Files  116 passed (116)` / `Tests  2057 passed (2057)` (main 2032 + 이번 25).
- `git rev-list --count origin/main..HEAD` = 3(이 기록 전).

### 실기기 확인 목록(지휘자)

라이트·다크 · 글자 크기 최대 · VoiceOver · 375pt 폭. 시안 대조 표와 나란히.

1. **카드 머리**(하나씩 보기): 미니 그림 52·이름·칩 줄이 375pt·글자 최대에서 겹치지 않고 감싸는지. 대체 후보가 없는 종목은 ⋯만, 있는 종목은 ⇄ + ⋯. 대체한 종목 "○○ 대체", 추가 종목 "추가 종목" 칩. 방식이 섞인 운동에서만 "주력"·"감각"·"코어" 칩.
2. **목표 줄**: "목표 6~8회  힘 2회 남기기  ⏱ 쉬기 1:30"이 한 줄(좁으면 감쌈), 숫자만 굵게. 횟수 자유 줄은 "횟수 자유".
3. **⋯ 시트**: 다섯 묶음 순서, 통증을 켜면 통증 메모 칸이 열리고 카드 머리에 빨간 "통증 있음" 칩. 이번 메모를 적으면 카드 이름 아래 한 줄(길면 …). 지난 기록이 긴 종목에서 끝까지 스크롤. 기구 설정 증감 단위를 바꾸면 −/+ 걸음이 바뀌는지. 기록 탭 › 지난 운동(편집)에서도 ⋯ 시트가 열리고 고쳐지는지.
4. **휴식 막대 고리(라이트·다크)**: 44 청록 고리가 줄어들고 가운데 흰 시계가 보이는지, 다크에서도 고리 바탕(흰 14%)이 보이는지. 끝난 뒤 주황 원 44 + 시계. −10초·+10초는 그대로(#145).
5. **안내 줄**: 통증 다음 날 종목 → 주황 ⚠︎ "지난번 통증 — …", 그 아래 제안 칸. 증량(무게 찾기 2단위 포함) → 연초록 칸 ↑, 감량 → 회색 칸 ↓, 보류 → 면 없이 ○. 글이 두 줄로 감싸고 잘리지 않는지, VoiceOver가 "증량 제안, …"을 읽는지. 일반 줄 증량이면 현재 세트 무게 칸에 새 무게가 흐리게.
6. **제안 줄 숨김(⑤c-1)**: 가볍게 하는 날·오랜만이라 가볍게 시작한 운동에는 제안 칸이 없고, 그 다음 보통 운동에는 "보통 세션에서 증량 검토"(hold)가 보이는지(R8). 주차형 → 처방 근거 줄만. 설정 끔 → 줄 없음.
7. **끝낸 세트 줄**: "60 kg × 8 회" 숫자가 크고 둥근지, kg·회가 작은 회색인지(라이트·다크). 글자 최대에서 ✓ 원과 겹치지 않는지.
8. **새 기록 칩 자리**: 세트 3에서 기록을 깨면 칩이 세트 3 줄 바로 아래(구분선 위)에 튀어나오는지. 세트 2에서 깨고 세트 3에서 더 올리면 칩이 세트 3 아래로 옮기는지.
9. **버튼 줄**: 세트 추가·워밍업·건너뛰기가 small(36, 누름 44) — UI 트리로.
10. **다음 운동 카드**: "다음 운동"이 위 작은 글, 이름이 아래 굵게. VoiceOver "다음 운동, 원암 덤벨 로우".
11. **기록 상세 "다음 운동 참고"**: 줄 앞 ↑ 초록 원·↓ 회색 원(카드 위에서 보이는지)·○, VoiceOver가 표시를 "증량 제안"으로 먼저 읽는지. 글이 그 종목 운동 중 제안 칸 글과 같은지.
12. **전체 보기**: 종목 접기 오른쪽 ⇄·⋯, 접기 안 맨 위 칩 줄·메모 한 줄.

### 실기기 반영(지휘자 build98, 라이트·다크)

세트 줄·새 기록 칩 자리·small 버튼 줄·청록 휴식 고리·다음 운동 카드·⋯ 시트는 시안대로였다. 지적 1건 — 지난번 통증이 있던 종목에서 안내 줄이 "⚠︎ 지난번 통증 — … · 증량 보류"와 "○ 통증 있음" 두 줄로 겹쳤다 → 위 표 #12로 고침(다음 커밋). `app-scans` 운동 중 ③ "안내 줄(③-1, B7) 순서 …"에 한 줄, 결함 복원 1건. `npm run check -- --fast` 통과.

build99(`784cdc7`): 통증 줄 중복이 사라진 것을 확인했다. 지적 1건 — 430pt 라이트·다크에서 휴식 막대 "그만 쉬기"가 둘째 줄로 꺾였다 → 위 표 #13. `app-scans` 운동 중 ③ "휴식 막대는 한 줄 알약 …", 결함 복원 1건.

### 규칙 정비자에게 넘길 문장

- `docs/RELIABILITY.md` R12 방아쇠에 **`src/ui/tokens.ts`**를 다시 적는다(①·②·⑤b가 넘긴 문장과 같다 — 이번에도 `restRing`을 더했다).
- `docs/RELIABILITY.md` 새 줄 후보(방아쇠: 판정·제안 글을 접기 밖·카드 위로 옮기는 diff): "옮긴 글이 말하는 값(새 무게)이 지금 칸 값과 같은 조건에서만 보이는가 — 디로드·복귀 세션은 프리필이 새 무게를 채우지 않는다(⑤c 리뷰 Important, 접기 안일 때는 덜 보였다)."
- `agents/DESIGNER.md`: "자리를 옮기는 설계에서 '조건은 지금 그대로'라고 적을 때, 그 조건이 옮긴 자리에서도 맞는지(눈에 띄는 정도가 바뀌면 숨겨 둔 어긋남이 드러난다)를 한 줄로 확인한다" — DS4 제안 줄이 디로드 날에 칸과 어긋났다.
- `scripts/app-scans.test.mjs` 쉬운 말 스캔(`OLD`)은 상수 이름 `E1RM_…`을 화면 글자로 잡았다 — 이번에 `(?<!E)1RM`으로 좁혔다. 규칙 정비자가 볼 일은 없고 기록만.

### 하지 않은 것 · 남은 위험

- 실기기 확인(위 목록).
- −10초·+10초 모양은 #145.
- 시안의 "무게 올리기" 칩·40 알약은 PLAN이 정한 말·크기를 따랐다(시안 대조 표) — 사람이 시안 쪽을 원하면 후속.
- "↑ 지난번보다 n회 더"(8절 ④)는 ⑤b에 이어 하지 않았다(지휘자 결정 ⑤b-3).
- 새 기록 칩 자리는 값으로 되짚는다 — 같은 값을 낸 세트가 둘이면 첫 세트에 붙는다.
- 수정표 밖: `scripts/app-scans.test.mjs` — GR5 "방식 배지는 섞인 운동 …"(배지 자리 → 머리 칩 줄), GR3 "휴식 배지에 timer 아이콘 …"(배지 → 목표 글 줄 "쉬기"), ⑤a "다음 운동 카드 …"(description → overline)·"진행 고리 … doneMark"(rest면 restRing), ⑤b "빈 고리 …"(`track` 식)·"휴식 막대 …"(rest 고리 + 시계), DS2 "workout.tsx에 5절 표의 새 말"(`지난번 {prefill.lastSets` → `쉬기 ${mmss(line.restSec)}`, "지난번"은 SetInputs 쪽으로)·"옛 말이 없다"(`(?<!E)1RM`) — 모두 시안·PLAN 자리 이동의 기계적 결과.

## PR ⑩ DS11 메달 — 새 종류 다섯·이름·모양 넷·진열장(시안 compare-medals)

기준 `main` `44f771c`(①②③④⑦⑤a⑧). 작업 끝에 `origin/main` `4a6fa9c`(⑥ #139·⑧ 후속 #142·⑫ #143·⑤b #144)를 합쳤다(`46e979e` — `medalText.ts`·테스트 충돌: 이 PR의 `finishCaption` + ⑥의 `finishFigure`·`finishCheer` 둘 다). 설계서 PLAN v2.9 10절 DS11·0절 결정 11·3.1 "메달 리본"·11절 ⑩·12절. **11절대로 ⑩a 판정·이름(`9faec87`)과 ⑩b 모양·진열장(`8bea902`·`84e4895`)으로 나눠 커밋했다.** 진열장은 사람 지시(12/14 "고른 시안과 다른 곳은 묻는다")에 따라 지휘자 결정 B로 시안대로 다시 지었다. **실기기 빌드·설치·조작은 하지 않았다** — 확인 목록만 아래에 있다.

### 범위 표

| 커밋 | 한 일 | 파일 |
|---|---|---|
| `4d0f7b9` | `daysSinceLastStrength`를 `dayGap.ts`에서 `derive.ts`로 옮겨 내보내고 `suggestNextDay`·`nextWeeklyDay`도 부른다(식 그대로, PLAN DS11 "한 함수") | `derive.ts`·`dayGap.ts`·`suggestNextDay.ts` |
| `9faec87` **⑩a** | 새 종류 다섯 판정(아래 규칙 표)·`TIERS`·`MEDAL_GROUP`·단위·조건 글자·이름(설계 C), `dietDayRecorded`(월 통계도 부른다), `achievements(…, diet)` 필수 인자, `newDietTier` + 식단 저장 토스트(새 `src/ui/Toast`), `changeDietDay`가 저장한 날을 돌려준다, 아이콘 5, 리본 역할 참조(3.1), README 한 줄(PLAN "README 반영" 그대로) | core 2, 화면 2, `src/records` 3, `src/ui` 4, store, 테스트 4, README |
| `8bea902` **⑩b** | `scripts/blender/medal.py` 모양 인자(shield·rounded·wave) + PNG 9장(6~40KB), `Medal` 모양·단계 숫자·흐린 잠금·자물쇠 배지, 진열장 묶음 넷·주 연속 줄·곧 받을 메달 | 그림 9, 스크립트, `src/records` 3, 테스트 2 |
| `e756f03` | 변이 테스트 생존을 잡는 테스트(늦게 적은 지난 기록·둘째 식단표·다시 고친 식단 날) | 테스트 1, `achievements.ts`(쓸모없는 조건 하나 지움) |
| `91dd653` | 1차 `/code-review high` 반영(아래) | `diet.tsx`·`achievements.ts`·`medalText.ts`·`Toast.tsx`·`tokens.ts`, 테스트 2 |
| `84e4895` **⑩b** | 진열장을 시안대로(지휘자 결정 B): 종류마다 대표 메달 한 칸·머리 오른쪽 "받은 메달 n개"·곧 받을 메달 3칸·상세 시트 "모든 단계" 작은 메달 줄·면 숫자 단위·"11월 28일 · 동". `Section trailing`·`ProgressBar color`(선택 인자), `monthDayLabel` | `src/records` 3, `src/ui` 2, `dates.ts`, 테스트 1 |
| `436e90e` | 2차 `/code-review high` 반영(아래) | `Achievements.tsx`·`medalText.ts`, 테스트 2 |
| `b147c9f` | 결함 복원에서 살아남은 것을 잡는 테스트 + 식단 토스트 연결 스캔 | 테스트 2 |
| `3f533e2` | 변이: 이름 있는 종류의 단계 전부 이름 + "4주 연속" | 테스트 1 |
| `46e979e` | `origin/main` 합침 | `medalText.ts`·테스트 |
| `d874723` | DEV-RECORD PR ⑩ 절 | 문서 1 |
| `41415bc` | 완료 화면 부위 메달 리본: `FinishReport.tsx:214`에 `muscle={m.muscle}` + 소스 스캔(지휘자 결정 (가) — 회귀를 만든 이 PR이 고친다), 이 기록 갱신 | `FinishReport.tsx`, 테스트 1, 문서 1 |
| (이 커밋) | 지휘자 실기기 비교(430pt, 라이트·다크, `41415bc` 빌드) 뒤 시안대로 둘: 받은 날 줄 초록(`success`), 묶음은 카드 없이 화면 바탕 위(`Section card={false}`, 부위 접기만 카드) | `Achievements.tsx`, `Section.tsx`, 테스트 2, 문서 1 |

`git diff --stat origin/main...HEAD`(이 기록 전): 33 files changed, 959 insertions(+), 163 deletions(-). **판정 골든 diff 0줄**(`git diff origin/main...HEAD -- 'src/core/*.golden.json'`). 기존 네 종류(운동 횟수·주 연속·새 기록·부위)의 판정·단계·받은 날은 그대로이고 **바뀐 것은 이름 글자뿐**이다(R18) — 기존 `achievements.test.ts`·`medalText.test.ts` 기대값은 이름 문구·빈 기록 목록 길이(4 → 8)·`newlyEarned`에 새 종류가 끼는 것만 바뀌었다. 새 기록 메달은 `detectPrs` 그대로라 ⓪d `E1RM_PR_RULE_SINCE`를 따른다. 부위 메달은 주 부위 세트만(⓪d 0.5 넣지 않음).

### 화면에 보이는 변화

| 자리 | 전 | 후 |
|---|---|---|
| 분석 › 메달 맨 위 | 없음 | 주 연속 2주 이상이면 불꽃 + "**3주 연속 운동 중이에요** · 꾸준함이 쌓이고 있어요"(오늘 탭 불꽃 칩과 같은 `weekStreak`) |
| 곧 받을 메달 | 없음 | 3칸: 잠금 메달(56pt) + 이름 + 리본 색 막대 + "2주 남았어요". 종류마다 하나(부위는 비율이 가장 큰 부위 하나), `value ÷ next` 큰 순. 받을 것이 없으면 Section째 없음 |
| 묶음 | 종류마다 Section 카드, 한 줄에 받은 것 전부 + 다음 + "+n개" | 묶음 넷(꾸준함·힘·몸·식단), **카드 없이 화면 바탕 위**(제목 + 머리 오른쪽 "받은 메달 n개"). 안은 종류마다 **대표 메달 한 칸**(셋이 한 줄): 받은 가장 높은 단계(이름·조건·초록 "11월 28일 · 동") 또는 다음 단계(잠금 + 막대 + "n 남았어요"). 몸 묶음 아래 "부위별 누적 세트 n곳" 접기만 카드(안은 GR4 줄 그대로) |
| 메달 모양 | 원 하나 | 꾸준함 원 · 힘 방패 · 몸 둥근 사각 · 식단 물결 테두리 |
| 메달 면 | 가운데 그림 | + 단계 숫자(56pt 이상, 글자 크기 설정 무시), 주 연속 "4주"·누적 무게 "10t"·유산소 "10h" |
| 잠금 | 가운데 자물쇠 | 가운데 종류 그림 55% + 오른쪽 아래 자물쇠 배지, 리본·빛 없음 |
| 리본 | 고정 4색 | 역할 색(3.1), 부위 메달은 그 부위 색, 새 기록 보라만 고정 색 |
| 메달 상세 | 고른 단계 + 진행 | + "모든 단계" 작은 메달 줄(누르면 그 단계, 고른 단계는 테두리·`selected`) + "지금 n", 잠긴 단계를 고르면 그 단계까지 남은 양, 종류 뜻 설명 |
| 이름 | "30번째 운동" | 이름 + 조건 "운동이 일상 / 운동 30번"(같으면 한 줄), 누적 무게 둘째 줄은 비유. 보이스오버 "운동이 일상, 운동 30번, 동메달, 받음, 11월 28일" |
| 완료 화면 새 메달 | "운동 10번 · 동메달" | "열 번 출석 · 동메달"(진열장과 같은 이름 — `medalText`만 고침), 새 종류(꾸준한 주·다시 시작·누적 무게·유산소)도 같은 자리 |
| 식단 탭 | 없음 | 저장으로 식단 메달 단계를 새로 넘으면 화면 위쪽 토스트 "새 메달 · 식단 일주일" + 작은 물결 메달, 1.5초(다시 열면 안 나온다) |

### 새 메달 판정 규칙 (`src/core/achievements.ts`)

입력은 객관 기록뿐이다 — 설정값(목표·복귀 선택·루틴 단계표)은 받지 않고, 시작 시각은 같은 날 안의 순서에만 쓴다(R18·R6). 새 종류는 **날짜 순**으로 걷는다(같은 날은 시작 시각 순).

| 종류 | 묶음·모양 | 세는 것 | 단계 | 받은 날 | 이름 |
|---|---|---|---|---|---|
| `steadyWeeks` 꾸준한 주 | 꾸준함·원 | 월~일 한 주에 완료 운동 2번 이상인 주의 누적 수(같은 날 두 번도 2번, 한 주 세 번도 한 주) | 1·4·12·26·52·104 | 그 주 둘째 운동 날 | 꾸준한 주 n번 |
| `comeback` 다시 시작 | 꾸준함·원 | 근력 세션(`hasStrengthWork`) 중 날짜 순으로 앞선 기록(같은 날 먼저 시작한 것 포함)으로 부른 `daysSinceLastStrength ≥ RETURN_GAP_DAYS`(14)인 수. 첫 근력·유산소만 한 세션은 세지 않고, 유산소는 공백을 끊지 않는다 | 1·3·5 | 그 운동 날 | 다시 시작 · 또 돌아왔어요 · 오뚝이 |
| `volume` 누적 무게 | 힘·방패 | 완료 세션 `totalVolume(s, isInverse)`(어시스트 제외) 누적, kg | 1·10·100·500·1000톤 | 넘은 세션 날 | 누적 n톤 + 둘째 줄 `volumeAnalogy` |
| `cardio` 유산소 시간 | 몸·둥근 사각 | `completedCardio(s)` 분 누적(건너뛴 줄 제외) | 1·10·50·100·300시간 | 넘은 세션 날 | 유산소 n시간 |
| `diet` 식단 기록한 날 | 식단·물결 | `buildDietData(...).days` 중 `dietDayRecorded`(그날의 식단표로 `hasDietRecord`)가 참인 날 수 | 1·7·30·100·365일 | 그날 | 식단 첫 기록 · 식단 일주일 · 식단 한 달 · 식단 백 일 · 식단 일 년 |
| 기존 넷 | 운동 횟수·주 연속 원, 새 기록 방패, 부위 둥근 사각 | 그대로(시작 시각 순 그대로 — 지난 받은 날이 바뀌지 않게) | 그대로 | 그대로 | 설계 C 표(새 기록은 1개만 "한계 돌파", 나머지 "누적 새 기록 n개") |

- `newlyEarned`는 식단을 빈 값으로 넘겨 세션 종류만 돌려준다(시그니처 그대로). 식단은 `newDietTier(before, after)` — 저장 전 정규화 식단과, 저장한 날을 넣어 다시 정규화한 식단의 기록 일수 차이로 단계를 새로 넘었을 때만.
- 글자: `tierText(kind, amount, up)` 하나 — 톤·시간은 소수 한 자리, 지금 값은 내리고 남은 양은 올린다("0톤 남았어요"가 없다).

### 설계서와 다르게·설계서에 없어 정한 것

| # | 무엇 | 정한 것 | 이유·근거 |
|---|---|---|---|
| 1 | **묶음 안 모양** | PLAN "종류마다 한 줄(받은 것 + 다음 하나 + "+n개")" 대신 **종류마다 대표 메달 한 칸**(셋이 한 줄), 단계 전부는 상세 시트의 작은 메달 줄로. 부위는 지금처럼 접기 안 GR4 줄 | **지휘자 결정 B** — 사람이 고른 시안 compare-medals |
| 2 | 받은 칸 셋째 줄 | 시안 "11월 28일" → "**11월 28일 · 동**" | 지휘자 결정 (2): GR4 "등급을 색만으로 말하지 않는다" |
| 3 | 면 숫자 단위 | 주 연속 "4주"·누적 무게 "10t"·유산소 "10h", 나머지는 숫자만 | 지휘자 결정 (3), 시안 "4주"·"10t" |
| 4 | 다시 시작의 "앞선 기록" | PLAN 본문 "`s.date`보다 앞 날짜의 세션들"과 검증 속성 "`s`를 뺀 앞선 기록"이 같은 날 두 번째 근력 운동에서 갈린다 → 날짜 순으로 앞(같은 날 먼저 시작한 것 포함). 같은 날 둘째 근력 운동은 공백 0이라 세지 않는다 — 앱도 그때는 복귀로 보지 않는다 | 속성 테스트·앱 판정과 같은 답. 테스트 "공백 뒤 같은 날 두 번째 근력 운동은 세지 않는다" |
| 5 | 새 종류의 순서 | 날짜 순(같은 날은 시작 시각), 기존 넷은 시작 시각 순 그대로 | 1차 리뷰: 나중에 적은 지난 기록이 받은 날을 바꿨다. 기존 넷을 바꾸면 지난 받은 날이 바뀐다(R18) |
| 6 | 곧 받을 메달 후보 | 종류마다 하나, 부위는 `value ÷ next`가 가장 큰 부위 하나 | 지휘자 답(1차 질문 (1)) |
| 7 | 조건 줄 | "운동 30번"·"4주 연속"·"꾸준한 주 n번"·"다시 시작 n번"·"누적 새 기록 n개"·"누적 n톤"·"유산소 n시간"·"식단 기록 n일"·"{부위} n세트", 이름과 같으면 한 줄 | 지휘자 답(1차 질문 (2)) |
| 8 | 홈 `weekDietDays` | 고칠 곳 없음 — ④가 지웠다 | 지휘자 결정 |
| 9 | 식단 토스트 부품 | `src/ui/Toast` 새 부품: 화면 위쪽(safe area 아래), 1.5초 페이드, 누름을 막지 않음, 보이스오버 알림. `Screen footer`로 띄운다 | 지휘자 결정. 위쪽: 1차 리뷰 — 아래면 탭 막대·운동 중 보조 막대에 가린다 |
| 10 | 내 레벨 카드 자리 | 비워 둔다 | ⑪ 몫(지휘자 결정) |
| 11 | 주 연속 줄 | 시안에 없지만 둔다 | PLAN DS11 "애슬로직 흐름 조사에서 더한 것"이 정한 줄 |
| 12 | 잠금 면 색 | v2.8 `medal.locked` 그대로(시안은 더 밝은 회색) | 3.1 "금속·잠금·각인 색 그대로" + 대비 검사(각인 ≥ 4.5, 카드와 ≥ 1.5) |
| 13 | 잠긴 대표 칸 | 막대 아래 "n 남았어요"(곧 받을 메달 칸과 같은 글) | 2차 리뷰 Nit: UI-STANDARD 막대 하한 2.5는 같은 값을 글자로 둘 때만 |
| 14 | 곧 받을 메달 막대 색 | 리본 색(`ProgressBar color` 선택 인자 — 역할 톤을 건너뛴다). `ribbon.prs`도 막대 대비 ≥ 2.5 검사 | 시안. 2차 리뷰 Nit |
| 15 | 받은 날 줄 색 | **초록 `success.text`**(시안). 대비: 라이트 바탕 4.91·카드 5.41, 다크 바탕 11.21·카드 10.05(≥ 4.5, palette 검사) | 처음엔 시안을 파랑으로 잘못 읽어 `accent`로 뒀다 — 지휘자가 원본 png를 확대해 초록임을 확인했다. 2차 리뷰 Nit(UI-STANDARD `accent` 역할)도 함께 풀렸다 |
| 16 | 완료 화면 메달 아래 글 | 조건("운동 10번") → 메달 이름("열 번 출석") | 1차 리뷰: 진열장과 완료 화면 이름이 달랐다 |
| 17 | `changeDietDay` | 저장한 날을 돌려준다 | 토스트가 저장 뒤 정규화한 날로 비교해야 한다(1차 리뷰) |
| 18 | 보기 이름 "메달" | 이미 ③이 바꿨다 | — |
| 19 | 묶음 면 | 카드 없이 화면 바탕 위 — `Section card={false}`(제목 줄은 다른 Section과 같고 면만 없다, 안의 면 표시는 `body`) | 시안: 카드는 곧 받을 메달만. 지휘자 실기기 비교 |
| 20 | 부위 접기 | 접기만 제목 없는 `Section` 카드에 둔다 | `Collapsible`은 카드 안에 맞춘 부품이다 — 누름 면이 줄 끝까지 닿고 제목 왼쪽 여백 16이라 바탕 위에서는 떠 보인다(지휘자가 허용한 예외) |

### 시안(compare-medals.png)과 다른 곳 — 실기기 화면과 나란히 볼 목록

시안은 라이트·다크 두 장이고 레벨 카드 → 곧 받을 메달 → 꾸준함 묶음까지 보인다. 같은 자리를 실기기에서 찍어 옆에 둔다.

| # | 자리 | 시안 | 앱 | 이유 |
|---|---|---|---|---|
| 1 | 맨 위 | "내 레벨" 카드(웨이트 스택) | 없음 | ⑪ 몫(위 10) |
| 2 | 레벨 카드 아래 | 없음 | 주 연속 줄(2주 이상일 때) | PLAN이 정한 줄(위 11) |
| 3 | 받은 칸 셋째 줄 | "11월 28일" | "11월 28일 · 동" | 지휘자 결정 (2) |
| 4 | 면 숫자 | "30"·"4주"·"10t"·"500"·"8" | 같음 + 유산소 "10h" | 지휘자 결정 (3) |
| 5 | 꾸준함 묶음 칸 수 | 3칸(운동 횟수·주 연속·다시 시작) | 4칸(+ 꾸준한 주) → 한 줄 3 + 둘째 줄 1 | 꾸준함은 종류가 넷(PLAN 설계 A). 시안은 꾸준한 주가 곧 받을 메달에 있어 빠진 그림 |
| 6 | 잠긴 대표 칸 | 시안에 없음(모두 받은 칸) | 잠금 메달 + 이름·조건 + 막대 + "n 남았어요" | 위 13 |
| 7 | 잠금 면 | 밝은 회색 | v2.8 잠금 색(더 진함) | 위 12 |
| 8 | 시안 아래(잘림) | — | 힘·몸·식단 묶음, 몸 아래 "부위별 누적 세트 n곳" 접기 | 결정 B "부위는 접기" |
| 9 | 메달 상세 | 시안에 없음 | "모든 단계" 작은 메달 줄 | 결정 B |
| 10 | 곧 받을 메달 칸 예시 | "꾸준한 주 8번"·"누적 10톤"·"등 단골" | 같은 모양, 단 꾸준한 주 단계는 1·4·12…(8은 없다) | 시안 숫자는 예시 |

### 테스트 ↔ PLAN DS11 검증

| PLAN 검증 | 테스트 |
|---|---|
| 기존 네 종류 그대로 | 기존 `achievements.test.ts`·`medalText.test.ts`(이름 문구만), 골든 4벌 그대로 |
| `volume` 600 + 500 → 둘째 날 1톤, 어시스트 제외 | "volume: 600kg + 500kg 두 운동 → …" |
| `steadyWeeks` 한 주 두 번 → 둘째 날 1, 다른 주 → 0 | "steadyWeeks: 한 주에 두 번 …"(세 번도 1), "steadyWeeks: 다른 주에 …" |
| `comeback` 14 → 1, 13 → 0, 첫 근력 → 0 | "comeback: 근력 14일 공백 뒤 …" |
| 유산소 3주 뒤 근력 → 1 = `suggestNextDay`·`nextWeeklyDay` 복귀 | "comeback: 유산소만 3주 한 뒤 근력 → 1이고 …" |
| 3주 쉬고 유산소만 → 0, 앱도 복귀 아님 | "comeback: 3주 쉬고 유산소만 → 0 …" |
| 속성: 메달 수 = `suggestNextDay` `gapDays ≥ 14`인 근력 세션 수 | `properties.test.ts` "comeback: 메달 수 = …" |
| `cardio` 30분 × 2 → 1시간, 건너뛴 줄 제외 | "cardio: 30분씩 두 번 …" |
| `diet` = `dietDayRecorded` 수, 슬롯만 센다, 빈 날 제외, 7일 → 식단 일주일 | "diet: 식단 일수 = …", "diet: 그날의 식단표로 …", "diet: 7일 기록 → …", 속성 "diet: 기록한 날을 더해도 …" |
| 속성: 더해도 `earned`가 줄지 않는다, `newlyEarned` 속성이 새 종류에도 | 속성 "새 종류: 마지막 운동 뒤에 …", 기존 `newlyEarned` 속성(KINDS = `MEDAL_GROUP` 전부) |
| 과거 판정: `startedAt`을 같은 만큼 밀어도 같다(R6) | 속성 "과거 판정: 날짜는 그대로 두고 …" |
| `MEDAL_GROUP`·단계·이름이 모든 종류를 덮는다 | "MEDAL_GROUP·단계·이름이 모든 종류의 모든 단계를 덮고 …"(타입 `Record<AchievementKind, …>`도) |
| 주 연속 줄 0·1 → 없음, 2 → 문장, 불꽃 칩과 같은 수 | "주 연속 줄: …", 속성 "주 연속 값은 오늘 탭 불꽃 칩과 같은 weekStreak이다" |
| 식단 토스트(저장 동작에서만, 거짓 → 참) | "newDietTier: 그날 기록 없음 → 있음으로 …", 스캔 "식단 메달 토스트: …" |
| 모양·숫자·잠금·리본·진열장 순서·R17 | `medalText.test.ts` 소스 스캔 "모양은 MEDAL_GROUP 표 하나로 …"(PNG 100KB 이하 포함)·"잠금: …"·"단계 숫자는 …"·"리본은 역할 색 …"·"묶음 안은 …"·"진열장: …" |
| 이름(설계 C·B 표) | "이름(사람 결정 14): …"(이름 있는 종류는 단계 전부) |

### 결함 복원 (백업 → 결함 → 관련 테스트만 → 되돌리고 `cmp`)

마지막에 지금 코드로 다시 돌린 값이다. 29건 모두 잡혔다 — 2·6·17은 처음 살아남아 테스트를 더했다(`b147c9f`), 16은 첫 회 패턴이 틀려 다시 넣었다. 20~24는 2차 리뷰 반영, 25는 완료 화면 리본 고침, 26~29는 시안 맞춤(받은 날 초록·카드 없는 묶음)의 결함이다. (앞 세션에서 돌린 첫 구현 15건·진열장 6건도 모두 잡혔고, 이 표가 그 위를 덮는다.)

| # | 넣은 결함 | 잡은 테스트 |
|---|---|---|
| 1 | 꾸준한 주: 둘째 대신 셋째 운동 | `newlyEarned` 꾸준한 주 1 외 4 |
| 2 | 꾸준한 주: 둘째 이후 운동마다 셈 | "steadyWeeks: 한 주에 두 번 …"(세 번 줄, 더함) |
| 3 | 다시 시작: 14일 → 15일부터 | "comeback: 근력 14일 공백 뒤 …" 외 2 |
| 4 | 다시 시작: 유산소만 한 세션도 셈 | "comeback: 유산소만 3주 …" 외 2 |
| 5 | 다시 시작: 시작 시각 순 | "comeback: 나중에 적은 지난 기록 …" |
| 6 | 누적 무게: 시작 시각 순 | "새 종류는 날짜 순 …"(고정 데이터를 두 순서가 갈리게 바꿈) |
| 7 | 누적 무게: 어시스트 포함 | "volume: …" |
| 8 | 유산소: 건너뛴 줄도 셈 | "cardio: …" |
| 9 | 식단: 빈 날도 셈 | "diet: 식단 일수 = …" 외 1 |
| 10 | 식단: 늘 개인 식단표로 판정 | 7개("diet: 그날의 식단표로 …" 등) |
| 11 | 식단 토스트: 이미 기록한 날을 고쳐도 튐 | "newDietTier: …" |
| 12 | 복귀 공백: 유산소만 한 세션을 마지막으로 | 4개(꾸준한 주·다시 시작·`suggestNextDay`) |
| 13 | 남은 양 내림("0톤") | "tierText: …" 외 1 |
| 14 | 새 기록 첫 단계 이름 빠짐 | "이름(사람 결정 14): …" |
| 15 | 곧 받을 메달 넷 | "곧 받을 메달: 기록 0이면 …" 외 1 |
| 16 | 주 연속 줄 1주부터 | "주 연속 줄: …" |
| 17 | 잠금 그림 흐리지 않음 | "잠금: …"(흐림 값 = palette 검사의 0x8C, 더함) |
| 18 | 토스트가 저장 전 날로 비교 | 스캔 "식단 메달 토스트: …" |
| 19 | 토스트를 아래로 | 같은 스캔 |
| 20 | 칸 Panel `columnGap: 0` 지움 | 스캔 "묶음 안은 …" |
| 21 | 상세 막대 글자가 다음 단계 | 같은 스캔 |
| 22 | 잠금 칸 남은 양 글자 지움 | 같은 스캔 |
| 23 | `nextText`가 고른 단계 무시 | "상세에서 고른 잠긴 단계는 …" |
| 24 | `ribbon.prs`를 흐린 색으로 | palette "메달 리본 고정 색 …" 외 1 |
| 25 | 완료 화면 `<Medal>`의 `muscle` 지움 | 스캔 "리본은 역할 색 …" |
| 26 | 받은 날 줄을 `accent`로 | 스캔 "시안대로: 묶음은 카드 없이 …" |
| 27 | 묶음에 카드 면을 되돌림(`card={false}` 지움) | 같은 스캔 |
| 28 | 부위 접기를 카드 밖으로 | 같은 스캔 |
| 29 | 카드 없는 Section이 면 표시(`body`)를 안 깜 | 같은 스캔 |

### 변이 테스트

`npm run mutation`은 제약 1대로 dry-run에서 죽는다 — **커밋하지 않은 임시 설정**(vitest include를 관련 테스트 파일로 좁힌 설정 + stryker JSON, `mutate`는 파일 또는 줄 범위)으로 돌리고 지웠다(`.stryker-tmp` 포함). 마지막 테스트(`3f533e2`)까지 넣은 코드 기준.

| 대상 | 점수 | 잡음 | 살아남음 | 테스트 없음 | 바뀐 줄 |
|---|---|---|---|---|---|
| `achievements.ts` 파일 전체 | 93.7% | 340 | 23 | 0 | 98.6%(잡음 211 · 살아남음 3) |
| `diet.ts` `dietDayRecorded`(565~567) | 100% | 6 | 0 | 0 | 전부 |
| `derive.ts` `daysSinceLastStrength`(83~86) | 100% | 1 | 0 | 0 | 전부 — Stryker가 이 식에 변이를 하나만 만든다. `[0]` 대상 바꾸기는 결함 복원 12가 잡았다 |

바뀐 줄의 생존 3개는 모두 같은 값 변이다.
- `achievements.ts:182` `gap !== null && …` → `true && …`: `null >= 14`는 거짓이라 결과가 같다.
- `achievements.ts:224` `NO_DIET`의 `plans`·`days` 배열 → `["Stryker was here"]` 둘: `newlyEarned`는 두 번 모두 같은 식단 입력을 넘기고 식단 단계는 차이에 들지 않는다.
나머지 생존 20개는 이 PR이 고치지 않은 줄이다. 처음 돌렸을 때 바뀐 줄 생존 17개 중 14개(이름 표 단계 11·"4주 연속" 3)는 테스트가 비어 있던 곳이라 `3f533e2`로 잡았다.

### `/code-review high` 지적과 처리

| 회차 | 지적 | 처리 |
|---|---|---|
| 1차(`9faec87..e756f03`) | 식단 토스트가 정규화 전 날과 비교했다 | 저장 전후 정규화 식단의 차이(`91dd653`, `changeDietDay`가 저장한 날을 돌려준다) |
| 1차 | 새 종류가 시작 시각 순이라 나중에 적은 지난 기록이 받은 날을 바꾼다 | 새 종류만 날짜 순(`91dd653`, 위 5) |
| 1차 | 토스트가 아래라 탭 막대·보조 막대에 가린다 | 위쪽 safe area 아래(`91dd653`) |
| 1차 | 완료 화면 메달 글이 진열장 이름과 다르다 | 메달 이름(`91dd653`) |
| 1차 | `tokens.ts` 리본 주석이 옛 4색 / 곧 받을 메달이 비면 빈 Section | 주석 고침 / 비면 Section 없음(`91dd653`) |
| 1차 | **완료 화면 부위 메달 리본이 회색** — `FinishReport.tsx`의 `<Medal>`에 `muscle`이 없어 `ribbonColor`가 `borderEmphasized`로 떨어진다 | 처음엔 ⑥의 파일이라 남겼다(작업 지시). ⑥이 머지된 뒤 지휘자에게 물어 **(가) 이 PR에서 고침**: `src/session/FinishReport.tsx:214`에 `muscle={m.muscle}` + 소스 스캔(결함 복원 25) |
| 2차(`91dd653..84e4895`) Important | `33.33%` 칸 셋 + Panel gap 12가 100%를 넘어 묶음은 두 칸씩 꺾이고 곧 받을 메달 셋째 칸이 잘린다 | 두 Panel `columnGap: 0`(`436e90e`) |
| 2차 Important | 상세에서 잠긴 단계를 고르면 막대는 그 단계, 글자는 다음 단계 | `nextText(a, tier)`(`436e90e`) |
| 2차 Nit | 잠금 칸 막대에 같은 값 글자가 없다 | "n 남았어요"(`436e90e`, 위 13) |
| 2차 Nit | 리본 색 막대가 대비 검사 밖 | `ribbon.prs` ≥ 2.5 검사(`436e90e`) |
| 2차 Nit | 받은 날 줄 `accent`가 UI-STANDARD 역할과 다르다 | 고침 — 시안은 초록이었다(처음에 잘못 읽음). `success` 글자(위 15) |

### ⑥과 겹침

- `src/session/FinishReport.tsx:214` `<Medal>`에 `muscle={m.muscle}`을 넣었다 — **이 PR에서 고침**(지휘자 결정 (가)). 이 PR이 부위 리본을 부위 색으로 바꿔서, 넘기지 않으면 완료 화면 부위 메달 리본이 회색(`borderEmphasized`)이 됐다. ⑥ #139가 머지된 뒤라 동시 작업과 겹치지 않는다. `FinishReport.tsx`에서 바꾼 것은 이 한 줄뿐이다.
- 완료 화면 메달 아래 글은 `medalText.finishCaption`이 만들어 이 PR이 고쳤다("운동 10번 · 동메달" → "열 번 출석 · 동메달").
- 합칠 때 `medalText.ts`·`medalText.test.ts`가 겹쳤다(⑥의 `finishFigure`·`finishCheer`) — 둘 다 남겼다(`46e979e`).

### 실행 결과

`npm run check` 통과(흔적·경계·린트·knip·타입·테스트·번들, `origin/main`을 합친 뒤). `Test Files 115 passed (115)`, `Tests 2074 passed (2074)`(합치기 전 111 / 2002). `npm run typecheck` 통과. 시안 맞춤 뒤 `npm run check -- --fast` 통과(번들 건너뜀), `Tests 2079 passed (2079)`. 골든 diff 0줄. `git merge-tree --write-tree origin/main HEAD` 충돌 없음(합친 뒤).

### 실기기 확인 목록(지휘자)

라이트·다크 · 글자 크기 최대 · VoiceOver · 375pt 폭. 분석 › 메달 화면은 시안 compare-medals.png와 같은 자리를 찍어 "시안과 다른 곳" 표와 나란히 둔다.

1. **기록 0(새 사용자)**: 주 연속 줄 없음, 곧 받을 메달 3칸 = 운동 횟수 "1번 남았어요"·주 연속 "2주 남았어요"·꾸준한 주 "1번 남았어요", 묶음 넷이 모두 잠긴 대표 칸(막대 + "n 남았어요").
2. **묶음 칸 배치**: 묶음 넷이 **카드 없이 화면 바탕 위**에 놓이고(곧 받을 메달과 부위 접기만 카드), 꾸준함 4칸이 **한 줄 3 + 둘째 줄 1**로, 힘 2칸·몸 1칸·식단 1칸, 375pt·글자 최대에서 이름·조건·날짜 줄이 겹치거나 잘리지 않는지(2차 리뷰 Important 1을 눈으로). 곧 받을 메달 셋째 칸이 카드 끝에서 잘리지 않는지. 받은 칸 날짜 줄이 초록인지. **라이트에서 잠긴 칸 막대의 빈 홈**(`bgSurface`)이 바탕(`bgBody`) 위에서 1.06이라 거의 안 보인다 — 채운 부분과 "n 남았어요" 글자로 읽히는지.
3. **주 연속 줄**: 2주 이상일 때 불꽃 + "n주 연속 운동 중이에요 · 꾸준함이 쌓이고 있어요", 오늘 탭 불꽃 칩 숫자와 같은지.
4. **모양 넷**: 원·방패·둥근 사각·물결이 라이트·다크에서 깨끗한지(가장자리 계단·빛 위치), 리본 색이 종류마다 다른지, 부위 메달 리본이 부위 색인지.
5. **면 숫자**: 72pt 칸·56pt 곧 받을 메달에서 숫자가 보이고, 40pt 상세 단계 줄에서는 숫자가 없다. "4주"·"10t"·"10h"가 면 밖으로 넘치지 않는지(글자 크기 최대에서도 고정).
6. **잠금 메달 흑백**: 설정 › 손쉬운 사용 › 색상 필터 › 흑백으로 찍어 받은 메달과 잠금이 리본·자물쇠 배지로 갈리는지, 흐린 가운데 그림이 무엇인지 보이는지. 다크에서 잠금 면이 카드와 떨어지는지.
7. **메달 상세**: 받은 칸·잠긴 칸·곧 받을 메달 칸을 눌러 열림, "모든 단계" 줄에서 단계를 누르면 큰 메달·글이 그 단계로, 고른 단계 테두리, **잠긴 단계를 고르면 막대와 "…까지 n" 글이 같은 단계**, "지금 n", 뜻 설명. VoiceOver가 고른 단계를 "선택됨"으로 읽는지.
8. **누적 무게 상세**: 둘째 줄 비유("경차 1대를 들어 올린 셈이에요").
9. **완료 화면 새 메달**: 첫 운동(운동 횟수, 아래 글 없음), 새 종류(꾸준한 주 1 — 같은 주 둘째 운동, 누적 1톤, 유산소 1시간, 14일 쉬고 근력 = 다시 시작), 아래 글이 메달 이름("불이 붙었어요 · 동메달"). **부위 메달이 뜨면 리본이 그 부위 색인지**(회색이면 `muscle`이 안 넘어간 것 — 위 ⑥과 겹침).
10. **식단 저장 토스트**: 기록 없는 날에 음식 하나 저장 → 첫 기록이면 화면 위쪽 "새 메달 · 식단 첫 기록" + 물결 메달 1.5초, 같은 날 다시 고치면 안 뜬다, 다른 탭 갔다 오면 안 뜬다. 노치·다이내믹 아일랜드 아래에 있는지, 토스트가 떠 있는 동안 아래 버튼이 눌리는지, VoiceOver가 문장을 읽는지. **운동 중 보조 막대가 떠 있을 때도** 가리지 않는지.
11. **VoiceOver**: 대표 칸 "운동이 일상, 운동 30번, 동메달, 받음, 11월 28일", 잠금 "…, 아직 못 받음, 12번 남음", "받은 메달 n개", 부위 접기.
12. **글자 크기 최대**: 묶음 머리 "꾸준함 … 받은 메달 7개"가 한 줄에 들어가거나 깨끗하게 줄바꿈되는지, 곧 받을 메달 이름 줄바꿈.
13. **다크**: 금속 셋·잠금·모양 넷·리본 보라(새 기록)·곧 받을 메달 리본 색 막대가 바탕에서 보이는지, 카드 없는 묶음의 잠금 면(바탕 대비 5.77)·초록 날짜 줄.

### 규칙 정비자에게 넘길 문장

- 설계자(PLAN v2.9 DS11 고침): ① 설계 A "묶음" 줄의 "안에서 종류마다 한 줄(받은 것 + 다음 하나 + "+n개")"을 지휘자 결정 B("종류마다 대표 메달 한 칸, 단계 전부는 상세 시트의 작은 메달 줄, 부위는 접기")로. ② 다시 시작 문장 "`s.date`보다 앞 날짜의 세션들"을 "날짜 순으로 `s`보다 앞선 세션(같은 날 먼저 시작한 것 포함)"으로 — 검증 속성 문장과 같게. ③ "`startedAt`은 세션 순서에만" 뒤에 "새 종류는 날짜 순으로 걷고 시작 시각은 같은 날 안에서만"을. ④ 받은 칸 "11월 28일 · 동"·면 숫자 단위 주/t/h.
- `docs/RELIABILITY.md` R18 방아쇠 후보(diff에 `achievements.ts`의 새 누적 판정): "누적·횟수 판정은 `date` 순으로 걷는다 — 시작 시각 순이면 나중에 적은 지난 기록이 받은 날을 바꾼다(v2.9 ⑩ 1차 리뷰). 기존 종류의 순서는 지난 받은 날을 지키려고 바꾸지 않는다."
- `REVIEW.md` 1절 후보: "퍼센트 너비 칸(`33.33%`)을 `gap` 있는 줄(`Panel`은 gap 12)에 깔면 칸 합이 100%를 넘어 줄이 꺾이거나 잘린다 — `columnGap: 0`이나 gap을 뺀 너비(v2.9 ⑩ 2차 리뷰)."
- `agents/IMPLEMENTER.md` 후보: "결함 복원 고정 데이터는 결함 전후 답이 갈리는지 먼저 본다 — ⑩의 '날짜 순' 테스트는 두 순서가 같은 날을 내는 데이터라 순서 결함을 못 잡았다."
- `agents/IMPLEMENTER.md` 후보: "시안의 색·면(카드 유무)은 축소본이 아니라 원본 png를 확대해 읽고, 시안과 다른 곳 표에 '면'과 '글자 색' 칸을 따로 둔다 — ⑩은 초록 날짜를 파랑으로, 카드 없는 묶음을 카드로 읽어 지휘자 실기기 비교에서 돌아왔다."
- 설계자(PLAN v2.9 DS11 설계 A "묶음" 줄): "묶음 4개 `Section`" → "묶음 4개, 카드 없이 화면 바탕 위(`Section card={false}`), 부위 접기만 카드", 받은 날 줄 초록(`success`).

### 하지 않은 것 · 남은 위험

- 실기기 확인(위 목록). 화면 스냅숏은 없다 — 순수 함수와 소스 스캔으로 잠갔다. 블렌더 그림은 미리보기 몽타주로만 봤다.
- 라이트에서 잠긴 칸 막대의 빈 홈이 화면 바탕 위에서 거의 안 보인다(1.06) — 묶음이 카드 없이 놓인 결과. 채움(역할 색, 막대 하한 검사)과 "n 남았어요" 글자가 값을 말한다. 실기기에서 어색하면 바탕 위 막대 홈 색을 따로 정해야 한다(`ProgressBar`는 홈이 `bgSurface` 하나).
- 다시 시작 판정은 세션마다 앞 기록을 다시 거르는 O(n²)(`shortcut:` 주석, 새 기록 메달과 같은 크기).
- `src/ui`에 선택 인자 셋(`Section trailing`·`Section card`·`ProgressBar color`)과 새 부품 `Toast`를 더했다 — 다른 화면은 인자를 안 넘겨 그대로다.
- 시안과 다른 곳 10개(위 표)는 사람 확인 전이다.
- 수정표 밖: `src/core/v29dKinesiology.test.ts`(`achievements` 새 인자 `NO_DIET`), `src/ui/palette.test.ts`(잠금 각인 55%·리본 보라 막대 대비 둘 더함) — DS11의 기계적 결과.

## PR ⑨ DS9 첫 사용·도움말 — ⓘ 시트 여섯·첫 운동 팁 셋·플랜 FAQ 셋 + UI-STANDARD 마무리

기준 `origin/main` `4a6fa9c`(⑤b #144) 위에서 시작했다. 작업 중 ⑤c #146(`3006799`)이 머지돼 `a14eda7`로 합쳤다 — `workout.tsx`(카드 머리가 칩 줄·목표 줄로 바뀐 곳)와 `scripts/app-scans.test.mjs`(둘 다 끝에 describe를 더한 곳)가 충돌했고, 카드 머리는 ⑤c 모양 그대로 두고 ⓘ를 시안 자리(세트 카드)로 옮겼다. ⑩ #147은 지휘자가 합쳐 push했다(`28f0afb`) — 이 뒤로 같은 작업 트리에서 이어 7절의 나머지 넷(지휘자 답: DS9 설계는 7절 전체)을 했다. 설계서 PLAN v2.9 7절·10절 DS9·9절 `HelpSheet` 행·16절 결정 3·20절 H4(가)·11절 ⑨ 줄·12절. **실기기 빌드·설치·조작은 하지 않았다.** 앱 사용법 시트는 되살리지 않았다(⓪b A5). `src/core`는 건드리지 않았다 — 판정 함수·골든 파일 그대로.

### 범위 표

| 커밋 | 한 일 | 파일 |
|---|---|---|
| `b5e1028` | ⓘ 글 여섯(`src/help/helpTopics.ts`)·`HelpButton`, 첫 운동 팁(`FirstWorkoutTips`·`firstTips`), `PlanFaq`, 각 화면에 붙임 | 새 파일 7(+테스트 2), `workout`·`index`·`analysis`·`plans`·`RoutineExerciseSheet`, `app-scans`·`analysisModel.test` |
| `6e71309` | UI-STANDARD 7-4 "낯선 말 도움말과 첫 운동 팁", 2절 부품 표에 `Bubble`·`HelpSheet` | 문서 1 |
| `a14eda7` | `origin/main`(⑤c #146) 합침 — 충돌 2곳 해결, ⓘ(여유 횟수)를 시안 자리로 | `workout.tsx`, `SetInputs.tsx`, `HelpButton.tsx`(`inline`), `app-scans` |
| `5ded3c9` | 리뷰 반영 Nit 둘(아래) | `analysis.tsx`, `PlanFaq.tsx` |
| `28f0afb` | 지휘자가 `origin/main`(⑩ #147) 합침 | — |
| `567a54b` | 7절 나머지: 첫 실행 카드 3장, 플랜 카드 칩, 첫 완료 한 줄, 빈 상태 다음 행동. 지휘자 지시: 코어 힌트 "몸통 운동", 팁 ② 실제 버튼 글자 | `GettingStarted`, `plans`, `ListRow`(`chips`), `FinishReport`, `diet`·`FoodLog`·`history`, `exerciseStyle`, `firstTips`, 테스트 |
| `a2cac25` | 2차 리뷰 반영(아래) | `plans`, `FinishReport`, `firstTips`, `FirstWorkoutTips`, `workout` |
| (다음 커밋) | 이 기록 | 문서 2 |

`git diff --stat origin/main...5ded3c9`(1차, 기록 전): 16 files changed, 271 insertions(+), 15 deletions(-). 새 테스트(1차) 24개(`helpTopics.test` 8, `firstTips.test` 7, `app-scans` 도움말 9). 2차에서 `firstTips.test`·`app-scans` 도움말·`v27Seed`(첫 실행 카드로 고침)를 늘리거나 고쳤다.

### 화면에 보이는 변화

| 자리 | 전 | 후 |
|---|---|---|
| 운동 중 세트 카드 "힘이 n회 더 남았어요" | 글 + ± | 글 바로 뒤에 작은 ⓘ(글자 크기, 누름 44) → "여유 횟수가 뭔가요?" 시트 |
| 운동 중 종목 목록 시트(진행 막대를 누르면) | 상태 줄 "가볍게 하는 날 · 3세트 끝 …" | 가볍게 하는 날·오랜만이라 가볍게 세션에서만 그 줄 오른쪽에 ⓘ. 보통 세션은 그대로 |
| 오늘 탭 복귀 말풍선 "오랜만이라 가볍게" | 제목 + 문장 + 버튼 둘 | 제목 오른쪽 ⓘ → "오랜만이라 가볍게가 뭔가요?" |
| 오늘 탭 "가볍게 하기" 시트 | "평소 중량으로 세트 수를 절반 정도로 줄여요." | 그 줄 오른쪽 ⓘ → "가볍게 하는 날이 뭔가요?" |
| 루틴 종목 시트 › 운동 방식(주력·감각·코어) | 뜻 한 줄 | 그 줄 오른쪽 ⓘ → "주력·감각·코어가 뭔가요?" |
| 분석 ⓘ 둘(들어 올린 무게 · 최대 무게(추정)) | ⑧이 쓴 글 | 결정 3 문장으로 바꿈. ⑧이 더한 사실(워밍업 제외·12회 넘는 세트 제외 등)은 문장 사이에 그대로 |
| 첫 운동 중 | 없음 | 진행 막대 아래 마스코트 말풍선 팁 ①"무게와 횟수를 맞추고" ②"'1세트 완료'를 누르면 세트 끝, 쉬는 시간이 시작돼요"(지금 할 세트의 실제 버튼 글자 — 3세트째면 '3세트 완료', 워밍업이면 '워밍업 1 완료', 할 세트가 없으면 "세트를 끝낼 때마다 완료를 누르면 …") ③"다 하면 오른쪽 위 '마치기'". 누르면 다음(마지막은 닫힘), 오른쪽 ✕로 모두 닫기. 끝낸 운동이 하나라도 있으면 안 나온다 |
| 플랜 고르기(목록·결과) | 없음 | 아래 "자주 묻는 질문" 셋(질문은 7절 그대로) |
| 첫 실행(루틴 없음) 오늘 탭 | 파란 큰 카드: "오늘 운동부터 시작해요" + 버튼 3 | 마스코트 + "기록만 해도 반은 했어요" + 카드 3장(그림 + 한 줄): 주 버튼 면 "처음이에요 — 나에게 맞는 플랜 찾기", "내 루틴 있어요 — 직접 만들기", "글로 적어 둔 게 있어요 — 붙여 넣기". 로그인은 아래 글자 버튼 |
| 플랜 목록 카드 | 이름·설명 | 설명 아래 칩 "약 45분"(그 플랜이 시작되면 나오는 가장 긴 하루) |
| 첫 운동 완료 화면 | 다음 운동 카드 + 완료 버튼 | 첫 운동이고 다음 운동 카드가 있으면 카드와 완료 버튼 사이에 "다음 운동은 오늘 탭에 있어요" |
| 빈 상태 | 식단 "아직 기록한 음식이 없어요"(글만) · 기록 "이날은 운동 기록이 없어요"(운동이 하나도 없을 때도) | 식단 "아침부터 하나 적어 볼까요?" + 버튼 "아침 음식 추가"(첫 끼니 이름, 누르면 그 끼니 음식 추가 시트) · 기록(운동 기록이 아직 없을 때, 오늘까지) "첫 운동을 시작해 볼까요?" + 버튼 "오늘 탭에서 시작하기". `EmptyState` 부품은 그대로 |
| 루틴 종목 시트 운동 방식 뜻 줄 | "코어 보조 종목" | "몸통 운동"(ⓘ 문장과 같은 말) |

### 시안과 다른 곳 · 시안에 그림이 없어 PLAN 글로 정한 것

**시안과 다르게 한 곳: 없다.** 그림이 있는 자리는 `compare-workout.png`(세트 카드 "힘이 2회 더 남았어요 ⓘ") 하나이고 그대로 했다 — ⑤b가 ⓘ 없이 만든 줄에 시안대로 붙였다. 카드 머리·목표 줄(⑤c)에는 ⓘ를 **붙이지 않았다**(시안에 없고, 44 버튼이 머리를 키운다).

| 자리 | 시안 | 정한 것 | 근거 |
|---|---|---|---|
| 첫 운동 팁 위치·모양 | 그림 없음 | 진행 막대 바로 아래(현재 카드 위), `Bubble` + 오른쪽 `IconButton` ✕. "n/3 · 누르면 다음" 글을 말풍선 안에 둠 | 7절 "현재 세트 위"·"누르면 다음, ✕로 모두 닫기". 7-1의 "말풍선에 닫기 버튼 없음"은 홈 알림 규칙이라 UI-STANDARD 7-4에 예외를 적음 |
| 팁 ② 글자 | — | 실제 버튼 글자("'1세트 완료'") — PLAN 글의 n은 자리표다 | 지휘자 결정(2026-12-14). 유산소·끝난 종목처럼 할 세트가 없으면 없는 버튼을 말하지 않는 일반 문장 |
| 팁 닫음 기억 | — | 이 앱 실행 동안 운동 id별(화면을 나갔다 와도 안 나옴), 저장 없음 | 7절 "저장 없음"·DS9 "그 운동 동안 다시 안 나온다(화면 상태)" |
| ⓘ 자리(여유 횟수 외 다섯) | 그림 없음 | 위 표. 글 줄 끝은 `inline`, 나머지는 `IconButton` 44 | 5절 "ⓘ 하나로 연다"·7절 낯선 말 행. 자리는 그 말이 글로 보이는 곳 |
| 오랜만이라 가볍게 ⓘ | 그림 없음(`compare-home-notices.png`에 복귀 말풍선 없음) | 복귀 말풍선 제목 줄 | 같은 말이 화면에서 가장 먼저 보이는 곳 |
| 플랜 FAQ 모양·답 | 그림 없음 | 제목 + `Panel` 안 질문(굵게)·답(흐리게), 접지 않음. **답 글은 PLAN에 없어 내가 썼다** — 앱이 실제로 하는 일만(Day는 요일이 아니라 이력으로 고름 `suggestNextDay`, 플랜은 시작하면 내 루틴 `plans.tsx start`, 첫 무게는 비움 `planToRoutine`) | 7절은 질문 셋만 적었다. 글은 사람이 한 번 읽어 주면 좋다 |
| ⓘ 주력·감각·코어 문장 | — | H4 (가) 그대로, 문장을 `EXERCISE_STYLE` 힌트 셋에서 만든다. **코어 칩 힌트를 "코어 보조 종목" → "몸통 운동"으로 고쳤다** | 지휘자 결정: H4 (가)는 "칩 힌트와 맞춘다"는 결정이다. 바뀐 화면 글은 루틴 종목 시트 운동 방식 아래 한 줄뿐 |
| 첫 실행 카드 | 그림 없음(`compare-today.png` 등에 첫 실행 없음) | PLAN 7절 글대로: 마스코트 + 한 문장 + 카드 3장(아이콘 `target`·`routine`·`paste` + 한 줄), 첫 카드만 `buttonLook` primary 면, 나머지 `bgCard`(다크는 `cardEdge` 머리카락 테두리, `Bubble`과 같다). 카드 그림은 마스코트가 아니라 `Icon` | 7절은 "그림 + 한 줄"이라고만 적었다. 마스코트 그림을 카드마다 넣을 자료가 없다 |
| 플랜 카드 칩 | 그림 없음 | "약 N분"만. **"주 3번"·"처음이라면 좋아요"는 뺐다** | 지휘자 지시("데이터가 없는 칩은 빼고 적는다"). 주 N번 = 사용자 답(`answers.daysPerWeek`)이라 모든 카드에 같은 값이 붙고(2차 리뷰 Important), 난이도는 `PlanTemplate`에 자료가 없다. 시간은 `buildPlan(answers, names, 템플릿).minutes`(결과 화면 시간 칸과 같은 값, 기본 답 기준 — 처음·60분 안) |
| 첫 완료 한 줄 | 그림 없음(`compare-celebrate-frames.png`에 없음) | 카드와 완료 버튼 사이 `Text`(흐림, 가운데), 첫 운동이고 다음 운동 카드가 있을 때만 | 7절 "첫 완료 + '다음 운동은 오늘 탭에 있어요'". 카드가 없으면 약속할 곳이 없다 |
| 빈 상태 문장 | 그림 없음 | 7절 예시 그대로(식단), 기록은 PLAN 예시가 없어 "첫 운동을 시작해 볼까요?" + 오늘 탭으로 가는 버튼(운동이 하나도 없을 때만) | 기록은 직접 정함 — 사람이 보고 고쳐도 된다. 식단 버튼은 첫 끼니의 음식 추가 시트를 연다(`FoodLog`가 요청을 받아 닫을 때 비운다) |
| ⓘ 글 (전문 용어) | — | 괄호를 문장 끝에 그대로 둠. 제목은 "최대 무게(추정)가 뭔가요?"(`PR_LABEL.e1rm`과 같은 짧은 꼴, 지휘자 결정 2026-12-14) | 결정 3 문장 그대로. 14절 "쉬운 말이 정확도를 잃는다" |

### 테스트 ↔ 항목

| PLAN 검증 | 테스트 |
|---|---|
| ⓘ 글 여섯 = 결정 3 문장(감각은 H4) | `helpTopics.test.ts` "DS9 ⓘ 시트 6개 문장" 여섯 개 + "H4: … EXERCISE_STYLE과 같다" + "지운 기능의 말을 쓰지 않는다" |
| 첫 운동 팁: 끝낸 운동 0개일 때만 | `firstTips.test.ts` "끝낸 운동이 없으면 …나온다" |
| 두 번째 운동에서는 안 나온다(파생) | `firstTips.test.ts` "두 번째 운동에서는 안 나온다 — 앞 운동이 끝나 있다" · "지난 기록을 여는 화면에는 안 나온다" |
| ✕로 닫으면 그 운동 동안 다시 안 나온다(화면 상태) | `firstTips.test.ts` "누르면 다음으로 가고 마지막은 닫힘(null)이다" + 닫음 기억은 소스 스캔(`FirstWorkoutTips`의 `closed` 집합 — 화면 상태라 RTL 없이 순수 함수와 스캔 두 층) |
| 저장 없음 | `app-scans` "첫 운동 팁은 저장소를 쓰지 않는다" |
| 첫 운동 팁은 고치는 화면에 없다 | `app-scans` "첫 운동 팁은 열린 운동 화면에서만" |
| FAQ 셋 | `app-scans` "플랜 고르기 목록과 결과에 자주 묻는 질문 셋이 있다" |
| 앱 사용법을 되살리지 않는다 | `app-scans` "앱 사용법 시트를 되살리지 않는다" |
| ⓘ 여섯이 모두 어디선가 열린다 | `app-scans` "ⓘ 시트 6개가 모두 어느 화면에서 열린다" · "%s에 ⓘ가 붙어 있다" |
| 7절 첫 실행: 마스코트·문장·카드 셋·주 버튼 하나·로그인 글자 버튼 | `v27Seed.test` "PD5 첫 실행 카드 — 카드는 플랜 찾기(primary)·직접 만들기·붙여 넣기 셋" (옛 버튼 셋 테스트를 이 모양으로 고침 — 수정표 밖) |
| 7절 플랜 칩(데이터 파생) | `app-scans` "플랜 목록 카드에 칩 '약 n분'이 플랜(buildPlan) 값으로 붙는다" |
| 7절 첫 완료 한 줄 | `app-scans` "첫 완료(총 1번째)이고 다음 운동 카드가 있을 때만 …" |
| 7절 빈 상태 다음 행동 | `app-scans` "빈 상태는 다음 행동 하나(버튼)를 권한다" |
| 팁 ② 실제 버튼 글자 | `firstTips.test` "②는 실제 버튼 글자 '1세트 완료'" · "버튼 글자는 지금 할 세트를 따른다" · "할 세트가 없으면 … 일반 문장으로" |
| 코어 힌트 = ⓘ 문장 | `helpTopics.test` "H4 … EXERCISE_STYLE과 같다"(코어 포함) · `exerciseStyle.test` 확정 문구 · `app-scans` "운동 방식 힌트 셋이 ⓘ 문장과 같은 말이다" |
| 화면 검증: 새 설치 → 첫 실행 → 플랜 → 첫 운동 → 완료 | 실기기 목록 1 |

수정표 밖: `src/core/v27Seed.test.ts` PD5 첫 실행 카드(버튼 셋 → 카드 셋, 7절), `src/session/exerciseStyle.test.ts` 코어 힌트(지휘자 결정), `scripts/app-scans.test.mjs` DS2 "…5절 표의 새 말이 있다"의 analysis 줄(`"'최대 무게(추정)가 뭔가요?'"` → `'title={helpTitle}'`·`'HELP_TOPICS.e1rm.title'` — 글이 `helpTopics.ts`로 옮겨 감), 방식 배지 스캔(⑤c가 이미 고침), `src/records/analysisModel.test.ts` "운동별 … ⓘ 시트"의 chips 기대값(`HELP_TOPICS.e1rm.chips`에서 끌어옴) — 기계적 결과.

### 결함 복원 (백업 → 결함 → 해당 테스트만 → 되돌리고 `cmp`)

| 되살린 결함 | 실패한 테스트 | 원상복구 |
|---|---|---|
| `isFirstWorkout`이 앞 운동의 `endedAt`을 안 봄 | `firstTips.test` "다른 열린 기록이 있어도 끝낸 운동이 없으면 나온다" 1건 | `cmp` 같음 |
| 주력·감각·코어 ⓘ를 결정 3 옛 문장("자극 느낌을 보는 운동")으로 | `helpTopics.test` 3건(H4 문장·힌트 일치·지운 기능 말) | `cmp` 같음 |
| 첫 운동 팁에서 `!editing &&`를 뺌(지난 기록 화면에도 뜸) | `app-scans` "첫 운동 팁은 열린 운동 화면에서만" | `cmp` 같음 |
| 플랜 결과 화면에서 `<PlanFaq />`를 뺌 | `app-scans` "플랜 고르기 목록과 결과에 자주 묻는 질문 셋이 있다" | `cmp` 같음 |
| 첫 완료 한 줄에서 `next &&`를 뺌(다음 운동 카드 없이도 뜸) | `app-scans` "첫 완료(총 1번째)이고 다음 운동 카드가 있을 때만 …" | `cmp` 같음 |
| 코어 힌트를 "코어 보조 종목"으로 되돌림 | `helpTopics.test` 1 · `exerciseStyle.test` 1 · `app-scans` 1 | `cmp` 같음 |
| 첫 실행 첫 카드에서 `primary`를 뺌(주 버튼 없음) | `v27Seed.test` "카드는 플랜 찾기(primary)·…" | `cmp` 같음 |

### `/code-review high` (main 판본 REVIEW.md) — Important 0 · Nit 3

| Nit | 처리 |
|---|---|
| 분석 ⓘ에서 용어 괄호 "(볼륨)"이 덧붙인 문장보다 앞에 옴, "끝낸 세트만"이 빠짐 | 고침 — 덧붙인 문장을 괄호 줄 앞에 끼움(`5ded3c9`). "끝낸 세트" 말은 결정 3 문장에 없어 넣지 않았다(워밍업 제외 문장이 같은 일을 한다) |
| FAQ 항목을 한 요소로 묶어 질문이 제목으로 안 읽힘 | 고침(`5ded3c9`) |
| 주력·감각·코어 문장에 "이에요"가 없어 끝맺지 않은 듯함 | **안 고침** — 사람이 H4 (가)로 확정한 문장 그대로다(20절). 바꾸려면 사람 결정 |

### `/code-review high` 2차 (7절 나머지·지휘자 지시 반영 뒤) — Important 1 · Nit 5

| 지적 | 처리 |
|---|---|
| **Important**: 플랜 카드 칩 "주 3번"이 모든 카드에 같다(`buildPlan`의 빈도는 템플릿이 아니라 사용자 답) | 고침(`a2cac25`) — "주 n번"을 뺐다. 칩은 "약 N분"만 |
| 팁 ②가 유산소·끝난 종목에서 없는 버튼을 말함 | 고침 — 할 세트가 있는 첫 종목의 버튼 글자, 없으면 일반 문장 |
| 팁 차례가 상태라 화면을 나갔다 오면 ①로 돌아감 | 고침 — 닫음과 같은 모듈 맵에 차례도 둠(저장 없음) |
| 플랜 목록이 렌더마다 템플릿마다 `buildPlan` | **안 고침** — 목록 화면은 답·화면 전환 때만 다시 그리는 정적 화면이고 계산은 템플릿 8개 한 번이다. 느리면 `useMemo` |
| 첫 완료 한 줄이 다음 운동 카드 없이도 뜸 | 고침 — `next`가 있을 때만 |
| DEV-RECORD가 마지막 커밋보다 낡음 | 고침(이 절) |

### 실행 결과

- `npm run check` 통과 — 흔적·경계·린트·knip·타입·테스트·번들 전부(2차 리뷰 반영 뒤).
- `Test Files  118 passed (118)` / `Tests  2136 passed (2136)`(1차 2083 + ⑩ 합침 + 2차).
- 변이 테스트: `src/core`를 바꾸지 않아 대상 없음. 속성 테스트: 새 판정·계산 함수가 `src/core`에 없다(`isFirstWorkout`은 화면 쪽 파생 — 예시 테스트 4건).
- 과거 판정 불변: 판정 함수·골든(`src/core/*.golden.json`)을 고치지 않았다 — `git diff origin/main...HEAD --stat`에 `src/core`가 없다.
- `git rev-list --count origin/main..HEAD`: 9(이 기록 커밋 포함, 지휘자 합침 `28f0afb` 이후 기준).

### 실기기 확인 목록(지휘자)

라이트·다크 · 글자 크기 최대 · VoiceOver · 375pt 폭.

1. **새로 설치한 상태(백업 없이)** 첫 실행 → "나에게 맞는 플랜 찾기" → 플랜 시작 → 운동 시작 → 팁 ①②③이 차례로 → 세트를 끝내고 마치기 → 완료. 두 번째 운동 시작 때 팁이 안 나오는지.
2. **팁**: 말풍선을 누르면 다음 글로, ③에서 누르면 닫히는지. ✕를 누르면 모두 닫히고, 운동 화면을 나갔다(뒤로) 들어와도 안 나오는지. 전체 보기·하나씩 보기 둘 다에서 진행 막대 아래에 뜨는지. 글자 최대에서 말풍선 글이 잘리지 않고 ✕가 닿는지. 휴식 막대가 올라와도 가리지 않는지.
3. **ⓘ 여섯**: ① 세트 카드 "힘이 2회 더 남았어요 ⓘ" → 시트(제목·두 문장·닫기). ⓘ가 글 바로 뒤에 붙고, 375pt·글자 최대에서 ± 와 겹치지 않는지, 누름이 ±와 헷갈리지 않는지. ② 오늘 탭 → "가볍게 하기" 시트 ⓘ(시트 위에 시트가 뜸 — 닫으면 아래 시트가 그대로인지). ③ 오래 쉰 상태의 복귀 말풍선 ⓘ. ④ 가볍게 시작한 운동의 종목 목록 시트 상태 줄 ⓘ. ⑤ 루틴 종목 시트 운동 방식 ⓘ. ⑥ 분석 한 주 요약·운동별 ⓘ(문장 순서, 괄호 용어가 마지막 줄 끝에).
4. **플랜 FAQ**: 플랜 찾기 → "질문 없이 목록에서 고르기" 아래, 그리고 결과 화면(플랜 상세) 아래에 질문 셋. VoiceOver가 질문을 제목으로 읽는지. **답 글을 사람이 읽어 보기.**
5. **다크**에서 ⓘ 아이콘(`textSecondary`)·팁 말풍선·✕가 보이는지.
6. **첫 실행 카드**(새 설치, 루틴 없음): 마스코트 + "기록만 해도 반은 했어요" + 카드 3장. 첫 카드만 파란 면이고 글자가 읽히는지, 다크에서 나머지 카드가 보이는지, 글자 최대에서 한 줄 글이 줄바꿈돼도 카드가 커지는지, 세 카드 모두 누르면 각 화면(플랜·루틴 만들기·붙여 넣기)으로 가는지. 로그인 가능한 빌드에서 아래 "기존 계정으로 로그인".
7. **플랜 목록 칩**: 플랜 찾기 › "질문 없이 목록에서 고르기" — 카드마다 "약 N분"이 다르고(예: 전신 A/B vs 상체·하체), 눌러 들어간 결과 화면의 "한 번에 약 N분"과 같은지.
8. **첫 완료 한 줄**: 첫 운동을 마치면 다음 운동 카드 아래 "다음 운동은 오늘 탭에 있어요"가 보이고, 두 번째 운동 완료 화면에는 없는지. 팡파레와 겹치지 않는지.
9. **빈 상태**: 새 설치 식단 탭 "아침부터 하나 적어 볼까요?" → "아침 음식 추가" 버튼이 아침 음식 추가 시트를 여는지(저장·닫기 뒤 다시 누르면 또 열리는지). 새 설치 기록 탭에서 "첫 운동을 시작해 볼까요?" → "오늘 탭에서 시작하기".
10. **팁 ② 글자**: 첫 운동 시작 직후 '1세트 완료', 첫 세트를 끝낸 뒤 ②를 보면 '2세트 완료', 첫 종목이 유산소면 일반 문장인지.

### 규칙 정비자에게 넘길 문장

- `docs/RELIABILITY.md` 새 줄 후보(방아쇠: `Modal`을 그리는 부품 — `PageSheet`·`HelpSheet`·`HelpButton`을 다른 시트의 자식으로 넣는 diff): "시트 안의 ⓘ는 그 시트의 자식으로 그려 중첩 `Modal`이 위에서 닫히게 한다(`HelpButton`이 상태를 든다). 부모 화면에서 따로 그리면 아래 시트가 먼저 닫힌다." — 이번에 실기기로 확인하지 못했다(목록 3-②).
- `agents/DESIGNER.md`: "ⓘ·팁처럼 PLAN이 자리를 적지 않은 도움말은 낯선 말이 **글로 보이는 화면**을 표로 적는다(시안에 그림이 없으면 구현이 자리를 고르게 된다)" — DS9가 여섯 ⓘ 중 하나만 시안에 있었다.
- `agents/DESIGNER.md`: "FAQ·도움말의 **답 문장**도 PLAN에 적는다 — 질문만 있으면 구현자가 앱 동작을 읽어 답을 쓰게 된다."
- `agents/DESIGNER.md`: "시안 표에 쓴 값(예: 플랜 칩 '주 3번')은 **그 자리에 줄 자료가 있는지**(템플릿 성질인가 사용자 답인가) PLAN에 적는다 — 없는 칩을 구현자가 빼게 된다."
- `docs/RELIABILITY.md` 새 줄 후보(방아쇠: 목록 카드에 값을 붙이는 diff): "카드마다 붙이는 값이 모든 카드에서 같은 값이면(사용자 답에서 온 값) 칩이 아니라 머리글이다 — 카드의 성질에서 오는 값인가."
- `docs/UI-STANDARD.md` 7-4는 이 PR이 첫 실행 카드·빈 상태 다음 행동 한 줄씩을 더했다(규칙 정비자가 따로 고칠 것 없음).

### 하지 않은 것 · 남은 위험

- **7절 표는 이제 다 했다**(지휘자 답: DS9 설계는 7절 전체). 줄이거나 바꾼 것: 플랜 칩은 "약 N분"만("주 3번"은 답이라 모든 카드에 같은 값, "처음이라면 좋아요"는 난이도 자료 없음 — 위 표). 기록 탭 빈 상태 문장은 PLAN 예시가 없어 직접 정했다.
- ⓘ가 없는 곳: 운동 카드 머리 방식 칩("주력")·목표 줄 "힘 2회 남기기", 완료 화면·기록 상세의 "들어 올린 무게", 새 기록 칩 "최대 무게(추정)", 설정 "오랜만이라 가볍게 추천" 행. 시안에 자리가 없고 카드 머리를 키우기 때문이다(위 표). 필요하면 후속.
- 팁 닫음은 앱을 껐다 켜면 비워진다(저장 없음). 첫 운동을 앱 재실행으로 끊고 이어 하면 팁이 다시 뜬다 — 7절 "파생·저장 없음"대로.
- FAQ 답 셋은 이 파일 맨 위 표에 모아 두었다(사람이 읽고 고른다).
- 팁 ②의 버튼 글자는 `SetInputs`의 `doneTitle` 규칙을 `doneButtonLabel`로 한 번 더 적었다 — 한 곳이 바뀌면 다른 곳도 고쳐야 한다(복사를 피하려 `SetInputs`에서 꺼내면 ⑤b 파일을 건드린다).

## PR ⑪ DS10 내 레벨 — 웨이트 스택 기본

**실기기 빌드·설치·조작은 하지 않았다** — 확인 목록만 아래에 있다. 케틀벨·바벨 그림과 설정 "레벨 그림" 행·`levelArt` 키·`kettlebellStage`·`barbellPlates`·`readLevelArt`는 ⑪b 몫이라 하지 않았다.

### 범위 표

| 커밋 | 한 일 |
|---|---|
| `5c11f8f` | `src/core/level.ts`(새) `levelOf`·`completedCount`·`stackWindow`, `src/records/levelText.ts`(새) 카드·완료 화면·ⓘ 글자, `src/records/LevelArt.tsx`(새) 웨이트 스택 `LevelArt`·`LevelDots`, 분석 › 메달 맨 위 `MyLevel` 카드(`Achievements.tsx`), 완료 화면 한 줄·레벨 오름 카드·힘자랑 마스코트·`finishCheer`/`finishFigure`에 `levelUp`(`FinishReport.tsx`), 연출 시계 `SCENE.levelDot`·`levelPin`(`celebrate.ts`) |
| `4a2fd05` | README "기록의 정확성"에 레벨 한 줄, 축하 연출 줄의 "레벨 오름은 ⑪에서" → 조건에 넣음 |
| `61f3c0c` | 판 모양 규칙(켠 판·다음 판·핀 칸·창 밀림)을 `stackPlates`로 core에 꺼내 테스트 — 결함 복원에서 `LevelArt`의 `lit` 규칙을 아무 테스트도 못 잡아서. `finishLevel`의 군더더기 `total > 0` 제거(`levelOf`가 음수를 0으로 본다) |
| `75df803` | `/code-review high` 반영(아래) |

바뀐 파일 13개(테스트 5개 포함), 새 테스트 27개: `level.test` 8 · `properties.test` 3 · `levelText.test` 9 · `celebrate.test` 1 · `finishReport.test` 6 (그 밖에 기존 2개를 기계적으로 고침 — 아래 '수정표 밖'). 전체 120 파일 / 2,163 테스트.

### 레벨 계산 규칙 (`src/core/level.ts`, 저장 없음)

| 규칙 | 값 |
|---|---|
| 레벨 | ⌊마친 운동 수 ÷ 7⌋ + 1 (`levelOf`) — 마친 운동 = `isCompleted`(홈 이번 주 점·이정표와 같은 기준), 음수는 0 |
| 다음 판 | `inLevel` = 수 mod 7(7칸 점의 찬 칸), `toNext` = 7 − `inLevel` |
| 레벨 오름 | 이 운동을 넣은 수와 뺀 수의 레벨 비교(`finishLevel(n).up` ⇔ n이 7의 배수, n ≥ 7) |
| 세는 곳 | 분석 카드와 완료 화면 모두 `completedCount(tables.sessions)` — 시작 시각을 쓰지 않는다(리뷰 Important) |
| 보이는 판 | 10장, 레벨 7 이하 1~10번, 그 위 (레벨−6)~(레벨+3)번 — 핀은 위에서 7번째 |

### 화면에 보이는 변화

| 자리 | 무엇 |
|---|---|
| 분석 › 메달 맨 위 | 카드: "내 레벨" + 글자 버튼 "ⓘ 어떻게 오르나요?" / 웨이트 스택(판 10장, 1~레벨 판 파랑 + 흰 줄, 다음 판 파랑 42%로 n/7, 나머지 회색 면, 번호, 주황 핀) / "레벨 7"(display 둥근) / "운동 45번 · 핀을 7번 판에 꽂았어요" / "8번 판까지" + 7칸 점 / "운동 **4번** 더 하면 핀이 내려가요". 기록 0이면 마지막 줄이 "첫 운동을 마치면 판이 차기 시작해요" |
| ⓘ 시트 | 제목 "어떻게 오르나요?", "운동을 마칠 때마다 7칸 중 한 칸이 차요. 7칸이 다 차면 레벨이 1 올라요. 쉬어도 줄지 않아요." + "다음 판을 다 채우면 핀이 한 칸 아래 판으로 내려가요." |
| 완료 화면(평범한 날) | 숫자 카드 아래 카드 한 줄 "레벨 7 · 오늘 한 칸 채웠어요 · 레벨 8까지 **운동 4번**"(한 번 남으면 "… 레벨 8까지 **운동 1번** 남았어요") + 7칸 점, 오늘 칸이 850ms부터 200ms 동안 찬다 |
| 완료 화면(레벨 오른 날) | 웨이트 스택 카드: 칩 "레벨 8"(흐림→또렷) + "레벨 8이 됐어요" + "8번 판을 다 채워서 핀이 한 칸 내려갔어요". 850ms부터 400ms 동안 핀이 한 칸 내려간다(레벨 8부터는 판들이 한 칸 올라가 핀이 7번째 칸에 머문다 — 시안 420ms 장면). 색종이·성공 진동 대상, 맨 위 마스코트는 힘자랑 포즈(불꽃 날이어도 마스코트가 남는다) |
| 동작 줄이기·설정 축하 연출 끔·다시 보기 | 줄이기·끔은 연출 시계가 1이라 처음부터 꽂힌 장면(줄이기는 기존 200ms 페이드). 기록 탭 다시 보기(`onDone` 없음)에는 레벨 줄·카드가 없다 |

### 결정 표 (지휘자 답 2026-12-14, 질문 `msg_d866b97b84a7` — "전부 추천대로")

| # | 물음 | 정한 것 |
|---|---|---|
| 1 | 레벨 카드 아래 두 줄: 시안 "8번 판까지 / 운동 4번 더 하면 핀이 내려가요" vs PLAN "레벨 8까지 / 운동 4번 더 하면 레벨 8" | 시안 문구. 웨이트 스택 전용 문구로 두고 케틀벨·바벨 문구는 ⑪b |
| 2 | 레벨 오름 카드: 시안 "레벨 8 / 레벨 8이 됐어요 / 8번 판을 다 채워서 핀이 한 칸 내려갔어요" vs PLAN 오름 문구 "핀을 8번 판으로 내렸어요" | 시안 문구(웨이트 스택 전용) |
| 3 | 완료 화면 한 줄: PLAN 안 두 문구 | DS10 '어디에' 표 "레벨 7 · 오늘 한 칸 채웠어요 · 레벨 8까지 운동 4번" + 1번 남았을 때 "… 운동 1번 남았어요" |
| 4 | 힘자랑 마스코트 자리(PLAN "카드 옆", 시안 카드엔 없음) | 맨 위 그림 마스코트를 힘자랑 포즈로(⑥ `finishFigure({ levelUp })`), 카드 안에는 두지 않는다 |
| 5 | 핀 연출 길이: 시안 0·210·420ms, PLAN "420ms `motion.settle`", 토큰 400ms | 토큰 `motion.settle` 400ms |
| 6 | 시안에 없는 시작 시각 | 숫자 카드가 다 나온 뒤(850ms, `SCENE.card` 끝) |
| 7 | 기록 0일 때 카드 | 마지막 줄 대신 "첫 운동을 마치면 판이 차기 시작해요"(PLAN 그대로) |
| 8 | 빈 판 색(실기기 대조 — 시안 값이 대비에 걸림, 질문 `msg_80560281a5ff`) | 새 역할 `levelStack { plate, number }`(A안): 라이트 plate `#CFD2DA`·number `#51545C`, 다크 plate `#3A3D46`·number `textSecondary`. palette.test에 판 대 카드 ≥ 1.5, 번호 대 판 ≥ 4.5 |
| 9 | 머리 굵기(실기기 대조) | 머리 9pt(시안 10px, 기둥의 2.5배), 머리와 1번 판 사이 3pt |

### 시안(compare-medals.png)과 다른 곳

| 곳 | 시안 | 구현 | 이유 |
|---|---|---|---|
| 핀 연출 길이 | 420ms 장면 | 400ms(`motion.settle`) | 결정 5 — 길이는 토큰 한 곳 |
| 라이트 빈 판 | `#D5D9E1`(카드 #FFFFFF 대비 1.41) | `#CFD2DA`(1.51) — 한 단계 진함 | 결정 8 — 판 열 장이 또렷하게, 카드 대비 1.5 이상 |
| 라이트 빈 판 번호 | `#7D828D`(시안 판 #D5D9E1 위 2.72) | `#51545C`(판 위 5.0) — 진함 | 결정 8 — 작은 글자 4.5 이상 |
| 다크 빈 판 번호 | `#8A8E97`(판 #3A3D46 위 3.30) | `textSecondary` `#A3A7B3`(4.51) | 결정 8 — 작은 글자 4.5 이상. 다크 빈 판은 시안 그대로(카드 #1A1B21 대비 1.58) |

### 설계서와 다르게·설계서에 없어 정한 것 (시안과는 같다)

| 곳 | PLAN | 구현 | 이유 |
|---|---|---|---|
| ⓘ 셋째 문장 "그림은 설정 › 화면 › 레벨 그림에서 바꿀 수 있어요." | 있음 | 없음 | 그 행은 ⑪b가 만든다 — 없는 화면을 말하지 않는다(⑨ 리뷰 교훈). ⑪b가 더한다 |
| ⓘ 웨이트 스택 한 문장 | "오름 문구와 같은 뜻" | "다음 판을 다 채우면 핀이 한 칸 아래 판으로 내려가요." | 결정 2의 시안 문구와 같은 뜻 |
| ⓘ 모양 | UI-STANDARD: `HelpButton`(IconButton ⓘ) + 글은 `helpTopics.ts` | 시안대로 글자 버튼 "ⓘ 어떻게 오르나요?"(`Button plain icon="info"`, 오늘 탭 "왜 이 운동이에요?"와 같은 부품), 글은 `levelText.ts` | 시안이 글자 버튼이다. 규칙 정비자 문장으로 넘긴다(아래) |
| 판 크기 | 132×168 안 | 판 84×12, 칸 16, 머리 9 + 틈 3 → 117×168pt(보이는 끝, 마지막 판 아래 틈 4 빼고) | PLAN 틀 안 |

### 테스트 ↔ PLAN DS10 검증

| PLAN 검증 | 테스트 |
|---|---|
| `levelOf` 0·6·7·45 | `level.test` "levelOf: 0 → 1·0/7·7, …" (+ 주 3번 표 13·39·156) |
| `stackWindow` 1·7·8·40 | `level.test` "stackWindow: 1 → 1~10, …" + 속성 "stackWindow: 판 10장이 1씩 이어지고 …" |
| 속성: 완료 하나 더하면 줄지 않고 inLevel +1 또는 레벨 +1 | `properties.test` "완료 운동을 하나 더하면 …" |
| 속성: 완료 아닌 세션은 세지 않고 순서를 섞어도 같다 | `properties.test` "완료가 아닌 세션은 세지 않고, …", `level.test` "completedCount" |
| 레벨 오름: 7번째 "레벨 2가 됐어요", 6번째 점 6칸 | `levelText.test` "레벨 오름: 7번째 …", "완료 화면: 6번째 운동은 …", "7의 배수 번째에서만" |
| 카드 글자·기록 0·보이스오버 | `levelText.test` 카드 셋 |
| 판 그림(켠 판·다음 판·핀 칸·오름 장면 창 밀림) | `level.test` `stackPlates` 넷 |
| 색종이 대상에 레벨 오름 | `medalText.test` finishCheer(⑥) + "진동은 한 곳에서" 스캔이 `levelUp`을 넘기는지 |
| 연출 길이·시작 | `celebrate.test` "DS10 레벨 장면" |
| 완료 화면 배치·다시 보기 없음·힘자랑·같은 셈 | `finishReport.test` "DS10 완료 화면 내 레벨" 셋 |
| 분석 카드·ⓘ·보이스오버·색 | `finishReport.test` "DS10 분석 › 메달 내 레벨 카드" 셋 |
| 레벨 그림을 바꿔도 `levelOf` 같다(R18) | ⑪b(설정이 없다). 지금은 스캔 "레벨 숫자를 저장하지 않는다"(`writeSetting`·`levelArt` 없음) |

수정표 밖(기계적): `medalText.test` "진동(celebrate)은 한 곳에서 한 번" — `finishCheer` 인자에 `levelUp`, `finishReport.test` "맨 위 그림" — `finishFigure({ streak, levelUp })`.

### 결함 복원 (백업 → 결함 → 관련 테스트만 → 되돌리고 `cmp`, 모두 원상복구 확인)

| 되살린 결함 | 실패한 테스트 |
|---|---|
| `stackWindow` `level - 6` → `level - 7` | `level.test` 1(그리고 `stackPlates` 2) |
| `levelOf` 음수 막기 제거 | `levelText.test` "7의 배수 번째에서만"(0번째) — 처음엔 아무것도 못 잡아 테스트를 더했다 |
| `completedCount` `isCompleted` → `Boolean` | `level.test`·`properties.test` 2 |
| `stackPlates` `n < level` → `<=` | `level.test` 2 — 처음엔 `LevelArt` 안이라 못 잡아 core로 꺼냈다(`61f3c0c`) |
| `stackPlates` 오름 `next` 모든 판 1 | `level.test` 1 — 변이 생존을 보고 더했다 |
| 조사 `[2, 4, 5, 9]` → `[2, 4, 5]` | `levelText.test` 1 |
| 1번 남음 문구 조건 `=== 1` → `=== 0` | `levelText.test` 1 |
| 기록 0 조건 `count === 0` → `count < 0` | `levelText.test` 1 |
| 힘자랑 포즈 `'level'` → `'best'` | `finishReport.test` 1 |
| `finishCheer`에 `levelUp` 빼기 | `medalText.test` 1 |
| 다시 보기에도 레벨(`finish &&` 빼기) | `finishReport.test` 1 |
| 완료 화면을 `finishLevel(total)`로 되돌리기 | `finishReport.test` 1 |
| `SCENE.levelPin` 끝 1250 → 1270 | `celebrate.test` 1 |
| 분석 카드 빼기 | `finishReport.test` 1 |
| 다음 판 투명도 0.42 → 0.5 | `finishReport.test` 1 |

### 변이 테스트

`npm run mutation`은 제약 1대로 dry-run에서 죽었다(drizzle `.sql` 파싱). ⓪d처럼 **커밋하지 않은 임시 설정**(vitest include를 `level.test`·`properties.test`로)으로 `src/core/level.ts`만 돌렸고 임시 파일·`.stryker-tmp`는 지웠다.

| 파일 | 점수 | 죽음 / 생존 |
|---|---|---|
| `src/core/level.ts` | 100% | 53 / 0 (처음 52 / 1 — `stackPlates` 오름 `next` 조건, 테스트를 더해 잡음) |

### `/code-review high` (main 판본 REVIEW.md) — Important 1 · Nit 2

| 지적 | 처리 |
|---|---|
| Important: 완료 화면이 `workoutOrdinal`(시작 시각 순, 이 운동까지)로 세어 분석 카드(`completedCount`)와 다른 레벨·놓친 오름이 날 수 있다(다른 기기에서 늦게 시작해 먼저 끝낸 운동이 동기화된 경우) | 고침 `75df803` — 완료 화면도 `completedCount(sessions)`. 스캔 테스트로 잠금 |
| Nit: ⓘ가 `HelpButton`이 아니고 글이 `helpTopics.ts` 밖 | 시안이 글자 버튼이라 그대로. 규칙 정비자 문장으로 |
| Nit: 켜지는 판에 흰 줄이 없어 마지막 장면이 카드와 다르다, 앞 장면 번호가 흰색 | 흰 줄은 고침(켜지는 면과 같이 나타난다). 앞 장면 흰 번호는 시안 0ms 장면 그대로 둠 |

### 실행 결과

- `npm run check`: 흔적·경계·린트·knip·타입·테스트·번들 모두 통과. `Test Files 120 passed (120)` · `Tests 2163 passed (2163)`
- `git rev-list --count origin/main..HEAD`: 이 기록 커밋 전 4
- 판정 골든(`src/core/*.golden.json`)·메달 판정 함수는 고치지 않았고 그대로 통과한다.

### 실기기 확인 목록(지휘자)

1. 분석 › 메달 맨 위 카드: 레벨 1(기록 0 — "첫 운동을 마치면 판이 차기 시작해요")·7(45번, 시안과 나란히)·8·40 × 라이트·다크. 판 번호 8pt가 읽히는지, 핀 주황이 다크에서 판과 갈리는지
2. 글자 최대: "레벨 7"이 한 줄로 줄어드는지(`adjustsFontSizeToFit`), 아래 글이 그림 옆에서 잘리지 않는지
3. ⓘ "어떻게 오르나요?" → 시트 두 문장, 닫기
4. 보이스오버: 카드 "내 레벨 7, 운동 45번, 다음 레벨까지 운동 4번", 그림·점은 읽지 않음. 완료 화면 한 줄·오름 카드도 한 번에 읽힘
5. 평범한 날 완료: 숫자 카드 아래 한 줄 + 오늘 칸이 차오름. 6번째 운동은 "레벨 2까지 운동 1번 남았어요"
6. 7번째 운동 완료: "레벨 2가 됐어요" 카드, 핀이 1→2번 판으로 내려감, 색종이·성공 진동, 맨 위 힘자랑 마스코트(연속 2주 이상이어도 불꽃 대신)
7. 49번째 운동(레벨 8): 판들이 한 칸 올라가고 핀은 7번째 칸 — 시안 0·210·420ms 장면과 화면 녹화로 비교
8. 동작 줄이기 켬·설정 축하 연출 끔: 처음부터 꽂힌 장면. 연출 중 화면을 누르면 바로 마지막 장면
9. 기록 탭에서 지난 운동 다시 열기: 레벨 줄·카드 없음

### 규칙 정비자에게 넘길 문장

- `docs/UI-STANDARD.md` ⓘ 줄 뒤에: "카드 머리 오른쪽의 ⓘ 글자 버튼(`Button size="small" variant="plain" icon="info"`)은 시안이 글자로 정한 자리(오늘 '왜 이 운동이에요?', 메달 '어떻게 오르나요?')에만 쓴다. 그 자리의 글은 그 화면 글 파일에 둔다."
- `CLAUDE.md` 명령 줄(변이 테스트) 뒤 또는 DEV-RECORD 제약: "`npm run mutation`이 dry-run에서 죽으면 임시 vitest 설정(include를 바뀐 파일의 테스트로)과 임시 stryker 설정으로 파일 하나씩 돌린다 — ⓪d·⑪이 썼다."

### 실기기 대조 반영 (지휘자, build `d949fe4`·430pt 라이트·다크)

| 지적 | 처리 | 잠금 |
|---|---|---|
| 빈 판이 시안보다 흐리다(라이트 거의 흰색, 다크 카드와 같음) — 빈 판은 `bgSurface`(카드 대비 라이트 1.16·다크 1.17)였다 | 원본 PNG에서 뽑은 시안 값이 검사에 걸려 결정 8대로 새 역할 `levelStack` | `palette.test` "레벨 웨이트 스택" 라이트·다크 각 3(+다크 1), 스캔 `finishReport.test` 웨이트 스택 색 |
| 머리가 얇다(4pt) | 9pt + 아래 3pt(결정 9) | `finishReport.test` "DS10 웨이트 스택 머리" |

결함 복원: 라이트를 시안 값으로 되돌리면 palette 2건, 다크를 `fillNeutral`·시안 번호로 하면 3건, 머리 4pt면 스캔 1건이 실패하고, 되돌린 뒤 `cmp`로 원상복구를 확인했다.

### 하지 않은 것 · 남은 위험

- ⑪b 전부(케틀벨·바벨, 설정 행, `levelArt` 키, R18 "그림을 바꿔도 `levelOf` 같다" 테스트, ⓘ 셋째 문장).
- 그림은 실기기에서 보지 않았다 — 판 번호 8pt(`allowFontScaling={false}`)와 오름 장면의 창 밀림(`overflow: hidden` + `translateY`)은 화면 녹화로 확인이 필요하다.
- 레벨 숫자는 기록을 지우면 내려간다(저장하지 않으니 정상 — "쉬어도 줄지 않아요"는 쉬는 것에 대한 말이다).

## PR ⑪b DS10 레벨 그림 옵션 — 케틀벨·바벨 (사람 결정 11)

**실기기 빌드·설치·조작은 하지 않았다** — 확인 목록만 아래에 있다. ⑪이 미룬 ⓘ 셋째 문장과 R18 테스트도 이 PR에서 했다.

### 범위 표

| 커밋 | 한 일 |
|---|---|
| `529c56b` | core `level.ts`: `kettlebellStage`·`barbellPlates`(1.25kg을 한 칸으로 정수로 세서 큰 판부터)·`LEVEL_ART_KEY`·`readLevelArt`·`levelRise`, `syncPlan.ts` `deviceSettingKeys`에 `levelArt` |
| `8784368` | core `kettlebellScene`·`barbellScene`(오름 장면에서 바뀌는 것), `LevelArt.tsx`(art로 세 그림 중 하나·`LevelArtPreview` 44pt), `levelText.ts`(그림별 부제·오름 둘째 줄·`levelHelp(art)`·`LEVEL_ART_CHOICES`), `tokens.ts` `levelBarbell`, 분석 카드·완료 화면이 `levelArt`를 읽음, 설정 행 + `src/app/level-art.tsx`(새) |
| `9190f4f` | 결함 복원에서 보강(케틀벨 37, 바벨 봉이 찰 때 판 얇게), README "기록의 정확성" 레벨 줄 |
| `a547fdb` | `/code-review high` Nit 반영(아래) |

바뀐 파일 16개(테스트 6개 포함), 새 테스트 25개: `level.test` 8 · `properties.test` 2 · `levelText.test` 7(옛 ⓘ 테스트 1개를 지우고 새로 씀 — 아래 '뒤집힌 테스트') · `finishReport.test` 5 · `palette.test` 2×2(라이트·다크) · `syncStore.test`는 기존 테스트에 `levelArt` 한 줄. 전체 120 파일 / 2,196 테스트.

### 결정 표 (지휘자 답 2026-12-14, 질문 `msg_bf37dcb00e6d` — "전부 추천대로")

| # | 물음 | 정한 것 |
|---|---|---|
| 1 | 그림을 어떻게 그리나(지시 "scripts/blender/ 방식" vs PLAN "View로, 그림 파일 없음") | PLAN대로 View. 블렌더 PNG는 쓰지 않는다(지시의 블렌더 문장은 ⑪ spec에서 옮겨 온 실수) |
| 2 | 케틀벨 14~24·26~36…은 크기가 최대라 "한 단계 커졌어요"가 사실이 아니다 | 그 레벨들은 "케틀벨 숫자가 바뀌었어요" + 몸의 숫자만 바뀐다. 2~12 "케틀벨이 한 단계 커졌어요"(scale), 13·25·37… "케틀벨 하나를 다 키웠어요"(옆 줄로 옮겨 옴)는 PLAN 그대로 |
| 3 | 바벨 문구 두 곳(PLAN에 없음) | (a) 레벨 1 카드 부제 "아직 빈 봉이에요" (b) 레벨 162 이상(봉이 참) 오름 둘째 줄 "봉이 가득 차서 숫자만 올라요", 원판 연출 없음. 판이 합쳐지는 레벨은 PLAN대로 "원판을 더 끼웠어요" |
| 4 | ⓘ 그림별 문장 | 케틀벨 "레벨이 오를 때마다 케틀벨이 한 단계 커지고, 12레벨마다 하나를 다 키워요.", 바벨 "레벨이 오를 때마다 원판을 조금씩 더 끼워요.", 셋째 문장 "그림은 설정 › 화면 › 레벨 그림에서 바꿀 수 있어요."는 세 그림 모두. 케틀벨·바벨 카드 아래 두 줄은 PLAN "레벨 8까지" / "운동 4번 더 하면 레벨 8"(웨이트 스택은 ⑪ 시안 문구 그대로) |
| 5 | 고르는 화면(시안: 고른 줄에만 맨 ✓, "‹ 설정" + 큰 제목, "(기본)" 옅은 글자) | 앱 규칙대로 `ListRow radio` + 네이티브 머리 "레벨 그림", 제목 "웨이트 스택 (기본)" 한 줄 같은 굵기. 미리보기·설명·목록 아래 글은 시안 그대로 |
| 6 | 카드 안 크기(시안은 칸 비교뿐) | 케틀벨은 시안 크기 그대로(px≈pt, 최대 몸 80×97), 바벨은 PLAN 틀 132pt 폭에 맞춰 0.88배(150×70 → 132×62), 그림 칸 세로 가운데. 완료 화면 오름 카드도 같은 그림 |
| 색 | 원판·봉 색 | 시안 값으로 새 역할 `levelBarbell`. 초록 10은 **시안에 없는 값**이라 국제 원판 초록 `#1E9E4A` |

### 시안(compare-level-options.png)과 다른 곳

| 곳 | 시안 | 구현 | 이유 |
|---|---|---|---|
| 고르는 화면 표시 | 고른 줄에만 맨 ✓ | `ListRow radio`(고른 줄 파란 동그라미 ✓, 나머지 빈 동그라미) | 결정 5 — 앱의 하나 고르기(Segmented·운동일 고르기·분석)와 같게(UI 일관성) |
| 고르는 화면 머리 | "‹ 설정" + 큰 제목 "레벨 그림" | 네이티브 머리 제목 "레벨 그림"(뒤로 버튼은 앱 설정 `minimal`) | 결정 5 — 밀려 들어오는 화면(루틴·플랜 찾기)과 같게 |
| "(기본)" | 옅은 글자 | 제목과 같은 글자 "웨이트 스택 (기본)" | 결정 5 — ListRow 제목은 한 줄 글 |
| 바벨 크기 | 칸 안 봉 150pt | 132pt(0.88배) | 결정 6 — PLAN 틀 132×168 안 |
| 미리보기 칸 | 약 53pt, 모서리 약 10 | 44pt(PLAN), 모서리 `radius.inner` 6 | PLAN "44pt 미리보기", 모서리는 토큰 중 가까운 값 |

### 설계서·시안에 없어 정한 것

| 곳 | 정한 것 | 이유 |
|---|---|---|
| 바벨 레벨 약 117~161 | 판 두께 합이 끼울 길이(멈춤쇠~봉 끝 38pt − 2)를 넘으면 판을 같은 비율로 얇게(`squeeze`). 시안 두께(25kg 6pt)로는 8장이 48pt라 봉 끝을 넘는다 | PLAN "레벨 161에서 봉이 찬다" — 시안은 레벨 100(35pt)까지만 그렸다 |
| 바벨 원판 크기 | 두께 25:5·20/15/10:4·5:3·2.5/1.25:2(+틈 1), 높이 10~25:70·5:42·2.5:32·1.25:24, 흰 5는 1pt 테두리 | 시안 PNG에서 잼. 10은 시안에 없어 범퍼 원판처럼 15·20·25와 같은 지름 |
| 케틀벨 단계 크기 | 높이 53 + 단계마다 4(시안 레벨 1·7·12 = 53·77·97), 아래를 바닥선에 붙여 줄인다. 옆 줄은 0.22배, 3개까지 + "×n" | 시안에서 잼 |
| 오름 연출 시계 | 세 그림 모두 ⑪의 `SCENE.levelPin`(850ms부터 `motion.settle` 400ms) | ⑪ 결정 5·6과 같은 시계 |
| 오름 첫 장면 | 앞 레벨 그림과 같게 — 케틀벨 숫자는 앞 숫자가 사라지고 새 숫자가 나타남(커질 때도), 첫 다 키운 케틀벨만 ×1과 같이 나타남, 바벨은 앞뒤 중 두꺼운 쪽 기준으로 같이 줄임 | 리뷰 Nit(아래) |

### 테스트 ↔ PLAN DS10 검증

| PLAN 검증 | 테스트 |
|---|---|
| `kettlebellStage` 1·12·13·24·25·100 | `level.test` "kettlebellStage: 1 → 1·0, …" + 속성 "kettlebellStage: 레벨이 오르면 …" |
| `barbellPlates` 1·5·7·40·161·300(+13·100), 속성 합·정렬 | `level.test` "barbellPlates: …" + 속성 "barbellPlates: 합 = min(1.25×(레벨−1), 200), 큰 판부터, …" |
| `readLevelArt` | `level.test` "readLevelArt: …" |
| **R18 레벨 그림을 바꿔도 `levelOf` 결과가 같다** | `levelText.test` "R18: 레벨 그림을 바꿔도 레벨 숫자·큰 숫자·보이스오버·완료 화면 한 줄·오름 판정·칩·오름 제목이 같다"(fast-check 0~3000) + 스캔 "카드·그림은 아무것도 저장하지 않는다" |
| 그림별 부제·오름 문구(결정 2·3) | `level.test` "levelRise 케틀벨/바벨", `levelText.test` "케틀벨 카드", "바벨 카드", "기록 0", "오름 둘째 줄" |
| 오름 연출(그림별) | `level.test` "kettlebellScene"·"kettlebellScene 오름"·"barbellScene 오름", `finishReport.test` "케틀벨: …바닥에 붙어 커진다", "바벨: …제자리에서 커지고" |
| ⓘ 셋째 문장(⑪이 미룸) | `levelText.test` "ⓘ: 7칸 규칙 + 그림별 한 문장 + …" |
| 설정: 행 값이 고른 그림 이름, 고르는 화면, 즉시 저장 | `finishReport.test` "설정 › 화면 묶음 맨 아래 …", "고르는 화면: …", `levelText.test` "고르는 화면 세 줄" |
| 분석 › 메달 카드 그림이 바뀌고 큰 숫자 그대로 | `finishReport.test` "진열장 맨 위에 … 고른 레벨 그림", R18 |
| 동기화 뒤 다른 기기 설정은 바뀌지 않는다 | `syncStore.test` "번들 종목, 앱 부기, …" (`levelArt` 줄) |
| kg 글자 없음(1.7) | `levelText.test` "바벨 카드: … kg 글자가 없다", `finishReport.test` 바벨 스캔 |
| 원판 색 | `palette.test` "레벨 그림 바벨" 라이트·다크 |
| 화면 검증(세 그림 × 레벨 × 라이트·다크, 연출, 동작 줄이기, 글자 크게, 보이스오버, 흑백) | 실기기 확인 목록(지휘자) |

**뒤집힌 테스트(PLAN 변경의 결과).** `levelText.test` "ⓘ: … 없는 설정 화면을 말하지 않는다(⑪b가 더함)"는 지우고 셋째 문장을 확인하는 테스트로 바꿨다. `finishReport.test`의 ⑪ 스캔 넷(설정 화면 묶음 끝, `finishLevel(…, levelArt)`, `<LevelArt art=…>`, `MyLevel art=…`·`levelHelp(art)`)은 인자·이름만 바뀌었다. "레벨 숫자를 저장하지 않는다"는 `/writeSetting|levelArt/` → `/writeSetting|saveSetting/`(이제 `levelArt`라는 이름은 설정에 있다 — 저장하지 않는다는 뜻은 같다).

### 결함 복원 (백업 → 결함 → 관련 테스트만 → 되돌리고 `cmp`, 20건 모두 실패 확인·원상복구 확인)

| 되살린 결함 | 실패한 테스트 |
|---|---|
| `barbellPlates` `steps >= size` → `>` | `level.test` 3 + 속성 1 |
| `kettlebellStage` done `(lv − 1) / 12` → `lv / 12` | `level.test` 3 + 속성 1 |
| `readLevelArt`가 아무 글자나 받음 | `level.test` 1 |
| `levelRise` `done >` → `>=` | `level.test` 2 · `levelText.test` 1 |
| `barbellScene` 같은 판 세기 지움 | `level.test` 1 |
| `kettlebellScene` arriving `<= 3` → `< 3` | `level.test` 1 — 처음엔 못 잡아 37 경우를 더했다(`9190f4f`) |
| `kettlebellScene` oldNumber 조건 바꿈 | `level.test` 1 |
| `deviceSettingKeys`에서 `levelArt` 빼기 | `syncStore.test` 1 |
| 바벨 보이스오버만 다른 숫자 | `levelText.test` R18 |
| 빈 봉 조건 `=== 0` → `< 0` | `levelText.test` 1 |
| ⓘ 셋째 문장 빼기 | `levelText.test` 1 |
| 케틀벨 "레벨 8까지" → 판 문구 | `levelText.test` 1 |
| 설정 행이 `/routines`로 | `finishReport.test` 1 |
| 고르는 화면이 `celebrations`에 저장 | `finishReport.test` 1 |
| `LevelArt` 케틀벨·바벨 바꿔 그림 | `finishReport.test` 1 |
| 케틀벨 손잡이 `streak` 색 | `finishReport.test` 1 |
| 새 원판이 미끄러짐(`translateX`) | `finishReport.test` 1 |
| 완료 화면이 늘 `'stack'` | `finishReport.test` 1 |
| 분석 카드가 설정을 안 읽음 | `finishReport.test` 1 |
| 다크 원판 색만 다름 | `palette.test` 1 |

### 변이 테스트

`npm run mutation`은 제약 1대로 dry-run에서 죽었다. ⑪처럼 **커밋하지 않은 임시 설정**(vitest include를 `level.test`·`properties.test`·`syncStore.test`로)으로 `src/core/level.ts`만 돌렸고 임시 파일·`.stryker-tmp`는 지웠다. `syncPlan.ts`는 집합에 한 줄 더한 것이라 결함 복원(위)으로 대신했다.

| 파일 | 점수 | 죽음 / 시간 초과 / 생존 |
|---|---|---|
| `src/core/level.ts` | 100% | 143 / 6 / 0 (리뷰 반영 `a547fdb` 뒤 다시 돌림. 반영 전 `9190f4f`는 149 / 6 / 0 — `oldNumber` 조건이 줄어 변이가 6개 줄었다) |

### `/code-review high` (main 판본 REVIEW.md) — Important 0 · Nit 4

| 지적 | 처리 |
|---|---|
| Nit: 바벨 레벨 약 117~161 오름 첫 장면에서 남는 판이 새 두께로 튄다 | 고침 `a547fdb` — 앞뒤 중 두꺼운 쪽 하나로 같이 줄임. 스캔으로 잠금 |
| Nit: 케틀벨이 커질 때 첫 장면이 이미 새 숫자 | 고침 — 커질 때도 앞 숫자가 사라지고 새 숫자가 나타남(`kettlebellScene` 테스트 뒤집음: 7 → `oldNumber: 6`) |
| Nit: 다 키운 케틀벨이 옮겨 올 때 ×n 글자가 사라졌다 나타남 | 고침 — 첫 번째(×1)만 같이 나타나고 그 뒤로는 글자가 남은 채 숫자만 바뀜 |
| Nit: ⓘ 케틀벨 문장 "레벨이 오를 때마다 … 한 단계 커지고"가 13부터는 맞지 않다 | 그대로 — 지휘자 결정 4의 문장이고 설정 화면 설명(PLAN 표)과 같은 뜻. 사람이 실기기에서 보고 바꿀 수 있게 "리뷰어에게 묻는 것"에 둔다 |

### 실행 결과

- `npm run check`: 흔적·경계·린트·knip·타입·테스트·번들 모두 통과. `Test Files 120 passed (120)` · `Tests 2196 passed (2196)`
- `git rev-list --count origin/main..HEAD`: 이 기록 커밋 전 4
- 판정 골든(`src/core/*.golden.json`)·메달 판정 함수·`levelOf`는 고치지 않았다.

### 화면에 보이는 변화

| 자리 | 무엇 |
|---|---|
| 설정 › 화면 | 축하 연출 아래 "레벨 그림" 행(값 "웨이트 스택" ›), 묶음 아래 "레벨 그림은 분석 › 메달과 운동 완료 화면에 나와요." |
| 설정 › 레벨 그림(새 화면) | 세 줄: 44pt 미리보기 + "웨이트 스택 (기본)"·"케틀벨"·"바벨" + 한 줄 설명 + 동그라미 고르기. 누르면 바로 저장. 아래 "그림만 바뀌어요. …" |
| 분석 › 메달 맨 위 카드 | 고른 그림. 케틀벨: "운동 45번 · 7번 케틀벨을 들고 있어요" / "레벨 8까지" / "운동 4번 더 하면 레벨 8". 바벨: "운동 45번 · 한쪽에 원판 2장을 끼웠어요"(레벨 1은 "아직 빈 봉이에요") |
| ⓘ 시트 | 셋째 문장 "그림은 설정 › 화면 › 레벨 그림에서 바꿀 수 있어요."가 생김(웨이트 스택도), 둘째 문장은 그림별 |
| 완료 화면 레벨 오른 날 | 고른 그림의 카드 + 그림별 둘째 줄과 연출(케틀벨 커짐·옆 줄로 옮겨 옴·숫자만, 바벨 새 원판이 커짐·작은 판이 사라지며 합쳐짐·봉이 차면 그대로) |
| 완료 화면 평범한 날·작은 자리 | 바뀌지 않음(셋 모두 숫자 + 7칸 점) |

### 실기기 확인 목록(지휘자)

1. 설정 › 화면: "레벨 그림" 행과 아래 글, 시안 `compare-level-options.png` 왼쪽 카드와 나란히(라이트·다크)
2. 레벨 그림 화면: 미리보기 셋이 44pt 칸에서 무엇인지 읽히는지(웨이트 스택 판 번호는 숨김), 고르면 바로 동그라미가 옮겨 가고 뒤로 가면 행 값이 바뀌는지(R11 — 앱을 다시 열어도 남는지)
3. 분석 › 메달 카드 × 세 그림 × 레벨 1·7·13·40·100(+바벨 161) × 라이트·다크 — 시안 아래 표와 나란히. 큰 숫자 "레벨 n"이 그림을 바꿔도 같은지
4. 케틀벨: 몸 모양(손잡이 고리 구멍·아래 둥근 모서리), 왼쪽 위 빛 반사 호가 호로 그려지는지(iOS 테두리 한쪽 색), 숫자 100이 몸 안에 들어가는지, 옆 줄 ×n
5. 바벨: 판 색·두께, 흰 5kg 판 테두리가 라이트 카드에서 보이는지, 161에서 판이 봉 끝을 넘지 않는지
6. 완료 화면 레벨 오름(7·13·14·49·5번째 레벨 등) × 케틀벨·바벨 — 화면 녹화로 첫 장면이 앞 레벨과 같은지, 케틀벨이 바닥에 붙어 커지는지(transform 순서 translateY → scale)
7. 동작 줄이기·축하 연출 끔: 처음부터 마지막 장면
8. 글자 최대: 카드 글이 그림 옆에서 잘리지 않는지(케틀벨 128pt·바벨 132pt라 웨이트 스택보다 글 칸이 좁다)
9. 보이스오버: 고르는 화면 줄 "웨이트 스택 (기본), 판 번호가 …, 선택됨", 카드는 세 그림 모두 "내 레벨 7, 운동 45번, 다음 레벨까지 운동 4번"
10. 동기화: 한 기기에서 그림을 바꿔도 다른 기기 그림은 그대로

### 리뷰어에게 묻는 것

- ⓘ 케틀벨 문장(결정 4)은 13부터의 모습(크기 그대로, 숫자만)과 조금 어긋난다(리뷰 Nit). 실기기에서 보고 바꿀지 사람이 정한다 — 고칠 곳은 `levelText.ts` `HELP_ART.kettlebell` 한 곳.

### 하지 않은 것 · 남은 위험

- 그림은 실기기에서 보지 않았다 — 케틀벨 빛 반사 호(테두리 한쪽 색 + 회전)와 바닥에 붙어 커지는 변환 순서, 바벨 0.88배 축소(`transform: scale` + 음수 left/top)는 화면으로 확인이 필요하다.
- 시안 PNG의 크기는 px≈pt로 읽었다(설정 카드 폭 기준). 다르면 케틀벨이 카드에서 크거나 작게 보인다.

## #145 시안과 다르게 구현된 곳 맞추기 (오늘·운동 중·완료·분석)

기준: 이슈 #145 본문과 댓글 셋, 지휘자 명세와 그 뒤 결정 세 번(질문 9개 답, 완료 머리줄 사람 결정, 리뷰 Important 처리). 시안 값은 `.drafts/design-research/mock/`의 `mock.html`·`notices.html`·`setcard.html`에서 읽었다(그림에서 잰 값은 없다).
**실기기 빌드·설치·조작은 하지 않았다.**

### 범위 표

| 커밋 | 화면 | 바뀐 파일 |
|---|---|---|
| `f4805aa` | 오늘 + 파란 면 보조 버튼 | `tones.ts`·`tokens.ts`·`Button`·`IconButton`·`Badge`·`Bubble`·`Icon`·`index.tsx`·`WeekDots.tsx`·UI-STANDARD 3.1·4, 테스트 |
| `1c772eb` | 보조 버튼 글자 700, 꺼진 hero 버튼 글자 흰 60% | `tones.ts`·`tokens.ts`·`Button`·UI-STANDARD, 테스트 |
| `9bff757` | 완료 | `FinishReport.tsx`(ShareCard 분리)·`workout.tsx`(머리줄·아래 고정 완료)·`tokens.ts`, 테스트 |
| `f307d81` | 분석 한 주 요약 | `Charts.tsx`·`analysis.tsx`·`StatTile.tsx`·`core/analysis.ts`(날짜 눈금)·`tones.ts`(chosen), 테스트 |
| `e677393` | 오늘 hero 스캔 | `app-scans.test.mjs` |
| `27490f0` | 리뷰 반영: 목표 칩이 숫자를 가리지 않게, 완료 버튼 여백 | `analysisModel.ts`·`Charts.tsx`·`workout.tsx`, 테스트 |
| `1986781` | 리뷰 반영: 한 주 요약 머리 루틴 이름 | `analysisModel.ts`·`analysis.tsx`, 테스트 |

`git diff --stat origin/main..HEAD`(이 기록 커밋 전): 23파일, +538 −178. 운동 중 화면 코드는 바꾸지 않았다. 휴식 막대 ±10초는 `tones.ts` 한 곳을 고쳐서 같이 바뀌었다.

### 고친 항목 (시안 값 → 구현 값)

| 화면 | 요소 | 시안 | 전 | 지금 |
|---|---|---|---|---|
| 공통 | 파란 면 보조 버튼(다른 Day·가볍게 하기·루틴 칩·휴식 ±10초·hero IconButton) | 흰 16%, 테두리 없음, 600 | 흰 6% + 흰 테두리 1.5 | 흰 16%(`onAccentSoft #FFFFFF29`), 테두리 없음, 글자 **700**(3:1 예외 조건, 지휘자 결정 1). 버튼 테두리 경로를 지웠다 |
| 공통 | 꺼진 hero 버튼 | (없음) | 6% 면 + 흰 글자 | 6% 면(`onAccentFaint`) + 흰 60% 글자(`onAccentDim`), 접근성 disabled 그대로(지휘자 결정 2) |
| 오늘 | hero 장식 원 | 180 · 흰 7% · 오른쪽 −30 · 위 −40 | 없음 | 같음(`size.heroDecor`·`heroDecor #FFFFFF12`), 보이스오버·누름에서 빠짐 |
| 오늘 | 루틴 칩 꺾쇠 | `›` | 없음 | `Button chevron`(글자 뒤 chevron.right) |
| 오늘 | "오늘 할 운동" | 15 | footnote 13 굵게 | subhead 15 보통(명세) |
| 오늘 | 말풍선 | 왼쪽 위 4 · 나머지 18 · 마스코트 64 | 네 모서리 22 · 48 | 같음(`radius.bubble`·`bubbleTail`, `size.bubbleMascot`), 안쪽 여백 12/16 |
| 오늘 | 식단 + | 연파랑 원 28 + 파란 + | 44 흰 원 + 검은 + | `IconButton small`: 28 `accent.soft` + `accent.text`, 누름 44(hitSlop 8) — 제목 줄 높이 그대로 |
| 오늘 | 이번 주 불꽃 | 38 / 요일 원 26 | 28 / 17 | 38 / 26(`size.weekFlame`) |
| 오늘 | 기록 링크 | "기록 ›" | "기록" | `Button chevron` |
| 오늘 | "n주 연속" 칩 | 34 · 불꽃 20 · 15 굵게 | 28 · 13 · footnote | `Badge large`(34 · subhead 700 · Flame 20) |
| 오늘 | 백업 작은 카드 아이콘 | 구름 | repeat | `cloud`(SF `cloud`) |
| 오늘 | 회복 타일 부위 그림 | 56 | 40 | 52(PartIcon에 있는 크기, 명세) |
| 오늘 | 근육 회복·오늘 식단 제목 | 15 진한 | footnote 회색 | subhead 굵게 textPrimary |
| 오늘 | 왜 이 운동이에요? | 가운데 회색 + ⓘ | 왼쪽 파란 글자 버튼 | 가운데 Pressable(누름 44) + ⓘ + subhead 회색 |
| 완료 | 화면 숫자 카드 | 흰 카드 + 회색 칸 셋 + 노란 새 기록 칸 | 파란 카드(공유 이미지와 같음) | 흰 카드(`bgCard`): 숫자 44 heavy, 비유·비교 한 줄(문구 DS5), 회색 칸 셋(`bgSurface` 반경 16), 노란 칸(`warning.soft` + 트로피 `warning.text` + "새 기록 n개" + 첫 기록 "외 n개") |
| 완료 | 공유 이미지 | — | 화면 카드와 같음 | 파란 카드 그대로 `ShareCard` 하나. 막 마친 운동은 화면 밖(접근성 숨김)에서 찍고, 기록 탭 '기록 공유' 시트는 그대로 보인다(지휘자 결정 3 A). 날짜 줄·Day 이름·종목별 줄·"이왜들"은 여기에만(결정 4) |
| 완료 | 맨 위 그림 | 원 170 · 불꽃 124 · 배지 52 · 안쪽 주황 빛 | 96 · 48 · 36 | 170 · 124 · 52(테두리 4, 숫자 title1 heavy) · `streakGlow` radial-gradient(RN `backgroundImage`). 먼저 나오는 마스코트는 124로 같은 자리(결정 5) |
| 완료 | 제목 | 27 | 22 | 27(`size.finishTitle`) |
| 완료 | 머리줄 | 가운데 제목 + 오른쪽 닫기 | 제목 + 둥근 뒤로 | 가운데 "운동 완료"만(사람 결정 12/14 — 뒤로·닫기 없음) |
| 완료 | 완료 버튼 | 화면 아래 고정 | 스크롤 끝 | `Screen footer`(SafeAreaView, 위아래 8) 고정, 문구 "완료" 그대로 |
| 분석 | 목표 점선 | 2px dashed | `borderTopWidth` + dashed — iOS에서 안 그려짐 | 조각 48개(6 × 2, 사이 4)를 늘어놓은 `DashedLine`, 색 `borderEmphasized` |
| 분석 | "목표 n번" 칩 | 점선 바로 위, 흰 칩 + 얇은 테두리 | 차트 왼쪽 위 자기 줄 | 점선 위 6(`bgCard` + `border` 1px), 덮는 앞 칸에 숫자가 있으면 그 위로(`goalChipBottom`, 리뷰 반영). 누르면 볼 루틴 고르기(결정 7) |
| 분석 | 볼 루틴 줄 | 없음 | 두 보기 모두 위 | 운동별 보기에만. 한 주 요약은 목표 칩. 보는 기간에 다른 루틴 운동이 있으면 머리 "이번 주 · 루틴 이름"(한 줄 말줄임, 리뷰 반영 지휘자 결정) |
| 분석 | 기간 칩 선택 | 검정 면 흰 글자(다크 흰 면) | primary 파랑 | 새 variant `chosen`(`textPrimary` 면 + `bgCard` 글자) |
| 분석 | 0번 주 | 옅은 파랑 낮은 막대 6 | 회색 줄 4 | `chart.past` 6 |
| 분석 | 날짜 눈금 | 11/9 | 11/09 | `weeklyBars` label 앞 0 없음 |
| 분석 | 두 타일 폭 | 1 : 1.35 | 1 : 1 | `StatTile grow` |
| 분석 | 비유 문장 | 무게 타일 안 | 타일 아래 | `StatTile note` |
| 분석 | 제목 옆 ⓘ | 없음 | 있음 | 뺐다. "들어 올린 무게 ⓘ"(타일 라벨 끝, 누름 44 — 결정 6) |
| 분석 | 부위 칩 점 | 없음 | 있음 | 뺐다(이름 + % 글자) |

### 3:1 예외의 근거 (Apple 대비 기준 확인, 2026-12-14)

Apple HIG Accessibility(`developer.apple.com/design/human-interface-guidelines/accessibility`)의 "Color and effects" 표를 직접 읽었다. Accessibility Inspector가 WCAG AA 값을 쓴다고 적혀 있고, 표는 이렇다.

| 글자 크기 | 굵기 | 최소 대비 |
|---|---|---|
| 17pt 이하 | 모두 | 4.5:1 |
| 18pt | 모두 | 3:1 |
| 모두 | Bold | 3:1 |

그래서 굵은(700) 글자는 크기와 상관없이 3:1이다. 흰 16% 면 위 흰 글자는 3.86이고, 장식 원(흰 7%)과 겹치면 3.48이다(`palette.test` "hero 보조 버튼" ≥ 3). 우리 버튼 글자는 semibold 600이라 hero·휴식 막대 보조 버튼만 700으로 올렸다. UI-STANDARD 3.1 예외 줄에 '700 이상'과 이 표를 적었다. 휴식 막대(어두운 면) 위 16%는 11.19(라이트)·7.91(다크)라 4.5를 넘는다.

### 테스트 ↔ 항목

| 테스트 | 항목 |
|---|---|
| `tones.test` "#145 오늘 시안 값"(4개), "hero 안(onHero) … 16% … 700", "꺼진 버튼 6% + 흰 60%", "outline 변형이 없다 — 어느 면에서도", "chosen" | 버튼 모양, 오늘 크기 값 |
| `palette.test` "hero 보조 버튼 ≥ 3(장식 원과 겹쳐도)", "장식 원 위 hero 글자 ≥ 4.5", "고른 기간 칩 ≥ 4.5", "새 기록 칸 ≥ 4.5" | 대비 |
| `app-scans` "#145 hero", 오늘 DS3 묶음(칩·회복·왜·이번 주·백업 구름), Bubble, IconButton small, StatTile, Badge large | 오늘·부품 |
| `finishReport.test` "#145 완료 화면 화면 카드와 공유 카드"(5개) | 완료 |
| `analysisModel.test` "#145 분석 한 주 요약 시안"(4개), "#145 목표 칩 높이"(4개, 속성 1), "#145 한 주 요약 머리 루틴 이름"(2개) | 분석 |
| `core/analysis.test` "날짜 눈금은 … 앞 0 없이" | 날짜 눈금 |

수정표 밖(명세 변경의 기계적 결과 — 기대 문자열만 바뀜): `app-scans` "Badge의 아이콘은 글자 크기·글자 색…", "IconButton은 44 원…", "Bubble: …", "첫 완료 … 다음 운동은 오늘 탭에 있어요"(완료 버튼이 footer로 옮김), 오늘 DS3 묶음의 "제목 줄"·"회복 타일"·"왜 이 운동이에요"·"이번 주 카드"·"백업 작은 카드", "StatTile: …"; `finishReport.test` "화면 어디를 눌러도…"(완료 버튼 위치), "평범한 날 제목…"(27pt), "맨 위 그림…"(배지·마스코트 자리), "공유 카드 서명 줄…"; `analysisModel.test` "끝낸 세트·들어 올린 무게…", "부위 균형…"(점 없음), "제목은 결론 문장…", "WeekBars: …"(0번 주·칩).

### 결함 복원

| 되살린 결함 | 실패한 테스트 | 원상복구 |
|---|---|---|
| 말풍선 마스코트 48 | tones "#145 오늘 시안 값" | `cmp` 일치 |
| 보조 버튼 면 흰 40%(대비 3 미만) | palette "hero 보조 버튼 ≥ 3" | 〃 |
| hero 보조 글자 700 뺌 | tones "hero 안(onHero)" 외 1 | 〃 |
| 꺼진 hero 글자 흐림 뺌 | tones "꺼진 버튼" 외 1 | 〃 |
| 공유 카드를 화면 안(left 0)에 | finishReport "ShareCard 하나를 두 경로가" | 〃 |
| 완료 머리줄에 뒤로 버튼 되살림 | finishReport "머리줄은 가운데 제목만" | 〃 |
| 목표 점선을 한쪽 테두리 dashed로 | analysisModel "목표 점선은 짧은 선 조각" | 〃 |
| 날짜 눈금 앞 0 | core/analysis "날짜 눈금" | 〃 |
| 0번 주 회색 줄 | analysisModel "WeekBars" | 〃 |
| 루틴 칩 › 뺌 | app-scans "#145 hero" | 〃 |
| 장식 원 접근성 숨김 뺌 | app-scans "#145 hero" | 〃 |
| 목표 칩을 늘 점선 위에(숫자 가림) | analysisModel "#145 목표 칩 높이" 2개 | 〃 |
| 보는 기간 조건 뺌 | analysisModel "머리 루틴 이름" | 〃 |
| 진행 중 운동도 다른 루틴으로 셈 | 〃 | 〃 |

14건 모두 잡혔다. 끝에 `git status`는 깨끗했다.

### 변이 테스트

`npm run mutation`은 제약 1대로 dry-run에서 죽었다(drizzle `.sql` 파싱, `.stryker-tmp`는 지웠다). 그래서 ⓪d처럼 **커밋하지 않은 임시 설정**으로 돌렸다. vitest include는 `core/analysis.test`·`records/analysisModel.test`, mutate는 `src/core/analysis.ts:160-175`(바꾼 `weeklyBars` 줄)로 잡았다. 임시 파일은 지웠다.

| 파일 | 점수 | 남은 변이 |
|---|---|---|
| `src/core/analysis.ts`(160~175줄) | 100%(17/17) | 없음 |

`goalChipBottom`·`coveredColumns`·`otherRoutineInPeriod`(`src/records`)는 `src/core` 밖이라 변이 대상이 아니다. 예시 테스트, 속성 테스트 1개, 결함 복원 3건으로 대신했다.

### 실행 결과

- `npm run check`: 흔적·경계·린트·knip·타입·테스트·번들 모두 통과. 테스트 120파일 / 2225개.
- `/code-review high`: Important 3건, Nit 2건이 나왔다.
  - 목표 칩이 숫자를 가림: 고쳤다(`27490f0`).
  - 한 주 요약에 루틴 범위가 안 보임: 고쳤다(`1986781`, 지휘자 결정).
  - 화면 밖 캡처를 실기기에서 확인하지 않음: 지휘자가 실기기에서 확인한다(결정 3).
  - Nit 완료 버튼 여백: 고쳤다.
  - Nit 0번 주가 작은 값과 비슷해 보임: 명세대로라 그대로 둔다.

### 완료 화면 나가는 길 (사람 결정 확인)

- 저장(`finishSession`)과 Apple 건강 저장은 '마치기'에서 끝나고, 그 뒤 완료 화면이 뜬다(`setFinishedId`). '완료'는 `router.back()`만 하므로 iOS 밀어서 뒤로 가기와 차이가 없다.
- 기록 탭에서 지난 운동을 열면 완료 화면이 아니라 고치기 화면이 열린다. 공유는 '기록 공유' 시트(시트 머리줄 + 닫기)다. 그래서 완료 화면 머리줄은 막 마친 운동 하나뿐이다.

### 시안과 다른 곳 (그대로 둔 것과 이유)

| 화면 | 요소 | 시안 | 지금 | 이유 |
|---|---|---|---|---|
| 오늘 | hero 다른 Day·가볍게 하기 | 44 · 15pt | medium 48 · 17pt | UI-STANDARD 4 크기 고정표(결정 8, 사람에게 그림으로 보임) |
| 오늘 | 루틴 칩 | 28 · 13pt | small 36 · 15pt | 같음 |
| 분석 | 목표 점선 색 | `#E3E6ED`(카드 위 1.2:1) | `borderEmphasized`(3:1) | 대비 — 그래픽 3 |
| 분석 | 운동별 추이 선 날짜 | (시안 없음) | 12/07 | 시안이 한 주 막대뿐 |
| 분석 | 무게 타일 변화 칩 | 없음(비유만) | 변화 칩 + 비유 | 칩은 데이터라 남김(목록에 없음) |
| 분석 | 고르지 않은 기간 칩 | 회색 면 + 회색 글자 | `fillNeutral` + `textPrimary` | 보조 버튼 공통 모양(목록에 없음) |
| 분석 | 머리 "이번 주" | "이번 주" | 다른 루틴 운동이 있으면 "이번 주 · 루틴 이름" | 숫자 범위(REVIEW 1.3, 지휘자 결정) |
| 분석 | 목표 칩 자리 | 점선 위 고정 | 덮는 칸에 숫자가 있으면 그 위로 | 숫자를 가리지 않게(리뷰) |
| 완료 | 부제 | 15pt | footnote 13 | 목록에 없음 — 사람 확인 거리 |
| 완료 | 숫자 이름 | "오늘 들어 올린 무게" | "이 운동에서 들어 올린 무게" | DS5 문구 그대로 |
| 완료 | 마지막 버튼 | "확인" | "완료" | 명세(문구 그대로) |
| 완료 | 머리줄 | 오른쪽 "닫기" | 가운데 제목만 | 사람 결정 12/14 |
| 완료 | 새 기록 칸 그림 | 메달 그림 | 트로피 기호(`warning.text`) | 새 기록 기호가 트로피 하나(운동 중·공유 카드와 같게) |
| 오늘 | 말풍선 안쪽 여백 | 11/14 | 12/16 | 4pt 눈금 |
| 운동 중 | 끝낸 세트 숫자 | 20 | title3 19 | 글자 위계 토큰 |
| 공통 | 의도적 변경 | — | 그대로 | 명세 '하지 않는 것': hero 부위 칩 파란 글자, hero 작은 글 흰 100%, 탄단지 막대 하나, 회복 % 없음, 시스템 불꽃, 배지 숫자색, "누적 n번째" 칩, 완료 아래 묶음 |

### 실기기 확인 목록 (라이트·다크 모두, 지휘자)

1. 오늘 hero
   - 장식 원이 오른쪽 위에서 잘려 보이는지.
   - 루틴 칩 › 와 흰 16% 면.
   - 다른 Day·가볍게 하기 글자가 굵은지(700).
   - 운동 이어 하기 중 '가볍게 하기'가 흐린 글자로 꺼져 보이는지.
   - 보이스오버가 장식 원을 읽지 않는지.
2. 말풍선: 왼쪽 위 꼬리, 마스코트 64, 둘째 말풍선과 "다른 알림 n개"가 마스코트 폭에 맞게 들여 써지는지.
3. 제목 옆 "n주 연속" 칩 34(좁은 폭에서는 "n주").
4. 이번 주 카드 불꽃 38·26, "기록 ›".
5. 식단 +
   - 28 연파랑 원이 제목 줄을 밀지 않는지.
   - 원 바깥(44 안)을 눌러도 열리는지.
6. 근육 회복 52, 타일 제목, 백업 구름 아이콘, 가운데 "왜 이 운동이에요? ⓘ".
7. 휴식 막대 ±10초: 흰 16% 면과 굵은 글자. 다크에서 막대 면 `#2E3039`.
8. 완료 화면(불꽃 날·평범한 날·새 기록 날)
   - 마스코트 124 → 불꽃 원 170 전환.
   - 안쪽 주황 빛이 그려지는지(RN `backgroundImage` radial-gradient).
   - 배지 52.
   - 흰 카드 회색 칸 셋, 노란 새 기록 칸.
   - 아래 고정 '완료'. 홈 버튼 기기에서는 아래 여백.
   - 머리줄에 뒤로 버튼이 없는지. 밀어서 뒤로 가기는 되는지.
9. **완료 화면 '이미지로 공유'가 파란 카드를 찍는지**(화면 밖 캡처). 안 찍히면 '기록 공유' 시트로 바꾼다 — `ShareCard`를 그대로 쓰면 된다.
10. 기록 탭 › 지난 운동 › 공유: 파란 카드가 전과 같은지.
11. 분석 한 주 요약
    - **목표 점선이 보이는지**.
    - 칩이 점선 바로 위에 있는지. 첫 주 횟수 = 목표일 때 칩이 숫자 위로 올라가는지.
    - 칩을 누르면 루틴 시트가 열리는지.
    - 0번 주 막대, "11/9" 눈금.
    - 고른 기간 칩(라이트 검정, 다크 흰색).
    - 타일 1:1.35, "들어 올린 무게 ⓘ"(누름 44).
    - 부위 칩 점 없음.
    - 다른 루틴 운동이 있을 때 머리 "이번 주 · 루틴 이름" 말줄임.

### 규칙 정비자에게 넘길 문장 (내가 고치지 않은 파일)

- `docs/RELIABILITY.md` 새 방아쇠 후보: "`borderStyle: 'dashed'`·`'dotted'`를 한 변 테두리(`borderTopWidth` 등)와 함께 쓰면 iOS가 점선을 그리지 않는다 → 점선은 조각을 늘어놓는다(#145 분석 목표 점선)". 방아쇠: diff에 `borderStyle: 'dashed'`.
- `docs/RELIABILITY.md` 새 방아쇠 후보: "`captureRef`로 화면에 보이지 않는 뷰(화면 밖·투명)를 찍으면 iOS에서 빈 그림이 될 수 있다 → 실기기에서 공유 이미지를 확인한다". 방아쇠: diff에 `captureRef` 또는 화면 밖 `left: -`.
- `REVIEW.md` 대비 줄(있다면): "파란 면 위 굵은(700 이상) 버튼 글자는 3:1 — UI-STANDARD 3.1 예외. 600 글자에는 적용하지 않는다."

## #141 근육 지도 하나로 + 근육 그림 B + 빨강 + 부위 색 정리 (PLAN v2.9 22절 MM1~MM4)

기준: PLAN v2.9 22절(22.5 사람 결정, 22.7 MM4), 시안 `compare-musclemap-141.png`의 'B + 빨강' 칸과 `compare-musclemap-141-card.png`, 지휘자 답 두 번(2026-12-15).
**실기기 빌드·설치·조작은 하지 않았다.** 확인 목록만 아래에 있다.

### 범위 표

| 커밋 | 작업 | 바뀐 파일 |
|---|---|---|
| `2107f5d` | MM1 지도 하나로 · '(추정)' 빼기 · 분석 V1 목록 · 빈 주 카드 | `MuscleMap.tsx`·`index.tsx`·`analysis.tsx`·`homeModel.ts`·`analysisModel.ts`(`setCountText` 옮김)·`tokens.ts`(`heat` 삭제)·README·UI-STANDARD, 테스트 |
| `04233b0` | MM2 평면 + 번짐 층 굽기 | `scripts/blender/muscle_map.py`(평면 굽기), 시안 스크립트 둘 삭제, `assets/muscle-map/*`(48장), `muscleMapAssets.ts`·`MuscleMap.tsx`·`PartIcon.tsx`·`medal.py`(주석), 테스트 |
| `63cd603` | MM3 빨강 + 칩 단계 색 | `tokens.ts`(`recovery`·`recoveryTone`)·`MuscleMap.tsx`·UI-STANDARD, `palette.test`·`app-scans` |
| `ac5bfa4` | MM4 부위 색 줄이기 · `part` → `chartPart` | `tokens.ts`·`tones.ts`·`Badge.tsx`·`PartIcon.tsx`·`ProgressBar.tsx`(주석)·`Confetti.tsx`·`Medal.tsx`·`bodyRegions.ts`·`workout.tsx`·`index.tsx`·`history.tsx`·`analysis.tsx`·UI-STANDARD, 테스트 |
| `16772cc` | 결함 복원에서 찾은 구멍(제외 목록 잠금) | `palette.test.ts` |
| `f27b2a8` | 리뷰 반영: 빈 주 판정 · 하위 번짐 층 순서 | `analysis.tsx`·`bodyRegions.ts`(`drawOrder`)·`MuscleMap.tsx`, 테스트 |

`git diff --stat origin/main..HEAD`(이 기록 커밋 전, 설계 커밋 3개 포함): 코드·문서 31파일 +638 −373, 층 PNG 52파일. `src/core`·골든 파일은 바뀌지 않았다.

### 층 (MM2)

| | 전(B1 입체) | 후(B 평면 + 번짐) |
|---|---|---|
| 층 | body 2 · shade 2 · light 2 · 부위 23 = 29장 | body 2 · 부위 23 · 번짐(glow) 23 = 48장 |
| 크기(git 바이트) | 467,037 B | 513,960 B (+46,923 B, +10%) |
| 크기(`du`, 디스크 블록) | 528 KB | 616 KB |
| 굽기 시간 | — | 17.6초(`Blender -b --factory-startup --python scripts/blender/muscle_map.py -- assets/muscle-map`) |

- 번짐 식: `glow = max(mask, clip(blur(mask, 16) × 1.7, 0, 1)) × body`. 굽기가 부위마다 부위 안(`mask > 0.9`) 번짐 평균을 재고 0.95 아래면 멈춘다(assert).
- 잰 부위 안 평균(모두 1에 가깝다 — 22.6의 시안 값 삼두 44%·등 상부 30%·옆 어깨 54~63%·이두 66%와 비교): 앞 adductors 0.993 · biceps 0.997 · calves 0.994 · chest 0.999 · core 0.997 · forearms 0.993 · frontShoulders 0.997 · quads 0.997 · triceps 0.995 · upperBack 0.993 · upperChest 0.998 · shoulders 0.997 / 뒤 adductors 0.993 · calves 0.996 · forearms 0.990 · hamstrings 0.994 · hips 0.998 · lats 0.998 · lowerBack 0.997 · rearShoulders 0.995 · triceps 0.995 · upperBack 0.998 · shoulders 0.995.
- **번짐이 몸 밖으로 나가는가(지휘자 조건 2):** 나가지 않는다. 번짐 층은 굽을 때 몸 층 알파를 곱해 자른다. 확인 방법: 구운 번짐 층 23장과 몸 층을 Blender 파이썬으로 읽어 몸 알파가 0인 픽셀과 몸 알파를 넘는 픽셀의 번짐 알파 최댓값을 쟀더니 23장 모두 **0**이었다. 몸 안의 근육 틈(몸 알파 0)에도 번짐이 칠해지지 않아 근육 선이 남는다. 진한 부분(부위 안)은 몸 안에만 있다.
- `PartIcon` `CROP.center`를 새 단단한 층에서 다시 쟀다(알파 범위 가운데): 가슴 0.232 · 등 0.303 · 어깨 0.212 · 팔 0.356 · 코어 0.381 · 하체 0.672. 지금 값(0.23·0.3·0.21·0.36·0.38·0.67)과 0.004 안이라 그대로 둔다.

### 테스트 ↔ PLAN 검증 항목

| PLAN 항목 | 테스트 |
|---|---|
| MM1 지도에 Segmented 없음, bars 안 받음 | `app-scans` "#141 MM1: 근육 지도에 Segmented가 없고 MuscleMap이 bars를 받지 않는다" |
| MM1 문구 원문 · `MuscleMap.tsx`에 "(추정)" 없음 | `app-scans` "문구가 10.1 확정 원문 그대로다 — 회복 단계에 "(추정)"을 붙이지 않는다", "보이스오버: …"(범례·칩 라벨) |
| MM1 회복 타일 "(추정)" 줄 없음 | `app-scans` "회복 타일: … "(추정)" 줄이 없다(#141)" |
| MM1 빈 주 카드 · 목록 `Collapsible`·`muscleBars(sessions, routine, today)`·`setCountText` | `analysisModel.test` "#141 MM1 분석 — …" 세 개, "부위 균형은 이번 주 끝낸 세트(weeklyVolume(...).sets)에서" |
| MM1 `setCountText` 예시·속성·5.5 | `analysisModel.test` "분석 "부위별 세트와 목표" 세트 수 — …"(homeModel.test에서 옮김, 5.5는 `muscleBars`로 직접) |
| MM1 골든 `v26` 등 안 고치고 통과 | `src/core` 78파일 1367개 통과, 골든 파일 diff 없음 |
| MM2 층 파일 맞물림 | `bodyRegions.test` "assets/muscle-map의 PNG를 빠짐없이", "윗가슴·어깨 층은 … 뒤에"(glow 키 순서 더함) |
| MM2 shade·light 안 씀, 지도 glow · 미니 그림 regions | `app-scans` "#141 MM2: …" |
| MM2 그리는 순서(리뷰 반영) | `bodyRegions.test` "drawOrder — …" 네 개(가슴 방금 + 상부가슴 회복 중, 어깨, 단계 순, 속성) |
| MM3 칩 대비 ①② · fill 같음 ③ | `palette.test` "지도 아래 칩: …"(라이트·다크) |
| MM3 지도 대비를 그려지는 순서로 | `palette.test` "그리는 두 단계 … 몸 색과 구분된다", "그려지는 순서의 이웃끼리 구분된다(≥ 1.5)" |
| MM3 Chip이 강조 파랑 대신 recoveryTone | `app-scans` "#141 MM3: Chip이 …" |
| MM4 검사 ①②③④ | `palette.test` "palette: %s 목표 근육 빨강·달력 점 (#141 MM4)", "④ PartIcon 칸이 bgSurface인 근거 … (깨지면 설계자에게 — PLAN v2.9 22.7 바탕 규칙)" |
| MM4 app-scans 바꾸는 줄 | hero 칩, `PartIcon`, 진행 막대·고리, 목록 시트 칩, 유산소 칩, 달력 점, 고른 날 칩, 카드 머리 칩 순서 |
| MM4 더하는 줄 | `app-scans` "부위 색 자리 (#141 MM4)"(chartPart 파일 목록, Badge에 dot 없음), "기록 달력: … 운동한 날 채운 점 하나" |
| 지휘자 조건 1(이름으로 뺀 목록) | `palette.test` "fill 검사에서 빠지는 역할은 이름으로 적은 둘(recoveryTone.*)뿐이다" |

### 결함 복원

백업(`cp`) → 결함 → 해당 테스트 파일만 → 백업에서 되돌림 → `cmp` 같음. 15건 모두 빨강, 모두 원상복구.

| # | 되살린 결함 | 실패한 테스트 |
|---|---|---|
| 1 | `MuscleMap.tsx`에 `Segmented` 되살림 | app-scans "#141 MM1: 근육 지도에 Segmented가 없고 …" |
| 2 | 범례 제목 "회복(추정)" | app-scans "문구가 10.1 확정 원문 그대로다 …" |
| 3 | 분석 접기 제목 "부위별 세트" | analysisModel "목록은 볼 루틴의 sessions로 …" |
| 4 | 빈 주 카드 조건을 `false`로 | analysisModel "끝낸 세트가 0인 주엔 카드를 남긴다 …" |
| 5 | `setCountText` 반올림(`toFixed(0)`) | analysisModel "정수면 정수, 아니면 소수 한 자리", "0.5 단위 값은 …" |
| 6 | 지도가 단단한 층(regions)을 씀 | app-scans "#141 MM2: …" |
| 7 | 지도 그리는 순서 정렬을 뺌 | app-scans "#141 MM2: …" |
| 8 | 칩 `just.fill`을 지도 색과 다른 값 | palette "지도 아래 칩: … fill은 지도 색과 같은 상수" |
| 9 | 칩을 강조 파랑으로 | app-scans "#141 MM3: Chip이 …" |
| 10 | `PartIcon`에 `chartPart` 되살림 | app-scans "PartIcon: …", "src/app에서 chartPart가 나오는 파일은 …" |
| 11 | 달력 부위 점(`parts.map(… <Dot`) 되살림 | app-scans "기록 달력: …", "chartPart가 나오는 파일은 …" |
| 12 | fill 검사 제외를 접두사로 넓힘 | **처음엔 통과(구멍)** → "fill 검사에서 빠지는 역할은 이름으로 적은 둘뿐이다"를 더해 빨강(`16772cc`) |
| 13 | 방금 빨강을 밝은 주황 `#F29A3A`로 | palette "그려지는 순서의 이웃끼리 구분된다" |
| 14 | 진행 막대에 부위 색 되살림 | app-scans "진행 막대·헤더 숫자·목록 시트가 …", "chartPart가 나오는 파일은 …" |
| 15 | `drawOrder`에서 부모 단계 물려받기를 끔 | bodyRegions "가슴 방금 + 상부가슴 회복 중: …", "전면·후면 어깨 …", "속성: …" |

### 변이 테스트

대상 없음 — `src/core`를 바꾸지 않았다(`git diff --stat origin/main..HEAD -- src/core` 비어 있음). 새 판정 함수 `drawOrder`는 `src/home`(화면 그리는 순서)이라 속성 테스트로 잠갔다.

### 과거 판정 불변

`muscleRecovery`·`recoveryLevel`·`regionLevels`·`muscleBars`·`weeklyVolume`을 고치지 않았다. 골든(`v26`·`v27`·`v29c`·`v29c-v26`·`v29d-v26`)은 골든 파일을 고치지 않고 통과한다. 저장 구조·백업 형식은 그대로다.

### 보이는 범위가 바뀌는 곳 (판정은 그대로)

옛 오늘 탭 볼륨 보기는 이번 주 **모든 루틴**의 세션을 셌다. 분석 "부위별 세트와 목표"는 바로 위 부위 균형처럼 **볼 루틴의 세션만** 센다(`analysis.tsx` `sessions`). 이번 주에 다른 루틴으로도 운동했으면 목록 숫자가 옛 오늘 탭보다 작다. #145 머리 "이번 주 · 루틴 이름"이 범위를 밝힌다. 목록은 이미 읽은 `sessions`에서 계산하고 새 전체 조회는 없다(R17).

### 설계·시안과 다른 곳 (지휘자에게 물어 정한 것만)

| 자리 | PLAN·시안 | 구현 | 이유 · 근거 |
|---|---|---|---|
| 지도 번짐 층 그리는 순서 | PLAN 22.3 MM2 "단계가 낮은 것부터(같은 단계는 지금 순서)" | 단계 순, 단 하위 층(윗가슴·옆 어깨)은 늘 부모 층(가슴·전면/후면 어깨) 뒤(`drawOrder`) | 가슴 방금 + 상부가슴 회복 중이면 가슴 번짐이 상부가슴을 덮어 칩("상부가슴 회복 중")과 지도가 다른 말을 했다(/code-review Important). 지휘자 결정 2026-12-15 (b) |
| 분석 빈 주 카드 조건 | PLAN MM1 "이번 주 `weeklyVolume(...).sets`의 합이 0" | `now.sets === 0`("끝낸 세트" 타일과 같은 값) | 루틴 밖 추가 종목만 한 주는 부위 세트 합이 0이라 타일 "n세트" 바로 아래에 "근력 운동이 없어요"가 떴다(/code-review Important). 세트는 있는데 부위가 비는 주는 PLAN의 "전신" 규칙처럼 카드를 숨긴다. 지휘자 승인 2026-12-15 |
| `palette.test` 일반 fill 검사 둘 | (PLAN에 없음) | `recoveryTone.recovering`·`just`만 이름으로 뺀다 | 사람이 정한 값이 카드 위 그래픽 3에 못 미친다(회복 중/라이트 bgCard 2.80, 방금/다크 bgCard 2.91). 이 fill은 몸 색 위에만 그리고 대비는 회복 지도 검사가 잰다. 지휘자 답 2026-12-15 |
| 부위 안 칠하기 | 시안 B: 부위 안도 흐림(가는 부위가 옅다) | 부위 안은 꽉, 바깥으로만 번짐 | PLAN 22.6 그대로(구현이 따르는 것은 PLAN) |
| 카드 시안 | C + 빨강, 칩 강조 파랑, "회복(추정)" | B + 빨강, 칩 단계 색, "(추정)" 없음, 빈 주 카드 | PLAN 22.6 그대로(사람 결정 2026-12-14) |

### 실행 결과

- `npm run check`(리뷰 반영 뒤, 이 기록 커밋 전): 흔적·경계·린트·knip·타입·테스트·번들 모두 통과. `Test Files 120 passed (120)` · `Tests 2244 passed (2244)`. `npm run typecheck` 통과. `git rev-list --count origin/main..HEAD` = 9(설계 3 + 구현 6, 이 기록 커밋 전).
- `/code-review high`: Important 2건, Nit 1건.
  - 빈 주 카드가 추가 종목만 한 주에 뜸: 고쳤다(`f27b2a8`).
  - 하위 부위 색이 부모 번짐에 덮임: 지휘자 결정 (b)로 고쳤다(`f27b2a8`).
  - Nit 운동 부위 그림 빨강이 '방금'으로 읽힐 수 있음: PLAN 22.7 사람 결정(P1)이라 그대로 둔다.

### 다크 몸 색 한 단계 어둡게 (사람 결정 2026-12-15, 실기기 다크에서 몸이 카드 안 밝은 덩어리로 튐)

다크 `muscleBase` `#D3D4DA` → **`#C4C8D1`**(라이트 `muscleBase`와 같은 값). 라이트는 그대로다.

- 고른 방법: 앱 다크 회색 단계(밝은 순 `#F4F5F8` textPrimary · `#D3D4DA` · `#C4C8D1` 라이트 근육 몸 · `#A3A7B3` textSecondary · `#979BA8` textDisabled …)에서 한 칸 아래인 `#C4C8D1`을 골랐다. 그다음 칸 `#A3A7B3`은 방금↔몸 2.46으로 그래픽 3:1을 못 넘는다. 그래서 회복 지도 검사를 다 통과하는 단계 값 가운데 가장 어두운 것은 `#C4C8D1`이다. 단계 밖의 값으로는 회복 중↔몸 1.5가 걸리는 `#BDC0C8`(1.54) 언저리가 바닥이다. 새 회색을 들이지 않으려고 이 값은 쓰지 않았다.
- 대비(WCAG, 다크):

| | 회복 중↔몸 (≥ 1.5) | 방금↔몸 (≥ 3, MM4 ①) | 방금↔회복 중 (≥ 1.5) | 몸↔bgSurface (≥ 1.4, 지도 바탕·PartIcon 칸) | 몸↔bgCard |
|---|---|---|---|---|---|
| 전 `#D3D4DA` | 1.90 | 3.99 | 2.11 | 9.95 | 11.61 |
| **후 `#C4C8D1`** | **1.67** | **3.52** | 2.11 | **8.78** | 10.25 |

- 같은 토큰을 쓰는 곳: 지도(`MuscleMap`), 범례의 '회복됨' 칸, 부위 미니 그림(`PartIcon` — 운동 카드 머리 52·'다음 운동' 40·오늘 회복 타일 52). `PartIcon` 칸은 `bgSurface`라 몸↔칸 8.78, 빨강 부위↔몸 3.52다. 바탕 규칙 ④(두 테마 중 하나라도 몸↔bgCard < 3)는 라이트 1.68이 그대로 지킨다.
- 이제 두 테마의 몸 색과 회복 대비 숫자가 같다(PLAN 22.2 표의 라이트 값 1.67 · 3.52).

### 실기기 확인 목록 (라이트·다크 모두, 지휘자)

오늘 › 근육 지도
- [ ] 다크: 몸이 카드 안에서 튀지 않고, 주황 부위가 몸과 구분된다(1.67)
- [ ] 방금·회복 중·회복됨이 섞인 상태: 빨강·주황·회색이 보이고, 번짐 가장자리에 띠(64단계 알파)가 없다(다크에서 특히)
- [ ] 번짐이 옆 근육으로 번진 곳이 다른 단계처럼 읽히지 않는다
- [ ] 가는 부위(전완·삼두·등 상부·옆 어깨)가 방금일 때 굵은 부위만큼 진하다
- [ ] 가슴 방금 + 상부가슴 회복 중: 윗가슴이 주황, 칩 "상부가슴 회복 중"과 같다(어깨도 같은 방식)
- [ ] 모든 부위 회복 "모든 부위가 회복됐어요.", 첫 사용 "운동을 마치면 부위별 회복이 여기에 보여요."
- [ ] 칩: 안 고른 칩 = 옅은 주황·빨강 면 + 진한 글자, 고른 칩 = 진한 면 + 카드색 글자(다크에서 읽히는가)
- [ ] 글자 최대에서 칩 줄바꿈, 375pt 폭에서 그림 최소 80
- [ ] 화면 어디에도 회복 "(추정)"이 없다(각주 한 줄만 "추정")
- [ ] 보이스오버: 지도 "광배 방금, 이두 방금, 가슴 회복 중", 칩 "광배 방금, 설명 보기", 범례 "회복 범례: 회복됨, 회복 중, 방금"

오늘 › 근육 회복 타일
- [ ] 가슴·등·어깨·팔·하체·코어 그림이 52 칸 가운데, 단계 색(주황·빨강), "(추정)" 줄 없음

운동 중
- [ ] 카드 머리 52·'다음 운동' 40 부위 그림이 칸 가운데, 부위 빨강 한 색, 칸 회색(`bgSurface`)
- [ ] 유산소 기호가 빨강(다크에서 회색 칸 위에서 읽히는가)
- [ ] 라이트에서 부위 빨강이 몸 위에서 또렷하다
- [ ] 카드 머리·유산소 칩·종목 목록 시트 칩에 점·부위 색이 없다(회색 칩 글자만)
- [ ] 진행 막대 한 색(강조), 목록 시트 고리 강조 한 색

오늘 hero
- [ ] 부위 칩에 점이 없다(흰 면 + 파란 글자)

기록
- [ ] 달력: 근력만·유산소만·둘 다 → 채운 점 하나(파랑), 식단만 → 빈 점 하나, 운동 + 식단 → 채운 점 + 빈 점, 고른 날은 흰 점, 오늘 테두리 칸
- [ ] 고른 날 카드 부위 칩에 점이 없다

분석 › 한 주 요약
- [ ] 세트 있는 주: 부위 균형 카드가 #145 모양 그대로(부위 색 막대·칩)
- [ ] 근력 세트 0인 주: "이번 주엔 근력 운동이 없어요" + 회색 막대, 칩 없음, 보이스오버는 제목 한 번
- [ ] "전신"만 한 주, 루틴 밖 추가 종목만 한 주: 카드 없음
- [ ] "부위별 세트와 목표": 접혀 시작, 펼치면 "4.5/6세트" 같은 소수 줄, 0세트 주의 "0/10세트 · 이번 주 0회", 목표 부위가 많은 루틴 끝까지, 목표 칩으로 볼 루틴을 바꾼 뒤 값, 동작 줄이기에서 바로 열림
- [ ] 보이스오버 목록 줄 "가슴, 이번 주 2회, 9/10세트"

메달·완료
- [ ] 메달 리본·완료 꽃가루 색은 그대로

앱 크기
- [ ] `assets/muscle-map` 합 약 514KB(전 467KB)

### 규칙 정비자에게 넘길 문장 (내가 고치지 않은 파일)

- `docs/RELIABILITY.md` R12(토큰) 방아쇠에 `recoveryTone`·`chartPart`를 더한다: "`recovery`·`recoveryTone`을 바꾸면 회복 지도 대비 검사(그려지는 순서 몸 ↔ 회복 중 ↔ 방금)와 칩 4.5를 본다. 일반 fill 검사에서 빠지는 역할은 `palette.test`의 이름 목록 하나뿐이다."
- `REVIEW.md`에 한 줄: "부위 색(`chartPart`)은 분석 › 부위 균형·메달 리본·완료 꽃가루에만 쓴다. 운동 그림·칩·달력·진행 막대에 다시 넣는 변경은 Important(PLAN v2.9 22.7)."

### 하지 않은 것 · 남은 위험

- 실기기 빌드·설치·조작, push·PR은 하지 않았다(지휘자).
- 리뷰 반영 커밋(`f27b2a8`) 뒤 `/code-review`를 다시 돌리지 않았다.
- 빨강이 경고처럼 읽힐 수 있다(PLAN 22.4). 운동 부위 그림 빨강은 Nit로 나왔고 사람 결정(P1)이라 그대로다.
- 번짐 가장자리 띠(64단계 알파)와 다크 번짐은 실기기에서만 볼 수 있다.

## #149 가볍게 하는 날 시트 (PLAN v2.9 23.1 LS1)

기준: PLAN v2.9 23.1·23.4·23.6·23.7, 시안 `compare-149-sheet.png` A 칸(사람 결정 2026-12-15: A, 시트에서 Day를 고르지 않는다).
**실기기 빌드·설치·조작, push·PR은 하지 않았다.** 확인 목록만 아래에 있다.

### 범위 표

| 커밋 | 작업 | 바뀐 파일 |
|---|---|---|
| `196e6d1` | LS1 `PageSheet compact` + 숫자 한 줄(`n세트 · 약 m분` · `평소 N세트`) | `src/app/(tabs)/index.tsx`, `scripts/app-scans.test.mjs` |
| `81fca45` | 리뷰 반영(Important): compact 본문을 최대 높이(화면 60%) `ScrollView`로 — 23.6 대응 | `src/ui/PageSheet.tsx`, `scripts/app-scans.test.mjs` |

`src/core`·골든 파일은 바뀌지 않았다(변이 테스트 대상 없음). `adjustedSetCount`·`DELOAD_SET_PCT`·`buildSession`·`startWorkout`·`homeModel`은 그대로다.
숫자는 화면에서 `dayPlanSummary(heroDay, DELOAD_SET_PCT)`·`dayPlanSummary(heroDay, 0)`으로 낸다(`heroDay` = `findDay(routine, card.dayId)` — `begin(true)`가 시작하는 Day와 같다, R9). 유산소만 있는 Day는 `sets === 0`이라 숫자 줄을 숨긴다.
저장하는 것은 없다 — "분"은 화면 어림이다(R18).

### 테스트 ↔ PLAN 검증 항목

| PLAN 항목 | 테스트(`scripts/app-scans.test.mjs` "app-scans: 가볍게 시트 (#149 LS1)") |
|---|---|
| 시트는 `PageSheet compact` | "가볍게 시트는 PageSheet compact다" |
| 숫자는 `dayPlanSummary(…, DELOAD_SET_PCT)`에서 | "숫자는 dayPlanSummary(카드 Day, DELOAD_SET_PCT)에서 온다 …" |
| 시트에서 Day를 고르지 않는다 | "시트에서 Day를 고르지 않는다 — Section·Panel·WorkoutDayPicker 없이 …" |
| 글자 최대에서 버튼이 밀리지 않는다(23.6) | "compact 시트 본문은 최대 높이 안의 ScrollView라 …" |
| `title={MODE_SCREEN_NAME.deload}` 줄 | 기존 "5절 표의 새 말이 있다" 그대로 통과 |

### 결함 복원

| 되살린 결함 | 실패한 테스트 | 원상복구 |
|---|---|---|
| `compact` 지움 | "가볍게 시트는 PageSheet compact다" | `cmp` 같음 |
| 숫자 `DELOAD_SET_PCT` → `0` | "숫자는 dayPlanSummary(…)에서 온다 …" | `cmp` 같음 |
| `maxHeight` 지움 | "compact 시트 본문은 최대 높이 안의 ScrollView …" | `cp` 백업으로 같음 |

### 시안과 다른 곳

| 곳 | 시안 | 구현 | 근거 |
|---|---|---|---|
| "오늘" 파랑 배지 | 있음 | 뺐다 | PLAN 23.1·23.7(원칙 3) |
| 설명 문장 | "평소 무게로 세트를 절반만 해요." | 지금 문장 그대로("평소 중량으로 세트 수를 절반 정도로 줄여요.") | PLAN 23.1 — 홀수면 반올림이라 "절반만"이 틀린다 |
| 본문 높이 | 내용 높이 | 내용 높이, 단 화면 60% 넘으면 본문만 스크롤 | PLAN 23.6 대응(글자 최대) |

시안에 짧은 운동일·유산소만 있는 Day는 없다 — 23.1 표를 따랐다. 구현자가 따로 정한 차이는 없다.

### 실행 결과

`npm run check` 통과(흔적·경계·린트·knip·타입·테스트·번들). `npm test` Test Files 120 passed, Tests 2247 passed(리뷰 반영 전 기준; 이후 +1 테스트). `git rev-list --count main..HEAD` = 3(이 기록 커밋 포함).
`/code-review high`: Important 1(compact 스크롤 — 고침), Nit 3(아래).

### 실기기 확인 목록 (PF4 머지 뒤 숫자가 바뀌므로 한 번 더 본다 — 23.4)

- [ ] 라이트·다크 각각: Day 1개 루틴·Day 3개 루틴에서 "가볍게 하기" → 시트가 내용 높이로 아래에서 올라오고 위는 어두운 막이다
- [ ] 시트 본문: Day 이름 → `n세트 · 약 m분` + 작은 "평소 N세트" → 설명 + ⓘ. 파랑 "오늘" 배지 없음, 시트 안에 Day 고르기 없음
- [ ] "다른 Day"로 짧은 운동일을 고른 뒤 "가볍게 하기" → 그 Day 이름·숫자
- [ ] 유산소만 있는 Day → 숫자 줄이 없다
- [ ] ⓘ → 도움말 시트 → 닫기 → 가볍게 시트가 남아 있다(투명 `Modal` 위 `Modal`)
- [ ] 글자 최대(큰 글자 접근성): 시트가 화면 안, "가벼운 운동 시작" 큰 버튼이 보이고 눌린다. 본문이 길면 본문만 스크롤된다
- [ ] 바깥 누르기·× 로 닫기, 동작 줄이기에서 페이드 없음
- [ ] "가벼운 운동 시작" 뒤 운동 화면의 Day·세트 수가 시트와 같다(R7·R9)
- [ ] ⓘ 시트·휴식 시간 시트도 compact라 같은 ScrollView를 지난다 — 짧을 때 모양이 그대로인가

### 규칙 정비자에게 넘길 문장 (내가 고치지 않은 파일)

- `docs/RELIABILITY.md` R9 방아쇠 줄에 가볍게 시트(`index.tsx`의 `lighter`·`usual`)를 더한다: "가볍게 시트 숫자는 `heroDay`(= 카드 Day = `begin(true)`가 시작하는 Day)에서 `dayPlanSummary(…, DELOAD_SET_PCT)`로만 낸다. `startWorkout`이 세트를 줄이는 방식을 바꾸면 이 숫자도 같이 본다."
- `docs/UI-STANDARD.md`(규칙 정비자 영역이면): "짧은 시트는 `PageSheet compact`이고 본문은 화면 60%에서 스크롤한다."

### 하지 않은 것 · 남은 위험

- 실기기 확인·push·PR은 하지 않았다. 글자 최대에서 실제로 맞는지는 실기기에서만 안다.
- `/code-review high` Nit 3건은 고치지 않았다: ① 1세트짜리 Day만 있으면 "평소 N세트"와 같은 숫자인데 문장은 "절반 정도"라고 한다. ② 유산소만 있는 Day에서 숫자 줄은 숨지만 "절반 정도" 설명과 시작 버튼은 남는다(PLAN 23.1이 숫자 줄만 숨기라고 했다). ③ 스캔 테스트가 소스 글자를 본다 — "시트 숫자 = `buildSession` deload 세트 수"를 core에서 직접 잠그는 테스트는 DS3 때 있는지 확인하지 못했다. 사람이 원하면 다음 작업으로.
- PLAN 23.4: PF4가 들어오면 시트의 "분"이 바뀐다. 그때 화면 검증을 한 번 더 한다.

## #150 플랜 찾기 (PLAN v2.9 23.2 PF1~PF4)

기준: PLAN v2.9 23.2·23.4~23.7, 시안 `compare-150-plans.png`(목록 **B**, 질문 **A**, 줄인 말 표)·`compare-150-result.png`(결과 **A**, 시간 어림 표). 순서 PF4 → PF3 → PF1·PF2.
**실기기 빌드·설치·조작, push·PR은 하지 않았다.** 확인 목록만 아래에 있다.

### 범위 표

| 커밋 | 작업 | 바뀐 파일 |
|---|---|---|
| `463f743` | PF4 `warmupSets`·`estimateDayMinutes` 워밍업, 5×5 (나) 세트 안 깎기, `browseAnswers`(칩 = 결과) | `src/core/plans.ts`, `src/app/plans.tsx`, 테스트 `plans`·`properties`·`homeModel`·`v29dKinesiology`, `scripts/app-scans.test.mjs` |
| `5d918b7` | PF3 질문 줄 → `HelpSheet`, 줄인 답 | `src/onboarding/PlanFaq.tsx` |
| `ac4c238` | PF1 B 그림 카드 · PF2 A 아래 고정 시작 버튼·이유 아이콘 줄·Day 머리 그림 · `DayBodyPair` · 아이콘 `home` | `src/app/plans.tsx`, `src/core/plans.ts`, `src/home/MuscleMap.tsx`, `src/ui/Icon.tsx`, 테스트 |
| `f529656` | 변이 테스트가 찾은 구멍 메우기(세트 줄이기 루프) | `src/core/plans.test.ts` |
| `e531efc` | 리뷰 Important 2건: 시간 줄이 실제 분을 말한다, 세트 줄이기 되풀이(지휘자 결정 (가)+(나)) | `src/core/plans.ts`, `src/core/plans.test.ts` |

바뀐 파일 10개(`src` 9개 — 테스트 4개 포함, `scripts` 1개) + 이 기록. `adjustedSetCount`·`DELOAD_SET_PCT`·`buildSession`·`startWorkout`·볼륨·e1RM·회복은 고치지 않았다. 골든 파일은 고치지 않고 통과한다. 저장하는 것은 없다 — "분"은 화면 어림이다(R18).

### 플랜별 분 — 전·후 (목록 칩 기본 답 "처음"·60분, 누른 뒤 답 = `browseAnswers`)

| 플랜 | Day별 전 | Day별 후 | 칩 전 → 후 | 1년 이상·60분 Day별(후) |
|---|---|---|---|---|
| 전신 A/B | 30 · 38 | 36 · 44 | 40 → 45 | 56 · 56 (약 55) |
| 상체·하체 분할 | 34 · 29 · 34 · 29 | 41 · 32 · 41 · 34 | 35 → 40 | 56 · 51 · 56 · 56 (약 55) |
| 밀기·당기기·하체 | 26 · 26 · 29 | 31 · 31 · 34 | 30 → 35 | 51 · 51 · 56 (약 55) |
| 5×5 스트렝스(근력) | 35 · 28 | 45 · 38 | 30 → 45 (칩 버그 고침 포함) | 64 · 54 (약 65, 세트 5 그대로) |
| 덤벨 전신 | 30 · 29 | 36 · 34 | 30 → 35 | 56 · 56 (약 55) |
| 덤벨 상·하체 | 33 · 25 | 38 · 30 | 35 → 40 | 57 · 50 (약 55) |
| 맨몸 전신 | 23 · 24 | 23 · 24 | 25 → 25 | 40 · 43 (약 45) |
| 맨몸 전신 A/B/C | 23 · 24 · 23 | 23 · 24 · 23 | 25 → 25 | 40 · 43 · 40 (약 45) |

PLAN 23.2 표와 같다. 60분 값은 테스트 "PF4 표 값 잠금"이 잠근다.
오늘 hero·#149 가볍게 시트(같은 `estimateDayMinutes`, 테스트 루틴): Push 59분(전 54) · 가볍게 37분(전 32), Pull 49(46) · 28(25), 하체+코어 38(38) · 26(26), 피지크 50(47) · 32(29). 세트 수는 그대로.
기본 답에서 감량 목표(유산소 20분)는 60분에 맞추려 전신 B에서 작은 동작 2개가 빠진다(전 58분·9종목 → 후 57분·7종목) — PF4 ①의 결과. `v29dKinesiology` ⓪d-4는 처방만 견주게 `minutes: 999`로 고쳤다.

### 30·45분 전·후 (리뷰 반영 `e531efc` — 세트 줄이기 되풀이 + 시간 줄)

Day별 분 (약 결과 분) · 종목 수 · 세트 수(유산소 빼고). 목록에서 누른 답(`browseAnswers`), 목표 기본.

| 분 | 경험 | 플랜 | 전 | 후 |
|---|---|---|---|---|
| 30 | 처음 | 전신 A/B | 29·29 (약 30) · 8종목 · 16세트 | 같음 |
| 30 | 처음 | 상체·하체 분할 | 29·29·29·27 (약 30) · 17종목 · 34세트 | 같음 |
| 30 | 처음 | 밀기·당기기·하체 | 27·27·27 (약 25) · 12종목 · 24세트 | 같음 |
| 30 | 처음 | 5×5 스트렝스 | 42·35 (약 40) · 6종목 · 16세트 | 같음 |
| 30 | 처음 | 덤벨 전신 | 29·27 (약 30) · 8종목 · 16세트 | 같음 |
| 30 | 처음 | 덤벨 상·하체 | 27·30 (약 30) · 9종목 · 18세트 | 같음 |
| 30 | 처음 | 맨몸 전신 | 23·24 (약 25) · 10종목 · 20세트 | 같음 |
| 30 | 처음 | 맨몸 전신 A/B/C | 23·24·23 (약 25) · 15종목 · 30세트 | 같음 |
| 30 | 1년 이상 | 전신 A/B | 40·40 (약 40) · 8종목 · 24세트 | **29·29 (약 30) · 8종목 · 16세트** |
| 30 | 1년 이상 | 상체·하체 분할 | 40·29·40·31 (약 40) · 14종목 · 42세트 | **29·29·29·28 (약 30) · 14종목 · 33세트** |
| 30 | 1년 이상 | 밀기·당기기·하체 | 31·31·31 (약 30) · 9종목 · 27세트 | **28·28·28 (약 30) · 9종목 · 24세트** |
| 30 | 1년 이상 | 5×5 스트렝스 | 64·49 (약 65) · 6종목 · 26세트 | 같음 |
| 30 | 1년 이상 | 덤벨 전신 | 40·31 (약 40) · 7종목 · 21세트 | **29·28 (약 30) · 7종목 · 16세트** |
| 30 | 1년 이상 | 덤벨 상·하체 | 31·31 (약 30) · 6종목 · 18세트 | **28·28 (약 30) · 6종목 · 16세트** |
| 30 | 1년 이상 | 맨몸 전신 | 30·29 (약 30) · 7종목 · 24세트 | 같음 |
| 30 | 1년 이상 | 맨몸 전신 A/B/C | 30·29·30 (약 30) · 10종목 · 36세트 | 같음 |
| 45 | 처음 | 전신 A/B | 36·44 (약 45) · 14종목 · 28세트 | 같음 |
| 45 | 처음 | 상체·하체 분할 | 41·32·41·34 (약 40) · 26종목 · 52세트 | 같음 |
| 45 | 처음 | 밀기·당기기·하체 | 31·31·34 (약 35) · 16종목 · 32세트 | 같음 |
| 45 | 처음 | 5×5 스트렝스 | 45·38 (약 45) · 8종목 · 20세트 | 같음 |
| 45 | 처음 | 덤벨 전신 | 36·34 (약 35) · 12종목 · 24세트 | 같음 |
| 45 | 처음 | 덤벨 상·하체 | 38·30 (약 40) · 12종목 · 24세트 | 같음 |
| 45 | 처음 | 맨몸 전신 | 23·24 (약 25) · 10종목 · 20세트 | 같음 |
| 45 | 처음 | 맨몸 전신 A/B/C | 23·24·23 (약 25) · 15종목 · 30세트 | 같음 |
| 45 | 1년 이상 | 전신 A/B | 45·45 (약 45) · 8종목 · 28세트 | 같음 |
| 45 | 1년 이상 | 상체·하체 분할 | 45·40·45·45 (약 45) · 16종목 · 57세트 | 같음 |
| 45 | 1년 이상 | 밀기·당기기·하체 | 45·45·45 (약 45) · 12종목 · 45세트 | 같음 |
| 45 | 1년 이상 | 5×5 스트렝스 | 64·49 (약 65) · 6종목 · 26세트 | 같음 |
| 45 | 1년 이상 | 덤벨 전신 | 45·45 (약 45) · 8종목 · 29세트 | 같음 |
| 45 | 1년 이상 | 덤벨 상·하체 | 45·45 (약 45) · 8종목 · 30세트 | 같음 |
| 45 | 1년 이상 | 맨몸 전신 | 40·43 (약 45) · 10종목 · 37세트 | 같음 |
| 45 | 1년 이상 | 맨몸 전신 A/B/C | 40·43·40 (약 45) · 15종목 · 55세트 | 같음 |

바뀌는 것은 1년 이상·30분 다섯 플랜뿐(처음은 이미 2세트 바닥, 45·60분은 한 바퀴로 들어왔다). 이유 줄: 넘으면 "N분에 맞추려 작은 동작 n개를 뺐지만 약 M분 걸려요." / 5×5 "5×5는 세트를 줄이지 않아 약 M분 걸려요." — 시간 줄은 하나.

### 테스트 ↔ PLAN 검증 항목

| PLAN 항목 | 테스트 |
|---|---|
| `warmupSets` 경계(119 → 0, 120·6 → 2, 120·7 → 1, 유산소 → 0) | `plans.test` "warmupSets 경계…" |
| 성질: 새 값 ≥ 옛 식, 120 미만만이면 같다, 세트에 단조, 유산소는 분만 | `properties.test` "속성: 시간 어림 워밍업" 4개 |
| 손셈 5×5 스트렝스 A(처음·근력) 45분 | `plans.test` "손셈: 5×5 스트렝스 A…" (줄마다 셈 주석) |
| 5×5 (나) 1년 이상·60분 세트 5 | "5×5 (나): 1년 이상·60분이어도…", "5×5 (나)는 큰 동작만 지킨다…" |
| 칩 = 누른 뒤 결과(8 플랜 × 기본 답) | "목록 칩 = 누른 뒤 결과 분…" + app-scans 칩 줄 |
| 기대값 `homeModel.test:397` | 32 → 37(주석) / `dayPlanSummary.test:51`은 쉬기 60초 줄이라 그대로 통과 |
| `reasons` → `{ kind, text }` | `plans.test` 문자열 비교를 `.text`로, "이유 줄의 kind…" |
| app-scans 722-723(칩), 시작 버튼 `Screen footer`, 그림 `DayBodyPair`·`recovery[2]`·`chartPart` 없음, 질문 `HelpSheet` | `app-scans` 해당 줄 3개 추가·1개 고침 |
| 줄인 말(요약·short) · 쉬기 2분 | "결과 요약은 Day 이름만…", "플랜마다 목록 한 줄(short)…", "쉬는 시간 말…" |
| 리뷰 반영: 되풀이·들면 멈춤·2세트 바닥·5×5 제외·60분 잠금 | "세트 줄이기는 … 들면 멈춘다", "시간이 모자라도 세트는 2 아래로…", "5×5 (나)는 큰 동작만…", "PF4 표 값 잠금…" |

### 결함 복원

| 되살린 결함 | 실패한 테스트 | 원상복구 |
|---|---|---|
| `warmupSets` `<= 6` → `< 6` ⚠ | "warmupSets 경계…" | `cmp` 같음 |
| 칩을 `answers`로(화면) ⚠ | app-scans 칩 줄 | `cmp` 같음 |
| `browseAnswers` 5×5 목표 바꾸기 지움 | "목록 칩 = 누른 뒤 결과 분…" | `cmp` 같음 |
| `!keepsSets` 지움 | "5×5 (나)…" 3개 | `cmp` 같음 |
| `dayNamesShort` 앞말 묶기 끔 | "결과 요약은 Day 이름만…" | `cmp` 같음 |
| `DayBodyPair` 색을 `t.colors.recovery`(단계 색)로 | app-scans "플랜 그림은 DayBodyPair…" | `cmp` 같음 |
| 시작 버튼을 본문으로 | app-scans "시작 버튼은 아래 고정…" | `cmp` 같음 |
| `line.sets > 2` → `>= 2` | "시간이 모자라도 세트는 2 아래로…" | `cmp` 같음 |
| 되풀이 끔(`trimmed = true` 지움) | "세트 줄이기는 … 들면 멈춘다" | `cmp` 같음 |
| 넘을 때 시간 줄 지움 | "시간이 모자라도 …(실제 분)" | `cmp` 같음 |

### 변이 테스트

`npm run mutation`은 제약 1 그대로 dry-run에서 죽었다(drizzle `.sql` 파싱). ⓪d처럼 **커밋하지 않은 임시 설정**(vitest include `src/core`·`src/home` 테스트, json 보고서)으로 `src/core/plans.ts`만 돌렸다. 임시 파일·`.stryker-tmp`는 지웠다.

| 파일 | 점수 | 잡음 | 살아남음 | 테스트 없음 |
|---|---|---|---|---|
| `src/core/plans.ts` (처음) | 69% | 661 | 290 | 4 |
| `src/core/plans.ts` (구멍 메운 뒤 `f529656`) | 91% | 872 | 81 | 4 |
| `src/core/plans.ts` (리뷰 반영 뒤 `e531efc`) | 91% | 879 | 88 | 4 |

(`setPlan.ts`를 함께 돌린 회차는 plans 81%·setPlan 74%로 나와 따로 다시 돌렸다 — 위 마지막 줄. `setPlan.ts`는 이번에 코드가 바뀌지 않았다.)
이번에 바꾼 줄에 남은 변이: `dayNamesShort`(288·290) 셋 — 한 Day 이름이 다른 이름의 앞말 전체인 템플릿이 없어 같은 값. 시간 줄 `over && dropped > 0`(371) 둘 — 5×5가 아닌 플랜이 넘으면 늘 뺀 종목이 있다(조합 840개를 돌려 확인)라 같은 값. 나머지 생존은 이번에 안 건드린 줄(템플릿 글·조심할 곳 루프·`planToRoutine`)이다.

### 과거 판정 불변

판정 함수·골든 파일을 고치지 않았다. 바뀌는 것은 화면 어림 분·새로 만드는 플랜의 시간 맞추기(30·45분, 감량 60분)·이유 글뿐이다. 이미 저장된 루틴·세션은 그대로다.

### 시안과 다른 곳 (지휘자에게 물어 정한 것)

| 곳 | 시안 | 구현 | 근거 |
|---|---|---|---|
| 목표 이유 줄 아이콘 | `timer` | `target` | PLAN 23.7 |
| 질문 | 목록 B 시안은 접기 | 줄 → 짧은 시트 | 사람 결정 질문 A(23.7) |
| 진행 중 운동 안내 | 없음 | 아래 고정 칸 안, 버튼 바로 위 | **시안에 없는 상태**(지휘자 답) |
| 답 "못 지킨 날…" 끝 문장 | "가볍게 시작하자고 해요" | "가볍게 하자고 해요" | DS2 쉬운 말 검사('가볍게 시작' 금지 — PLAN 492줄 "가볍게 하기")와 부딪혀 지휘자 결정 |
| 이유 시간 줄 | "5×5는 …조금 넘어요"(PLAN 글) | 넘으면 실제 분 "약 M분 걸려요" | `/code-review high` Important, 지휘자 결정 (가) |
| 세트 줄이기 | 한 바퀴 | 시간 안에 들 때까지 되풀이 | 리뷰 Pre-existing, 지휘자 결정 (나) |

시안대로 한 것(PLAN이 비었거나 달라 지휘자에게 물음): 목록 위 안내 줄 없음(맨 위 말풍선), 결과 요약 "전신 A·B를 돌려 가며 해요"(같은 규칙으로 다른 플랜도: 같은 앞말은 한 번), 칸 제목 "목표와 빈도"·"이렇게 짰어요", 결과 아래 작은 글 뺌, Day 머리의 부위 줄은 화면에서 빼고 보이스오버 이름에만.
그 밖: Day 4개(상체·하체 분할) 띠는 375pt 폭에 맞추려 Day 사이 틈을 4pt로(3개 이하는 12pt) — 그림 높이는 70 그대로. 실기기에서 넘치면 PLAN대로 56으로.

### 화면에 보이는 변화

- 목록: 맨 위 번쩍이 말풍선("뭘 고를지 모르겠으면" + "질문에 답하기"). 플랜마다 카드 — 이름·한 줄·Day 그림 띠(목표 근육 빨강)·칩(장소 아이콘, n가지 날, 약 N분). 아래 "자주 묻는 질문" 세 줄(ⓘ·화살표). 맨 아래 "질문에 답하고 찾기" 버튼은 말풍선으로 옮겨 없어졌다.
- 결과: 제목 카드 그대로 → "목표와 빈도" → "이렇게 짰어요"(아이콘 줄) → Day마다 그림 + 이름 + "약 N분 · n가지 운동", 종목 줄 "쉬기 2분" → 질문 줄 → 글자 버튼 "답 바꾸기"·"다른 플랜 보기". "이 플랜으로 시작"은 화면 아래 고정.
- 질문: 줄을 누르면 짧은 시트에 줄인 답 + "닫기".
- 오늘 hero "약 N분"·가볍게 시트 분: 쉬기 2분 이상 종목이 있는 Day는 몇 분 는다(위 표).

### 실행 결과

`npm run check` 통과(흔적·경계·린트·knip·타입·테스트·번들). `npm test` Test Files 120 passed (120), Tests 2269 passed (2269). `npm run typecheck` 통과. `git rev-list --count main..HEAD` = 6(이 기록 커밋 포함).
`/code-review high`: Important 2(고침 `e531efc`), Pre-existing 1(고침 — 같은 커밋), Nit 2(아래).

### 실기기 확인 목록 (라이트·다크 모두)

- [ ] 목록 끝까지(카드 8개) 스크롤이 매끄러운가 — 근육 그림 20쌍(23.6). 끊기면 띠만 `PartIcon` 줄로
- [ ] 상체·하체 분할 Day 4개 띠가 375pt 폭에서 한 줄로 들어가는가, Day 이름 글이 잘리지 않는가(안 되면 그림 높이 56)
- [ ] 다크에서 Day 그림 빨강(`recovery[2]`)이 몸 색 위에서 읽히는가(R12)
- [ ] 칩 "약 N분"이 누른 뒤 결과 "한 번에" 칸과 같다(특히 5×5 = 45분)
- [ ] 결과: 아래 고정 "이 플랜으로 시작"이 마지막 질문 줄·글자 버튼을 가리지 않는다(끝까지 스크롤)
- [ ] 진행 중 운동이 있을 때 버튼 위 안내 글이 보이고 버튼이 꺼진다
- [ ] 질문 줄 → 시트 → 닫기(목록·결과 둘 다)
- [ ] 글자 최대: 카드 이름·한 줄·칩 줄바꿈, 결과 Day 머리, 아래 고정 버튼, 질문 시트
- [ ] 보이스오버: 카드 한 덩어리("전신 A/B, 매번 전신, 자세를 빨리 익혀요, 전신 A: …, 헬스장, 2가지 날, 약 45분"), 그림은 읽지 않는다. Day 머리는 이름·부위·분·운동 수
- [ ] 오늘 hero "약 N분"이 결과 화면 Day 분과 같은가(플랜으로 시작한 직후)
- [ ] #149 가볍게 시트 숫자 "n세트 · 약 m분"이 새 식 값인가(23.4 — LS1 화면 검증 한 번 더)

### 규칙 정비자에게 넘길 문장 (내가 고치지 않은 파일)

- `docs/RELIABILITY.md` R18 방아쇠 줄에: "`estimateDayMinutes`·`warmupSets`를 바꾸면 화면 분 세 곳(플랜 시간 맞추기·Day 분·오늘 hero/가볍게 시트)이 같이 바뀐다. 저장은 없다 — DEV-RECORD에 전·후 표를 남긴다."
- `docs/UI-STANDARD.md`(규칙 정비자 영역이면): "결정 버튼이 화면 끝에 있는 긴 화면은 `Screen footer`로 아래 고정한다(운동 완료 #145·플랜 결과 #150). 막힌 이유 글은 고정 칸 안 버튼 위에."
- `agents/IMPLEMENTER.md` 3절 4: "`npm run mutation`이 dry-run에서 죽으면 vitest include를 `src/core`·`src/home` 테스트로 좁힌 임시 설정으로 파일 하나씩 돌린다(DEV-RECORD v2.9 제약 1). 여러 파일을 한 번에 돌리면 점수가 다르게 나왔다."

### 하지 않은 것 · 남은 위험

- 실기기 확인·push·PR은 하지 않았다.
- `/code-review high` Nit 2건은 고치지 않았다: ① 감량·60분 기본 답에서 작은 동작 2개가 빠지는 것을 잠그는 테스트는 없다(위 표에 적음 — 받아들일지 사람 판단). ② 리뷰가 PLAN 글과 다르다고 짚은 곳(목록 위 안내 줄·결과 요약·작은 글·"가볍게 하자고")은 지휘자 결정이다(위 표).
- 워밍업 1세트(중간 무게)·40초·준비 5분은 근거가 약하거나 없다(PLAN 근거 표). 화면은 "약"을 붙인다.
- 시안 `mock-149-150-152/minutes.ts`는 앱이 새 식을 쓰게 되어 "재현 실패"로 멈춘다(지금 식과 제안을 견주던 시안 스크립트). 고치지 않았다.
- 공유 stash 목록에 `pf4-tmp-check` 항목이 남아 있다(가드가 `stash drop`을 막아 지우지 못함). 내용은 커밋 `463f743`과 같다 — 사람이 지워도 된다.

## #152 한글까지 둥근 글꼴 — 나눔스퀘어라운드 (PLAN v2.9 23.3 RF1~RF3)

기준: PLAN v2.9 23.3·23.4~23.7·23.9, 시안 `compare-152-round.png`·`-dark.png`(**R1**). 순서 RF1 → RF2 → RF3, 그 뒤 리뷰 반영 두 커밋.
**실기기 빌드·설치·조작, push·PR은 하지 않았다.** 확인 목록만 아래에 있다. `ios/`는 git이 무시하는 생성물이라 커밋할 것이 없다(아래 "prebuild 확인").

### 범위 표

| 커밋 | 작업 | 바뀐 파일 |
|---|---|---|
| `91b4a45` | RF1 글꼴 파일 셋·라이선스 전문 파일, `expo-font` 직접 의존성, `app.config.ts` 플러그인 | `assets/fonts/`(OTF 3 + `LICENSE-NanumFont.txt`), `app.config.ts`, `package.json`, `package-lock.json`, `scripts/app-scans.test.mjs` |
| `9351dae` | RF2 `font.face`·`faceFor`·`withFace`, `Text`·입력 칸·탭 바·`Segmented`·Stack 제목, `rounded` 속성 지움 | `src/ui/tokens.ts`·`tones.ts`·`Text.tsx`·`TextField.tsx`·`Fields.tsx`·`Segmented.tsx`·`StatTile.tsx`, `src/app/_layout.tsx`·`(tabs)/_layout.tsx`·`(tabs)/index.tsx`, `src/records/` 4, `src/session/` 2, 테스트 |
| `7a5175c` | RF3 휴식 위젯 글자 R·B, 위젯 플러그인·Info.plist, `fontLicense.ts`, 설정 › 앱 정보 › 글꼴 라이선스, UI-STANDARD 6절 | `native/rest-widget/` 2, `plugins/with-rest-widget.cjs`, `src/ui/fontLicense.ts`, `src/app/(tabs)/settings.tsx`, `docs/UI-STANDARD.md`, 테스트 |
| `4b99b9a` | 리뷰 Important ①: 탭 바 라벨 크기 10pt(`size.tabLabel`) | `src/ui/tokens.ts`, `src/app/(tabs)/_layout.tsx`, 스캔 |
| `4817f7c` | 리뷰 Important ②: 볼드체 텍스트를 따른다(`useBoldText`, `faceFor(굵기, bold)`, 위젯 `RegularFace`) | `src/ui/useBoldText.ts`(새)·`tones.ts`·`Text.tsx`·`TextField.tsx`·`Fields.tsx`·`Segmented.tsx`·`index.ts`, `src/app/` 2, 위젯 Swift, 테스트 |

`git diff --stat main..HEAD`(이 기록 전): 35 files changed, 538 insertions(+), 61 deletions(-). `src/core`는 바꾸지 않았다. 저장 구조·백업 형식·판정은 그대로다.

### 글꼴 파일 (공식 zip `https://hangeul.naver.com/hangeul_static/webfont/zips/nanum-square-round.zip`, 2026-12-15 받음)

| 파일 | 크기(B) | 날짜(zip) | PostScript 이름 | SHA-256 |
|---|---|---|---|---|
| `NanumSquareRoundOTFR.otf` | 465,904 | 2017-09-21 | `NanumSquareRoundOTFR` | `2d12afd2aba21b7989d1a23c6b18981283d0f6a99509b822e16d65a0ac758746` |
| `NanumSquareRoundOTFB.otf` | 476,920 | 2017-09-21 | `NanumSquareRoundOTFB` | `d2f79ca326c285a2843921996c507cd2e557e9c47501795ea5a9a1ee9ea7b65e` |
| `NanumSquareRoundOTFEB.otf` | 432,680 | 2017-09-21 | `NanumSquareRoundOTFEB` | `c1e41280f9e586f2b2a1c934d2bcec730049ffd5d8d721a86a24456017fb0905` |

크기·날짜는 PLAN과 같다. 라이선스 전문: zip에 없어 네이버 도움말 "네이버 나눔글꼴 라이선스 전문"(hangeul.naver.com/font가 거는 `help.naver.com/support/contents/contents.help?serviceNo=1074&categoryNo=3497`)의 1~5절을 그대로 옮겼다 — 줄 끝 공백만 뺐고, 원문의 `""AS IS""` 같은 겹따옴표도 그대로다. 앞의 안내 문단(출처 표기 권장·프로모션 활용)은 라이선스가 아니라 넣지 않았다.

### 앱 크기 변화 (빌드하지 않아 파일 크기로 셈 — 실기기 ⑥에서 IPA로 잰다)

| 어디 | 더한 것 | 늘어난 크기 |
|---|---|---|
| 앱 묶음 | OTF 셋(R·B·EB) | 1,375,504 B ≈ **+1.4 MB** |
| 휴식 위젯 확장 | OTF 둘(R·B) | 942,824 B ≈ **+0.94 MB** |
| JS 번들 | 라이선스 상수 | 약 10 KB(`entry-*.hbc` 4,228,978 B — 글꼴은 번들에 없다, `dist`에 `.otf` 없음) |
| 합 | | 약 **+2.3 MB**(압축 전) |

### 굵기 연결 (`src/ui/tokens.ts` `font.face` 한 곳)

| 앱 굵기 | 쓰는 곳 | 글꼴 | 볼드체 텍스트 켜짐 |
|---|---|---|---|
| 400 | 본문·`TextField`·`Segmented` 안 고른 칸 | R | B |
| 500 등 표에 없는 굵기 | (쓰는 곳 없음 — `weight.medium` 지움) | 가까운 아래 → R | B |
| 600 | `strong`·탭 바 라벨·`Segmented` 고른 칸·Stack 제목 | B | EB |
| 700 | `title1~3`·세트 숫자 칸 | EB | EB |
| 800 | `display`·`largeTitle` | EB | EB |
| 휴식 위젯 | `.semibold`·`.headline` 자리 B, `.caption` 자리 R | B · R | B · B(위젯에 EB 없음) |

`fontWeight`는 결과 스타일에서 빠진다(`withFace`) — 부르는 곳이 `style`로 넘기는 `fontWeight`(`Button`·`Badge`·`SetInputs`·`FinishReport`)는 고치지 않고 `Text` 한 곳에서 글꼴로 바뀐다(PLAN RF2 표).

### PLAN과 다른 곳 · PLAN에 없던 것 (지휘자 결정)

| 곳 | PLAN | 구현 | 까닭 |
|---|---|---|---|
| 안드로이드 글꼴 연결 | xml 묶음 `NanumSquareRound` + `fontDefinitions` | `expo-font` `fonts`에 세 파일을 양쪽 공통으로만. 굵기 표는 `font.face` 한 곳 | JS가 플랫폼 구분 없이 PostScript 이름을 `fontFamily`로 쓴다 — xml 묶음은 아무도 안 불러 시스템 글꼴로 떨어진다. 안드로이드는 `assets/fonts/<파일 이름>`으로 찾으므로 파일 이름 = PostScript 이름이면 맞는다. 확인은 범위 밖(23.5) 그대로 |
| Stack 머리 제목 | 진단 "Stack 머리는 숨겨져 있다" | 뿌리 `Stack` `headerTitleStyle: { fontFamily: faceFor(600) }`(B) | 루틴·루틴 편집·플랜 찾기·텍스트로 가져오기·운동 완료·운동 기록·레벨 그림이 머리를 켠다. 앱이 글꼴을 줄 수 있는 곳이라 R1(사람 결정 "전부 둥글게"). 뒤로 버튼은 글이 없다(`minimal`) |
| 탭 바 라벨 크기 | 색·글꼴만 | `fontSize: size.tabLabel`(10, 새 토큰) | 리뷰 Important: 글꼴만 주면 react-native-screens가 빈 `titleTextAttributes`로 `RCTFont updateFont`를 불러 RCTFont 기본 14pt가 된다(`RNSTabBarAppearanceCoordinator.mm`, `RCTFont.mm:404`). iOS 기본 10pt를 같이 준다 |
| 볼드체 텍스트 | 없음 | `useBoldText`(구독 하나) → `faceFor(굵기, bold)` 한 벌 올림, 위젯 `legibilityWeight` | 리뷰 Important: 이름으로 고른 글꼴에는 iOS 볼드체 텍스트가 저절로 걸리지 않는다. 접근성 설정을 잃는 것은 받지 않는다(지휘자) |

### 시스템 글꼴로 남는 곳 (시스템이 그려 앱이 글꼴을 줄 수 없다 — PLAN 23.3 RF3)

`Alert`(확인·지우기 물음 전부), 키보드, 상태 막대, iOS 공유 시트(`Share.share`)·파일 고르기(`DocumentPicker`), 알림(습관 알림)·권한 물음·Google 로그인 창, 홈 화면의 앱 이름("이왜들")과 위젯 이름("이왜들 휴식"), 휴식 위젯의 아이콘(SF Symbols — 글자가 아니다). 탭 바가 `labelStyle` 글꼴을 따르지 않으면(실기기 ⑦) 여기로 옮긴다(23.6).

### 시안과 다른 곳

| 곳 | 시안 | 구현 | 근거 |
|---|---|---|---|
| 탭 바 라벨·`Segmented` | 시스템 글꼴 | R1(B·R/B) | 사람 결정(PLAN 23.7·23.9) |
| Stack 머리 제목 | 시안에 없음 | R1 B | 지휘자 결정(위 표) |
| 휴식 위젯 | 시안에 없음 | R·B | PLAN 23.9 설계자가 채운 줄 |
| 볼드체 텍스트 켜짐 | 시안에 없음 | 한 벌 올림 | 지휘자 결정(위 표) |

자간·글은 바꾸지 않았다(PLAN RF2 "그대로 두고 화면 검증에서 본다"). 줄바꿈이 많이 늘면 자간이 아니라 글을 줄이되 먼저 묻는다.

### 테스트 ↔ PLAN 검증 항목

| PLAN 검증 | 테스트 |
|---|---|
| `src`에 `ui-rounded`·`font.rounded`·`rounded` 속성이 없다 | `app-scans` "src에 ui-rounded·font.rounded·rounded 속성이 없다" |
| `fontFamily`는 허용 파일에만(값은 `font.face`) | "src에서 fontFamily는 tones(withFace)·Text·TextField·Fields·탭 바·Segmented·뿌리 Stack에만, 값은 faceFor(굵기, 볼드체 텍스트)" |
| `Segmented.tsx`에 `activeFontStyle` | "Segmented는 fontStyle R·activeFontStyle B만 넘긴다" |
| 위젯 글자 `.custom("NanumSquareRoundOTF`, 플러그인이 두 파일 복사 | "휴식 위젯: 글자(Text)는 .custom(…)만 쓰고…", "위젯 플러그인이 R·B 두 파일을 확장에 복사해 리소스 단계에 넣고, 위젯 Info.plist UIAppFonts가 같은 두 파일" |
| `app.config.ts`에 `expo-font`와 세 파일 | "app.config.ts에 expo-font 플러그인과 세 파일" |
| `assets/fonts`에 OTF 셋과 라이선스 | "assets/fonts에 OTF 셋(R·B·EB, Light 없음)과 LICENSE-NanumFont.txt가 있다" |
| 설정에 `title="글꼴 라이선스"` | "설정 맨 아래 "앱 정보" › 글꼴 라이선스 줄이 전문(FONT_LICENSE)을 전체 높이 시트로 연다" |
| `font.face` 네 굵기, 값 = `app.config.ts` 파일 이름 | `tones.test` "font.face: 네 굵기 400·600·700·800이 R·B·EB·EB", `app-scans` "font.face의 네 굵기…가 app.config.ts에 있다" |
| `faceFor`: 400·600·700·800, `style`의 `fontWeight`가 이긴다, 500 → 400, 결과에 `fontWeight` 없음 | `tones.test` "faceFor: 400 R · 600 B · 700 EB · 800 EB", "faceFor: 표에 없는 굵기는 가까운 아래 굵기…", "withFace: style의 fontWeight가 기본 굵기를 이기고, 결과에 fontWeight가 없다", "withFace: style이 없으면…" |
| `fontLicense.ts` = 라이선스 파일 | `fontLicense.test` "fontLicense.ts의 글 = assets/fonts/LICENSE-NanumFont.txt의 글", "전문은 저작권 줄·OFL 1.1·…을 모두 담는다" |
| (더함) Text·입력 칸·탭 바·Stack | "Text는 굵기를 withFace로…", "입력 칸: TextField는 R(400), 세트 숫자 칸은 EB(700)…", "탭 바 라벨은 … B(600)·iOS 기본 10pt…", "뿌리 Stack 머리 제목은 B(600)…" |
| (더함) 볼드체 텍스트 | `tones.test` "faceFor 볼드체 텍스트: 한 벌씩 올린다 R→B, B→EB, EB→EB", "withFace 볼드체 텍스트: …" |

### 결함 복원 (백업 → 결함 → 해당 테스트 → `cp`로 되돌림 → `cmp` 같음 확인, 19건 모두 빨강)

| 되살린 결함 | 실패한 테스트 |
|---|---|
| ⚠ `Fields.tsx`에 `fontFamily: 'ui-rounded'` 다시 | 세트 숫자 칸 스캔, rounded 없음 스캔, fontFamily 허용 스캔(4건) |
| ⚠ `Text.tsx`에 `fontWeight: theme.weight[…]` 다시(가짜 굵게) | "Text는 굵기를 withFace로… fontWeight를 직접 넣지 않는다" |
| `withFace`가 `fontWeight`를 남김 | withFace 단위 테스트, Text 스캔 |
| 굵기 표 한 칸 밀기(600 → R) | font.face·faceFor 테스트 셋 |
| 글꼴 이름 틀림(`…OTFRegular`) | font.face 둘, faceFor, app.config 대조(5건) |
| `faceFor`가 가까운 **위** 굵기로 | faceFor 둘, withFace |
| `Segmented` `activeFontStyle` 뺌 | Segmented 스캔 |
| 탭 바 라벨 `fontSize` 뺌 | 탭 바 스캔 |
| 라이선스 상수 한 줄 바뀜 | fontLicense 둘 |
| 위젯 R 글 하나를 `.caption`으로 / EB로 / `legibilityWeight` 무시 | 위젯 스캔(각 1건) |
| 위젯 플러그인 복사 줄 뺌 / 위젯 `UIAppFonts`에서 B 뺌 | 위젯 플러그인 스캔(각 1건) |
| 설정 줄 이름 "라이선스" | 설정 스캔 |
| `faceFor`가 볼드체 무시 / 두 벌 올림 | 볼드체 단위 테스트 둘(각 2건) |
| `Segmented`·Stack 제목에 볼드체 안 넘김 | fontFamily 허용 스캔 + 해당 스캔(각 2건) |

### prebuild 확인 (`npx expo prebuild --platform ios --no-install`, 생성물은 git이 무시 — 확인 뒤 지웠다)

- 앱 `Info.plist` `UIAppFonts` = R·B·EB, 앱 리소스 단계에 세 파일(`expo-font`).
- `WorkoutRest/`에 R·B 복사, 위젯 타깃 `buildPhases`에 Sources + Resources(R·B), 위젯 `Info.plist` `UIAppFonts` = R·B.
- `--clean` 없이 두 번 돌려도 같다(리소스 단계가 없을 때만 더한다). `package.json` 바뀜 없음.
- 위젯 Swift: `xcrun --sdk iphoneos swiftc -typecheck -target arm64-apple-ios16.4 -application-extension`(위젯 + `WorkoutRestAttributes.swift`) 통과.

### 변이 테스트

대상 없음 — `src/core`를 바꾸지 않았다.

### 화면에 보이는 변화

- 앱의 모든 글자(한글·영문·숫자)가 끝이 둥근 나눔스퀘어라운드. 굵기는 한 칸씩 올려 이어 제목(700)·큰 제목(800)은 같은 EB이고 크기로 갈린다.
- 탭 바 라벨·`Segmented`·머리를 켠 화면의 제목·입력 칸·휴식 위젯(잠금 화면·다이내믹 아일랜드)도 같은 글꼴.
- 설정 맨 아래 새 칸 "앱 정보" › "글꼴 라이선스 · 나눔스퀘어라운드" → 전체 높이 시트에 라이선스 전문(복사 가능).
- iOS 볼드체 텍스트를 켜면 앱·위젯 글자가 한 벌 굵어진다(앱이 켜진 채 바꿔도 바로).

### 실행 결과

`npm run check` 통과(흔적·경계·린트·knip·타입·테스트·번들). `npm test` Test Files 121 passed (121), Tests 2291 passed (2291). `npm run typecheck` 통과. `git rev-list --count main..HEAD` = 6(이 기록 커밋 포함).
`/code-review high`: Important 2(고침 `4b99b9a`·`4817f7c`), Nit 3(아래 "하지 않은 것").

### 실기기 확인 목록 (다시 빌드한 앱으로 — JS만 바꾼 업데이트로는 글꼴이 안 들어간다. 라이트·다크 모두)

- [ ] ① 세 굵기 400·600·700이 서로 다르게, 가짜 굵게 없이 보이는가(본문·`strong`·제목)
- [ ] ② 휴식 타이머·세트 숫자가 바뀌는 동안 폭이 흔들리지 않는가(나눔스퀘어라운드 숫자는 원래 고정폭)
- [ ] ③ 입력 칸(루틴 이름·식단 검색·세트 숫자 칸) 글꼴
- [ ] ④ 드문 글자(음식·종목 이름) 빠짐 없이
- [ ] ⑤ 첫 실행에 글꼴이 늦게 붙지 않는가(시스템 글꼴로 깜빡이지 않는가)
- [ ] ⑥ 앱 크기 전·후(IPA) — 위 셈 약 +2.3 MB
- [ ] ⑦ 탭 바 라벨이 R1·10pt로 지금과 같은 크기인가, 고른 탭도 굵기가 같아 폭이 안 흔들리는가(안 따르면 "시스템 글꼴로 남는 곳"으로)
- [ ] ⑦ `Segmented`(설정 › 화면·쉬었다가 운동할 때) 안 고른 칸 R·고른 칸 B
- [ ] ⑧ 휴식 위젯 잠금 화면·다이내믹 아일랜드(펼침·좁은 칸·최소 칸) 글자가 R1이고 타이머 폭이 흔들리지 않는가
- [ ] Stack 머리 제목: 루틴·플랜 찾기·운동 완료·레벨 그림 제목이 R1 B
- [ ] 볼드체 텍스트 켜고 끄기 — 앱이 켜진 채로 바꿔도 바로 반영되는가(본문 R→B, 탭 바·`Segmented`·Stack 제목·입력 칸·위젯 포함)
- [ ] 큰 제목(오늘 Day 이름 34·hero 44)·글자 최대: 줄바꿈이 새로 생긴 곳(버튼 글·칩·표 값·hero 칩 줄)
- [ ] 높이가 고정된 칸(칩 28·세트 숫자 칸 64·탭 타일)에서 글자 위아래가 잘리거나 치우치지 않는가
- [ ] 설정 › 글꼴 라이선스 시트 열기·스크롤·닫기
- [ ] #149 가볍게 시트·#150 플랜 찾기 새 화면의 줄바꿈(23.4)

### 규칙 정비자에게 넘길 문장 (내가 고치지 않은 파일)

- `docs/RELIABILITY.md` 새 줄(방아쇠 `src/ui/tokens.ts font`·`tones.ts faceFor`·`native/rest-widget`): "글꼴 굵기 표를 바꾸면 `font.face`·`faceFor` 테스트·위젯 `RegularFace`·`with-rest-widget.cjs`의 파일 목록·위젯 `UIAppFonts`가 같이 맞는지 본다. 글꼴은 네이티브 다시 빌드가 필요하다."
- `REVIEW.md`(Important 예): "이름으로 고른 글꼴에 iOS 볼드체 텍스트가 걸리지 않는 변경(`faceFor`의 `bold`를 넘기지 않는 새 `fontFamily`)", "탭 바 `labelStyle`에 글꼴만 주고 크기를 안 준 변경(14pt가 된다)".
- `docs/UI-STANDARD.md` 6절 "`fontWeight`를 직접 쓰지 않고"(PLAN 문장 그대로 넣음)는 `Text`의 `style`에 `fontWeight`를 넘기는 곳(`Button`·`Badge`·`SetInputs`·`FinishReport`)과 글이 부딪힌다 — PLAN RF2는 그곳들을 고치지 않는다고 했다. "`Text`의 `style`에 준 `fontWeight`는 `Text`가 글꼴 한 벌로 바꾼다 — `fontFamily`는 `faceFor`로만" 정도로 고칠지 설계자·규칙 정비자 판단.

### 하지 않은 것 · 남은 위험

- 실기기 확인·push·PR은 하지 않았다.
- `/code-review high` Nit 3건은 고치지 않았다: ① `Text`의 `style`에 `fontFamily`를 주면 조용히 무시된다 — 스캔이 `fontFamily`를 허용 파일 밖에서 막는다. ② UI-STANDARD 문장과 `fontWeight`를 넘기는 부르는 곳(위 규칙 정비자 줄). ③ 위젯 플러그인은 리소스 단계가 **있으면** 파일을 더 넣지 않는다 — 위젯 글꼴 목록을 나중에 늘리면 `prebuild --clean`이 필요하다.
- 나눔스퀘어라운드는 넓어 줄바꿈이 늘 수 있다(23.6). 자간·글은 바꾸지 않았다 — 화면 검증에서 본다.
- 앱 크기는 파일 크기로 셌다(빌드하지 않음).
- 안드로이드는 설정만 있고 확인하지 않았다(23.5).

## #156 지난 기록 보기·편집 모드 (PLAN v2.9 24.2 HV1~HV2)

기준: PLAN v2.9 24.2·24.3·24.4(HV 줄)·24.5·24.8, 시안 `compare-156-history.png`·`-dark.png`. 순서 HV1 → HV2, 그 뒤 리뷰 반영 한 커밋.
**실기기 빌드·설치·조작, push·PR은 하지 않았다.** 확인 목록만 아래에 있다. `src/core`·저장 형식·판정 함수·골든 파일은 바꾸지 않았다(변이 테스트 대상 없음).

### 범위 표

| 커밋 | 작업 | 바뀐 파일 |
|---|---|---|
| `188c7fe` | HV1 `edit` 화면 상태·`viewing`, 머리줄 공유·편집 / 편집 완료, 끝난 기록 카드 접기 없앰(하나씩 보기 카드 머리), ⋯·목표 줄·세트 추가 줄·밀어 지우기는 편집에서만, "건너뜀" 칩, 순서(종목 카드 → WorkoutSummary → 메모 → Day → 삭제), 맨 아래 "완료" 지움, 공유 시트는 보기에서만, `SetInputs` `view` | `src/app/workout.tsx`, `src/session/SetInputs.tsx`, `scripts/app-scans.test.mjs` |
| `585df4e` | HV2 유산소 보기 한 줄·편집 체크박스 "유산소 했음", 운동 메모 보기/편집, 기록의 Day 바꾸기(줄 → 시트 → 확인 창), 삭제는 편집에서만, 완료 화면 안내 문구, README·UI-STANDARD | `src/app/workout.tsx`, `src/session/dayChoices.ts`(새)·`dayChoices.test.ts`(새), `src/session/FinishReport.tsx`, `README.md`, `docs/UI-STANDARD.md`, 스캔 |
| `568fa0c` | 유산소 보기 줄을 시안대로(큰 숫자·작은 단위, "강도 · …"), 건너뛴 근력 종목 시안 한 장 | `src/app/workout.tsx`, 스캔, `docs/screenshots/v2.9/mock-155-156/history-156.html`·`render.sh`, `compare-156-skipped(-dark).png`(새) |
| `d830a62` | 리뷰 반영: 안 한 유산소는 보기에서 흐리게 + "안 함", 편집 완료는 Day 바꾸기 시트도 닫는다 | `src/app/workout.tsx`, 스캔 |

`git diff --stat main..HEAD`(이 기록 전): 12 files changed, 289 insertions(+), 60 deletions(-). 판정·저장 코드(`planDayChange`·`applyDayChange`·`applyCardio`·`changeSession`)는 그대로 부른다.

### 운동 중 화면과 갈리는 곳 (PLAN 24.2 표 그대로)

| 자리 | 운동 중(`!editing`) | 끝난 기록 보기(`viewing`) | 끝난 기록 편집(`editing && !viewing`) |
|---|---|---|---|
| 머리줄 오른쪽 | 보기 전환·휴식·마치기(그대로) | 공유 · 편집 | 편집 완료(주 캡슐) |
| 종목 카드 | 하나씩 보기·전체 보기 접기(그대로) | 하나씩 보기 카드 머리, 접기 없음 | 같은 카드 + ⋯·목표 줄·세트 추가 줄 |
| 세트 줄 | `current`·`row`(그대로) | `view` | `edit` |
| 유산소 | 숫자 칸 + 큰 완료/완료 취소 + 건너뛰기(그대로) | "20 분 · 2.5 km" + 강도 줄 + 칩 | 숫자 칸 + 머리 ✓ "했어요" |
| 운동 메모 | 마치기 시트 안(그대로) | 적어 둔 글·조정 문구만(없으면 칸 없음) | 입력칸(접기 없음) + 옛 유산소 칸 |
| Day 바꾸기·삭제 | 없음(그대로) | 없음 | 줄 → 시트 → 확인 창 · 맨 아래 삭제 |

### 운동 중 화면이 그대로임을 지키는 테스트

새 분기는 모두 `editing`(끝난 기록) 안에서만 갈린다 — 운동 중 분기 줄은 고치지 않았다(`focused = focus || editing`는 운동 중에는 `focus` 그대로).

| 지키는 것 | 테스트 |
|---|---|
| 운동 중 머리줄(보기 전환·휴식·마치기)과 그 뒤에야 편집 분기 | HV1 `머리줄: 운동 중 = 보기 전환·휴식·마치기 그대로, …`, 기존 `헤더: 보기 전환(…)·휴식 직접 시작(…)·마치기(small primary), …` |
| 편집 버튼을 켜는 곳은 끝난 기록 머리줄 둘뿐 | HV1 `편집 상태는 화면 상태 하나(저장 안 함) — …` (`setEdit(true)` 2개) |
| 운동 중 세트 줄 `current`·`row`, 미리 채운 값 흐림, 키보드 도구 줄 | 기존 `세트 줄 모양: …`, `미리 채운 값: …`(흐림은 `current`·`row`에만), `결정 19: …`, `결정 20: …` |
| 운동 중 유산소 큰 완료·건너뛰기 | 기존 `유산소 카드(B11): …`, HV2 `유산소 큰 "완료 / 완료 취소"·"건너뛰기"는 운동 중(!editing)에만` |
| 운동 완료 화면 footer "완료"는 남는다 | HV1 `끝난 기록 분기에 router.back() 완료 버튼이 없다(운동 완료 화면 footer의 완료는 남는다)` |
| 종목 추가 시트(WK1) 거르기 | HV2 `기록의 Day 바꾸기(D1): …`(`addChoices = shownRoutine?.days.filter(sameWeek(day))`), `dayChoices.test.ts` `종목 추가 시트(WK1)와 같은 거르기 — …` |

### PLAN 검증 ↔ 테스트

| PLAN 24.2 검증(HV) | 테스트(`scripts/app-scans.test.mjs` 묶음 `지난 기록 보기·편집 HV1 (#156)`·`HV2 (#156)`, `src/session/dayChoices.test.ts`) |
|---|---|
| `:554` 세트 줄 모드 식 | `끝난 기록 보기는 SetInputs mode 'view' — 보기에서는 밀어 지우기도 없다`, 기존 `세트 줄 모양: …`(기대값 갱신) |
| `:480` 유산소 큰 버튼 `!editing &&` | `유산소 큰 "완료 / 완료 취소"·"건너뛰기"는 운동 중(!editing)에만` |
| 끝난 기록 보기는 `SetInputs mode 'view'` | 위 + `보기 세트 줄: 끝낸 세트는 누를 수 없는 ✓(…), 안 한 세트는 흐린 값, 보이스오버는 줄 하나(…)` |
| `router.back()` 완료 버튼 없음 | `끝난 기록 분기에 router.back() 완료 버튼이 없다(…)` |
| Day 바꾸기·삭제·⋯·세트 추가 줄은 `viewing`이 아닐 때만 | `⋯·목표 줄·세트 추가 줄은 viewing이 아닐 때만`, `기록의 Day 바꾸기(D1): …`, `삭제는 편집 맨 아래에서만` |
| 머리줄: 보기 = 공유·편집, 편집 = 편집 완료 | `머리줄: 운동 중 = …, 끝난 기록 보기 = 공유·편집, 편집 = 편집 완료(주 캡슐)` |
| 유산소 편집 체크박스 이름 '유산소 했음' | `유산소 편집 체크박스 이름 '유산소 했음' — …` |
| (24.2 표) 접기 없음·순서·유산소 보기·메모·문구 | `끝난 기록 종목 카드는 접지 않는다 — …`, `끝난 기록 순서: …`, `유산소 보기: …`, `운동 메모: …`, `완료 화면 안내: …` |
| (지휘자 결정) Day 후보·지금 Day가 늘 목록에 | `dayChoices.test.ts` 5개(지금 Day 포함은 fast-check 속성) |

### 결함 복원 표 (백업 → 결함 → 해당 테스트 → 되돌림 → `cmp` 같음)

| # | 되살린 결함 | 빨간 테스트 |
|---|---|---|
| D1 | 보기에서 칸이 열림(`'view'` → `'edit'`) | `세트 줄 모양: …`, `끝난 기록 보기는 SetInputs mode 'view' …` |
| D2 | `viewing` 조건 지움(`const viewing = false && edit`) | `편집 상태는 화면 상태 하나 …` |
| D3 | 운동 중 머리줄에 "편집" 버튼 | `편집 상태는 화면 상태 하나 …`(`setEdit(true)` 개수) |
| D4 | 보기 ✓를 누르는 체크박스로 | `보기 세트 줄: …` |
| D5 | 맨 아래 "완료" 되살림 | `끝난 기록 분기에 router.back() 완료 버튼이 없다 …` |
| H1 | 유산소 큰 완료 버튼을 끝난 기록에도 | `유산소 큰 "완료 / 완료 취소"·"건너뛰기"는 운동 중(!editing)에만` |
| H2 | Day 바꾸기를 보기에서도 | `기록의 Day 바꾸기(D1): …` |
| H3 | 삭제를 보기에서도 | `삭제는 편집 맨 아래에서만` |
| H4 | 유산소 보기에 숫자 칸 | `유산소 보기: …` |
| H5 | Day 후보에서 짧은 운동일 빠짐 | `dayChoices.test.ts` 4개(속성 포함) |
| R1 | 안 한 유산소의 "안 함" 빠짐 | `유산소 보기: …` |
| R2 | 편집 완료가 Day 시트를 안 닫음 | `편집 상태는 화면 상태 하나 …` |

12건 모두 잡혔고 되돌린 뒤 `cmp` 같음, `git status` 깨끗.

### 시안과 다른 곳 (지휘자 결정만)

| 무엇 | 시안·PLAN | 구현 | 까닭 · 누가 |
|---|---|---|---|
| 건너뛴 근력 종목 | 시안에 없음(지금은 접기 제목 "벤치 · 건너뜀") | 끝난 기록(보기·편집) 칩 줄에 `<Badge label="건너뜀" />` — 운동 중 화면은 그대로 | 접기를 없애면 건너뛴 사실이 사라진다. 유산소 카드와 같은 부품·말 — **지휘자 결정**. 그림 `compare-156-skipped.png`·`-dark.png` |
| 보기 세트 줄 보이스오버(안 한 세트) | PLAN은 끝낸 세트 "세트 1, 60킬로그램 8회, 끝냄"만 | 안 한 세트 "세트 1, 60킬로그램 8회, 안 함" | **지휘자 결정** |
| 안 한 유산소(끝내지도 건너뛰지도 않음) 보기 | 시안에 없음 | 숫자를 흐리게(textSecondary·보통 굵기) + 보이스오버 "…, 안 함" | 리뷰 Important(한 것처럼 보임) — 위 지휘자 결정(안 한 세트)과 같은 규칙을 그대로 썼다 |
| 기록의 Day 바꾸기 후보 | PLAN 표 "allDays 줄", 검증 줄 "주차형 — 같은 주차·짧은 운동일" | 주차형이면 기록의 Day와 같은 주차 Day + 짧은 운동일, 아니면 전부(`dayChangeChoices`, 종목 추가와 같은 `sameWeek`) | 42줄 시트를 피한다 — **지휘자 결정**. 지금 Day가 늘 목록에 있음을 속성 테스트로 지킨다 |

24.5의 차이(✓는 `Icon name="done"` success, 확인 창 "(으)로", 머리줄 캡슐은 시스템이 그림)는 PLAN대로다. ✓ 색은 `success.text`(카드 면 위 글자 대비 값)다.

### 실기기 확인 목록 (지휘자가 한다 — 라이트·다크 둘 다)

1. 기록 탭 → 끝난 운동: 칸 없음 · 세트 줄 한 줄(끝낸 세트 ✓, 안 한 세트 흐림) · 유산소 "20 분 · 2.5 km" 한 줄 · 맨 아래 "완료" 없음 · 삭제·Day 바꾸기 없음 · 종목 카드 접기 없음
2. 편집 → 같은 카드에서 칸이 열림(⋯·목표 줄·세트 추가 줄) → 값 고침 → 편집 완료 → 보기에 고친 값
3. 숫자 칸 입력 중(키보드 열림)에 편집 완료 → 값이 남나(24.4 위험)
4. 편집 중 ‹·가장자리 밀기 → 바로 나감 → 다시 열면 보기, 고친 값 남음
5. 유산소 ✓ 끄기·켜기 → 보기 칩·요약 카드 유산소 줄이 따라 바뀜, 안 한 유산소는 흐림
6. 기록의 Day 바꾸기 → 시트(설명 · 라디오, 지금 Day 선택됨, 주차형이면 같은 주차 + 짧은 운동일) → Day 2 → 확인 창 "Day 2 …(으)로 바꿀까요?" → 바꾸기 → 시트 닫힘, 제목·카드 Day 2
7. Day 바꾸기 시트를 연 채 편집 완료 → 다시 편집 → 시트가 저절로 열리지 않음
8. 삭제 → 확인 → 기록 탭
9. 세트 줄 밀어 지우기는 편집에서만, 공유는 보기에서만
10. **운동 중 화면 그대로**: 하나씩 보기·전체 보기 접기, 머리줄 보기 전환·휴식·마치기, 세트 체크·휴식 막대·키보드 도구 줄, 유산소 큰 완료·건너뛰기, 마치기 → 운동 완료 화면(footer "완료", 안내 "…열고 편집을 눌러 주세요.")
11. 건너뛴 근력 종목이 있는 기록 — "건너뜀" 칩, 안 한 세트 흐림(시안 `compare-156-skipped.png`)
12. 긴 기록(종목 8개 이상)의 길이(24.4 위험 — 접기를 없앴다), 워밍업 세트, 거리 없는 유산소, 옛 세션 유산소(`workout.cardio` — 보기는 요약 카드 줄, 편집은 메모 아래 칸), 메모 없는 기록(메모 칸 없음)
13. 글자 최대: 세트 줄 view, 머리줄 "편집 완료", 유산소 체크 "했어요"
14. 보이스오버: 보기 세트 줄이 한 줄("세트 1, 60킬로그램 8회, 끝냄"·"…, 안 함"), 유산소 체크박스 "유산소 했음"

### 남은 위험 · 리뷰어에게

- 리뷰 Nit(고치지 않음): 기록의 Day가 루틴에서 뺀 Day(`retiredDays`)면 시트에 지금 Day 줄이 없고 라디오 선택도 없다 — 시트 설명은 그 Day 이름을 말한다. 지금 코드도 뺀 Day는 목록에 없었다(바뀐 동작 아님). 속성 테스트는 정규 Day·짧은 운동일만 말한다.
- `edit` 상태 이름이 세트 줄 안의 지역 함수 `edit`(값 고치기)와 이름이 겹친다 — PLAN이 정한 이름을 따랐고 린트는 통과한다.

### 실행 결과

- `npm run check` 통과(흔적·경계·린트·knip·타입·테스트·번들) — `Test Files 122 passed (122)`, `Tests 2312 passed (2312)`
- `npm run typecheck` 통과, `git rev-list --count main..HEAD` = 4(이 기록 커밋 전)

## #155 자유 운동 (PLAN v2.9 24.1 FW0~FW2)

기준: PLAN v2.9 24.1·24.3·24.4(FW 줄)·24.5·24.8, 시안 `compare-155-free.png`·`-dark.png`. 순서 FW0 → FW1 → FW2, 그 뒤 지휘자 결정·변이 보강·리뷰 반영 커밋.
**실기기 빌드·설치·조작, push·PR은 하지 않았다.** 확인 목록만 아래에 있다. 백업·동기화 형식(`SCHEMA_VERSION`)·골든 파일은 바꾸지 않았다 — 세션 `dayId`에 새 값 `free`만 생긴다.

### 범위 표

| 커밋 | 작업 | 바뀐 파일 |
|---|---|---|
| `f80e1b1` | FW0 과거 판정 불변 속성 3개(코드 변경 없음, FW1 전 코드에서 통과) | `src/core/properties.test.ts` |
| `08edd44` | FW1 `FREE_DAY`·`sessionDayOf`·`sessionDayName`, 카드(`homeCardState`·`displayDay`), 시작(빈 세션·`normal`), 홈 카드(plan·Day 공백·오래 안 한 줄·복귀 없음), 직전 자유 운동의 24시간 감점, `previousSameDay`, 기록 제목, 분석·기록 탭의 "free" 날 글자 없앰, README | `src/core/freeWorkout.ts`(새)·`.test.ts`(새), `dayChoice.ts`, `consistency.ts`, `history.ts`, `suggestNextDay.ts`, `src/home/homeModel.ts`, `src/session/startWorkout.ts`·`.test.ts`(새), `src/app/(tabs)/analysis.tsx`·`history.tsx`, `README.md`, 테스트 |
| `9f28ebb` | FW2 다른 Day 시트 "루틴 없이" 한 줄, 자유 운동 hero(가볍게·왜 숨김), 운동 화면 제목·빈 상태·카드 아래 종목 추가·"추가 종목" 칩 없음·`addChoices` 키 한 번 | `src/home/WorkoutDayPicker.tsx`, `src/app/(tabs)/index.tsx`, `src/app/workout.tsx`, `scripts/app-scans.test.mjs` |
| `1946301` | 지휘자 결정: Day 바꾸기 설명 조사 받침(`directionParticle`), 스캔 정규식 보강, FW0 보강 | `src/core/korean.ts`·`.test.ts`(새), `src/app/workout.tsx`, 스캔, 속성 |
| `2626634` | 변이 생존 보강 + 시안에 없던 상태 한 장 | 테스트, `mock-155-156/history-156.html`(`part=free`)·`render.sh`(`155-dayfix`), `compare-155-dayfix(-dark).png`(새) |
| `f6155ff` | 리뷰 반영: 자유 운동은 첫 종목 키로 그 Day를 한 것이 되지 않는다(`daysSinceDay`), 숫자 Day 조사 | `src/core/derive.ts`, `korean.ts`, 테스트 |

`git diff --stat main..HEAD`(이 기록 전): 25 files changed, 508 insertions(+), 43 deletions(-).

### 과거 판정 불변 근거

- 골든 셋(`v26.golden.json`·`v29c-v26.golden.json`·`v29d-v26.golden.json`)과 `v27` 골든을 **고치지 않고** 통과한다 — 바뀐 코드는 모두 `dayId === 'free'`(또는 고른 값·열린 세션이 `free`)일 때만 갈린다.
- FW0 속성: 골든 기록 끝(마지막 날 + 1~20일)에 자유 운동(레터럴이 있는 Day의 근력 줄 전부 + `cardio-treadmill@free`, 세트·무게·반복·분은 fast-check)을 더해도 ① 그 전 세션마다의 `progressionVerdicts` ② 그 전 날짜의 `suggestNextDay` ③ 그 전 주의 `weeklyVolume`이 같다. FW1 전에 커밋해 통과했고 FW1·FW2 뒤에도 통과한다.
- 바뀌는 판정(R18)은 둘, 둘 다 `dayId === 'free'` 세션이 있을 때만이다 — 그런 과거 세션은 없다:
  ① 직전 근력 세션이 자유 운동이면 그 세션에서 끝낸 세트의 부위 몫(`weeklyVolume([last])`, 대체·보조 0.5 그대로)에 같은 문턱(`MAJOR_MUSCLE_SHARE`)을 써서 24시간 회복 감점을 건다(PLAN 24.1 FW1 표, F1 "24시간 회복 감점도 자유 운동 종목으로 본다"). 전에는 Day를 못 찾아 감점이 없었다.
  ② `daysSinceDay`의 "첫 종목 키로 정규 Day를 한 것으로 본다"(짧은 운동일 규칙)에서 자유 운동을 뺀다(리뷰 Important) — 빼지 않으면 하체 줄을 먼저 넣은 자유 운동이 하체 Day를 한 것이 되어 하체 가드·오래 안 한 Day 줄이 움직인다. PLAN "Day 순서·주차 진행·하체 가드는 움직이지 않는다"를 지키는 쪽이다.
- 백업·동기화: 새 칸 없음. 옛 빌드 기기에서는 자유 운동 제목이 날 글자 "free"로 보인다(24.4 위험 — 화면만, 데이터 같음).

### PLAN 검증 ↔ 테스트

| PLAN 24.1 검증(FW) | 테스트 |
|---|---|
| `startWorkout(FREE)` → `free`·지금 루틴·`normal`·종목 0 — 공백+`applyReturn`, `deload`에서도 | `src/session/startWorkout.test.ts` `FW1 startWorkout(FREE)` 3개(+ 루틴 Day는 그대로 1개). 코어 테스트는 `src/session`을 import할 수 없어(경계) 이 파일에 뒀다 |
| `homeCardState` 네 경우, `pickedIdFor(FREE, …, 'free')` → `null` | `freeWorkout.test.ts` `FW1 homeCardState·pickedIdFor` 6개 |
| `previousSameDay(자유 운동)` → `undefined`, `summarize().dayName` → "자유 운동" | `FW1 완료 화면·기록 탭` 2개 |
| 자유 운동(가슴 6세트, 10시간 전) → Push `penalized` / 유산소만 → 감점 없음 / `weeklyVolume`·`muscleRecovery` | `FW1 판정 — 직전 자유 운동의 24시간 회복 감점 (R18)` 3개 |
| 주차형 `nextWeeklyDay` 그대로, `weekStreak`·`workoutOrdinal`·`completedCount`, `healthWorkoutFrom` → 러닝 | `FW1 세는 것` 3개 |
| (리뷰) 하체 줄을 먼저 넣은 자유 운동 뒤 하체 가드 | `FW1 Day 순서·하체 가드는 움직이지 않는다` |
| 홈 카드: plan·Day 공백·오래 안 한 줄·복귀 없음, 진행 중 이어 하기 | `homeModel.test.ts` `FW1 자유 운동 카드` 3개 |
| 속성: FW0, `nextDayId`는 `free`를 내지 않는다 | `properties.test.ts` `자유 운동은 과거 판정을 바꾸지 않는다 (FW0)` 3개, `루틴 Day id는 자유 운동 id와 겹치지 않는다` |
| FW2 스캔 4개 | `app-scans` `자유 운동 FW2 (#155)` — 시트 줄, 가볍게·왜 숨김, 빈 상태 + 종목 추가, `addChoices` 키 한 번 + 칩 없음, 제목 `sessionDayName` |
| (지휘자 결정) "free"가 화면 글자에 나오지 않는다 | `app-scans` `화면 코드는 dayId를 글자로 쓰지 않는다 …`, `freeWorkout.test.ts` `화면 이름: …` |
| (지휘자 결정) 조사 으로/로 | `korean.test.ts` 14개("자유 운동"·"Day 1 — Push"·"Push 축소"·"Day 3" 등) |

수정표 밖: `scripts/app-scans.test.mjs` `종목 추가는 목록 시트 맨 아래 하나(+ #155 …)` — `title="종목 추가"` 1개 → 3개(PLAN FW2가 빈 상태·카드 아래 버튼을 더한 기계적 결과, 둘 다 같은 시트를 여는지 함께 본다). `지난 기록 보기·편집 HV2` 의 Day 바꾸기 설명 줄 — `{title}로` → `{title}{directionParticle(title)}`(지휘자 결정).

### "free"를 글자로 보이던 곳 (지휘자 결정 — 모두 `sessionDayName`/`sessionDayOf`)

| 자리 | 전 | 후 |
|---|---|---|
| `src/core/history.ts` `summarize` (기록 탭 날 카드 제목) | `day ? dayTitle(day) : session.dayId` | `sessionDayName(routine, dayId)` |
| `src/app/(tabs)/history.tsx:110` 루틴이 없을 때 | `dayName: s.dayId` | `sessionDayName(undefined, s.dayId)` |
| `src/app/(tabs)/analysis.tsx:53` 운동별 줄 이름 | `findDayForRecord(…)?.name ?? dayId` → "트레드밀 · free" | `sessionDayOf(…)?.name ?? dayId` → "트레드밀 · 자유 운동" |
| `src/app/workout.tsx:197` 머리줄·마치기 시트·완료 화면·공유 | `day ? dayTitle(day) : workout.dayId` | `sessionDayName(shownRoutine, workout.dayId)` |
| `src/home/homeModel.ts:266` "왜 이 운동이에요?" 점수 줄 | `findDayForRecord(…)?.name ?? s.dayId` | `sessionDayName(routine, s.dayId)`(제안 점수에는 `free`가 없지만 같은 함수로) |

grep: `src/app`·`src/home`·`src/session`·`src/records`에서 `dayId`를 `??`·`:`의 대체 글자로 쓰는 줄 — 위 다섯 곳뿐이었다. 스캔이 `findDayForRecord` 직접 조회와 `?? dayId`·`dayName/title … dayId`를 막는다.

### 결함 복원 표 (백업 → 결함 → 해당 테스트 → 되돌림 → `cmp` 같음)

| # | 되살린 결함 | 빨간 테스트 |
|---|---|---|
| F1 | 열린 세션 `free` 분기 지움(`homeCardState`) | `열린 세션 FREE·고른 값 없음 …`, homeModel `진행 중 자유 운동 …` |
| F2 | 고른 값 `free` 분기 지움(`displayDay`) | homeCardState 3개, homeModel 1개 |
| F3 | `startWorkout` 복귀 무시 지움 / 디로드 무시 지움 | `14일 넘은 공백 + applyReturn true …` / `deload true …` |
| F4 | `lastMajor` 자유 운동 분기 지움 | `가슴 루틴 줄 6세트 자유 운동이 … penalized` |
| F5 | `previousSameDay` 자유 운동 분기 지움 | `previousSameDay(자유 운동) → undefined …` |
| F6 | 홈 `hasReturn`·`plan` 자유 운동 조건 지움(각각) | `고른 값 FREE → 카드 …` |
| F7 | 홈 `gapNotice`·`staleLine` 자유 운동 조건 지움(각각, 변이 생존에서 찾아 테스트를 더한 뒤) | `예전 자유 운동(20일 전) + …` |
| F8 | `sessionDayName`의 `FREE_DAY` 분기 지움 | `화면 이름: …`, `summarize(자유 운동).dayName …` |
| F9 | `daysSinceDay` 자유 운동 제외 지움 | `하체 줄(@d3)을 먼저 넣은 자유 운동은 …` |
| W1 | 자유 운동 카드에서 가볍게 하기 다시 보임 | 스캔 `자유 운동 카드에서 가볍게 하기·… 숨김` |
| W2 | `addChoices` 키 중복 허용 | 스캔 `addChoices가 키로 한 번만 …` |
| W3 | 다른 Day 시트 줄 `selected` 고정 | 스캔 `다른 Day 시트 맨 아래 …` |
| W4 | "추가 종목" 칩을 자유 운동에도 | 스캔 `addChoices가 키로 한 번만 …, 칩 없음` |
| W5 | 운동 화면 제목을 `day.name : workout.dayId`로 | 스캔 `운동 화면 Day = sessionDayOf …`, `화면 코드는 dayId를 글자로 …` |
| W6 | 기록 탭 `dayName: s.dayId` / 분석 `findDayForRecord` | 스캔 `화면 코드는 dayId를 글자로 …` — **처음에는 `dayName: s.dayId`를 놓쳤다**(정규식이 콜론 두 개를 요구). 정규식을 고친 뒤 잡힘 |
| W7 | Day 바꾸기 설명 `{title}로` 되돌림 / 조사 함수 ㄹ·숫자 분기 지움 | 스캔 HV2 Day 바꾸기 / `korean.test.ts` |
| P1 | `weeklyVolume` 주 날짜 거르기 지움 | FW0 `그 전 주의 weeklyVolume이 같다` |
| P2 | `pastRecords`가 뒤 세션도 셈 | FW0 속성은 **못 잡았다**(이 골든 데이터로는 회차가 `WEIGHT_FINDING_RECORDS`·`NOVICE_RECORDS` 경계를 넘지 않는다) — `v26`·`v27`·`v29cProgression` 골든 6개가 잡는다. FW0은 자유 운동 쪽 불변을 본다 |
| P3 | `nextDayId`가 `free`를 낸다 | `nextDayId는 어떤 taken에서도 free를 내지 않는다` |

모두 되돌린 뒤 `cmp` 같음, `git status` 깨끗.

### 변이 테스트

`npm run mutation`은 여전히 dry-run에서 죽는다(제약 1). ⓪d처럼 **커밋하지 않은 임시 설정**(vitest include를 `src/core`·`src/home` 테스트로, json 보고서만)으로 바뀐 파일을 하나씩 돌렸다. 임시 파일은 지웠다. `derive.ts`(리뷰 반영 한 줄)는 `v112.test` 소스 스캔이 계측된 코드에서 깨져(⓪d와 같다) 돌리지 않았다 — 결함 복원 F9가 그 줄을 본다. `korean.ts`는 새 함수라 결함 복원 W7로 대신했다.

| 파일 | 점수 | 잡음 | 살아남음 | 테스트 없음 | 바뀐 줄에서 살아남음 |
|---|---|---|---|---|---|
| freeWorkout.ts | 95% | 20 | 1 | 0 | 1 → 0(`isBuffer` — `FREE_DAY` 전체 값 테스트로 보강) |
| dayChoice.ts | 95% | 62 | 3 | 0 | 0 |
| consistency.ts | 88% | 119 | 16 | 0 | 0 |
| history.ts | 88% | 101 | 13 | 1 | 0 |
| suggestNextDay.ts | 85% | 217 | 38 | 1 | 2(옮긴 줄) |
| homeModel.ts | 86% | 242 | 32 | 7 | 2 → 0(163·164 — 옛 자유 운동 기록 테스트로 보강) |

- `dayChoice.ts:42` `pickedDayId === null` → false: `findDay(routine, null)`이 없어 제안으로 돌아간다(같은 값 변이, 옛 줄).
- `suggestNextDay.ts:80·82`: `majorMuscles` 몸통을 `majorOf`로 옮긴 옛 줄(`total === 0`, `>=` 경계) — 식은 그대로다.
- `consistency.ts:63·64`: `previousSameDay`의 옛 거르기 줄(이번에 넣은 `isFreeSession` 줄은 잡힘).
- 점수는 보강 전 값이다(보강 뒤 다시 돌리지 않았다).

### 시안과 다른 곳 (지휘자 결정만)

| 무엇 | 시안·PLAN | 구현 | 까닭 · 누가 |
|---|---|---|---|
| 분석 › 운동별 `@free` 유산소 줄 이름 | PLAN 표에 없음(화면 검증 "어떻게 보이나"만) | "트레드밀 · 자유 운동"(전에는 "트레드밀 · free") | 날 글자 "free"를 화면에 보이지 않는다 — **지휘자 결정**. 같은 이름 함수로 다른 자리(위 표)도 |
| 자유 운동 기록의 "기록의 Day 바꾸기" 시트 설명 | #156 원문 "{Day}로 시작했지만" → "자유 운동로" | 받침으로 고른다 — "자유 운동으로", "Day 1 — Push로", "Push 축소로", "Day 3으로". 확인 창 "(으)로"는 PLAN 24.5대로 | **지휘자 결정**. 그림 `compare-155-dayfix.png`·`-dark.png`(시안 소스 `history-156.html?part=free`) |

24.5의 차이(머리줄 휴식 버튼은 근력 세트가 있을 때만 등)는 PLAN대로다.

### 실기기 확인 목록 (지휘자가 한다 — 라이트·다크 둘 다)

1. 오늘 → 다른 Day → 시트 끝까지 스크롤: 맨 아래 "루틴 없이 › 자유 운동 · 종목을 직접 골라 넣어요"(일반·주차형·짧은 운동일 있는 루틴)
2. 자유 운동을 고른 오늘 카드: 제목 "자유 운동", 설명 줄, 부위 칩 없음, "운동 시작" + "다른 Day"가 한 줄을 다 씀(가볍게 없음), 복귀 말풍선 없음
3. 운동 시작 → 빈 상태("어떤 운동을 할까요?" + 종목 추가) → 종목 추가 › 유산소 › 러닝 → 30분 완료 → 마치기(시트 제목 "자유 운동") → 운동 저장 → 완료 화면(지난번 비교 없음, 다음 운동 = 원래 차례)
4. 기록 탭 날 카드 제목 "자유 운동", 이번 주 점·연속 주가 하나 늘어남, Apple 건강에 러닝으로(주의: 카탈로그 "트레드밀"은 건강 앱 매핑이 없어 '기타'로 간다 — 지금 규칙, 이번 범위 밖)
5. 진행 중 홈으로 → "하던 운동 이어 하기 · 자유 운동" → 이어서. 다른 Day 시트에서 자유 운동 줄 "진행 중"
6. 루틴 종목(사이드 레터럴, Day 1) 추가 → 미리 채운 무게가 Day 1 지난 기록 → 마친 뒤 다음 Day 1에서 프리필이 이어받나, 분석 › 운동별 추이에 그날, 회복 지도에 어깨 "방금"
7. 종목 2개 넣은 운동 화면: 카드 아래 "종목 추가"(보조 버튼), "추가 종목" 칩 없음, 하나씩·전체 보기
8. 종목 추가 시트 두 탭 — 주차형에서 같은 종목이 한 번씩
9. 루틴 운동 진행 중에 자유 운동 고르기 → 운동 시작 → 확인 창 셋(이어서/마치고 시작/버리고 시작)
10. 주차형: 자유 운동 뒤 오늘 카드 차례 그대로
11. 기록 탭 자유 운동 → 편집 → 기록의 Day 바꾸기("자유 운동으로 시작했지만 …") → Day 1 → 확인 창 → 제목 Day 1, 유산소는 그대로
12. 분석 › 운동별 `@free` 유산소 줄 "… · 자유 운동"
13. 글자 최대: 빈 상태·시트 줄 줄바꿈, hero 버튼
14. (사람 결정 2) 자유 운동 시작 → 종목 없이 마치기 → "운동 저장" 꺼짐 + "종목을 하나 이상 넣어야 저장할 수 있어요." → 운동 버리기. 홈에서 다른 Day 고르고 운동 시작 → 확인 창에 "마치고 시작" 없음(이어서 하기·버리고 시작). 종목 하나 넣으면 저장 켜짐

### 사람 결정 (2026-12-15, PR #166 — 리뷰 Important 둘)

| # | 무엇 | 결정 | 구현 |
|---|---|---|---|
| 1 | 직전 자유 운동의 24시간 회복 감점(§4 판정 출력이 바뀐다, R18) | **그대로 둔다** | 코드 변경 없음(`suggestNextDay` `lastMajor`) |
| 2 | 종목 0개 자유 운동을 저장하면 주간 점·연속 주·레벨에 센다 | **저장할 수 없다** — 운동 마치기 시트의 "운동 저장"을 끄고 이유 한 줄, "운동 버리기"만. "마치고 시작" 같은 다른 저장 길도 같은 규칙 | 판단은 `src/core/freeWorkout.ts` `canSaveWorkout` 하나. 저장 길 `store.finishSession`이 이것으로 막는다(마치지 않고 `undefined`). 마치기 시트: `{EMPTY_FREE_WORKOUT_NOTE}` "종목을 하나 이상 넣어야 저장할 수 있어요." + `운동 저장` `disabled`. 오늘 탭 진행 중 확인 창: 저장할 수 없으면 "마치고 시작" 없이 "이어서 하기"·"버리고 시작"만. 저장할 수 없을 때는 마치기 시트의 운동 메모 칸도 두지 않는다 — 적은 글이 버리기와 함께 사라지지 않게(`/code-review high` Important). 마칠 때만 묻고 이미 저장된 기록(`endedAt` 있음)은 보지 않는다 — `isCompleted`·세는 기준은 그대로 |

테스트: `freeWorkout.test.ts` `종목 0개 자유 운동은 저장할 수 없다` 2개, `app-scans` `종목 0개 자유 운동은 저장하지 않는다` 3개(저장 길·마치기 시트·마치고 시작). 결함 복원 5건(판단에서 종목 수 조건 지움 / `finishSession` 막기 지움 / `disabled` 지움 / "마치고 시작" 조건을 늘 참으로 / 메모 칸 조건 지움) — 모두 빨강, 되돌린 뒤 `cmp` 같음. README "기록의 정확성" 자유 운동 줄에 한 문장 더했다.

### 남은 위험 · 리뷰어에게

- (리뷰 Important → 사람 결정 1) 직전 자유 운동의 24시간 회복 감점 — 그대로 둔다.
- (리뷰 Important → 사람 결정 2) 종목 0개 자유 운동 저장 — 막았다(위 표). 종목을 넣었다가 세트를 하나도 안 끝내고 저장하는 것은 루틴 운동과 같은 규칙이라 막지 않는다.
- (리뷰 Nit) 주차형 루틴에서 자유 운동 기록의 Day 바꾸기 시트는 모든 주차 Day가 나온다(`FREE_DAY`에 주차가 없다 — 전에도 모르는 Day면 같았다).
- (리뷰 Nit) "자유 운동에는 줄일 계획이 없다"를 화면(`index.tsx`)·홈(`homeModel`)·시작(`startWorkout`)이 각자 `FREE_DAY_ID`로 본다. 한 플래그로 모으지 않았다.
- 주차형에서 직전 세션이 자유 운동이면 주차 무게 옮기기(`weekShift`)가 없다(`findDayForRecord`가 `free`를 모른다) — 일반 프리필은 그대로.

### 실행 결과

- `npm run check` 통과(흔적·경계·린트·knip·타입·테스트·번들) — `Test Files 125 passed (125)`, `Tests 2360 passed (2360)`
- `npm run typecheck` 통과, `git rev-list --count main..HEAD` = 6(이 기록 커밋 전)
- 사람 결정 반영 뒤: `npm run check` 통과 — `Test Files 125 passed (125)`, `Tests 2365 passed (2365)`, `git rev-list --count main..HEAD` = 9(리뷰 반영 커밋 포함)
- 리뷰(`/code-review high`, 사람 결정 커밋): Important 1 고침(메모 칸). Nit 2 — "마치고 시작"의 조기 반환은 지웠다(조건이 이미 막는다, 세션이 사라진 경우 예전처럼 시작), `finishSession`이 막힘과 없음을 같은 `undefined`로 돌려주는 것은 두 화면이 먼저 버튼을 끄거나 빼서 그대로 두었다
