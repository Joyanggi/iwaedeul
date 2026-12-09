# PLAN v2.7 — 개인 루틴·식단을 사용자 데이터로 옮기고 코드에서 지운다

작성 2026-12-09, Claude Opus 5.5(설계자 겸 설계 검토자). 근거: **이슈 #102**(구조 변경, 사람이 방향 승인). **사람이 정할 것 8건 2026-12-09 사람 확정(11.1).**
전제: PLAN v2.6(주차형 루틴, `Joyanggi/weekly-routine` `c03b54e`)이 머지된 뒤 구현한다. v2.6의 `targetRir`(줄), `isWeeklyRoutine`, `DEFAULT_ROUTINE_RULES`, `defaultLineFor`의 선택 인자 `bundled`를 쓴다.
작업 ID **PD**. 테스트 픽스처의 종목·숫자는 지어낸다(PD0·PD1). 앱 주인의 실제 짐박스 루틴은 PR① 안에서만 한 번 검사하고 PR②에서 코드와 함께 지운다.

## 0. 핵심 결정

| # | 결정 | 이유(코드 근거) |
|---|---|---|
| 1 | **id를 바꾸지 않고 소유만 넘긴다.** 루틴 `physique-v2.4`·`gymboxx-jeongja-v3`, Day `d1`·`gymbox-push`…, 종목 `gymbox-*`, 식단 `cut-1800-u`… 그대로 | 기록 라인 키 `종목@Day`가 세션 entry에 **저장돼 있다**(`types.ts:271` `recordKey`). 기구 메모·무게 단위(`exerciseNotes`의 키가 recordKey), 식단 날의 `planId`도 저장값이다. id를 바꾸면 이 셋을 전부 다시 써야 하고, 다시 쓴 세션 전체가 서버로 다시 올라간다. 접두사 `user-`·`custom-`는 **새로 만드는 id**가 겹치지 않게 하는 규칙이다(`routineEdit.ts:193` `uniqueId`). 소유 판정은 접두사가 아니다: 루틴·식단은 "번들 id 목록에 없음"(`syncPlan.ts:20~22`), 종목은 `custom: true`(`syncPlan.ts:98`) |
| 2 | **"옮기기"는 대부분 코드에서 지우는 일이다.** 데이터는 이미 기기 DB 행이다 | 번들은 설치 때 DB로 복사된다(`records.ts:42~73` `seedNewInstall`·`installGymbox`). 화면·판정은 DB 행을 읽는다. 동기화에서만 빠져 있다. 그래서 번들 id 목록을 지우면 그 행은 사용자 행이 된다. 행을 다시 써야 하는 것은 둘뿐이다: 짐박스 모양 루틴(`program: 'gymbox-v3'`)과 `gymbox-*` 종목(`custom` 없음) |
| 3 | **앱 주인 기기를 판별하지 않는다.** 행이 있는 기기에서 모양으로 판별해 바꾼다 | 옮길 행은 예전 버전을 설치한 기기에만 있다. 새 설치에는 처음부터 없다. "기록이 있는 기기" 같은 추정은 틀릴 수 있고, 틀리면 앱 주인 데이터가 빠진다 |
| 4 | **짐박스 루틴은 주차형이 아니라 일반 루틴으로 옮긴다.** 적응 2주는 PR② 머지 전(2026-12-20)에 끝난다 | 남는 모양은 "정규 주 반복"이고, 그것이 일반 루틴이다. v2.6 10절의 "적응 뒤 정규 주를 계속 반복하는 선택 필드"는 **필요 없다**(5.1) |
| 5 | **짐박스 증량 규칙은 지우지 않고 데이터에 다시 건다.** 줄의 `targetRir`(v2.6 필드) + 루틴의 `adaptationUntil` 하나 | 짐박스 분기는 RIR 범위·B그룹 판정·자동 증량 안 함·적응 기간 보류다(`progression.ts:89~130`). 지우면 2026-12-07 이후 짐박스 세션의 과거 판정이 바뀐다(R18). 조건을 `routine.program === 'gymbox-v3'`에서 "이 줄에 목표 RIR이 있다"로 바꾸면 판정은 같고, 다른 사용자도 목표 RIR을 정해 쓸 수 있다 |
| 6 | **요일 계획·주 횟수 전환·기구 체크리스트·힙 쓰러스트 스위치는 지운다.** 지금 고른 값만 변환할 때 루틴에 굳힌다 | 요일 계획은 README "제안 로직에 요일 개념이 아예 없습니다"의 예외였다. 예외를 없애면 결정이 그대로 선다. 사람 결정 11절 2·3·4 |
| 7 | **변환은 순수 함수 하나(`upgradeLegacyData`)다.** 부팅·복원 파싱·동기화로 받은 뒤에 같은 함수를 건다 | 옛 백업(Gist 포함)이 언제든 복원될 수 있다. 플래그가 아니라 모양으로 판별하니 몇 번 걸어도 같다 |
| 8 | **소유가 바뀐 행은 기기마다 첫 동기화 한 번만 서버 쪽을 따른다**(전체 받기 + 장부 없는 행은 서버 값) | 옛 버전 기기는 이 행을 "동기화 안 함"으로 건너뛰며 커서를 넘긴다. 나중에 업데이트하면 다른 기기가 먼저 올린 값을 영영 못 받고, 자기 값으로 덮는다(3.6) |
| 9 | `PERSONAL_DIET_PLAN`은 지우지 않는다 | 개인 데이터가 아니다. 항목 없는 빈 플랜(`id: 'personal-meals'`, `dietMeals.ts:3`)이고, 새 날의 음식 기록이 이 id를 쓴다(`diet.tsx:54`). id는 이미 많은 `DietDay.planId`에 저장돼 있다. 감량 1,800은 `diet-plans.json`의 플랜 4개다 |

## 1. 지금 구조

| 데이터 | 코드 | DB에 들어가는 때 | 동기화 | 쓰임 |
|---|---|---|---|---|
| 피지크 v2.4 루틴 | `src/data/routine-v2.4.json` → `BUNDLED_ROUTINE`(`seed.ts:28`) | 새 설치(`records.ts:45`) | 빠짐(`syncPlan.ts:20`) | 루틴 1개. 종목은 일반 카탈로그(`exercises.json`)라 **종목은 옮길 것이 없다** |
| 짐박스 v3 루틴 | `GYMBOX_ROUTINE`(`gymbox.ts:147`) | 새 설치·업데이트 한 번(`records.ts:45·65`, `gymboxInstalled` 기기 키) | 빠짐 | `program: 'gymbox-v3'`. 정규 Day 4개 + 주 2·3회용 Day 3개(`fallbackDays`, `recordDayId` 없음) |
| 짐박스 기구 41개 | `GYMBOX_CATALOG`(`gymbox.ts:59`, 기구 21 + 대체 20) | 같은 때(`records.ts:47·71`) | 빠짐(`syncPlan.ts:21`, 그리고 `custom` 아님 `:98`) | 헬스장 기구 이름·큐. 부위 정보(`catalog`) 없음 |
| 감량 1,800 등 식단 4개 | `src/data/diet-plans.json` → `BUNDLED_DIET_PLANS`(`seed.ts:39`) | 새 설치, 식단 플랜이 없을 때(`records.ts:48·68~70`) | 빠짐(`syncPlan.ts:22`) | **새 날에는 쓰지 않는다.** 그 플랜으로 기록한 지난 날의 열량·끼니 판정과 내보내기 제목(`exportMarkdown.ts:97`)에만 쓰인다 |
| 짐박스 설정 | `gymboxFrequency`·`gymboxHipThrust`·`gymboxMachineChecklist`(동기화됨), `gymboxInstalled`(기기 전용) | 사용자가 고를 때 | — | 요일 계획·세트 수·체크리스트 |

번들 루틴은 편집하면 복사본(`user-`)을 만든다(`RoutineEditor.tsx:27`). 그래서 기기의 번들 행은 코드 상수와 같다.
번들 JSON은 2026-11-04 이후 바뀌지 않았고(git), 네이티브 앱은 시드를 다시 넣지 않는다. 기기마다 같은 행을 갖고 있다.

## 2. 기록 연결 — 무엇이 끊기지 않는가

| 쓰임 | 키 | 바뀌는가 |
|---|---|---|
| 프리필·증량 판정(`prefill.ts` `sessionsForRecord`, `progression.ts`) | entry의 `recordKey`(저장값) | 아니다. 종목·Day id를 그대로 둔다 |
| 차트·PR·분석(`analysis.ts`, `pr.ts`) | `recordKey` | 아니다 |
| 기구 메모·무게 단위 | `exerciseNotes.recordKey` | 아니다 |
| 과거 세션의 계획 줄 찾기(`routineExerciseOfEntry` → `findDayForRecord`) | 세션 `dayId` → 루틴의 `days ∪ fallbackDays ∪ retiredDays` | 아니다. 짐박스 변환은 **원래 있던 Day id를 하나도 버리지 않는다**(정규로 안 쓰는 Day는 `retiredDays`, PD1). 속성으로 잠근다 |
| 복귀 판정(공백) | 세션 날짜 | 아니다. 다만 짐박스는 "이 루틴 세션만" 보던 범위가 사라져 전체 세션을 본다(6절 바뀌는 것) |
| 지난 식단 날 | `DietDay.planId` → 플랜 행 | 아니다. 플랜 행을 지우지 않고 소유만 넘긴다 |
| 활성 루틴 | 설정 `activeRoutineId` | 아니다 |

