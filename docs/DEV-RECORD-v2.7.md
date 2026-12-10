# v2.7 개인 루틴·식단을 사용자 데이터로 옮기기 개발 기록 (PR①: PD0·PD1)

PLAN v2.7(`81a4d7b`)의 PR①을 구현했다. 앱 동작은 바뀌지 않는다(코어 함수와 테스트만). PD2~PD5는 PR②·③에서 이 문서에 절을 더한다.
**원본 정의 커밋(PLAN 3.4)** — 짐박스: PR② 직전 `8ae60d9:src/core/gymbox.ts`(마지막 변경 `a7e3acc`). 피지크·식단: PR③에서 적는다.

## 이 환경에서 확인된 제약

1. `npm run mutation`(Stryker)이 **dry-run 단계에서 죽는다**(v2.6 제약 1과 같다): `.stryker-tmp`에서 vitest가 `drizzle/0000_*.sql`을 JS로 읽어 `PARSE_ERROR`. 변이 점수는 없고 "결함 복원 표"로 대신했다. 죽으면 `.stryker-tmp/`가 남아 `npm test`를 깨므로 지웠다.
2. macOS `sed -i`는 한글·옵션에서 깨진다 → 파이썬으로 고쳤다(첫 시도 한 번이 `-i` 인자 오류로 아무것도 안 바꿨고, 결함이 안 들어간 채 "통과"한 것을 결과 수로 알아채 다시 했다).
3. ESLint는 안 쓰는 변수(`_old`)도 막는다. `delete`는 `RoutineTemplate & { program?: string }` 지역 타입으로 쓴다(PD3에서 `program`이 타입에서 사라져도 컴파일된다).
4. 이 PR의 커밋에는 설계서 커밋 2개가 포함된다(push 전이라 `1e915e7` 위로 rebase했다).

## 범위 표

| 작업 | 커밋 | 바뀐 파일 |
|---|---|---|
| PD0 | `1695558` | `src/core/v27Fixtures.ts`(지어낸 `LEGACY` 루틴·이력·`legacySnapshot`), `src/core/v27.test.ts`, `src/core/v27.golden.json`, `src/home/v27Home.test.ts` |
| PD1 | `d7c544c` | `src/core/legacyData.ts`, `src/core/legacyData.test.ts`, `src/core/properties.test.ts`(P1~P3), `src/core/types.ts`(`adaptationUntil?`), `src/core/v116.test.ts`(수정표 밖, 아래) |

`parseBackup` 연결·부팅 연결·동기화·화면·시드는 건드리지 않았다(PR②·③).

## 테스트 ↔ PLAN 검증 대응

| PLAN | 테스트 |
|---|---|
| PD0 판정 | `v27.test.ts` "세션별 증량 판정…"(적응 전·1·2주차·정규 증량/RIR 없음/무게 섞임·디로드·복귀·하체 A·B·B그룹 증량·대체 수행·주 3회 Day·저장된 plannedSets) |
| PD0 내보내기·차트 키·다음 세션 | `v27.test.ts` "내보내기 전문", "strengthRecordKeys includeB", "다음 세션의 entry"(프리필의 지난 판정·B그룹 안내 포함) |
| PD0 홈 증량 배너 | `src/home/v27Home.test.ts`(3) |
| PD1 `LEGACY` 변환 | `legacyData.test.ts` "LEGACY는 검증을 통과하고…" |
| PD1 주 횟수 4·3·2·없음·5, 하체 가드 | "주 횟수 %s…"(5), "주 2회는 … 하체 가드를 끈다" |
| PD1 Day 7개 보존·기록 없는 Day | "원래 Day id 7개가 모두…", "기존 retiredDays…", "일정 표의 Day가 하나도 없으면…" |
| PD1 목표 RIR | "목표 RIR: …", "유산소 줄에는…" |
| PD1 선택 줄·`muscleSets` | "선택 줄: 힙 쓰러스트 설정이…" |
| PD1 종목 `custom`·같은 객체 | "gymbox- 종목은 custom: true만…" |
| PD1 세션·메모·식단·설정 불변 | "세션·기구 메모·식단·설정은 입력과 같은 객체다" |
| PD1 `user-` 포크 | "user- id에 program이 남은 포크도 바뀐다" |
| PD1 검증 실패·던지지 않음 | "변환 결과가 검증에 걸리면…", "형태가 깨진 루틴에서도…" |
| PD1 (PR①에만) 실제 루틴 | "PD1 (PR①에만) 실제 GYMBOX_ROUTINE·GYMBOX_CATALOG 변환" — 주 2·3·4 × 힙 2 = 6조합 검증 통과, 41개 모두 `custom`. **PR②에서 `gymbox.ts`와 같이 지운다** |
| PD1 P1·P2·P3 | `properties.test.ts` "속성: 옛 데이터 변환" |
| PD1 백업 파싱 | PR②(연결 시) — PLAN이 PR②로 미뤘다 |

