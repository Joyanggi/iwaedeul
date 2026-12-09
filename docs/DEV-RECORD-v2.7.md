# v2.7 개인 루틴·식단을 사용자 데이터로 옮기기 개발 기록 (PR①: PD0·PD1)

PLAN v2.7(`81a4d7b`)의 PR①을 구현했다. 앱 동작은 바뀌지 않는다(코어 함수와 테스트만). PD2~PD5는 PR②·③에서 이 문서에 절을 더한다.
**원본 정의 커밋(PLAN 3.4)은 PR②·③에서 적는다** — PR② 직전 `gymbox.ts`의 커밋, PR③ 직전 `routine-v2.4.json`·`diet-plans.json`의 커밋.

## 이 환경에서 확인된 제약

1. `npm run mutation`(Stryker)이 **dry-run 단계에서 죽는다**(v2.6 제약 1과 같다): `.stryker-tmp`에서 vitest가 `drizzle/0000_*.sql`을 JS로 읽어 `PARSE_ERROR`. 변이 점수는 없고 "결함 복원 표"로 대신했다. 죽으면 `.stryker-tmp/`가 남아 `npm test`를 깨므로 지웠다.
2. macOS `sed -i`는 한글·옵션에서 깨진다 → 파이썬으로 고쳤다(첫 시도 한 번이 `-i` 인자 오류로 아무것도 안 바꿨고, 결함이 안 들어간 채 "통과"한 것을 결과 수로 알아채 다시 했다).
3. ESLint는 안 쓰는 변수(`_old`)도 막는다. `delete`는 `RoutineTemplate & { program?: string }` 지역 타입으로 쓴다(PD3에서 `program`이 타입에서 사라져도 컴파일된다).
4. 이 PR 시점에 `git rev-list --count origin/main..HEAD`는 설계서 커밋 2개를 포함한다(rebase 후 `1e915e7` 위).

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
- `git rev-list --count origin/main..HEAD` = 4(설계서 2 + PD0 + PD1; 이 기록 커밋 전).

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