접두사에 기대는 코드 두 곳만 고친다.
- `records.ts:155` `writeCustomExercise`: "`custom-`로 시작" 검사 때문에 `gymbox-*` 내 종목의 이름 변경이 막힌다. **새 행은 `custom-`만, 이미 `custom: true`인 행은 그 id 그대로 고칠 수 있게** 바꾼다. 삭제(`deleteCustomExercise`)는 이미 `custom` 플래그만 본다.
- `RoutineExerciseSheet.tsx:232`: `gymbox-` 접두사로 검색 순위를 낮추던 조건을 지운다. 짐박스 기구는 다른 한국어 내 종목과 같은 순위(2)가 된다.

## 3. 한 번 옮기기

### 3.1 하는 일

| 단계 | 하는 일 | 어디서 |
|---|---|---|
| ① 변환 | 짐박스 모양 루틴 → 일반 루틴(5.2). `gymbox-*`이고 `custom`이 아닌 종목 → `custom: true`(다른 필드 그대로) | 순수 함수 `upgradeLegacyData`(PD1) |
| ② 소유 전환 | 번들 id 목록에서 짐박스(PR②)·피지크·식단(PR③)을 뺀다 | 코드 변경. 데이터에 쓰는 것 없음 |
| ③ 첫 동기화 | 로그인한 기기는 소유가 바뀐 뒤 첫 동기화를 "전체 받기 + 서버 우선(장부 없는 행)" 한 번으로 돈다 | `ownedDataVersion` 기기 설정과 동기화 메타 `adoptRemote`(PD2) |

세션·세트·기구 메모·식단 날·다른 설정은 **어느 단계에서도 쓰지 않는다.**

### 3.2 언제

- **부팅:** `refreshRecords`(`store.ts:36`)가 지금 `needsGymboxInstall`을 보는 자리에서 `records.applyLegacyUpgrade(db)`를 부른다. 읽은 표에 `upgradeLegacyData`를 걸어 바뀐 행이 있으면 쓴다.
- **동기화로 받은 뒤:** 받은 행이 있으면 `refreshRecords`가 다시 돈다. 옛 버전 기기가 올린 짐박스 모양 복사본(`user-` id에 `program`이 남은 포크, `RoutineEditor.tsx:27` `forkRoutine`이 펼쳐 복사)도 여기서 바뀐다.
- **복원:** `parseBackup`의 보정 단계(`backup.ts:275`, 지금 `repairLegacyRoutine` 자리)에서 검증 **전에** 건다. 보정된 파일이 그대로 복원되고 `importBackup`의 내용 지문 비교도 보정된 파일 기준이다(지금 방식 그대로).
- **미룬다:** 진행 중 세션이 있으면 부팅 변환을 건너뛰고 다음 `refreshRecords`에 한다. 진행 중 세션의 Day는 `findDay`로 찾는데(`derive.ts:128`) `retiredDays`를 보지 않는다. `writeRoutine`이 열린 세션에서 루틴을 바꾸지 않는 규칙(`records.ts:124`)과 같다.

### 3.3 멱등성

모양으로 판별한다(`program === 'gymbox-v3'`인 루틴, `gymbox-`로 시작하고 `custom !== true`인 종목). 바꾼 뒤에는 두 조건이 모두 거짓이다.
- 속성: 아무 표 `t`에서 `upgradeLegacyData(upgradeLegacyData(t).tables).changed`가 비어 있고 표가 같다.
- 버전 표시(`ownedDataVersion`)는 ③ 첫 동기화를 한 번만 걸기 위한 것이다. 변환 자체는 이 값을 보지 않는다.

### 3.4 옮기기 전 백업과 중간 실패

| 경우 | 처리 |
|---|---|
| 쓰는 중 실패 | 바뀐 행·`ownedDataVersion`·동기화 메타·원본 보관을 **한 트랜잭션**에 쓴다. 실패하면 되돌아가 옛 모양 그대로 남고, 다음 `refreshRecords`에 다시 한다. 그 사이 옛 모양 짐박스 루틴은 일반 루틴처럼 돈다(주 2·3회 Day가 "짧은 운동일"로 보인다). 기록은 쓰지 않으므로 잃지 않는다 |
| 변환 결과가 검증에 실패 | 그 루틴은 쓰지 않고 옛 모양으로 둔다. 버전도 올리지 않는다. PR①이 앱 주인의 실제 짐박스 루틴으로 검증 통과를 잠근다 |
| 자동 백업 | 같은 트랜잭션에서 **바꾸기 전 행**(루틴·종목)을 기기 전용 설정 `legacyOriginals`(`{ at, routines, exercises }`)에 넣는다. `SYNC_BOOKKEEPING_KEYS`에 더해 백업 파일·지문·동기화에서 뺀다(`backup.ts:106`, `syncPlan.ts:24`). 이미 값이 있으면 id별로 **처음 원본을 남기고** 새 id만 더한다(나중에 받은 옛 모양 포크가 앞선 원본을 덮지 않게). 짐박스 루틴 + 기구 41개로 수십 KB다. 읽는 코드는 두지 않는다. 변환에 결함이 나오면 핫픽스가 이 값에서 다시 변환한다 |
| 전체 백업 | 실기기 확인 첫 단계가 "업데이트 전 백업 JSON 내보내기"다(7.3). 옛 Gist 백업도 그대로 복원된다(3.7) |
| 원본 정의 | 번들은 코드였다. PR② 직전 커밋의 `gymbox.ts`, PR③ 직전 커밋의 `routine-v2.4.json`·`diet-plans.json`이 원본이다. DEV-RECORD에 두 커밋 해시를 적는다 |

### 3.5 누가 옮기나 — 앱 주인 기기 판별

판별하지 않는다(0절 3). 예전 버전을 설치한 다른 기기(테스트 기기)에서도 같은 행이 그 기기 사용자의 루틴·종목·식단이 된다. 지우지 않는다. 쓰지 않는 루틴은 루틴 화면에서 지울 수 있다(활성이 아니고 기록이 없을 때, `records.ts:142`).
범위 제외: "참조 없는 옮긴 행 자동 삭제". 판단이 틀리면 앱 주인의 데이터가 사라지는 쪽이라 하지 않는다.

### 3.6 동기화 — 첫 업로드와 다른 기기의 옛 상태

**문제.** 기기 A가 새 버전으로 옮겨 올린 뒤 루틴 이름을 고쳤다. 기기 B는 옛 버전이라 그 행을 `not-synced`로 건너뛰고(`syncEngine.ts:68` `filter(isSyncedRemote)`) 커서를 넘긴다.
B를 업데이트하면 B도 같은 행을 옮긴다. 증분 받기는 커서 뒤만 보니 A의 행을 다시 받지 않는다. B의 행은 장부(`sync_ledger`)가 없어 "로컬 변경"으로 남고(`syncPlan.ts:159`) 올라가 **A의 수정을 덮는다.**

**설계(PD2).**
- 기기 설정 `ownedDataVersion`(기기 전용. `SYNC_BOOKKEEPING_KEYS`에 더해 백업과 동기화 둘 다에서 빠진다, `syncPlan.ts:24`). PR②에서 1, PR③에서 2.
- 부팅 변환 트랜잭션에서 `ownedDataVersion < OWNED_DATA_VERSION`이면 값을 올린다. 계정이 연결돼 있으면(`readSyncMeta`) 동기화 메타에 `adoptRemote: true`, `cursor: null`을 쓴다. 연결이 없으면 값만 올린다(나중에 연결할 때는 기존 `joinCase`가 처리한다).
- `runSyncCycle`(`syncEngine.ts:61`): `replaceRemote`가 있으면 그것이 이기고 `adoptRemote`는 지운다(복원 = 이 기기가 정답). 아니면 `adoptRemote`일 때 `cursor: null`로 전체를 받는다.
  `planPull`(`syncPlan.ts:144`)에 선택 인자 `adoptTables`를 더한다. `routines`·`exercises`·`dietPlans` 행이고 **이 키에 장부가 없으면** 로컬과 달라도 받은 값(삭제 포함)을 적용한다. 장부가 있는 키는 지금 규칙 그대로다. `finishCycle`이 `adoptRemote: false`로 끝낸다.
- 장부 없는 키가 서버에 있는 경우는 소유가 바뀐 행뿐이다. 사용자 루틴·내 종목 id는 무작위(`uniqueId`)라 다른 기기와 겹치지 않고, 한 번 올린 행은 장부가 있다. 세션 표는 이 규칙을 타지 않는다.
- 서버에 없는 키는 장부가 없어 평소처럼 올라간다. 그래서 **먼저 옮긴 기기의 값이 서버에 남고, 늦게 옮긴 기기는 그 값을 받는다.** 두 기기가 손대지 않았으면 변환이 결정적이라 두 값이 같다.

**계정 기록 받기(download)의 참조 보존.** 소유가 바뀐 뒤 `replaceRecords`(`syncStore.ts:175`)는 이 행들도 지운다. 아직 어떤 기기도 올리지 않았으면 받은 세션이 가리키는 루틴이 없다.
지운 뒤 받은 행을 쓰고 나서, **받은 세션의 `routineId`·`activeRoutineId`, 받은 식단 날의 `planId`, 받은 세션·루틴이 쓰는 내 종목** 중 비어 있는 id가 지우기 전 로컬에 있었으면 그 로컬 행을 다시 넣는다(장부 없음 → 다음 동기화에 올라간다). 참조되지 않는 로컬 행은 지금처럼 지운다.