골든 입력의 설계 메모(PR② 리뷰어용): 선택 줄만 id가 `gymbox-hip-thrust`다 — 지금 코드의 `gymboxPlan`이 그 id로 빼기 때문이다. 다음 세션은 적응이 끝난 뒤(2026-12-28·2027-01-21)만 쓴다 — 적응 세트 줄이기는 PR②에서 사라져 그 날짜 전은 값이 달라진다. 홈 골든은 증량 배너만 고정한다(제안·점수·주 목표는 PD3이 지운다).

## 결함 복원 표 (되살리고 → 실패 확인 → `cmp`로 원상복구)

| 되살린 결함 | 실패한 테스트 |
|---|---|
| `progression.ts` 하체 A RIR 하한 3→2 | v27: 판정·내보내기 |
| 무게 섞임 보류 제거 | v27: 판정·내보내기 |
| 적응 3주 → 2주 | v27: 판정·내보내기 |
| 짐박스 B그룹 판정 제거(`group !== 'A'`로) | v27: 판정·내보내기·홈 배너 2건 |
| `progression.ts`가 저장된 `plannedSets`를 안 읽음 | v27: 판정·내보내기 |
| `prefill.ts`가 `plannedSets`를 안 읽음 | v27: 다음 세션 |
| `prefill.ts` 짐박스 B그룹 안내를 켬 | v27: 다음 세션 |
| `exportMarkdown.ts` RIR 줄·"조건 충족" 문구 제거 | v27: 내보내기 |
| `homeModel.ts` 증량 배너 문구 제거 | v27Home |
| `legacyData.ts` 비정규 Day를 보관 안 함 | Day 7개 보존, 목표 RIR, P2 |
| 기록 있는 선택 줄을 `retiredExercises`에 안 남김 | 선택 줄 |
| 하체 A 목표 RIR `{3,10}` → `{3,3}` | 목표 RIR, 선택 줄 |
| `adaptationUntil`·`weeklySessions`·`program` 삭제·`fallbackDays` 비우기 누락 | LEGACY 변환 등(`program` 남김은 P1도) |
| 검증 생략 | "변환 결과가 검증에 걸리면…" |
| `muscleSets` 재계산 생략 | 선택 줄, 검증 통과 테스트 다수 |
| 정규 Day 없을 때 폴백 제거 | "일정 표의 Day가 하나도 없으면…"(처음엔 이 결함을 잡는 테스트가 없어 **테스트를 추가**했다) |
| 종목 `custom` 안 더함 | 종목 테스트, 실제 루틴 41개, P1 |

## 변이 테스트

대상 없음 — 환경 제약 1. 시도한 명령: `npm run mutation -- src/core/legacyData.ts`.

## 수정표 밖

`src/core/v116.test.ts` "NN1 retiredDays·retiredExercises는 … 에서만 나온다": 허용 파일 목록에 `legacyData.ts`를 더했다(변환이 보관 Day를 만드는 새 자리 — 기계적 결과, 동작 규칙은 그대로). PR②에서 `legacyData.ts`가 부팅·복원에 연결돼도 목록은 같다.

## 실행 결과

- `npm run check` 통과(흔적·경계·린트·knip·타입·테스트 103파일/1856개·번들 7초).
- `git rev-list --count origin/main..HEAD` = 7(설계서 2 + PD0 + PD1 + 기록 + 리뷰 반영 + 이 수치 정정).

## `/code-review high` 반영 (Nit 4건)

| 지적 | 처리 |
|---|---|
| 종목 표에 `null`·숫자 id가 있으면 던진다 | **고쳤다**(`exercise?.id` 문자열 검사) + 테스트·결함 복원(검사를 빼면 "형태가 깨진 루틴에서도 던지지 않는다" 실패) |
| 변환 실패가 `changed`에 안 보이고 종목만 `custom`이 된다 | PLAN 3.4가 "그 루틴은 옛 모양으로 둔다, 버전을 올리지 않는다"로 정했다. 실패 표시는 연결하는 PR②(`applyLegacyUpgrade`)가 `program`이 남은 루틴으로 알아본다. 종목 변환은 PLAN대로 루틴과 독립 |
| `optional` 줄을 id가 아니라 일반으로 뺀다 | PLAN 5.2 표 그대로(`optional: true`). 실제 루틴에서는 `optional`이 힙 쓰러스트뿐이라 결과가 같다(실제 루틴 테스트 6조합) |
| 힙 쓰러스트를 날짜(12-21) 없이 설정만으로 남긴다 | PLAN 5.1 머지 조건(PR②는 2026-12-21 이후)이 막는다. 이 PR은 연결하지 않아 영향 없음 |

## 하지 않은 것

- `parseBackup`·부팅(`refreshRecords`)·동기화 연결, 소유 전환, 화면·시드 변경(PR②·③).
- 실기기 확인(화면·동작이 바뀌지 않는다).
- 픽스처를 `src/core/fixtures/`로 옮기기(사람 결정 5, PD4). 이 PR의 `LEGACY`는 지어낸 값이라 앱 주인 데이터가 들어가지 않는다. 단 PR①에만 있는 실제 루틴 테스트는 기존 `gymbox.ts`를 import한다(PR②에서 같이 지움).

## 리뷰어에게 묻는 것

1. PD0의 `gymbox-hip-thrust` id 예외(위 설계 메모)가 "지어낸 입력" 원칙에 비춰 괜찮은지.
2. `legacyData.ts`가 `routineEdit`·`readModel`을 import한다(`backup.ts`는 type import만). PR②에서 `backup.ts`가 `legacyData.ts`를 import할 때 순환이 생기지 않는지 — 현재는 `backup → validateRoutine`뿐이고 `legacyData → backup`은 type 전용이다.

---

# PR②: PD2·PD3 (2026-12-10, **2026-12-21 이후 머지**)

## 범위 표

| 작업 | 커밋 | 바뀐 파일 |
|---|---|---|
| PD2 | `064d7fb` | `syncPlan.ts`(`ADOPT_TABLES`·`planPull` adopt·`referencedLocalRows`), `syncEngine.ts`(`adoptRemote`), `syncStore.ts`(`markSyncAdopt`·참조 보존), `records.ts`(`applyLegacyUpgrade`), `store.ts`, `backup.ts`(부기 키 2), `legacyData.ts`(`OWNED_DATA_VERSION`·`isLegacyRoutine`), README, 새 `src/db/ownedData.test.ts` (9파일) |
| PD3 | `1531601` | 판정 재배선(`progression`·`prefill`·`exportMarkdown`·`sessionFactory`·`startWorkout`·`homeModel`·`WorkoutSummary`·`workout`·`analysis`), 지움(`gymbox.ts`·`gymbox.test.ts`·`GymboxProgram.tsx`·`program` 타입·설치·동기화 제외), `parseBackup` 변환 연결, `writeCustomExercise`, 종목 시트, `cardio.ts`, `weekly.ts`(`targetRirText`), 골든 2, README·FEATURE-MAP, 새 `src/core/v27Rir.test.ts` (45파일) |
| 리뷰 반영 | `612cedd` | `syncPlan`·`syncEngine`·`store`·`importBackup` + 테스트 (6파일) |

## 테스트 ↔ PLAN 검증 대응