**옛 버전 기기.** 새 버전이 올린 행을 `not-synced`로 건너뛴다. 자기 번들 복사본으로 계속 돈다. 옛 버전은 이 키를 올리지도 지우지도 않는다(`planPush`의 삭제는 `isSyncedKey`만, `syncPlan.ts:139`). 기록(세션)은 지금처럼 오간다.
옛 버전에서 짐박스 주 2·3회 Day로 운동해도 새 버전의 변환된 루틴이 그 Day를 `retiredDays`로 갖고 있어 기록이 찾아진다.

### 3.7 옛 백업 복원 (Gist 포함)

옛 백업에는 번들 행이 들어 있다(백업은 표 전체를 덤프한다, `backup.ts:162`). 웹 시절 백업도 피지크 루틴·식단 플랜 행을 갖고 있다.

| 백업에 든 것 | 처리 |
|---|---|
| 짐박스 모양 루틴, `gymbox-*` 종목(`custom` 없음) | `parseBackup`의 보정 단계에서 `upgradeLegacyData`(PD1). 백업 안의 `gymboxFrequency`·`gymboxHipThrust` 설정으로 변환한다. 보정 뒤 검증한다 |
| 피지크 루틴 `physique-v2.4` | 그대로 들어온다. PR③ 뒤에는 사용자 행이라 동기화된다 |
| 마일스톤 2 이전 백업(`fallbackDays[].recordDayId` 없음) | `repairLegacyRoutine`(`backup.ts:65`)이 `BUNDLED_ROUTINE.fallbackDays`에서 값을 가져오던 것을 **id 대응표 리터럴** `{ 'fallback-push': 'd1', 'fallback-pull': 'd2' }`(루틴 id `physique-v2.4`일 때만)로 바꾼다. 루틴 내용은 코드에 남지 않는다 |
| 감량 1,800 등 식단 플랜 | 그대로 들어온다 |
| 번들 행이 없는 백업(식단 플랜 없는 v2 백업 등) | 식단 날도 없다. 피지크 루틴은 모든 시대 백업에 있다(웹·네이티브 모두 설치 때 넣었다) |
| 로그인 상태에서 복원 | 지금처럼 `replaceRemote`로 계정을 백업으로 바꾼다(`importBackup.ts` `markSyncRestore`). `adoptRemote`보다 먼저다 |

`APP_ID` `"workout-tracker"`, `SCHEMA_VERSION` 3, Gist 파일 이름은 그대로다. 필드 추가(`targetRir`·`adaptationUntil`)는 하위 호환이다(`backup.ts:25~30` 원칙).
새 버전 백업을 옛 버전 앱이 복원해도 검증을 통과한다. 옛 검증은 새 필드를 모르고, 변환된 짐박스 루틴은 `fallbackDays`가 비어 있다.

## 4. 코드에서 지우는 것과 대체