| PLAN | 테스트 |
|---|---|
| PD2 `planPull(adopt)` 넷 | `ownedData.test.ts` "PD2 planPull(adopt)…"(장부 없는 키 적용·장부 있으면 local-change·삭제 적용·세션 표 제외·표 셋) |
| PD2 `runSyncCycle` | "adoptRemote면 커서가 있어도 전체(null)…", "replaceRemote가 같이 있으면…" |
| PD2 `applyLegacyUpgrade` | "연결된 기기에서…", "연결이 없으면…", "다시 부르면…(멱등)", "옮길 행이 없는 기기도…", "진행 중 세션이 있으면…", "트랜잭션 중 쓰기가 실패하면(원본 보관 쓰기에 예외 주입)…", "변환 결과가 검증에 걸리면…버전도 올리지 않는다" |
| PD2 `legacyOriginals` | "바꾸기 전 행과 같고, 백업 파일·동기화 행에 없다", "나중에 받은 옛 모양 포크는…덮지 않는다", "백업 복원은…지우지 않는다" |
| PD2 `replaceRecords` 참조 보존 | "PD2 계정 기록 받기의 참조 보존"(루틴·식단 플랜·내 종목·대체 종목·기구 메모 종목 남김, 참조 없는 행 지움, 장부 없음 → 다음 동기화에 올림), "계정에 같은 id가 있으면 계정 값" |
| PD2 두 기기 흉내 | "A 변환·올림·이름 수정 → B…", "adopt 없이(옛 규칙)…B가 덮는다", "서버에 없으면 B가 올린다" |
| PD3 PD0 골든·v2.6 WK0 골든 | `v27.test.ts`·`v27Home.test.ts`(입력만 `upgradeLegacyData(LEGACY)`), `v26*.test.ts`(일반·플랜 그대로, 짐박스 블록은 v2.6 3절대로 삭제) |
| PD3 `judgesByRir` | `v27Rir.test.ts` "PD3 judgesByRir" |
| PD3 일반 루틴 RIR 줄 | "B그룹도 판정…", "core 줄은…", "RIR이 범위 밖…", "{3,10}은 상한 없음…", "세트 무게가 섞이면…", "adaptationUntil 이전·당일·날짜 없음…디로드·복귀", "프리필은 판정이 up이어도…(startWorkout 소스 스캔 포함)" |
| PD3 RIR 배지 | "PD3 RIR 배지 문구" |
| PD3 `recentCardioTypes` | "최신순·중복 없음·3개…", "버튼 줄은 최근 종류 뒤에 CARDIO_TYPES의 나머지" |
| PD3 `writeCustomExercise` | `ownedData.test.ts` "PD3 writeCustomExercise…" |
| PD3 `isSyncedKey`·`isSyncedRow` | `v27Rir.test.ts` "PD3 소유 전환…" |
| PD3 옛 모양 백업 복원 | `importBackup.test.ts` "PD3 옛 짐박스 모양 백업 → 파싱이 변환 → 복원 → 내용 지문 일치…" |
| 3.4 실패 주입 | SQLite 트리거로 `legacyOriginals` 쓰기에서 `RAISE(ABORT)` → 표·메타 그대로, 다음 호출에 성공 |

## 7.1·설계 밖 변경 (지휘자 승인)

| 무엇 | 처리 |
|---|---|
| 보류 사유 kind 이름 `gymbox-adaptation` → `adaptation`(PLAN 5.3) | PD0 골든 `v27.golden.json`의 이 문자열 8곳만 기계적으로 고쳤다. 문구 "정규 루틴에서 증량 검토"·판정은 같다. kind는 DB·백업·내보내기·동기화 어디에도 저장되지 않는다(grep: `HoldReason`은 `progression`·`prefill`(메모리)·`exportMarkdown`(문구만)·`pain`만 쓴다) |
| 텍스트로 가져온 **일반** 루틴의 목표 RIR 줄도 RIR로 판정된다(과거 세션 포함) | `routineText`(v2.6 WK2)가 주차 없는 글에도 `targetRir`을 넣는다. PLAN 5.3 `judgesByRir`대로 둔다 — 사용자가 직접 적은 목표 RIR이고, 앱 주인 기기의 가져온 루틴은 주차형뿐이라 실제로 바뀌는 데이터가 없다(지휘자). 테스트 "PD3 7.1 밖…텍스트로 가져온 일반 루틴의 목표 RIR 줄" |
| 새 설치의 활성 루틴 | 짐박스 시드가 사라져 번들 피지크 루틴이 활성. PD5가 시드 자체를 지운다 |
| **PLAN 3.6과 다름**: adopt 첫 동기화가 계정 삭제 표시를 따르지 않는 행 | PLAN 3.6은 "장부 없는 키는 받은 값(삭제 포함)". 지휘자 결정으로 **이 기기의 세션(올리지 않은 것 포함)·루틴·식단 날·기구 메모·설정이 가리키는 루틴·식단 플랜·종목**의 삭제는 건너뛴다(`locallyReferencedKeys`, `planPull`의 `keep`, 사유 `referenced`). 남은 행은 장부가 없어 같은 바퀴의 올리기로 계정에서 다시 산다. 참조 없는 행의 삭제는 그대로 따른다. 이유: 기록 라벨이 id로 보이는 것은 데이터 손실. 참조 범위는 계정 기록 받기의 참조 보존과 같은 규칙을 함께 쓴다(대체 종목 한 단계 포함). 한계: 계정이 루틴과 그 루틴만 쓰던 종목을 같이 지웠고 이 기기에 그 루틴이 있으면, 루틴은 지워지고 종목은 남아 다시 올라간다(고아 내 종목 하나, 손실 없음). 테스트 "계정이 지운 종목도 B의 올리지 않은 세션이 쓰면 남기고 다시 올린다…" |

## 결함 복원 표 (되살리고 → 실패 확인 → `cmp`로 원상복구, 모두 복구 확인)

| 되살린 결함 | 실패한 테스트 |
|---|---|
| D1 `planPull` adopt 규칙 제거 | adopt 적용·삭제 적용·두 기기 흉내(3) |
| D2 adopt에서 장부 확인 제거 | 장부 있으면 local-change |
| D3 adopt 전체 받기 제거 | runSyncCycle null 받기 |
| D4 진행 중 세션 확인 제거 | 진행 중 세션이면 아무것도 쓰지 않음 |
| D5 검증 실패 시 버전 보류 제거 | 검증에 걸리면 버전도 올리지 않음 |
| D6 첫 원본 유지 제거 | 옛 모양 포크가 앞선 원본을 덮지 않음 |
| D7 `replaceRecords` 참조 보존 제거 | 참조 보존 |
| D8 남는 루틴의 종목 보존 제거 | 참조 보존 |
| E1 RIR 줄 B그룹 판정 끄기 | PD0 판정·내보내기·홈 배너 등 10 |
| E2 상한 10 "이상" 처리 제거 | PD0 판정·내보내기·다음 세션 등 5 |
| E3 `adaptationUntil` 당일 제외(`<`) | adaptationUntil 이전·당일 |
| E4 RIR 줄 B그룹 안내 되살림 | PD0 다음 세션 |
| E5 유산소 중복 허용 | recentCardioTypes |
| E6 `parseBackup` 변환 제거 | 옛 모양 백업 복원 |
| E7 `writeCustomExercise` 옛 접두사 검사 | writeCustomExercise |
| E8 `gymboxInstalled` 동기화 제외 제거 | 소유 전환 |
| E9 배지 "이상" 문구 제거 | RIR 배지 |
| E10 `startWorkout` 프리필 증량 막기 제거 | 프리필 소스 스캔 |
| E11 내보내기 충족 문구 제거 | PD0 내보내기 |
| E12 홈 배너 RIR 문구 제거 | PD0 홈 배너 2 |
| R1 옛 모양 업로드 막기 제거 | 변환이 미뤄진 옛 모양은 올리지 않음 |
| R2 바퀴 끝이 adopt를 늘 지움 | 바퀴 도중 세운 adopt 보존 |
| R3·R4 대체 종목·기구 메모 종목 보존 제거 | 참조 보존 |
| R5 복원이 원본 보관을 지움 | 백업 복원은 legacyOriginals를 지우지 않음 |
| K1 `planPull`이 `keep`을 무시 | 계정이 지운 종목도 올리지 않은 세션이 쓰면 남김 |
| K2 엔진이 `locallyReferencedKeys`를 넘기지 않음 | 같은 테스트 |
| K3 세션이 쓰는 종목을 참조에서 뺌 | 같은 테스트 + 계정 기록 받기의 참조 보존 |

## 변이 테스트

대상 없음 — 환경 제약 1과 같다(`npm run mutation` dry-run에서 `drizzle/0000_*.sql` `PARSE_ERROR`). `.stryker-tmp/`는 지웠다. 결함 복원 28건으로 대신했다.

## 수정표 밖