| 지금 | 쓰는 곳 | 대체 | 작업 |
|---|---|---|---|
| `src/core/gymbox.ts` 전체 | 아래 5.3 표 | 5.3 | PD3 |
| `src/routine/GymboxProgram.tsx` | `routines.tsx:52~54` | 지운다. "이 루틴의 주간 계획" 접기도 지운다 | PD3 |
| `GYMBOX_ROUTINE`·`GYMBOX_CATALOG` 설치 | `records.ts:45·47·58~73`, `store.ts:38~41` | 짐박스 부분을 지운다. 식단 플랜 채우기는 PR③까지 남긴다(`needsGymboxInstall` → `needsDietSeed`, PR③에서 지운다) | PD3 |
| `GYMBOX_*` 동기화 제외 | `syncPlan.ts:2·20·21·32` | 지운다. `GYMBOX_INSTALLED_KEY`는 리터럴 `'gymboxInstalled'`로 `deviceSettingKeys`에 남긴다(옛 기기 키가 올라가지 않게. `seededRoutineRevision`과 같은 처리) | PD3 |
| `GYMBOX_CATALOG` 카탈로그 기본값 | `managedExercises.ts:9`, `scripts/export-catalog-baseline.mjs:38·44` | `BUNDLED_EXERCISES`만 | PD3 |
| `BUNDLED_ROUTINE` | `seed.ts:5·28`, `records.ts:6·45`, `syncPlan.ts:5·20`, `backup.ts:11·66·74`, `plans.tsx:11·48·49`, `RoutineEditor.tsx:8·25·27·79`, `gymbox.ts:3·156`(PD3에서 사라짐) | 규칙 기본값 → `DEFAULT_ROUTINE_RULES`(v2.6 5.3). 편집 → 복사본 없이 그 자리에서 저장. 줄 기본값 → `defaultLineFor(…, undefined, catalog)`. 백업 보정 → 3.7 리터럴. 동기화 → 목록에서 뺌. 시드 → 없음 | PD4 |
| `BUNDLED_DIET_PLANS`·`BUNDLED_DIET_REVISION` | `seed.ts:1·30~43`, `records.ts:48·68~70`, `syncPlan.ts:22` | 지운다. 식단 플랜 행은 사용자 행 | PD4 |
| `shouldResetActiveRoutine`(`seed.ts:11`), `shouldForkOnEdit`(`routineEdit.ts:247`) | 테스트만(`v116.test.ts:872`) | 지운다 | PD4 |
| `src/data/routine-v2.4.json`, `src/data/diet-plans.json` | `seed.ts`, `testFixtures.ts:1`, 테스트 | 테스트 픽스처로 옮긴다(사람 결정 5) | PD4 |
| `seedNewInstall`의 루틴·식단·`activeRoutineId` | `records.ts:42~52`, `store.ts:54`, `cloudSync.ts:163·176` | 종목 카탈로그만 넣는다(`installExerciseLibrary`) | PD4 |
| 첫 실행 "기본 루틴으로 시작" | `GettingStarted.tsx:60`, `index.tsx:277` | 지운다(PD5) | PD5 |
| 시드 해시 고정(`seedRevision.test.ts`) | 루틴·식단·종목 | 종목(`exercises.json`)만 남긴다 | PD4 |
| `DEFAULT_ROUTINE_RULES === BUNDLED_ROUTINE.rules` 고정 테스트(v2.6 5.3) | v2.6 | 지운다(v2.6이 #102에 넘긴 일) | PD4 |
| v2.6 WK0 골든의 `GYMBOX_ROUTINE` `describe` 블록 | `v26.test.ts` | 지운다(v2.6 3절이 정한 대로). 짐박스 경로의 과거 불변은 PD0이 맡는다 | PD3 |

남는 것(개인 데이터가 아님): `exercises.json`(일반 종목 29개와 큐), 운동 라이브러리, `PERSONAL_DIET_PLAN`(빈 플랜), 유산소 이름 표(`cardio.ts:4`, 옛 기록 이름 대응), `DEFAULT_ROUTINE_RULES`(알고리즘 값).
옛 데이터 변환(`legacyData.ts`)에는 **식별자와 변환 규칙만** 있다: 모양 표시 `'gymbox-v3'`, 접두사 `'gymbox-'`, 주 횟수별 Day id 표, 하체 부위 이름 4개, 날짜 `'2026-12-20'`. 기구 이름·세트·큐·식단 항목은 없다.

## 5. 짐박스 전용 분기

### 5.1 왜 주차형이 아닌가 (v2.6 10절 지적)

| | 주차형(1·2주 적응 + 3주 정규 + "마지막 주 반복" 새 필드) | 일반 루틴(채택) |
|---|---|---|
| 적응 | 머지 전에 끝난다(2026-12-07~20). 새 루틴에서 쓸 일이 없다 | 과거 판정만 지키면 된다 → `adaptationUntil`(5.4) |
| 위치 | 주차형은 마친 순서로 나아간다. 달력으로 이미 3주차인 앱 주인을 기록으로 계산하면 1주차 중간에 있다 | 볼륨 예산 제안(README §4) |
| 정규 주 반복 | 새 선택 필드가 필요하다 | 일반 루틴이 원래 그 모양이다 |
| 주 2·3회 변형 | 표현할 수 없다 | 지금 고른 횟수의 Day를 정규로(5.2) |

그래서 v2.6이 미뤄 둔 "마지막 주차 반복" 필드는 만들지 않는다. 주차형 프로그램을 끝낸 뒤 같은 주를 반복하고 싶은 사용자는 그 주의 Day로 일반 루틴을 만든다(범위 제외, 요청 없음).

**머지 조건:** PR②는 **2026-12-21 이후**에 머지한다. 그 전에 머지하면 적응 2주차의 세트 줄이기(`gymboxPlan`)가 사라져 정규 세트가 나온다.

### 5.2 변환 규칙 (`upgradeLegacyData`, PD1)

입력: 표 전체(루틴·종목·설정). 출력: `{ tables, changed: { routines: string[]; exercises: string[] } }`.

`program === 'gymbox-v3'`인 루틴마다:

| 항목 | 규칙 |
|---|---|
| 정규 Day | 설정 `gymboxFrequency`의 일정(`gymbox.ts:166~170`과 같은 표): 4(기본·그 밖의 값) `push·pull·lower·upper`, 3 `upper-a·lower·upper`, 2 `full-a·full-b`. id는 `gymbox-` + 이름이고 `days ∪ fallbackDays`에서 찾는다. 하나도 못 찾으면 지금 `days` 그대로(`gymbox.ts:175`와 같다). 순서는 표 순서 |
| 나머지 Day | `days ∪ fallbackDays`의 나머지는 **기록 유무와 상관없이** `retiredDays`로 옮긴다(기존 `retiredDays`에 이어 붙임). `fallbackDays = []` |
| 선택 줄(힙 쓰러스트) | `optional: true`인 줄은 설정 `gymboxHipThrust === true`일 때만 남긴다(지금 `gymboxPlan`이 빼는 것과 같다, `gymbox.ts:201`). 빼는 줄에 기록이 있으면 그 Day의 `retiredExercises`로. 그 Day의 `muscleSets`는 `deriveMuscleSets`로 다시 만든다 |
| 목표 RIR | 정규·보관 Day의 모든 줄에서 유산소가 아니고 `group !== 'core'`이고 `targetRir`이 없으면: 부위가 `대퇴사두근·햄스트링·대둔근·중둔근`이면 A `{3, 10}`, 그 밖 그룹 `{2, 3}`. 다른 부위는 `{1, 2}`. `gymboxManualWeight`(`gymbox.ts:218`)와 증량 RIR 범위(`progression.ts:124~126`)를 그대로 옮긴 것이다 |
| 적응 기간 | `adaptationUntil: '2026-12-20'`(옛 `GYMBOX_START` + 13일. 포크도 같은 날짜다. 옛 코드가 루틴과 상관없이 전역 날짜를 썼다) |
| 주간 목표 | `weeklySessions = days.length`(지금 홈 목표가 주 횟수였다, `homeModel.ts:245`) |
| 하체 가드 | `rules.lowerBodyDayId`가 정규 Day에 없으면(주 2회) `days[0].id` + `NO_GUARD_GAP_DAYS`(`finalizeRoutine` 6단계와 같다, `routineEdit.ts:167`) |
| 지우는 것 | `program` |
| 그대로 | id·이름·`muscleTargets`·나머지 `rules`·줄의 세트·반복·휴식·메모·`seedRevision`·`createdAt` |
| 결과 | `validateRoutine`(v2.6 V1~V5 포함)을 통과해야 쓴다 |

종목: id가 `gymbox-`로 시작하고 `custom !== true`인 행 → `{ ...row, custom: true }`. `catalog`는 더하지 않는다(부위 정보를 새로 만들면 얹은 종목의 부위 집계가 바뀔 수 있다).
설정은 쓰지 않는다. `gymbox*` 설정 행은 남는다(옛 버전 기기가 계속 읽는다. 새 코드는 변환에서만 읽는다).

### 5.3 분기별 처리

`judgesByRir(routine, line) = line.targetRir !== undefined && !isWeeklyRoutine(routine)` 한 함수를 `progression.ts`에 둔다(판정은 한 곳). 주차형은 v2.6 규칙(WK5 e1RM, 배너 숨김) 그대로다.
변환된 짐박스 루틴에서는 `core` 줄을 뺀 모든 줄이 참이라, 아래 바꿈은 짐박스에서 지금과 같은 결과를 낸다(PD0 골든이 증명).

| 지금(파일:줄) | 하는 일 | 처리 |
|---|---|---|
| `progression.ts:89~90` | 짐박스는 `core` 빼고 전부 판정(B 포함) | **일반화:** `judgesByRir ? group !== 'core' : group === 'A'` |
| `progression.ts:93` | 짐박스는 Phase 0 보류 없음 | **일반화:** `!judgesByRir && phase === 0 && …` |
| `progression.ts:121~123` | 날짜 없음·적응 3주 전·디로드·복귀면 보류(`gymbox-adaptation`) | **데이터:** `judgesByRir`이고 (`routine.adaptationUntil`이 있고 날짜가 없거나 그 날 이전) 또는 디로드·복귀면 보류. 사유 이름 `'adaptation'`, 문구 그대로 `정규 루틴에서 증량 검토`(`progression.ts:146`) |
| `progression.ts:124~128` | 하체는 RIR 3+ / 2~3, 그 밖 1~2. RIR 없으면 보류 | **데이터:** 줄의 `targetRir`. `max === 10`이면 보류 사유의 `maximum`을 비워 문구가 "RIR 3 이상"으로 같다 |
| `progression.ts:130` | 세트 무게가 다르면 보류 | `judgesByRir`일 때(그대로) |
| `progression.ts:211`, `prefill.ts:196` | 짐박스는 저장된 `plannedSets`로 판정 | `judgesByRir`일 때 |
| `prefill.ts:212` | 짐박스는 B그룹 안내 없음 | `judgesByRir`이면 없음 |
| `startWorkout.ts:38` `preventPrefillIncrease` | 짐박스는 프리필이 무게를 올리지 않는다 | `(line) => judgesByRir(routine, line)`. 앱은 제안만 한다(증량 문구는 그대로 보인다) |
| `startWorkout.ts:37` `setLimits`(`gymboxPlan`) | 적응 세트 줄이기·힙 쓰러스트 빼기 | **지운다.** 적응은 끝났고 힙 쓰러스트는 변환에서 굳혔다. `sessionFactory.ts`의 `setLimits` 인자도 지운다(호출부 없음). 저장된 옛 `plannedSets`·`generatedSets`를 읽는 코드는 남긴다(R7) |
| `startWorkout.ts:20~23`, `homeModel.ts:96~97` | 짐박스는 그 루틴 세션만 본다 | **지운다.** 일반 루틴처럼 전체 세션(6절 바뀌는 것) |
| `homeModel.ts:98·115·245·249`, `gymboxNextDay`·`gymboxSchedule` | 요일 계획 제안·주 목표 = 횟수·점수 숨김 | **지운다.** 볼륨 예산 제안, 목표 `weeklySessions`, 점수 표시(사람 결정 2) |
| `homeModel.ts:210` | 증량 배너 문구 `{무게}kg에서 최소 단위 검토` | 그 줄이 `judgesByRir`이면 같은 문구 |
| `index.tsx:208·269~287` | 적응 주차 문구·오늘 세트 수 | **지운다** |
| `workout.tsx:391~392` | RIR 안내 문구(적응·하체·상체) | **지운다.** v2.6 RIR 배지(`targetRir`)가 대신한다. 배지 문구 함수에 `max === 10` → `RIR a 이상`을 더한다. 하체 주의는 줄 메모에 이미 있다(`gymbox.ts:103~107`) |
| `workout.tsx:426` | RIR 입력칸 | `line.targetRir !== undefined`(v2.6의 `gymbox ∨ targetRir`에서 `gymbox`를 뺌) |
| `workout.tsx:459~460`, `WorkoutSummary.tsx:48~49` | 증량 조건 충족 문구(하체면 "발 상태") | `judgesByRir`이면 `반복수·RIR 조건 충족 · 기구 최소 단위로 증량 검토` 하나. 개인 신체 문구를 뺀다(문구만 바뀜, 판정 같음) |
| `exportMarkdown.ts:197` | RIR 줄 | `targetRir`이 있는 줄(v2.6에서 `gymbox` 빼기) |
| `exportMarkdown.ts:239·248` | B그룹 다음 줄·충족 문구 | `group === 'A' ∨ judgesByRir`. 문구 그대로 |
| `analysis.tsx:53` `includeB` | 짐박스는 B그룹 차트 | `phase >= 2 ∨` 루틴에 `judgesByRir` 줄이 있음 |
| `workout.tsx:588`, `CardioFields.tsx:12` | 짐박스 유산소 버튼(좌식 사이클·스텝밀) | **일반화(파생):** 최근 세션의 유산소 종류 최대 3개(최신순, 중복 없음)를 앞에 두고 `CARDIO_TYPES`를 잇는다. `recentCardioTypes(sessions)`를 `cardio.ts`에 둔다 |
| `GymboxProgram.tsx` 주 횟수·힙 쓰러스트·체크리스트 | 설정 화면 | **지운다**(사람 결정 3·4). 주 횟수는 변환 때 굳히고, 이후 바꾸려면 루틴 편집에서 Day를 고친다 |
| `RoutineExerciseSheet.tsx:232` | 짐박스 순위 | 지운다(2절) |
| `RoutineEditor.tsx:79` | 짐박스 줄 기본값 | `defaultLineFor(…, undefined, catalog)`(PD4와 같이) |
| `routineEdit.ts:137~140`, `validateRoutine.ts:94` | `recordDayId` 없는 짐박스 `fallbackDays` 허용 | **지운다.** 변환 뒤에는 없다. 복원은 검증 전에 변환한다(3.7) |
| `types.ts:32` `program` | 타입 | 지운다. `legacyData.ts`가 지역 타입으로 읽는다. `RoutineTemplate.adaptationUntil?: string`(YYYY-MM-DD, 포함)을 더한다 |
| v2.6 종목 시트 RIR 칸(주차형 Day만) | 편집 | **일반 루틴에도 보인다.** 변환된 루틴의 목표 RIR을 고치고, 새 줄에도 정할 수 있게. "반복 방식"은 주차형만 |

### 5.4 `adaptationUntil`

옛 짐박스 세션(2026-12-07~20)의 증량 판정을 지키는 값이다. 적응 2주차에는 75% 세트 배분에서 몇 줄이 계획 세트를 다 채운다(`gymbox.ts:204~213`). 그 줄은 지금 "정규 루틴에서 증량 검토"로 보류되는데, 이 값이 없으면 "증량" 또는 "RIR 기록 필요"로 바뀐다.
편집 화면에 두지 않는다. 날짜가 지나 새 세션에는 영향이 없다. 저장값인 이유: 판정 시점의 프로그램 단계라 파생할 곳이 없다(REVIEW §2 "시점에 의존하는 값").

## 6. 작업

### PD0 — 짐박스 경로 골든 (PD1~PD3보다 먼저 커밋)

- **진단:** PD3은 `progression`·`prefill`·`exportMarkdown`·세션 생성의 짐박스 분기를 데이터 조건으로 바꾼다. REVIEW §1.5-2, R8, R18에 걸린다. 일반 루틴은 v2.6 WK0 골든이 지킨다. 짐박스 경로는 지킬 증거가 없다.
- **설계:** `src/core/v27.test.ts`에 `describe('짐박스 경로 골든')`.
  - 지어낸 옛 모양 루틴 `LEGACY`(`program: 'gymbox-v3'`, Day id는 일정 표의 7개, 종목 id `gymbox-test-*`, 지어낸 이름). 줄: 상체 A·상체 B·하체 A(대퇴사두근)·하체 B(햄스트링)·`core`·`optional` 하나·대체가 있는 종목 하나. 설정 `gymboxFrequency` 4, `gymboxHipThrust` 없음.
  - 세션(`testFixtures`): 12-05(시작 전), 12-09(1주차, 줄인 세트), 12-16(2주차, 계획 세트를 다 채운 줄 포함), 12-23(정규: RIR 범위 안 → 증량 / RIR 없음 / 범위 밖 / 무게 섞임), 12-24 디로드, 2027-01-20 복귀, B그룹 증량, 대체 수행, 주 3회 Day(`gymbox-upper-a`) 세션 하나.
  - JSON 문자열로 고정: 세션별 `progressionVerdicts`, 내보내기(세션 부분 전문, `holdReasonText` 포함), `strengthRecordKeys`(includeB), 다음 세션의 `buildSession` entry(종목·세트 수·무게·반복. `plannedSets`·`generatedSets`는 뺀다), 마지막 세션의 `homeModel` 증량 배너 문구.
  - PR①: 지금 코드(`LEGACY` 그대로)로 계산해 고정한다. PR② 뒤: `upgradeLegacyData`를 건 루틴 + 일반 코드로 같은 값이 나와야 한다. 같은 파일·같은 기대값이고, 입력만 바뀐다.
- **검증:** PR①에서 통과. PR② diff가 기대값 문자열을 바꾸지 않는다(리뷰어가 diff로 본다).
- **범위 제외:** 홈 제안·요일 계획·주 목표(지우는 기능, 6절 바뀌는 것).
- **README 반영:** 없음.

### PD1 — 옛 데이터 변환 함수 (`src/core/legacyData.ts`, 순수)

- **진단:** 1절·3절. 부팅·복원·동기화가 같은 규칙을 써야 한다.
- **설계:** `upgradeLegacyData(tables: BackupTables): { tables: BackupTables; changed: { routines: string[]; exercises: string[] } }`. 규칙은 5.2. 던지지 않는다. 변환 결과가 `validateRoutine`에 걸리면 그 루틴은 원래대로 두고 `changed`에 넣지 않는다.
  `parseBackup`(`backup.ts:275`)은 `repairLegacyRoutine` 다음에 이 함수를 건다. 보정된 루틴·종목으로 `file`을 만든 뒤 검증한다. (PR①에서는 함수와 테스트만 넣고 연결은 PR②에서 한다. PR①은 동작을 바꾸지 않는다.)
- **검증:**
  - `LEGACY` → `validateRoutine` 통과, `program` 없음, `fallbackDays` 빈 배열, `adaptationUntil` `'2026-12-20'`, `weeklySessions` 4.
  - 주 횟수 4·3·2·없음·5 → 정규 Day가 표대로(5는 4와 같다). 2이면 하체 가드가 꺼진다.
  - 원래 Day id 7개가 모두 `days ∪ retiredDays`에 있다. 기록 없는 Day도 보관에 있다.
  - 목표 RIR: 상체 A·B `{1,2}`, 하체 A `{3,10}`, 하체 B `{2,3}`, `core`·유산소 없음. 이미 있는 `targetRir`은 그대로다.
  - 선택 줄: 힙 쓰러스트 설정이 참이면 남고, 아니면 빠진다. 기록이 있으면 `retiredExercises`에 있다. `muscleSets`가 맞는다.
  - `gymbox-test-*` 종목 → `custom: true`, 나머지 필드 같다. `gymbox-`가 아닌 종목·`custom`인 종목은 같은 객체다.
  - 세션·기구 메모·식단·설정은 입력과 같다(깊은 비교).
  - `user-` id에 `program`이 남은 포크도 바뀐다.
  - 백업 파싱: `LEGACY`가 든 백업 문자열 → `parseBackup`이 문제 없이 통과하고 바뀐 루틴을 돌려준다(PR②).
  - **(PR①에만)** 앱 주인의 실제 `GYMBOX_ROUTINE`·`GYMBOX_CATALOG`로 변환 → 검증 통과, 41개 모두 `custom`. 이 테스트는 PR②에서 코드와 같이 지운다.
  - **속성**(`properties.test.ts`):
    - (P1) 멱등: 아무 표에서 두 번 걸면 `changed`가 비고 표가 같다.
    - (P2) 기록 연결: 아무 표에서 변환 전에 `findDayForRecord(routine, s.dayId)`로 찾히던 모든 세션은 변환 뒤에도 찾히고, 찾은 Day의 그 종목 줄(`plannedInDay`)의 `muscle`·`group`·`repMin`·`repMax`가 같다(빠진 선택 줄은 `retiredExercises`로 찾힌다).
    - (P3) 변환은 `program`이 없는 루틴과 `gymbox-`가 아닌 종목을 건드리지 않는다.
- **범위 제외:** 설정 행 정리(5.2), 부위 정보 보강.
- **README 반영:** 없음(PD3에서 같이).

### PD2 — 소유가 바뀐 행의 첫 동기화 (PR②)

- **진단:** 3.6.
- **설계:** 3.6 그대로. 바꾸는 파일: `syncPlan.ts`(`planPull` 선택 인자), `syncEngine.ts`(`SyncMeta.adoptRemote?`, `runSyncCycle`), `syncStore.ts`(`finishCycle` 패치 필드, `replaceRecords` 참조 보존), `records.ts`(`applyLegacyUpgrade`: 변환 쓰기 + `legacyOriginals` + 버전 + 메타를 한 트랜잭션), `store.ts`(`refreshRecords`에서 호출), `backup.ts`(`SYNC_BOOKKEEPING_KEYS`에 `legacyOriginals`·`ownedDataVersion`).
  `OWNED_DATA_VERSION`은 `legacyData.ts`에 둔다(PR② 1, PR③ 2).
- **검증:**
  - `planPull(adopt)`: 장부 없는 루틴 키 + 받은 행 → 적용. 장부 있고 로컬이 바뀐 키 → 지금처럼 `local-change`. 장부 없는 키의 삭제 → 적용. 세션 표는 장부가 없어도 지금 규칙.
  - `runSyncCycle`: `adoptRemote`면 `pull(null)`. 끝나면 `adoptRemote` 거짓. `replaceRemote`가 같이 있으면 올리기 경로를 타고 `adoptRemote`를 지운다.
  - `applyLegacyUpgrade`: 연결된 기기에서 버전이 낮으면 메타에 `adoptRemote`·`cursor: null`, 버전 올림. 연결 없으면 버전만. 다시 부르면 아무것도 쓰지 않는다. 진행 중 세션이 있으면 아무것도 쓰지 않는다. 트랜잭션 중 실패(쓰기 예외 주입) → 표가 그대로다.
  - `legacyOriginals`는 바꾸기 전 행과 같고, `makeBackup` 결과와 `localSyncRows`에 없다.
  - `replaceRecords`: 받은 세션이 가리키는 루틴이 서버에 없고 로컬에 있으면 남고 장부가 없다. 참조 없는 로컬 사용자 루틴은 지워진다(지금과 같음). 식단 플랜·내 종목도 같은 규칙.
  - 두 기기 흉내(코어, 가짜 서버): A 변환·올림·이름 수정 → B(옛 모양 표, 커서는 A 업로드 뒤) 변환 → B 첫 동기화 뒤 B의 루틴 이름이 A의 것이고, B는 그 루틴을 올리지 않는다. 서버에 없을 때는 B가 올린다.
- **범위 제외:** 합치기(`merge`) 선택 때의 충돌 규칙(지금처럼 로컬 우선), 짐박스 설정 행 삭제.
- **README 반영:** "계정·동기화"에 더한다. **번들에서 사용자 데이터로 바뀐 행은 기기마다 처음 한 번 계정 전체를 받아 계정 값을 따른다.** 옛 버전 기기가 그 행을 건너뛰고 지나가서, 늦게 업데이트한 기기가 먼저 옮긴 기기의 수정을 덮지 않게 한다. **계정 기록을 받을 때, 받은 기록이 가리키는 루틴·식단 플랜·내 종목이 계정에 없으면 이 기기의 것을 남긴다.**

### PD3 — 짐박스를 일반 규칙으로 옮기고 코드에서 지운다 (PR②)

- **진단:** 5.3.
- **설계:** 5.3 표 전체 + 부팅·복원·동기화에 변환 연결(PD1·PD2) + 2절의 `writeCustomExercise`·시트 순위 + 4절 짐박스 행. 유산소 강도 예시 문구(사람 결정 6). `docs/FEATURE-MAP.md` F12를 "변환된 루틴으로 운동(RIR 배지·입력)"으로 바꾼다.
- **검증:**
  - PD0 골든이 변환된 루틴으로 통과한다. v2.6 WK0 골든(일반·플랜)이 그대로다.
  - `judgesByRir`: 일반 루틴 + `targetRir` 줄 → 참, `core`여도 `targetRir`이 있으면 참(그룹 조건은 판정 함수가 본다), 주차형 → 거짓, `targetRir` 없음 → 거짓.
  - 일반 루틴의 RIR 줄: B그룹도 판정한다. RIR이 범위 밖이면 보류 `rir`. `{3,10}` 문구 "RIR 3 이상 기록 필요". 무게 섞이면 보류. 프리필은 판정이 `up`이어도 무게를 올리지 않는다. `adaptationUntil` 이전 날짜 → 보류 `adaptation`.
  - RIR 배지 문구: `{1,2}` → `RIR 1~2`, `{2,2}` → `RIR 2`, `{3,10}` → `RIR 3 이상`.
  - `recentCardioTypes`: 최신순, 중복 없음, 3개, 유산소 없는 세션 무시. 화면 목록은 그 뒤에 `CARDIO_TYPES`의 나머지.
  - `writeCustomExercise`: `custom` 행이 있는 `gymbox-x` 고치기 → 됨. 없는 `gymbox-y` 새로 쓰기 → 막힘. `custom-` 새 행 → 됨.
  - `isSyncedKey('routines', 'gymboxx-jeongja-v3')` 참, `isSyncedRow('exercises', { id: 'gymbox-x', custom: true })` 참, `isSyncedKey('settings', 'gymboxInstalled')` 거짓.
  - 옛 모양 백업 → 복원 → 내용 지문 일치(`importBackup`), 복원 뒤 루틴에 `program` 없음.
  - `src/`에서 `gymbox`를 찾으면 `legacyData.ts`와 그 테스트, `v27.test.ts`만 나온다(리뷰어 grep).
- **범위 제외:** 요일 배정 기능, 주 횟수 전환, 기구 체크리스트(사람 결정 2·3·4), 주차형의 RIR 판정(v2.6 규칙 유지), 짐박스 설정 행 정리.
- **README 반영:**
  - "짐박스 분당정자점 · 피지크 v3.0" 절과 머리말 12행을 지운다.
  - "운동학 · 루틴 로직"에 더한다. **일반 루틴에서 목표 RIR을 정한 종목은 RIR로 증량을 판정한다.** 모든 작업 세트가 목표 반복 상단에 닿고, 기록한 RIR이 목표 범위 안이고, 세트 무게가 같을 때 "증량 검토"를 보인다. B그룹도 판정한다. 프리필은 무게를 올리지 않고 사람이 기구 단위로 올린다. 주차형은 v2.6 규칙을 따른다.
  - "데이터 모델" 선택 필드에 루틴의 `adaptationUntil`(이 날까지의 세션은 증량 판정 보류)을 더한다. `program` 필드를 지운다.

### PD4 — 번들 루틴·식단 시드를 지운다 (PR③)

- **진단:** 4절 `BUNDLED_ROUTINE`·`BUNDLED_DIET_PLANS` 줄.
- **설계:** 4절 표 그대로. 덧붙임:
  - 편집: `RoutineEditor`는 저장본을 그대로 초안으로 쓴다(복사본 없음). 피지크 루틴은 `physique-v2.4` 그대로 저장된다. 이미 있는 "(수정)" 복사본은 그대로다.
  - 픽스처(사람 결정 5): `git mv src/data/routine-v2.4.json src/core/fixtures/routine-physique.json`, `src/data/diet-plans.json` → `src/core/fixtures/diet-plans.json`. 내용은 바꾸지 않는다(기존 테스트 기대값·v2.6 WK0 골든이 그대로). `testFixtures.ts`가 `DIET_PLANS`도 내보내고 테스트는 그것을 쓴다.
    `scripts/boundary.mjs`에 규칙 하나: `src/core/fixtures/`와 `testFixtures`는 테스트 파일(`*.test.ts`)과 `testFixtures.ts`만 가져온다. 앱 번들에 들어가지 않는다.
  - `OWNED_DATA_VERSION` 2: 피지크·식단 행이 사용자 행이 되는 첫 동기화를 PD2 장치로 한 번 더 건다.
- **검증:**
  - `isSyncedKey('routines', 'physique-v2.4')` 참, `isSyncedKey('dietPlans', 'cut-1800-u')` 참, `isSyncedKey('exercises', 'flat-chest-press')` 거짓.
  - 빈 DB에 `seedNewInstall` → 루틴 0, 식단 플랜 0, 종목 = `BUNDLED_EXERCISES` 수, `activeRoutineId` 없음. 다시 불러도 같다.
  - `repairLegacyRoutine`: `recordDayId` 없는 옛 `physique-v2.4` → `fallback-push`→`d1`, `fallback-pull`→`d2`. 다른 id 루틴은 그대로. (`seedRepair.test.ts`를 리터럴 기준으로)
  - `plans.tsx`·편집의 새 루틴 `rules`가 `DEFAULT_ROUTINE_RULES`다.
  - 경계 검사: 앱 파일이 `fixtures/`를 가져오면 위반 1건(`boundary.test.mjs`).
  - 지난 식단 날(`cut-1800-u`) 요약 열량이 PR③ 전과 같다(`homeModel`·`exportMarkdown` 기존 테스트가 픽스처로 그대로 통과).
  - `src/data/`에는 `exercises.json`·`exercise-library*.json`·`exercise-library.sources.md`만 있다(파일 목록 테스트).
- **범위 제외:** 테스트 픽스처를 지어낸 루틴으로 바꾸기(사람 결정 5), 식단 플랜 목록 화면(사람 결정 8).
- **README 반영:**
  - "앱에서 고친 루틴은 번들과 다른 id로 저장한다"를 지운다(**2026-12-09 사람 승인**, 8절·11.1). 대신: **앱에는 기본 루틴이 없다. 모든 루틴은 사용자 데이터다.** 시드가 루틴을 덮을 일이 없어 고친 루틴은 같은 id로 저장한다.
  - "계정·동기화"의 "번들 시드"를 "번들 종목 카탈로그"로 바꾼다.
  - "프로젝트 구조"의 `data/` 줄을 `종목 카탈로그 JSON(exercises.json · exercise-library*.json)`으로.

### PD5 — 새 설치는 시드 없이 시작한다 (PR③)

- **진단:** 새 설치의 첫 화면에 "기본 루틴으로 시작"(피지크)이 있다(`GettingStarted.tsx:60`). `startFresh`는 번들 루틴을 넣는다(`store.ts:53`).
- **설계:**

| 자리 | 설계 | 부품 |
|---|---|---|
| 첫 실행 카드 | 제목 그대로. 주 행동 [나에게 맞는 플랜 찾기] → `/plans`. 둘째 [루틴 직접 만들기] → `/routine-editor`(새 루틴). 셋째 [텍스트로 가져오기] → `/routine-import`(v2.6). "기본 루틴으로 시작"·"루틴 골라서 시작"은 지운다(고를 루틴이 없다) | `Button` primary / `outline` / `plain`(지금 카드의 세 단계 그대로) |
| 아래 | [앱 사용법 보기], [기존 계정으로 로그인] 그대로 | 기존 |
| 시작 처리 | 세 버튼 모두 `startFresh()`(종목 카탈로그만) 뒤 이동한다. 루틴을 만들지 않고 돌아오면 다시 첫 실행 카드다(홈의 빈 상태는 활성 루틴이 없을 때, `homeModel.ts:90`) | — |
| 초기화 판정 | `refreshRecords`의 카탈로그 설치·서버 카탈로그 합치기 조건을 `routines.length`에서 `exercises.length`로(`store.ts:42·43`). 루틴이 아직 없는 사용자도 업데이트된 카탈로그를 받는다 | — |

- **검증:** 빈 DB → `homeModel` `{ empty: true }`. `startFresh` 뒤에도 빈 상태(루틴 0). 플랜으로 루틴을 만들면 빈 상태가 아니다. 카탈로그만 있는 DB에서 `refreshRecords`가 카탈로그를 합친다.
- **화면 검증**(SCREEN-CHECKER): 첫 실행 카드 라이트·다크·큰 글자(버튼 세 개 세로, 잘림 없음), 계정 버튼이 있는 경우와 없는 경우.
- **범위 제외:** 온보딩 문구·안내 시트 내용 변경.
- **README 반영:** 기능 표에 "첫 실행: 플랜 찾기·루틴 만들기·텍스트로 가져오기"(v2.5·v2.6 줄에 맞춰).

## 7. 구현 순서와 검증

| PR | 작업(커밋은 작업별) | 끝났을 때 앱 주인 기기 | 머지 조건 |
|---|---|---|---|
| **PR①** | PD0 → PD1 | 바뀌는 것 없음(코어 함수와 테스트만) | v2.6 머지 뒤 |
| **PR②** | PD2 → PD3 | 짐박스 루틴이 "내 루틴", 기구가 "내 종목"으로 동기화된다. RIR 배지·입력·증량 검토가 그대로. 요일 계획 화면이 없어지고 홈 제안이 볼륨 예산이다. 피지크·식단은 아직 번들 | **2026-12-21 이후**(5.1) |
| **PR③** | PD4 → PD5 | 피지크 루틴·식단 플랜도 사용자 행으로 동기화된다. 피지크를 고치면 복사본 없이 저장된다 | PR② 뒤 |

리뷰 단위: **작업별** — 동기화 장치(PD2), 판정 재배선(PD3), 시드·픽스처(PD4), 첫 화면(PD5)은 보는 눈이 다르고, PD2·PD3·PD4는 REVIEW §3 "사람을 부르는 곳"(`src/db/**`, 백업, 판정 규칙)에 걸린다.

관례:
- 각 커밋 `npm run check -- --fast`, PR 끝에 `npm run check` 한 번. 커밋 개수와 실행 출력을 PR에 복사한다.
- 바뀐 `src/core`(`legacyData`·`progression`·`prefill`·`exportMarkdown`·`syncPlan`·`syncEngine`·`backup`·`cardio`)의 `npm run mutation` 표를 DEV-RECORD에 넣는다.
- **과거 판정 불변 확인:** PD0 골든 diff 없음, v2.6 WK0 골든 diff 없음, P2 속성. 바뀌는 것은 아래 표뿐이다.
- 완료 후 `docs/DEV-RECORD-v2.7.md`(구현자). 원본 커밋 해시 둘(3.4)을 맨 위에 적는다. `package.json` 버전은 올리지 않는다(v2.5·v2.6 관례).

### 7.1 바뀌는 것 (과거 판정 불변의 예외 목록)

| 무엇 | 범위 | 왜 받아들이나 |
|---|---|---|
| 짐박스 홈 제안·주 목표·점수 | 지금 화면만(과거 기록 아님) | 요일 계획을 지운다(사람 결정 2). 목표는 주 횟수와 같은 `weeklySessions` |
| 짐박스 홈의 세션 범위(이 루틴만 → 전체) | 이번 주 볼륨·디로드 카운터·Phase·연속 주·복귀 공백 | 일반 루틴의 규칙이다. 7월부터의 피지크 기록이 들어가 **디로드 배너가 바로 보일 수 있다**(제안일 뿐, 무시할 수 있다) |
| 증량 충족 문구 | 짐박스 세션 요약·운동 화면의 "기구와 발 상태" 문구 | 판정은 같고 문구만. 개인 신체 정보를 코드에서 뺀다 |
| 새 짐박스 세션 entry의 `plannedSets`·`generatedSets` | 변환 뒤 새 세션 | 적응 세트 줄이기가 없어 저장할 이유가 없다. 판정은 같은 값을 루틴에서 읽는다 |
| 종목 시트의 짐박스 기구 순위 | 검색 결과 순서 | 내 종목 순위 규칙 하나로 |
| 피지크 편집 | 복사본 대신 같은 id 저장 | 사용자 루틴이 됐다(사람 결정 1) |
| 첫 로그인 판정 | 옛 버전을 설치만 하고 기록이 없던 기기가 로그인하면 "계정 받기" 대신 "합치기/받기" 질문 | 옮긴 행이 사용자 데이터로 세어진다(`hasUserData`). 질문에서 "계정 기록 받기"를 고르면 된다 |

### 7.2 되돌리기

| PR | 코드 되돌리기 | 데이터 |
|---|---|---|
| ① | 그냥 되돌린다 | 영향 없음 |
| ② | 되돌리면 옛 코드가 변환된 짐박스 루틴을 `program` 없는 일반 루틴으로 읽는다(동작함, 요일 계획 없음). `gymbox-*`는 다시 번들 id라 동기화가 멈추고(서버 행은 남는다. 옛 코드는 지우지 않는다), `installGymbox`는 `onConflictDoNothing`이라 `custom` 행을 덮지 않는다 | 요일 계획까지 되살리려면 업데이트 전 백업 파일을 복원한다. 세션·식단은 어느 경우에도 그대로 |
| ③ | 되돌리면 피지크·식단 id가 다시 번들이라 동기화가 멈춘다. 기기 행은 그대로라 화면은 같다 | 없음 |

### 7.3 실기기 확인 (`verify-device`, Release 빌드)

**PR②**
0. 업데이트 **전**: 설정 → 데이터 파일 → 백업 JSON 내보내기(파일 보관). 짐박스 루틴의 지난 세션 하나의 "다음 운동 참고"와 분석 탭 B그룹 종목 차트를 찍어 둔다.
1. 업데이트 → 오늘 탭이 뜬다. 루틴 화면: 짐박스 루틴 운동일이 설정한 주 횟수만큼, "이 루틴의 주간 계획" 접기 없음, 적응 문구 없음.
2. 운동 시작 → 종목 카드 배지 `RIR 1~2`(상체)·`RIR 3 이상`(하체 A), 세트 행 RIR 입력. 유산소 칸 첫 버튼이 최근에 쓴 종류.
3. 0에서 찍은 세션 요약·분석 차트가 같다(문구 1줄 차이만, 7.1).
4. 종목 시트 "내 종목"에 짐박스 기구가 있고 이름 변경이 저장된다.
5. 로그인 상태: 동기화 완료 표시 → 로그아웃 → 재로그인 → 짐박스 루틴·기구가 그대로.
6. 0의 백업 파일 복원 → 성공, 루틴이 변환된 모양.

**PR③**
1. 피지크 루틴 편집 → 저장 → 루틴 목록에 "(수정)" 복사본이 생기지 않는다.
2. 동기화 완료 뒤 로그아웃 → 재로그인 → 피지크 루틴과 식단 탭의 지난 감량 1,800 날 열량이 같다.
3. **새 설치(사람 확인 후에만):** 동기화 완료와 백업 파일을 확인한 뒤 앱 삭제 → 설치 → 첫 실행 카드(버튼 셋) → 플랜 찾기로 루틴 하나 만들고 세트 하나 기록 → 그 세션 삭제 → 로그인 → "계정 기록 받기" → 앱 주인의 루틴·기록·식단이 모두 돌아온다(다른 기기 확인을 겸한다). 하나라도 빠지면 백업 파일을 복원한다.

### 7.4 화면 검증 (SCREEN-CHECKER)

- 운동 카드 배지 `RIR 3 이상`과 긴 짐박스 기구 이름의 줄바꿈, 큰 글자.
- 유산소 버튼 줄(최근 종류 3개 + 기본 5개)이 넘칠 때.
- 종목 시트 "내 종목" 목록(긴 이름 41개), 끝까지 스크롤.
- 루틴 목록: 짐박스 루틴 카드(주간 계획 접기가 사라진 뒤 간격).
- 첫 실행 카드(PD5 표).
- 다크·라이트 모두.

## 8. README·이전 PLAN 결정과의 관계

| 결정 | 관계 | 승인 |
|---|---|---|
| README "앱에서 고친 루틴은 번들과 다른 id로 저장한다" | **지운다.** 전제(시드가 같은 id를 덮는다)가 없어진다. 같은 id로 고쳐 저장한다 | **2026-12-09 사람 승인**(11.1 결정 1) |
| README "제안 로직에 요일 개념이 아예 없습니다" | 짐박스라는 예외가 없어져 **그대로 선다** | — |
| README "계정·동기화 — 번들 시드는 기기에 둔다" | 문구만 "번들 종목 카탈로그"로. 루틴·식단이 동기화 대상이 된다 | — |
| README "짐박스 분당정자점 · 피지크 v3.0" 절 | 지운다(이슈의 목적) | 이슈 #102가 승인 |
| README "주 2회 노출 기대를 이름으로 하드코딩하지 않는다" 등 운동학 규칙 | 바꾸지 않는다. 짐박스 루틴도 이제 이 규칙을 탄다 | — |
| PLAN v2.0 "타입·시드 `src/data/` 그대로", 프로젝트 구조 "data/ 루틴·종목·식단 시드" | `data/`에 종목 카탈로그만 남는다 | — |
| PLAN v2.1 "번들 시드 넣기(빈 기기 첫 실행) — v2.2" | 빈 기기에는 종목 카탈로그만 넣는다 | — |
| PLAN v2.4 동기화 "번들 id는 동기화하지 않는다" | 규칙은 그대로(번들 종목). 루틴·식단에는 번들이 없어진다. 소유가 바뀌는 첫 동기화 규칙을 더한다(PD2) | — |
| PLAN v2.5 3.1 첫 실행 "기본 루틴으로 시작" | 지운다(PD5) | 이슈 #102가 승인(새 사용자는 시드 없이 시작) |
| PLAN v2.6 0절 9 "gymbox 일반화하지 않는다" | v2.6 범위의 결정이다. v2.7은 주차형이 아니라 **일반 루틴 + 목표 RIR**로 옮긴다(5.1). 주차형 판정은 건드리지 않는다 | — |
| PLAN v2.6 10절 "마지막 주차 반복 선택 필드" | 만들지 않는다(5.1) | — |
| PLAN v2.6 WK0 짐박스 골든 블록 | v2.6 3절대로 지운다. 대신 PD0 | — |
| PLAN v2.6 WK3 "목표 RIR 칸은 주차형 Day만" | 일반 루틴에도 보인다(5.3 끝 줄) | — |

## 9. RELIABILITY 방아쇠(main 판본)·REVIEW

| # | 걸리는 곳 | 확인 |
|---|---|---|
| R3 | 설정 쓰기(`legacyOriginals`·`ownedDataVersion`), 백업 생성(`SYNC_BOOKKEEPING_KEYS`) | 비밀값 세 겹이 그대로(`writeSetting`의 거부, `stripSecrets`). 새 키는 비밀이 아니다 |
| R4 | 백업 복원(Gist 백업 포함) | 변환은 파싱 뒤라 잘린 응답 처리와 무관. 잘린 JSON은 지금처럼 파싱에서 막힌다 |
| R7 | `sessionFactory.ts` `setLimits` 삭제 | 복귀·디로드가 깎은 세트를 계획으로 만들지 않는 `plannedSets` 저장은 그대로(`modeAdjust` 조건) |
| R8 | `progression.ts` | 복귀·디로드는 RIR 줄에서 `adaptation` 사유로 보류(지금 짐박스와 같다). 일반 줄은 그대로 |
| R9 | `homeModel.ts` 짐박스 제안 삭제 | 카드 Day = 시작 Day는 `homeCardState` 그대로 |
| R10 | `recordKey` | 바뀌지 않는다(2절) |
| R16 | 루틴 저장·시드: 옛 번들 id(`physique-v2.4`)로 저장 | **이 PR부터 시드가 없어 덮일 일이 없다.** 이 방아쇠가 낡는다 → 규칙 정비자에게 넘긴다(사람 결정 1과 같이) |
| R17 | `replaceRecords` 참조 보존 | 이미 읽은 표에서 계산한다. 새 전체 조회 없음 |
| R18 | 판정 재배선 | PD0 골든, v2.6 WK0 골든, P2. 예외는 7.1 |

REVIEW: §1.5-1(기록 사라짐 — 세션·식단을 쓰지 않는다, 트랜잭션, 참조 보존), §1.5-2(과거 판정 — 골든), §3(`src/db/**`·백업·판정 규칙 → 사람 리뷰 필요, PR 본문에 미리 적는다).
`scripts/boundary.mjs`는 §3 목록 밖이지만 검사 장치라 PR 본문에 따로 적는다.

## 10. 위험

| 위험 | 대응 |
|---|---|
| 변환 결함으로 짐박스 루틴이 틀어진다 | PR①이 실제 루틴으로 검증 통과를 잠근다. 결과가 검증에 걸리면 쓰지 않는다. 원본은 `legacyOriginals`와 git(3.4). 세션은 건드리지 않는다 |
| 늦게 업데이트한 기기가 먼저 옮긴 기기의 수정을 덮는다 | PD2 첫 동기화 서버 우선. 두 기기 흉내 테스트 |
| 새 기기를 먼저 설치하고 계정을 받으면 루틴이 없다(서버에 아직 아무도 안 올림) | 7.3 순서: **기존 기기를 먼저 업데이트하고 동기화한 뒤** 새 기기. DEV-RECORD·PR 본문에 적는다. 기존 기기가 동기화하면 새 기기가 받는다 |
| 옛 버전 기기에서 주 2·3회 Day로 운동 | 그 Day를 `retiredDays`로 갖고 있어 기록이 찾아진다(5.2). 두 기기를 같이 업데이트하라고 안내만 한다 |
| PR②가 적응 기간 중에 머지된다 | 머지 조건 2026-12-21 이후(7절 표) |
| 디로드 배너가 업데이트 직후 뜬다 | 7.1. 제안이라 무시할 수 있다. 실기기 확인에서 보이면 PR에 적는다 |
| 테스트 픽스처가 앱 주인의 루틴이다(공개 레포) | 사람 결정 5. 레포 기록에는 이미 있다. 앱 번들에는 들어가지 않게 경계 검사로 막는다 |
| 서버 카탈로그에 리비전 0 짐박스 행이 남는다(기준선 스크립트로 넣었으면) | 앱은 리비전 0을 받지 않는다(`managedCatalog.ts:21~22` 커서 규칙). 운영자가 지운다(사람 결정 7) |
| 다른 테스트 기기에 앱 주인 루틴이 "내 루틴"으로 남는다 | 3.5. 루틴 화면에서 지울 수 있다 |

## 11. 사람이 정할 것과 결정 기록

### 11.1 결정 반영 기록 (2026-12-09 사람 확정)

아래 8건을 사람이 모두 추천안대로 확정했다. 1번은 README 핵심 설계 결정을 바꾸는 것이라 따로 승인받았다.
구현은 v2.6 PR①이 머지된 뒤 별도 작업으로 시작한다.

| # | 결정 | 반영한 곳 |
|---|---|---|
| 1 | README "앱에서 고친 루틴은 번들과 다른 id로 저장한다"를 **지운다**(사람 승인). 피지크·짐박스는 같은 id로 고쳐 저장한다. RELIABILITY R16이 낡는 것은 규칙 정비자에게 넘긴다 | PD4 README 반영, 7.1, 8절, 9절 R16 |
| 2 | 짐박스 요일 계획을 **지우고** 볼륨 예산 제안을 쓴다. 요일 배정 기능은 만들지 않는다 | 5.3, 7.1, PD3 범위 제외 |
| 3 | 주 횟수 전환: 변환할 때 **지금 설정값의 Day만 정규**로 두고 나머지는 `retiredDays`에 보관한다 | 5.2, PD1 검증 |
| 4 | 기구 체크리스트(17개)를 **지운다** | 5.3, PD3 범위 제외 |
| 5 | 피지크 루틴·감량 식단 JSON을 **내용 그대로 `src/core/fixtures/`로 옮기고**, 경계 검사로 앱 번들에서 막는다. 이슈 완료 기준의 "`src/`에 없다"는 "앱 코드(테스트 제외)에 없다"로 읽는다 | 4절, PD4 설계·검증, 10절 |
| 6 | 유산소 강도 예시 문구(`25/3.8`·`4단계`·`레벨 8`)를 PD3에서 `속도 또는 강도`로 **중립화한다**. 이름 대응표는 둔다 | PD3 설계 |
| 7 | 서버 카탈로그의 리비전 0 `gymbox-*` 행은 **운영자가 지운다**(앱 변경 없음) | 10절 |
| 8 | 식단 플랜 목록 화면은 **만들지 않는다** | PD4 범위 제외 |

### 11.2 원안 (확정 전 선택지와 추천 이유)

1. **README "앱에서 고친 루틴은 번들과 다른 id로 저장한다" 삭제(README 핵심 설계 결정 변경).** 기본 루틴이 없어지면 이 결정의 전제가 사라진다. 피지크·짐박스를 같은 id로 고쳐 저장한다. RELIABILITY R16도 낡는다(규칙 정비자 몫).
   선택지: (a) 지운다 / (b) 옛 번들 id 두 개는 계속 복사본으로 고친다. **추천 (a).** 사용자 루틴이 됐는데 복사본을 만들면 기록이 원본 루틴에 남고 활성 루틴만 바뀐다.
2. **짐박스 요일 계획(월 Push·화 Pull·목 Lower·토 Upper)을 지우고 볼륨 예산 제안으로.** (a) 지운다 / (b) 일반 "요일 배정" 기능을 만든다(README "요일 개념 없음"을 뒤집는다). **추천 (a).** 다음 Day 순서는 볼륨 예산이 정하고, 원하는 Day는 "운동 변경"으로 고른다.
3. **주 횟수(2·3·4) 전환.** (a) 변환 때 지금 설정값의 Day만 정규로 두고 나머지는 보관 / (b) 횟수별 루틴 세 개(같은 Day id 공유)로 나눈다. **추천 (a).** 앱 주인이 쓰는 모양이 그대로 남는다. 바꾸려면 루틴 편집에서 Day를 고친다.
4. **기구 확인 체크리스트(17개) 삭제.** 적응 1주차 세팅용이었다. (a) 지운다 / (b) 기구 메모로 옮긴다. **추천 (a).** 기구 세팅은 종목별 기구 메모가 이미 맡는다.
5. **테스트 픽스처.** 피지크 루틴·식단 JSON을 내용 그대로 `src/core/fixtures/`로 옮겨 테스트에서만 쓴다(앱 번들 밖, 경계 검사). 이슈 완료 기준의 "`src/`에 없다"를 "앱 코드(테스트 제외)에 없다"로 읽는다.
   (a) 옮긴다 / (b) 지어낸 루틴으로 바꾼다(테스트 41개 파일의 기대값과 v2.6 WK0 골든을 다시 만든다). **추천 (a).** 기대값이 그대로라 이 변경이 판정을 바꾸지 않았다는 증거가 남는다. 공개 레포 기록에는 이미 있다.
6. **유산소 강도 예시 문구**(`cardio.ts:5~7` `25/3.8`·`4단계`·`레벨 8`)도 앱 주인 기구 설정값이다. 이슈 목록 밖이다. (a) PD3에서 `속도 또는 강도`로 바꾼다(이름은 옛 기록 대응이라 둔다) / (b) 둔다. **추천 (a).** 한 줄씩이다.
7. **서버 카탈로그의 리비전 0 짐박스 행**(운영자 작업, 기준선 스크립트를 돌렸다면). (a) `catalog.items`에서 `kind='exercise' and id like 'gymbox-%' and revision=0`을 지운다 / (b) 둔다. **추천 (a).** 앱은 받지 않지만 개인 헬스장 기구 목록이 서버 공용 표에 남는다.
8. **식단 플랜 목록 화면.** 이슈는 "내 식단으로 보인다"고 했다. 지금 앱에는 식단 플랜을 고르는 화면이 없다(새 날은 음식 기록). 옮긴 감량 1,800은 지금처럼 지난 날 기록·기록 탭·내보내기에서 보인다. (a) 화면을 만들지 않는다 / (b) 설정에 "내 식단 플랜" 목록을 만든다. **추천 (a).** 쓰는 곳이 지난 기록뿐이다.