- `src/core/v114.test.ts` "intensityHintFor: 천국의 계단 → …": 기대값 `4단계` → `속도 또는 강도`(사람 결정 6의 기계적 결과).
- `src/core/routineText.test.ts`: 카탈로그 없는 종목 픽스처 id·이름 `gymbox-like`·`짐박스 항목` → `no-catalog`·`카탈로그 없는 항목`(뜻 같음, `src/` grep을 위해).
- `src/db/importBackup.test.ts`·`syncStore.test.ts`: 짐박스 설치 테스트 3개를 PD3 복원·새 설치·식단 채우기 테스트로 바꿨고, `GYMBOX_ROUTINE` 자리에 번들 루틴을 썼다.
- `src/core/properties.test.ts` P1~P3: `r.program` → `'program' in r`(타입에서 필드가 사라짐).

## `/code-review high` 반영

| 지적 | 처리 |
|---|---|
| Important: 텍스트로 가져온 일반 루틴의 RIR 줄 과거 판정이 바뀐다 | 지휘자 결정 (a): PLAN 5.3대로 두고 7.1 밖 변경으로 기록 + 테스트 |
| Important: 변환 전 옛 모양 루틴이 업로드된다(변환 미룸·검증 실패) | **고쳤다**(`planPush`가 올리지 않음, 지우지도 않음) + R1 |
| Important: 바퀴 도중 세운 `adoptRemote`를 바퀴 끝이 지운다 | **고쳤다** + R2 |
| Important: 변환이 미뤄진 동안 옛 모양으로 다음 운동을 시작할 수 있다 | **고쳤다** — 운동을 마치거나 버린 뒤 변환을 다시 건다(`store.ts`, 테스트 없음: 화면 상태 모듈은 expo를 가져와 단위 테스트 밖) |
| Important: adopt가 로컬에서 쓰는 종목·플랜의 계정 삭제도 적용한다 | **고쳤다**(지휘자 결정, PLAN 3.6과 다름 — 위 '7.1·설계 밖 변경') + K1~K3 |
| Nit: 받기에서 대체 종목·기구 메모 종목이 지워진다 | **고쳤다** + R3·R4 |
| Nit: 복원이 `legacyOriginals`를 지운다 | **고쳤다** + R5 |
| Nit: `refreshRecords`마다 표를 두 번 읽는다 | 두었다 — `refreshRecords`는 부팅·루틴 저장·동기화 받은 뒤·복원 때만 돈다. `applyLegacyUpgrade`는 트랜잭션 안에서 다시 읽어야 일관된다 |

## 과거 판정 불변

PD0 골든: diff는 kind 이름 8곳뿐(위). v2.6 WK0 골든: 일반·플랜 블록 diff 없음, 짐박스 블록 삭제(v2.6 3절). P2 속성 통과.

## 실행 결과

- `npm run check` 통과: 흔적·경계·린트·knip·타입·테스트 **104파일/1886개**·번들 6초.
- `git rev-list --count origin/main..HEAD` = 5(PD2·PD3·리뷰 반영·기록·지휘자 결정 반영).

## 하지 않은 것 · 실기기 확인

- **USB 아이폰에 설치하지 않았다**(머지 조건 12-21, 지휘자 지시). PLAN 7.3 PR② 0~6은 머지 직전 지휘자가 한다. 순서: **기존 기기를 먼저 업데이트·동기화한 뒤 새 기기**(10절).
- 7.4 화면 검증(SCREEN-CHECKER) 안 함.
- `src/`에서 `gymbox`가 남는 곳: `legacyData.ts`(식별자), `syncPlan.ts`의 옛 기기 키 리터럴 `'gymboxInstalled'`(PLAN 4절), 테스트(`legacyData.test`·`v27*`·`properties.test` P1~P3·`ownedData.test`·`importBackup.test` 옛 백업).
- 서버 스키마·마이그레이션 변경 없음.

## 리뷰어에게 묻는 것

1. ~~adopt 첫 동기화가 사용 중인 행의 계정 삭제도 따르는가~~ — **결정: 건너뜀**(지휘자). 이 기기의 기록이 가리키는 행은 남기고 다시 올린다. '7.1·설계 밖 변경' 참고.
2. 운동을 마치거나 버릴 때 변환을 다시 거는 자리(`store.ts` `finishSession`·`removeSession`)가 맞는지.
