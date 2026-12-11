# v2.8 글자 대신 그림으로 개발 기록 (PR①: GR1·GR5·GR3 · PR②: GR2 · 근육 지도 그림 교체 B1 · PR③: GR6 · PR④: GR4)

PLAN v2.8(`c2eb8f5`)의 PR①을 구현했다. 순서는 GR1 → GR5 → GR3(GR3가 GR5의 `Badge icon`을 쓴다). 저장 구조·백업 형식·판정 규칙은 그대로다.
GR6·GR4는 PR③·④에서 이 문서에 절을 더한다(GR2는 맨 아래 "PR② — GR2" 절). **실기기 빌드·설치·조작은 하지 않았다**(지휘자가 메인 작업 트리에서 한다) — 화면 확인 목록만 아래에 있다.

## 이 환경에서 확인된 제약

1. `npm run mutation`(Stryker)이 **dry-run 단계에서 죽는다**(v2.6·v2.7 제약 1과 같다): 종료 코드 1, `Something went wrong in the initial test run`. 변이 점수는 없고 "결함 복원 표"로 대신했다. 죽으면 `.stryker-tmp/`가 남아 `npm test`를 깨므로 지웠다(2026-12-10 이 PR에서도 확인).
2. macOS `sed -i ''`는 한글 치환에서 깨질 수 있다 → 긴 치환은 파이썬으로 했다. 결함 복원은 `cp`로 백업 → 결함 → 해당 테스트만 돌려 실패 확인 → `cp`로 되돌리고 `cmp`로 원상복구를 확인했다.
3. ESLint는 안 쓰는 변수도 막고, quality-scan은 파일이 다른 같은 함수 이름을 막는다(v2.7 제약 3).
4. 이 워크트리에는 `ios/`·`.env.local`이 없다(CNG, gitignore). `npm run check`의 번들 단계는 `npx expo export`라 이것 없이 돈다. 실기기 빌드는 메인 체크아웃의 `.env.local`을 복사하고 `APPLE_TEAM_ID`를 환경변수로 줘야 한다. 실기기 빌드가 만드는 `ios/`는 vitest가 읽으므로 검사 전에 지운다.
5. **Xcode 27.2 빌드 절차(v2.7 제약 5):** `npm ci` 뒤 ExpoSQLite 명시적 모듈 빌드가 `_Builtin_stdarg` 오류로 실패한다. 빌드 때 `XCODE_XCCONFIG_FILE`로 `SWIFT_ENABLE_EXPLICIT_MODULES = NO`를 넣은 xcconfig를 준다(레포 설정은 그대로, 2026-12-10). 2026-12-10에 더 확인된 것: `npm ci` 뒤에는 `cd ios && pod install`을 **먼저** 한다 — 빠지면 `expo-sqlite/ios/sqlite3.h`가 없어 SDK sqlite3로 풀린 낡은 모듈이 공유 캐시 `~/Library/Developer/Xcode/DerivedData/ModuleCache.noindex`에 남고, 그 뒤 `exsqlite3_*` 오류가 63개 난다. 이미 났으면 그 `ModuleCache.noindex`를 지운다(프로젝트 DerivedData 삭제로는 안 고쳐진다). `expo run:ios --no-install`은 pod 설치 생략이지 앱 설치 생략이 아니다(빌드 뒤 기기에 설치된다).
6. **72시간 안에 루틴을 바꾸면 회복 지도가 이전 루틴 부위를 빠뜨린다**(기존 제약, 검토 P1). `muscleRecovery`는 지금 사용 중인 루틴에서만 계획 줄을 찾는다(`routineExerciseOfEntry(routine, …)`). 계산을 바꾸면 R18 범위라 고치지 않았다 — 지도가 "모든 부위가 회복됐어요"라고 잘못 말할 수 있다. 별도 이슈 후보(PLAN 7절).

## 범위 표

| 작업 | 커밋 | 바뀐 파일 | 새 테스트 |
|---|---|---|---|
| GR1 | `a9c915a` | `src/ui/SwipeToDelete.tsx`(새), `src/ui/Collapsible.tsx`(`description`), `src/ui/index.ts`, `src/session/SetInputs.tsx`(밀기 코드를 부품으로), `src/app/routines.tsx`, `src/core/readModel.ts`(`deletableRoutineIds`), `docs/UI-STANDARD.md`(한 문장), 테스트 3파일 | 8 (`app-scans` 5 · `importBackup` 1 · `properties` 2) |
| GR5 | `804bb41` | `src/session/exerciseStyle.ts`(새), `src/ui/Badge.tsx`(`icon`), `src/ui/Icon.tsx`(`target`·`core`), `src/app/workout.tsx`, `src/routine/RoutineExerciseSheet.tsx`, `src/app/(tabs)/settings.tsx`, `README.md`(한 줄), 테스트 2파일 | 16 (`exerciseStyle.test.ts` 11 · `app-scans` 5) |
| GR3 | `c25a0d3` | `src/ui/Button.tsx`(`selected`), `src/ui/Fields.tsx`(`ButtonRow selected`), `src/app/workout.tsx`, `src/app/(tabs)/history.tsx`(`CalendarMark`), `src/app/plans.tsx`, `scripts/app-scans.test.mjs` | 5 (`app-scans`) |
| `/code-review` 반영 | `e416442` | `readModel.ts`(`usedRoutineIds`), `routines.tsx`, `SwipeToDelete.tsx`, `history.tsx` 주석 | 0 |

PLAN GR1 설계표와 다른 점 두 가지(설계 판단 아님, 부품 모양):
- `SwipeToDelete`의 `label`은 접근성 이름 **전체**다(`"세트 2 삭제"`·`"{루틴} 삭제"`). PLAN은 세트 칸에서 `${label} 삭제`를 만든다고도 쓰고 루틴 카드에서 `${r.name} 삭제`를 넘긴다고도 써서, 카드 쪽 표기에 맞췄다. 세트 칸은 `label={`${label} 삭제`}`를 넘긴다 — 보이스오버 이름은 v2.7과 같다.
- `SwipeToDelete`에 `flat?: boolean`을 더했다(목록 카드 `Section`이 이미 모서리를 깎아 놓은 자리에서 안쪽 앞면을 다시 깎지 않는다). 루틴 카드는 `Panel`에 `bgCard`를 직접 깐다 — 밀리는 앞면이 비치면 휴지통이 카드 뒤로 보인다.

## 테스트 ↔ PLAN 검증 대응

### GR1

| PLAN 검증 | 테스트 |
|---|---|
| 사용 중이 아니고 기록 없는 루틴은 밀어 삭제(확인 Alert) | `app-scans` "루틴 카드는 제목 Collapsible + SwipeToDelete(top 정렬, 지울 수 있을 때만)…" · `properties` "사용 중인 루틴과 운동 기록이 있는 루틴은 지울 수 없고, 나머지는 모두 지울 수 있다" |
| 사용 중·기록 있는 루틴은 안 밀리고 보이스오버에도 삭제 버튼 없음 | 같은 속성 테스트(`deletable`) + `SwipeToDelete`가 `enabled` 꺼지면 밀기·휴지통 층을 모두 뺀다(`app-scans` "같은 트리를 그린다…") |
| 기록 있는 루틴 "기록 있음" | `app-scans` 루틴 카드 테스트(`' · 기록 있음'`) · `properties` "기록을 하나 더하면 지울 수 있는 루틴이 늘어나지 않는다" |
| 화면 판단을 건너 `removeRoutine`이 불리면 연결된 운동 기록 오류 | `importBackup.test.ts` "GR1 화면 판단을 건너 기록 있는 루틴의 deleteRoutine이 불리면…" |
| 펼친 채 사용 중 루틴을 바꿔도 펼친 상태 그대로 | `app-scans` "SwipeToDelete는 enabled가 꺼져도 같은 트리를 그린다" (일찍 `return` 없음, 휴지통 층만 `enabled &&`) — 실제 펼침 유지는 실기기 |
| 주차형 펼친 카드 맨 위 밀기 → 휴지통 아이콘이 제목 줄 높이 | `iconAlign="top"` 지정을 `app-scans` 루틴 카드 테스트가 잠금 — 시각은 실기기 |
| 제목·화살표로 펼침·접힘, 바꾸기·편집은 펼치지 않음 | `app-scans` "Collapsible은 description을 제목과 같은 누름 영역 안에 그린다"(기존 `action`은 누름 영역 밖) |
| 세로 스크롤 중 옆 흔들림은 안 밀림(문턱 그대로) | `app-scans` "…같은 트리…" 의 문턱 정규식(`dx>12`, `dx>dy×1.5`) — 느낌은 실기기 |
| 세트 칸 밀어서 삭제가 v2.7과 같음 | `app-scans` "밀기 코드는 … 한 곳에만 있다 — 세트 칸은 부품을 쓴다"(`TRASH_WIDTH`가 `SwipeToDelete.tsx` 밖에 없고 `SetInputs`가 부품을 쓴다) — 동작은 실기기 |
| 뒤로 가기 충돌 | `app-scans` "루틴 화면은 화면 어디서나 뒤로 가기를 끈다" |
| 안내 줄·운동일 없는 펼침 문구(10.1 원문) | `app-scans` 루틴 카드 테스트가 원문 그대로 포함하는지 본다 |

### GR5

| PLAN 검증 | 테스트 |
|---|---|
| A·B 섞인 Day → 주력·감각 배지 | `exerciseStyle.test.ts` "A·B가 섞인 Day에서 배지가 보인다 — 실제 d1 루틴" · `app-scans` "운동 화면: 방식 배지는 섞인 운동에서만…" |
| 전부 A → 배지 없음 | "전부 A인 Day에는 배지가 없다" |
| 코어 + 유산소 → 배지 없음 | "코어 종목 + 유산소인 Day에는 배지가 없다 — 유산소 줄의 기본값 A가…" |
| A + 유산소 → 배지 없음 | "A 종목 + 유산소인 Day에는 배지가 없다" |
| 대체 운동은 원 줄의 방식 | "대체 운동으로 바꾼 줄은 원 줄의 방식을 따른다" |
| 다른 Day에서 얹은 종목은 그 Day 줄, 줄 없음은 배지·집합 모두 없음 | "다른 Day에서 얹은 종목은…", "계획 줄이 없는 종목은 줄을 못 찾아 undefined다", "계획 줄을 찾지 못한 종목(undefined)은 집합에 들어가지 않는다" |
| 편집 시트: 감각 → 뜻 줄 "감각 점수로 보는 고립 종목", 저장 `group`은 `'B'`, 접기 제목 "운동 방식과 메모" | `app-scans` "편집 시트: 접기 제목 …" (`groups = ['A','B','core']` 순서와 `patch({ group })` 잠금) · `exerciseStyle.test.ts` "주력·감각·코어 이름과 뜻 줄이 확정 문구 그대로다" |
| 화면 문자열에 "A그룹·B그룹·운동 그룹"이 없다 | `app-scans` "화면 글자에 "A그룹·B그룹·운동 그룹"이 남지 않는다" |
| 내보내기 `(D1/A)`가 v2.7과 같다 | `export.test.ts` 수정 없이 통과 |
| (설정) "주력 종목 이완 시간", 저장 키 그대로 | `app-scans` "설정: …(제목·Segmented 이름 둘 다)이고 저장 키 aEccentricSec은 그대로다" |
| 속성(검토 I2의 일반화) | `exerciseStyle.test.ts` "유산소·찾지 못한 줄을 몇 개 더해도 판정이 바뀌지 않는다", "두 가지 이상의 방식이 있을 때만 참이다"(`hasMixedStyles`가 `src/core` 밖이라 `properties.test.ts`가 아니라 같은 파일에 뒀다) |

**화면 문자열 전수 `grep` 결과** (`grep -rnE "A그룹|B그룹|운동 그룹" src/app src/session src/routine src/records src/home src/settings`):

| 파일:줄 | 내용 | 판정 |
|---|---|---|
| `src/session/exerciseStyle.ts:6` | 주석("A그룹·B그룹"은 묶음이 아니라 방식이다) | 주석 — 남긴다 |
| `src/home/v27Home.test.ts:24` | 테스트 이름("B그룹을 포함해 증량 조건을…") | 테스트 이름 — 화면 문자열 아님, 그대로 |
| `src/home/v27Home.test.ts:27` | 테스트 이름("…원 종목 B그룹…") | 같음 |

고친 화면 문자열: `settings.tsx` 77·78줄 "A그룹 이완 시간" 2곳 → "주력 종목 이완 시간", `RoutineExerciseSheet.tsx` 170·171줄 "운동 그룹과 메모"·`Segmented label="운동 그룹"` → "운동 방식과 메모"·"운동 방식". 화면 글자는 더 없다.

### GR3

| PLAN 검증 | 테스트 |
|---|---|
| 감각 점수 2를 누르면 그 버튼만 채움 색, 보이스오버 "선택됨", 다시 누르면 해제, 폭이 같다 | `app-scans` "선택은 ✓ 글자 대신 채움 색과 접근성 선택 상태로…"(`ButtonRow selected`→`primary`, `accessibilityState.selected`, 선택 목록은 높이 44 유지) · "운동 화면의 감각 점수·보상작용 제목에 ✓가 없고 selected로 표시한다" · 해제 동작은 기존 `compensation.test.ts` `applySensoryScore` |
| 보상작용 두 개 → 두 버튼이 채움 | 같은 테스트의 `selected: comp.signs.includes(sign)` |
| 달력 범례 막대·점·테두리가 달력 칸과 같은 모양·색 | `app-scans` "기록 달력 범례는 글자 기호 대신 달력 칸과 같은 도형(CalendarMark)을 쓴다" — 라이트·다크는 실기기 |
| 휴식 배지에 시계 아이콘, 보이스오버는 "휴식 1:30" 그대로 | `app-scans` "휴식 배지에 timer 아이콘이 있고 글자는 "휴식 m:ss" 그대로다" · "Badge의 아이콘은 글자 크기·글자 색이고 Icon이 보이스오버에서 빠져 있다" |
| 플랜 카드 세 칸 아이콘 | `app-scans` "플랜 카드 세 칸 머리에 calendar·timer·strength 아이콘이 있다" |

## 결함 복원 표 (되살리고 → 실패 확인 → `cmp`로 원상복구, 모두 복구 확인)

| # | 작업 | 되살린 결함 | 실패한 테스트 |
|---|---|---|---|
| 1 | GR1 | `deletableRoutineIds`에서 `!used.has(r.id)` 제거(기록 있는 루틴도 밀림) | `properties` "사용 중인 루틴과 운동 기록이 있는 루틴은 지울 수 없고…" |
| 2 | GR1 | `SwipeToDelete`가 `enabled` 꺼지면 `return <View>{children}</View>`(트리가 바뀌어 펼침 소실) | `app-scans` "SwipeToDelete는 enabled가 꺼져도 같은 트리를 그린다…" |
| 3 | GR1 | `usedRoutineIds`가 첫 세션을 빼먹음(`slice(1)`) | `properties` 같은 속성 테스트 |
| 4 | GR5 | `hasMixedStyles`가 유산소 줄도 집합에 넣음(`line && !line.cardio` → `line`) | `exerciseStyle.test.ts` "코어 종목 + 유산소인 Day에는 배지가 없다…"·속성 "유산소·찾지 못한 줄을…" (2건) |
| 5 | GR5 | 설정 글자를 "A그룹 이완 시간"으로 되돌림 | `app-scans` "화면 글자에 "A그룹·B그룹·운동 그룹"이 남지 않는다"·"설정: "주력 종목 이완 시간"…" (2건) |
| 6 | GR3 | `ButtonRow`가 `selected`여도 `variant="secondary"`(채움 색 안 켜짐) | `app-scans` "선택은 ✓ 글자 대신 채움 색과 접근성 선택 상태로…" |
| 7 | GR3 | 달력 범례를 글자 기호(`━`·`□`)로 되돌림 | `app-scans` "기록 달력 범례는 글자 기호 대신…" |

## 변이 테스트

대상 파일은 `src/core/readModel.ts`(새 함수 두 개) 하나. 제약 1(Stryker dry-run 실패)로 점수 없음 — 위 결함 복원 1·3번(줄마다 손으로 망가뜨려 보기)으로 대신했다. 시도한 명령: `npm run mutation`(종료 코드 1, `.stryker-tmp/` 지움).

## 수정표 밖

없음. 기존 테스트는 하나도 고치지 않았다(`export.test.ts`의 `(D1/A)` 포함, 모두 그대로 통과).

## 실행 결과

- `npm run check` 전체 통과: 흔적 검사·경계·린트·knip·타입·테스트·번들(`npx expo export`) 모두 "통과", 끝 줄 "검사 통과".
- `npx vitest run`: **Test Files 107 passed (107) · Tests 1932 passed (1932)**. 이 PR이 더한 테스트 29개(GR1 8 · GR5 16 · GR3 5), 새 테스트 파일 1개(`exerciseStyle.test.ts`).
- `npm run typecheck` 통과. `git rev-list --count main..HEAD` = 4(구현 4: `a9c915a`·`804bb41`·`c25a0d3`·`e416442`) + 이 기록 커밋 1.
- RELIABILITY(main 판본) 방아쇠: R11(GR3 선택 라벨 — ✓를 빼고 선택 상태로, 라벨이 상태와 동작을 번갈아 말하지 않는다), R17(`routines.tsx`는 이미 읽어 둔 `tables.sessions`로 한 번 만든 집합을 쓴다 — 새 조회·전체 조회 추가 없음), R12(새 색 값 없음 — `theme` 토큰만, `app-scans` 화면 색 값 스캔 통과). R18은 이번 PR(GR1·GR5·GR3)에 걸리지 않는다.

## `/code-review high` 반영

Important 0 · Nit 3 · Pre-existing 0. 세 건 모두 `e416442`에서 반영했다.

| Nit | 처리 |
|---|---|
| `SwipeToDelete`가 `enabled` 꺼진 세트 칸에도 `overflow: 'hidden'` 감싸는 면을 입힘 — 안쪽 그림이 잘릴 수 있음 | 밀리지 않을 때는 모서리·자르기 스타일을 끈다(트리는 그대로) |
| "기록 있음" 표시와 밀기 판단이 같은 규칙(세션이 있는 루틴)을 두 군데서 계산 | `readModel.usedRoutineIds` 한 곳으로 합침 |
| 달력 범례의 식단 도형이 칸 테두리가 아니라 작은 칸이라는 주석 불일치 | 주석을 실제에 맞춤 — 식단은 칸 전체 테두리를 범례에서 같은 색 작은 테두리 칸으로 그린다 |

## 하지 않은 것

- **`CardioFields`(옛 유산소 입력)의 `✓ ` 선택 표시**는 고치지 않았다. PLAN 3절 표에 없다(GR3 범위는 다섯 가지). `src/session/CardioFields.tsx:15`에 같은 R11 문제가 남아 있다 — 별도 이슈 후보.
- 운동 화면 세트 칸이 `remove` 없이도(1세트뿐) 이제 `SwipeToDelete`로 감싸진다(`enabled={false}`). 전에는 감싸지 않았다. 트리가 항상 같아져 세트 수가 1↔2로 바뀔 때 안쪽 `NumberField`가 다시 만들어지지 않는 쪽으로 좋아지지만, 실기기에서 모서리·테두리가 v2.7과 같은지 본다(아래 목록).
- 72시간 안에 루틴을 바꾸면 회복 지도가 이전 루틴 부위를 빠뜨리는 기존 제약(검토 P1)은 GR2(PR②)의 DEV-RECORD 제약에 적는다.
- GR2·GR6·GR4(PR②~④)는 손대지 않았다. push·PR 없음.

## 실기기 확인 목록 (지휘자 — `verify-device`, 라이트·다크 · 글자 크게)

**GR1 — 루틴 화면**
- 루틴 1개(사용 중만): 밀어도 안 움직인다, 휴지통 버튼이 보이스오버에 없다.
- 루틴 3개(기록 있음·없음 섞임): 기록 있는 카드는 요약 줄 끝에 "· 기록 있음", 안 밀린다. 기록 없는 카드는 오른쪽으로 밀면 휴지통(카드 맨 위 제목 줄 높이)이 드러나고, 누르면 "루틴을 삭제할까요?" Alert → 삭제하면 사라지고 취소하면 카드가 닫힌 채 그대로다.
- 이름 30자 루틴, 주차형 루틴(42일) 펼침을 끝까지 스크롤하고 펼친 채 맨 위 밀기(휴지통이 제목 줄 높이에 보임), 운동일 0개 루틴 펼침("운동일이 없어요."), 휴지통이 드러난 상태.
- 카드를 펼친 채 사용 중 루틴을 바꾸면 카드가 펼친 상태 그대로다. 바꾸기·편집 버튼은 펼치지 않는다.
- 세로 스크롤 중 옆으로 살짝 흔들려도 카드가 안 밀린다. 화면 어디서나 밀어도 뒤로 가기가 걸리지 않는다(가장자리 뒤로 가기는 남음).
- 회귀: 운동 화면 세트 칸 밀기(완료 세트 확인 Alert, 미완료 세트는 바로 삭제, 1세트뿐이면 안 밀림). 안 밀리는 세트 칸의 모서리·활성 테두리가 v2.7과 같은가.
- 보이스오버: 카드마다 "◯◯ 삭제" 버튼이 늘 잡힌다(사용 중·기록 있는 카드 제외). `Collapsible` 제목 버튼이 제목·배지·요약을 함께 읽고 펼침 상태를 읽는다.
- 카드 사이 구분선(hairline)과 앞면 색(`bgCard`)이 라이트·다크에서 자연스러운가(밀 때 휴지통이 앞면 뒤로 비치지 않는가).

**GR5 — 운동 방식**
- 운동 화면: 섞인 Day(주력·감각 배지가 목표 배지 줄 맨 앞) / 전부 A Day(배지 없음) / 코어+유산소 Day(배지 없음) / 한 종목씩 보기.
- 루틴 편집 종목 시트: 세 방식을 차례로 골라 뜻 줄이 바뀌는지, 접기 제목이 "운동 방식과 메모"인지, 유산소 줄은 "운동 메모"에 방식 선택이 없는지.
- 설정 소리·템포 펼침: "주력 종목 이완 시간".
- 아이콘 `scope`·`figure.core.training`이 이 기기 OS에서 그려지는가(안 그려지면 빈 칸이 된다).

**GR3**
- 운동 화면 B 종목 컨디션 펼침: 감각 0~3을 각각 눌러 그 버튼만 채움 색이고 누르기 전후 폭·높이가 같은가, 다시 누르면 해제. 보상작용 사인 둘 선택.
- 휴식 배지 시계 아이콘(크기·색이 글자와 맞는가).
- 기록 달력(근력·유산소·식단이 다 있는 달): 범례의 막대·점·테두리 칸이 달력 칸 표시와 같은 모양·색인가(식단 범례는 작은 칸 테두리이고 달력은 칸 전체 테두리다 — 같은 색으로 읽히는가).
- 플랜 상세: 세 칸 머리 아이콘이 글자 크게에서도 줄바꿈 없이 들어가는가.

## 리뷰어에게 묻는 것

- `SwipeToDelete`에 PLAN에 없는 `flat` 속성을 더한 것(위 "PLAN GR1 설계표와 다른 점")이 맞는지.


---

# PR② — GR2 (오늘 탭: 근육 회복을 몸 그림으로)

기준 `main` acd88ff(PR① 머지 포함). 저장 구조·백업 형식·`muscleRecovery` 공식은 그대로다. **실기기 빌드·설치·조작은 하지 않았다**(지휘자가 한다).

## GR2 범위 표

| 커밋 | 바뀐 파일 | 새 테스트 |
|---|---|---|
| `76acca2` | `src/core/recovery.ts`(`recoveryLevel`), `src/home/bodyRegions.ts`(새 — `Region`·`bodyRegion`·`regionLevels`), `src/home/MuscleMap.tsx`(`MuscleVolumeMap.tsx`를 이름 바꿔 확장), `src/home/homeModel.ts`(`everWorked`), `src/app/(tabs)/index.tsx`, `src/ui/palette.ios.ts`(`recovery`), `README.md`(두 줄), 테스트 6파일 | 25 (`recovery.test` 2 · `properties` 3 · `bodyRegions.test`(새 파일) 7 · `palette.test` 6 · `homeModel.test` 1 · `app-scans` 6) |
| `/code-review` 반영 | (이 기록 커밋) `recovery.test.ts` 테스트 이름·단언 정리, 이 문서 | 0 |

PLAN과 다른 점(설계 판단 아님, 부품 모양):
- 컴포넌트를 `MuscleMap`으로 이름 바꿨다(보기가 둘이 돼서 "볼륨"만 가리키던 이름이 틀려졌다). 안에 `FigurePair`·`Chip`·`Legend`(두 보기가 같이 쓰는 부품)와 `RecoveryView`·`VolumeView`를 뒀다.
- 회복 범례는 몸 색 + 회복 3칸(볼륨 범례가 몸 색 + 열 4칸인 것과 같은 짜임).
- 회복 색 값: 청록 `#5CCDB9` → 파랑 `#2A8FB0` → 남보라 `#4A3FA6`(볼륨 열 색과 다른 계열, 밝기 내려감). 몸 색 대비 1.39·2.68·5.94(라이트 `muscleBase`), 이웃 단계 대비 1.93·2.21. 다크 `muscleBase`(`#D3D4DA`)에서도 1.30·2.51·5.56. 다크 값은 라이트와 같고(몸 그림 자체가 두 테마에서 밝은 회색 몸이라) 테스트는 각각 잰다.
- `muscleRecovery`가 이미 퍼센트 낮은 순이라 칩 순서는 그대로 쓴다.

## 테스트 ↔ PLAN 검증 대응

| PLAN 검증 | 테스트 |
|---|---|
| `recoveryLevel` 경계 90→0 … 100→0 | `recovery.test.ts` "경계: 90→0, 89→1, 60→1, 59→2, 30→2, 29→3, 0→3, 100→0" |
| 운동 직후 3 / 시간 지난 뒤 단계 / 72시간 넘으면 없음 | `recovery.test.ts` "운동 직후는 3단계, 30시간 뒤(…58%)는 2단계, 가슴 3세트 24시간 뒤(…67%)는 1단계, 72시간이 넘으면 목록에 없다" (PLAN 예시의 "6세트 30시간 63%"는 픽스처의 세트 수와 맞지 않아 실제 세트 수로 다시 셌다) |
| 속성: 0~3, 단조 비증가, 0은 90 이상일 때뿐 | `properties.test.ts` "속성: 회복 단계" 셋 |
| 대체 운동은 원 종목 부위로 센다 | 기존 `muscleRecovery` 테스트를 다시 돌려 통과(수정 없음) |
| 팔 → biceps·triceps 모두 | `bodyRegions.test.ts` "넓은 영역 "팔"…" |
| 가슴 1·흉근 3 → chest 3 | "같은 영역에 두 부위가 겹치면 큰 단계…" |
| 전신 → 모든 영역 0 | "영역이 없는 부위("전신")는…" |
| 어깨 2·후면 어깨 1 → rear 1, front 2 | "자기 값이 넓은 영역보다 먼저다…" |
| 속성(`regionLevels`): 최댓값 이하·0 이상, 순서 불변 | `bodyRegions.test.ts` 속성 둘 |
| 가슴 직후 chest 3 | "운동 직후 가슴(회복 3단계)은 chest 3" |
| 완료 운동 있음/없음 문구 | `homeModel.test.ts` "GR2 everWorked…" + `app-scans` "문구가 10.1 확정 원문 그대로다" |
| 볼륨 보기는 v2.7과 같은 그림·칩·범례 | `app-scans` "회복 보기는 …볼륨 보기는 heat 색을 쓴다" + 코드 리뷰가 "이전 level 식과 새 식이 같음"을 확인(`min(4, ceil(4·영역 최댓값/max))` = 부위별 단계의 영역 최댓값, 단조 증가라 같다) — 시각은 실기기 |
| `palette.test.ts` 대비 하한(라이트·다크 각각) | `palette.test.ts` "iOS 팔레트: light/dark 회복 지도 색" 3개씩 |
| 기본 보기 회복, 저장 안 함, 옛 "근육 회복" 섹션 지움 | `app-scans` "섹션 "근육 지도"에 Segmented…", "오늘 탭의 옛 "근육 회복" 글자 목록 섹션이 없고…" |
| 보이스오버 label | `app-scans` "보이스오버: 그림은 묶음 하나의 label로…" |

## 과거 판정 불변 확인 (PLAN 4절)

`git diff main -- src/core/recovery.ts`: **줄을 더한 것뿐**(삭제·수정 0). `muscleRecovery`·`RECOVERED_PERCENT`·`MuscleRecovery` 줄은 그대로고 파일 끝에 `recoveryLevel`(주석 4줄 + 함수 3줄)이 더해졌다.

```
@@ -33,3 +33,11 @@ export function muscleRecovery(...)
   return [...out.values()].sort((a, b) => a.percent - b.percent || a.muscle.localeCompare(b.muscle))
 }
+
+/** ...회복 퍼센트를 지도 색 단계로... */
+export function recoveryLevel(percent: number): 0 | 1 | 2 | 3 {
+  return percent >= RECOVERED_PERCENT ? 0 : percent >= 60 ? 1 : percent >= 30 ? 2 : 3
+}
```

## 결함 복원 표 (되살리고 → 실패 확인 → `cmp`로 원상복구, 모두 복구 확인)

| # | 되살린 결함 | 실패한 테스트 |
|---|---|---|
| 1 | `recoveryLevel`의 `>= 60`을 `> 60`으로 | `recovery.test.ts` "경계: 90→0, 89→1, 60→1, …" |
| 2 | `>= RECOVERED_PERCENT`를 `>`로(90이 1단계) | 같은 경계 테스트 |
| 3 | `regionLevels`의 큰 단계 `Math.max`를 `Math.min`으로 | `bodyRegions.test.ts` "같은 영역에 두 부위가 겹치면 큰 단계…" |
| 4 | `regionLevels`에서 넓은 영역(`broad`)을 자기 값보다 먼저 | `bodyRegions.test.ts` "자기 값이 넓은 영역보다 먼저다…" |
| 5 | `recovery` 색을 몸 색과 거의 같은 값으로 | `palette.test.ts` 회복 지도 색 4건(라이트·다크 각 2) |
| 6 | `everWorked`를 늘 `false`로 | `homeModel.test.ts` "GR2 everWorked…" |

## 변이 테스트

대상 `src/core/recovery.ts`. `npm run mutation`이 제약 1(Stryker dry-run 실패: `.stryker-tmp/sandbox/drizzle/0001_sync_ledger.sql` 파싱 오류, 종료 코드 1)로 점수를 못 낸다. 위 결함 복원 1·2번(새 함수의 두 경계)으로 대신했고 `.stryker-tmp/`는 지웠다. `bodyRegions.ts`는 `src/core` 밖이라 변이 대상이 아니다(3·4번 복원과 속성 테스트로 대신).

## 수정표 밖

없음. 기존 테스트는 하나도 고치지 않았다(`muscleRecovery` 기존 테스트·`homeModel` 골든 모두 그대로 통과).

## 실행 결과

- `npm run check` 전체 통과: 흔적 검사·경계·린트·knip·타입·테스트·번들(`npx expo export`) 모두 "통과", 끝 줄 "검사 통과".
- `npx vitest run`: **Test Files 108 passed (108) · Tests 1957 passed (1957)**(PR① 1932 + 새 테스트 25, 새 테스트 파일 1개 `bodyRegions.test.ts`).
- RELIABILITY(main 판본) 방아쇠: R11(`Segmented` 이름 "근육 지도 보기", 값 "회복"·"이번 주 볼륨" — 상태와 동작을 번갈아 말하는 글자 없음, 칩은 `accessibilityState.selected`), R12(`recovery` 토큰은 `palette.ios.ts`에만 있고 화면 파일에 hex 없음 — `app-scans` 색 스캔 통과, 다크를 따로 잼), R18(공식·단계 diff 없음, 위 절).

## `/code-review high` 반영

Important 0 · Nit 1 · Pre-existing 2.

| 지적 | 처리 |
|---|---|
| Nit: `recovery.test.ts` 테스트 이름("need 48시간, 63%, 1단계")과 본문("52시간, 58%, 2단계")이 어긋남 | 이름·단언을 실제 세트 수 기준으로 다시 썼다(위 대응표) |
| Pre-existing: `bodyRegion`이 "대퇴이두(근)"을 이두(`biceps`)로 분류한다(`/이두/`가 햄스트링 검사보다 먼저). 옛 `MuscleVolumeMap`에서 그대로 옮긴 규칙 | 고치지 않는다(옮긴 것, 범위 밖). 번들 시드의 부위 이름에는 "대퇴이두"가 없다(커스텀 루틴에서만). 별도 이슈 후보 |
| Pre-existing: 영역 레이어가 알파벳순이라 `shoulders`가 `frontShoulders`·`rearShoulders` 위에 그려진다 | 마스크가 겹치지 않는 것을 확인했다 — `scripts/blender/figure.py:140`이 꼭짓점마다 영역 **하나**만 정한다(`frontShoulders`·`rearShoulders`·`shoulders` 택일). 겹침이 없어 그리는 순서가 결과를 바꾸지 않는다. 실기기에서 어깨 + 후면 어깨 단계가 다를 때를 한 번 본다 |

## 하지 않은 것

- 72시간 안에 루틴을 바꿀 때 이전 루틴 부위가 빠지는 기존 제약(검토 P1)은 계산을 바꾸지 않았다(제약 6, 별도 이슈).
- 회복 퍼센트를 Day 제안에 쓰기, 회복 수동 조정, 유산소 회복, 몸 그림 돌리기 — PLAN 범위 제외.
- GR6·GR4는 손대지 않았다. push·PR 없음.

## 실기기 확인 목록 (지휘자 — `verify-device`, 라이트·다크 · 글자 크게)

오늘 탭 "근육 지도":
- **첫 사용(완료한 운동 0)**: 기본이 "회복", 몸은 기본 색, 칩 자리에 "운동을 마치면 부위별 회복이 여기에 보여요.", 범례 "회복됨 ▭▭▭▭ 지침", 맨 아래 계산 설명 한 줄.
- **회복 중 부위 0개**(완료 운동은 있고 72시간·90%가 지남): "모든 부위가 회복됐어요.", 몸은 기본 색.
- **1개 / 8개**: 칩이 퍼센트 낮은 순, 8개에서 줄바꿈이 어색하지 않은가. 칩을 누르면 "가슴 · 회복 45% · 약 20시간 뒤 90%" 한 줄, 다시 누르면 접힌다. 칩 높이 44.
- **운동 직후**: 방금 한 부위가 가장 진한 남보라(3단계), 시간이 지나며 파랑·청록으로 옅어지는가. 볼륨 보기의 노랑→빨강과 헷갈리지 않는가.
- **넓은 영역**: "팔"·"어깨"·"하체"로 계획된 부위가 이두·삼두·전면/후면 어깨·대퇴사두·햄스트링에 모두 칠해지는가. 어깨 + 후면 어깨 단계가 다를 때 뒤에서 후면 어깨가 자기 단계로 보이는가(리뷰 지적 2).
- **보기 전환**: "이번 주 볼륨"을 누르면 v2.7과 같은 그림·칩·범례·"부위별 세트와 목표" 접기. 앞뒤로 전환해도 깨지지 않고, 화면을 나갔다 오면 다시 "회복"이 기본.
- **글자 크게**: `Segmented`가 세로 라디오 목록으로 바뀌는가. 칩·범례·설명이 잘리지 않는가.
- **다크**: 회복 3색이 몸 색(밝은 회색) 위에서 구분되는가, 범례 막대가 보이는가.
- **좁은 폭(SE)**: 몸 그림 둘이 한 줄에 들어가고, 칩 줄바꿈이 괜찮은가.
- **보이스오버**: 그림 묶음이 "가슴 회복 45%, 등 회복 70%"(없으면 "모든 부위가 회복됐습니다")로 읽히고, 칩은 "가슴 회복 45%, 남은 시간 보기", 선택 상태가 읽히는가. `Segmented`가 "근육 지도 보기"로 읽히는가.

## 리뷰어에게 묻는 것

- 회복 색 값(청록→파랑→남보라)이 PLAN 사람 결정 3(다른 계열)에 맞는지. 값은 구현자가 정하는 자리였다.

# 근육 지도 그림 교체 (B1)

기준 `main` 63c5ae4(PR② 머지 포함). **결정 근거: 사람이 2026-12-10에 B1(경로 돌출+베벨)을 골랐다**(조사 시안 B2·해부 점토·지금 그림 기각). 저장 구조·`Region` 키·`regionLevels`·색 칠하기 방식(tintColor 층)은 그대로다. 실기기 빌드·설치·조작은 하지 않았다(지휘자).

## 범위 표

| 커밋 | 바뀐 파일 | 새 테스트 |
|---|---|---|
| `3c75a45` | `scripts/blender/muscle_map.py`(다시 씀), `scripts/blender/body-highlighter/`(새 — `front.svg`·`back.svg`·`LICENSE`), `scripts/blender/figure.py`(지움), `assets/muscle-map/*.png`(31장 → 29장), `src/home/muscleMapAssets.ts`, `src/ui/palette.ios.ts`(라이트 `muscleBase`), 테스트 2파일 | 4 (`bodyRegions.test` 2 · `palette.test` 2(라이트·다크 각 1)) |
| (이 기록 커밋) | 이 문서 | 0 |

- 경로: react-native-body-highlighter 3.2.0(MIT, `Copyright (c) 2022 ELABBASSI Hicham`)의 `bodyFront`·`bodyBack`을 이왜들 `Region` id로 바꾼 SVG. 앱 의존성이 아니다. 고지문은 같은 폴더 `LICENSE`. **앱에 오픈소스 고지 화면이 없어** 새로 만들지 않았다(지휘자 판단 필요).
- 굽기: `Blender -b --factory-startup --python scripts/blender/muscle_map.py -- assets/muscle-map`(이 맥북 약 25초). 조각마다 돌출 2·둥근 베벨 최대 4(SVG 단위) → Cycles 조명 렌더 → 옛 규약대로 body·부위·shade·light 흰 알파 PNG 480×954. 이번 실행이 만들지 않는 옛 층은 지운다.
- 층 PNG: **31장 651,095바이트 → 29장 468,413바이트**(알파 64단계·압축 100). 앞 12 부위(+윗가슴·어깨), 뒤 11 부위(+어깨). 옛 `front-hamstrings`·`back-biceps`·`back-quads`는 새 그림에 그 조각이 없어 없어졌다.
- 윗가슴 = 가슴 마스크 위 37.6%(시안과 같음), 어깨(`shoulders`) = 전면·후면 삼각근 마스크의 몸 바깥쪽 40%(옆 삼각근). 둘 다 밑 층 위에 겹쳐 그린다 — `regions` 순서가 그리는 순서.
- 라이트 `muscleBase` `#D9DBE1` → `#C4C8D1`(카드 `#EEF0F3` 대비 1.21 → 1.47). 다크 그대로.

### B1 시안 잡티를 없앤 방법 (`muscle_map.py`)

| 잡티 | 원인 | 처리 |
|---|---|---|
| 뒷목 검은 네모, 허리·복근 모서리 검은 점 | 경로에 0.5단위 안팎의 짧은 마디가 많다(앞 89조각 중 48). 베벨 오프셋이 그 마디와 길이 0 손잡이에서 뒤집힌다 | 2단위보다 가까운 점은 합치고(들어오고 나가는 손잡이 유지), 길이 0 손잡이는 이웃을 향하게(`VECTOR`) |
| 삼두 끝 흰 쐐기, 무릎·종아리 끝 점 | 반지름 0인 모서리를 안쪽으로 당기면 접힌다 | 15°보다 꺾인 점만 매끈한 손잡이로, 길이는 베벨의 2배까지(조각 모양은 유지) |
| 가는 조각(뒷목 날개)의 흰 줄 | 베벨이 조각 폭보다 넓다 | 베벨 = min(4, 0.3 × 조각 평균 폭) |
| 머리카락·머리 경계 얼룩 | 겹친 조각의 높이가 같거나 가는 조각이 더 낮다 | 모든 조각 위면을 같은 높이로 올린 뒤 SVG 순서대로 1e-4씩 위에 |
| 조각 가장자리 밝은 테(코드 리뷰) | 불러온 PNG는 straight 알파인데 밝기를 알파로 한 번 더 나눴다(렌더로 확인: 알파 0.3 픽셀 r 0.56, r/a 1.96) | 나누지 않는다 |

비교 그림(레포 밖): `.reports/musclemap-b1-compare.png` — 지금 vs 새 그림, 회복 라이트 / 볼륨 라이트 / 회복 다크 / 어깨 3 + 후면 어깨 1, 그리고 잡티 부위 시안 B1 vs 새 그림 ×3 확대.

## 테스트 대응

| 확인할 것 | 테스트 |
|---|---|
| 굽힌 PNG를 빠짐없이, 없는 파일 없이 가져온다 | `bodyRegions.test.ts` "assets/muscle-map의 PNG를 빠짐없이, 없는 파일 없이 가져온다" |
| 윗가슴·어깨 층이 가슴·삼각근 층 위에 그려진다 | "윗가슴·어깨 층은 가슴·삼각근 층 뒤에 그려 그 위쪽·바깥쪽을 덮는다" |
| 라이트 몸 색이 카드에서 떨어진다 | `palette.test.ts` "몸 색(muscleBase)이 근육 지도 바탕(bgSurface)에서 떨어진다(≥ 1.4)" (라이트·다크) |
| 회복 단계와 몸 색 대비 | 기존 테스트의 라이트 하한을 1.3 → **1.15**로(지휘자 결정 A, 2026-12-10). 이유를 테스트 이름에: 1단계 청록 `#5CCDB9`는 `#C4C8D1`과 밝기 대비 1.15지만 채도 차이와 조각의 그늘·틈으로 갈린다. 다크 1.3 그대로 |
| 어깨 + 후면 어깨가 같이 보인다 | 비교 그림 넷째 줄(뒤 삼각근 안쪽 1단계·바깥 3단계). `regionLevels`·PLAN 검증은 그대로 |

## 결함 복원 표

| # | 되살린 결함 | 실패한 테스트 |
|---|---|---|
| 1 | `muscleMapAssets.ts`에서 `front-upperBack.png` 가져오기를 지움 | "assets/muscle-map의 PNG를 빠짐없이…" |
| 2 | `upperChest`를 `chest`보다 먼저 | "윗가슴·어깨 층은…" |
| 3 | 뒤 `shoulders`를 `rearShoulders`보다 먼저 | "윗가슴·어깨 층은…" |
| 4 | 라이트 `muscleBase`를 `#D9DBE1`로 되돌림 | "몸 색(muscleBase)이 근육 지도 바탕(bgSurface)에서 떨어진다(≥ 1.4)" |

모두 `cp` 백업에서 되돌리고 `cmp`로 확인했다. 굽기 스크립트의 옛 층 지우기는 빈 `front-stale.png`를 두고 다시 구워 사라지는 것을 확인했다. 변이 테스트: `src/core` 변경 없음 — 대상 없음.

## 실행 결과

- `npm run check` 전체 통과(흔적·경계·린트·knip·타입·테스트·번들).
- `npx vitest run`: **Test Files 108 passed (108) · Tests 1961 passed (1961)**(PR② 1957 + 새 4).
- RELIABILITY(main 판본) 방아쇠: R12(라이트·다크 각각 잼, 색은 `palette.ios.ts`에만). 화면 파일은 바뀌지 않았다.

## `/code-review high` 반영

Important 4 · Nit 2.

| 지적 | 처리 |
|---|---|
| Important: 라이트 회복 1단계와 몸 색 대비 1.15 — 하한을 낮춰 통과시켰다 | 지휘자 결정 A(사람 지시 `#C4C8D1` 유지, 하한 1.15, 이유를 테스트 이름에). 실기기에서 밝은 곳 확인 목록에 넣음 |
| Important: `shoulders` 층이 없어져 "어깨"+"후면 어깨"면 뒤에서 어깨 단계가 안 보임 | 지휘자 결정 A: 삼각근 바깥 40%를 `shoulders` 층으로 잘라 겹침. `regionLevels`는 그대로 |
| Important: 밝기를 알파로 한 번 더 나눠 가장자리가 밝다 | 고침(위 표, 렌더로 straight 알파 확인) |
| Important: 가는 조각의 위면이 낮아 겹친 곳에서 묻힘 | 고침(위면 높이 맞춤) |
| Nit: 굽기가 옛 층을 지우지 않음 | 고침 |
| Nit: docstring이 PLAN에 없는 B1을 가리킴, PLAN 273줄(GR6 메달이 `muscle_map.py`의 `soften`을 `layers.py`로 옮김)과 어긋남 | docstring은 이 기록을 가리키게. **PLAN 고침은 설계자 몫** — `soften`·`figure.py`는 이제 없다(`pixels`·`save_alpha`는 있음). GR6 구현 전에 PLAN 4절 GR6 공용 함수 줄을 고쳐야 한다 |

## 하지 않은 것

- 오픈소스 고지 화면(앱에 없음 — 새로 만들지 않음). 근육 탭, SVG 렌더링, 새 의존성, GR6·GR4.
- 다시 구우면 Cycles 잡음 때문에 PNG가 바이트 단위로 같지 않다(몸 층은 같고 shade·light는 수 KB 차이).
- 머리카락 안쪽 가장자리의 가는 하이라이트는 그림의 일부로 남겼다(앱 크기에서 1px 안팎).

## 실기기 확인 목록 (지휘자 — `verify-device`, 라이트·다크 · 글자 크게)

오늘 탭 "근육 지도":
- **라이트, 밝은 곳**: 칠 안 된 회색 몸이 카드에서 분명히 떨어지는가. **회복 1단계(청록)가 회색 몸과 구분되는가**(대비 1.15 — 리뷰 지적 1). 범례 첫 칸(몸 색)과 1단계 칸이 구분되는가.
- **다크**: 몸·조각 틈·그늘이 읽히는가, 회복 3색·열 4색이 구분되는가.
- **조각 입체감**: 좌상단 빛, 조각 사이 틈. 뒷목·삼두 끝·허리·복근 모서리·무릎·머리카락 둘레에 검은 점·흰 쐐기가 없는가.
- **윗가슴**: 윗가슴과 가슴 단계가 다를 때 위쪽 띠가 따로 보이는가.
- **어깨 + 후면 어깨**(예: 어깨 3, 후면 어깨 1): 뒤 삼각근 안쪽 1단계·바깥쪽 3단계가 같이 보이는가. 앞 삼각근은 어깨 단계.
- **볼륨 보기**: 열 색 4단계가 조각 위에서 순서대로 읽히는가.
- **좁은 폭(SE, 최소 80pt)·넓은 폭(170pt)**: 그림이 찌그러지지 않는가(비율 480/954).
- **보이스오버**: 바뀐 것 없음(그림 묶음 label 그대로).

# PR③ — GR6 (메달 그림 자산)

기준 `main` 2ab5da7(B1 #116 머지 포함). **자산과 색 토큰만** — 화면 코드(`Medal.tsx`·`achievements.ts`·분석·완료 보고)는 GR4(PR④). 실기기 빌드·설치·조작은 하지 않았다. PLAN의 "기기에서 네 상태를 찍는다"는 화면 코드가 없어 **앱 칠하기를 흉내 낸 합성 그림**으로 대신했다(지휘자 지시).

## 범위 표

| 커밋 | 바뀐 파일 | 새 테스트 |
|---|---|---|
| `3d3d8ee` | `scripts/blender/medal.py`(새), `scripts/blender/layers.py`(새), `scripts/blender/muscle_map.py`(공용 함수를 불러옴), `assets/medal/{ribbon,face,shade,light}.png`(새), `src/ui/palette.ios.ts`(`medal`·`ribbon`), `src/ui/palette.test.ts` | 10 (라이트·다크 × 각인 4 + 은/잠금 1) |
| (이 커밋) | `/code-review` 반영: `palette.ios.ts`(라이트 `locked`), `palette.test.ts`, `medal.py`(리본 틈·키 조명), `assets/medal/*.png` 다시 구움, 이 문서 | 2 (라이트·다크 × 잠금/카드 1) |

- 굽기: `/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python scripts/blender/medal.py -- assets/medal`(Blender 5.3.0, 이 맥북 약 6초). 원판 메시(돔 판 → 안쪽 경사 → 둥근 테 → 둥근 바깥 모서리, 반지름 172px·가운데 위에서 324px)를 스크립트가 만들고, 금속 재질 + 왼쪽 위가 밝은 월드 + 키 조명으로 Cycles 렌더 1장. 판 가운데 밝기를 기준으로 어두운 곳 → `shade`, 밝은 곳 → `light`(`muscle_map.py`와 같은 방식). 리본은 numpy로 그린 띠 두 개(앞 띠 왼쪽 가장자리를 따라 6px 틈).
- 크기(512×512 RGBA, 알파 64단계): `face` 8,108 · `shade` 40,479 · `light` 17,058 · `ribbon` 6,010바이트. 100KB 상한은 스크립트가 `assert`로 지킨다. 알파 가장자리: Cycles 안티에일리어싱(면) · 띠 거리 함수 커버리지(리본) · 그늘·빛에 면 알파를 곱함 — 따로 `soften`이 필요 없어 만들지 않았다.
- **PLAN과 달라진 점(지휘자 지시):** PLAN의 "공용 함수 `pixels`·`save_alpha`·`soften`"은 B1(#116) 전 기준이다. 지금 `muscle_map.py`에 `soften`·`figure` 불러오기가 없어 `pixels`·`save_alpha` 둘만 `layers.py`로 옮겼다. **근육 지도는 다시 굽지 않았고 결과가 같다는 것은 코드 비교로 보인다:** 옮긴 두 함수의 본문은 같고, 전역 `W`·`H`를 쓰던 자리만 `pixels`는 불러온 그림의 `img.size`, `save_alpha`는 `alpha.shape`에서 읽는다. `muscle_map.py`는 렌더 해상도를 `W, H`(480×954)로 두고 그 렌더와 그것에서 나온 `(H, W)` 배열만 넘기므로 값이 같다. 블렌더에서 `import muscle_map`(굽지 않음)으로 두 함수가 `layers`에서 오고 `W, H = 480, 954`임을 확인했다. `assets/muscle-map/` diff 없음.
- 토큰(`palette.ios.ts`): `medal { bronze, silver, gold, locked, ink }`, `ribbon { workouts, streak, prs, muscle }` 라이트·다크 각각. 잠금은 두 테마 모두 은보다 어두운 회색이다(아래 리뷰 반영).

| 대비(실측) | 라이트 | 다크 | 하한 |
|---|---|---|---|
| 각인 vs 동·은·금·잠금 | 5.47 · 7.38 · 8.61 · 4.81 | 6.57 · 10.28 · 9.89 · 5.12 | 4.5 |
| 은 vs 잠금 | 1.53 | 2.01 | 1.5 |
| 잠금 vs 카드(`bgCard`) | 3.28 | 5.34 | 1.5 |

## 사람이 볼 그림 (기기 스크린샷 대신)

`.reports/medal-gr6-preview.png`(레포 밖, gitignore) — 라이트·다크 카드 위 96pt·64pt(@2x), 동(운동 횟수·파랑 리본)·은(주 연속·주황)·금(새 기록·보라)·금(부위·청록)·잠금, 그리고 같은 판의 흑백 변환본(I5). 확대본 `.reports/medal-gr6-zoom.png`(원본 512px, 라이트 금·다크 잠금 — 가장자리 확인용). 만든 스크립트 `.reports/medal-preview.swift`(`swift .reports/medal-preview.swift`, 색은 `palette.ios.ts`에서 읽음).

- 칠하는 방식은 PLAN GR4 그대로 흉내 냈다: 받음 = tint(ribbon, 종류색) → tint(face, 금속색) → shade → light → 가운데 SF Symbol(`ink`) / 잠금 = tint(face, `locked`) → shade → `lock.fill`(리본·빛 없음). 메달 아래 글자는 "{단계}{단위} · {동/은/금}", 잠금은 "{단계}{단위}".
- 가운데 그림 자리: 캔버스 위에서 324/512, 판 지름 241/512. 합성은 그림 크기를 메달 크기의 0.2배 pt로 그렸다 — GR4가 정할 값이다.
- **사람 판단:** 싸 보이면 결정 4의 ②(평면 배지)로 돌아선다(PLAN 4절 순서 5).

## 테스트 대응

| PLAN GR6 확인 | 테스트(`palette.test.ts` "iOS 팔레트: {light,dark} 메달 색 (v2.8 GR6)") |
|---|---|
| ① 각인 대 금속 3색과 잠금 색 대비 하한 | "각인(ink)이 {bronze,silver,gold,locked} 면에서 읽힌다(≥ 4.5)" |
| ② 은과 잠금 색의 구분 하한 | "은과 잠금 색이 구분된다(≥ 1.5, …)" |
| (리뷰 반영) 잠금 면 윤곽 | "잠금 면이 카드(bgCard)에서 떨어진다(≥ 1.5, …)" |
| 크기 100KB 이하 | `medal.py`의 `assert`(굽기마다) |

## 결함 복원 표

| # | 되살린 결함 | 실패한 테스트 |
|---|---|---|
| 1 | 다크 `locked`를 은에 가까운 `#B0B6C0`으로 | "은과 잠금 색이 구분된다" (dark) |
| 2 | 라이트 `ink`를 옅은 `#8A7A6A`로 | "각인(ink)이 … 읽힌다" 4개 (light) |
| 3 | 라이트 `locked`를 처음 값 `#E2E4E8`로 | "잠금 면이 카드(bgCard)에서 떨어진다" (light) |

모두 `cp` 백업에서 되돌리고 `cmp`로 확인했다. 변이 테스트: `src/core` 변경 없음 — 대상 없음.

## 실행 결과

- `npm run check` 전체 통과(흔적·경계·린트·knip·타입·테스트·번들). knip은 아직 쓰이지 않는 PNG·토큰을 막지 않았다(파일·의존성만 본다) — 무시 설정 추가 없음.
- `npx vitest run`: **Test Files 108 passed (108) · Tests 1973 passed (1973)**(B1 1961 + 새 12).
- RELIABILITY(main 판본) 방아쇠: R12 — 라이트·다크 각각 잼, 색은 `palette.ios.ts`에만(합성 스크립트도 그 파일을 읽는다).

## `/code-review high` 반영

Important 0 · Nit 3(+ 상한에 잘린 1).

| 지적 | 처리 |
|---|---|
| Nit: 라이트 `locked` `#E2E4E8`이 흰 카드 대비 1.27 — 리본·빛 없는 잠금 메달이 묻힘 | 고침: `#8A8E97`(카드 3.28, 은 1.53, 각인 4.81) + 잠금/카드 테스트 |
| Nit: 리본 틈 중심이 앞 띠 안쪽이라 실제 틈 약 2px | 고침: 틈을 x로 55 → 59px 옮겨 앞 띠 가장자리 바깥에 6px |
| Nit: DEV-RECORD 절이 없음 | 이 절 |
| (잘린 Nit) 키 조명이 원점을 겨냥, 원판 가운데가 아님 | 고침: `(0, CY, 0)`을 겨냥 |

## 하지 않은 것

- 화면 코드·`Icon` 표 이름 추가(GR4). 실기기 스크린샷(GR4에서 화면 검증자가 PLAN GR4 "화면 검증" 목록으로).
- 다시 구우면 Cycles 잡음으로 `shade`·`light`가 바이트 단위로 같지 않을 수 있다(이 맥북에서 두 번 구운 크기는 같았다).

## 리뷰어에게 묻는 것

- 리본은 단색 실루엣 한 장이다(앱이 종류색 하나로 칠한다). 주름·그늘을 넣으려면 리본 전용 그늘 층이 더 필요하다 — PLAN에 없는 층이라 넣지 않았다. 합성 그림을 보고 필요하면 GR4 전에 정한다.

# PR④ — GR4 (업적을 메달로)

기준 `main` fba7e2d(PR③ #117 머지 포함). 저장 구조·백업 형식·업적 판정과 단계는 그대로다. **실기기 빌드·설치·조작은 하지 않았다**(지휘자가 한다).

**이어받음(2026-12-11).** 앞 작업자가 인터넷 끊김으로 커밋 없이 멈췄다. 남은 변경을 `git diff`로 읽고 PLAN GR4와 맞춰 봤다: `src/core/achievements.ts`(`earned`·`achievementTiers`·`medalMetal`·`newlyEarned`·prs "누적")와 그 예시·속성 테스트, `Icon.tsx` 세 이름, `Medal.tsx`, 진열장·상세, 완료 보고 메달 줄은 이미 PLAN대로였고 타입 검사도 통과했다. 이번에 한 것: 화면 글자·목록 규칙을 `src/records/medalText.ts`로 빼서 PLAN 화면 검증 항목을 이름 붙은 테스트로(앞 작업자는 화면 테스트가 없었다), 완료 보고가 기존 `total`·`milestone`을 다시 계산하지 않게, 새 기록 헤드라인일 때 운동 횟수 메달 글자를 보이게(헤드라인이 말한 적이 없다), "뺀 계산에 그 부위가 없음" 테스트 추가(결함 복원에서 구멍), README, 시간 측정, 결함 복원, 리뷰 반영, 이 기록.

## 범위 표

| 커밋 | 바뀐 파일 | 새 테스트 |
|---|---|---|
| `7ca5835` | `src/core/achievements.ts`, `src/records/Medal.tsx`(새), `src/records/medalText.ts`(새), `src/records/Achievements.tsx`, `src/session/FinishReport.tsx`, `src/ui/Icon.tsx`(`flame`·`figure`·`lock`), `README.md`(두 줄), 테스트 3파일 | 22 (`achievements.test` 10 · `properties` 4 · `medalText.test`(새 파일) 8) |
| (이 기록 커밋) | `src/records/Achievements.tsx`(지금 값 줄), `src/records/medalText.ts`(주석), 이 문서 | 0 |

PLAN과 다른 점(설계 판단 아님, 부품 모양):
- 글자·목록 규칙(`medalCaption`·`metalName`·`medalLabel`·`nextText`·`shelfRest`·`finishMedals`·`finishCaption`)은 `src/records/medalText.ts`에 둔다. `Medal.tsx`는 그림만. RTL이 없어 RN 없는 파일로 떼야 테스트가 된다.
- 완료 보고 메달 크기 `space[12]×1.5`(72), 진열장 같은 크기, 상세 `space[12]×4`.
- PLAN의 "100번 · 금" 예시는 PLAN 자신의 등급 표(50·100·200 은)와 어긋난다 — 등급 표를 따랐다("100번 · 은").

## 테스트 ↔ PLAN 검증 대응

| PLAN 검증 | 테스트 |
|---|---|
| `earned` 10번 → [1 첫날, 10 열째 날], `reached`는 마지막 | `achievements.test` "earned: 서로 다른 날 10번 마치면…" |
| `earned` 새 기록 0→12 → 1·10 같은 날 | "earned: 한 운동으로 새 기록이 0→12개가 되면…" |
| `earned` 주 연속 끊겨도 처음 넘은 날 | "earned: 주 연속이 4주까지 갔다 끊기고…" |
| `achievementLabel` prs "누적 새 기록 10개" | "achievementLabel prs는 "누적 새 기록 n개"…" |
| `medalMetal` 예시·목록 밖 던짐 | "medalMetal: 단계 위치로 동·은·금, 목록 밖 단계는 던진다" |
| 속성 `medalMetal` 둘 | `properties` "medalMetal: 한 종류 안에서 단계가 커지면 등급이 내려가지 않고…"(두 속성을 한 `it`에) |
| 가슴 98→103 → 가슴 100, 보조 부위 안 셈 | "newlyEarned: 이번 운동으로 가슴이 98→103세트면…" |
| 주 연속 3→4, 같은 주 두 번째 → [] | "newlyEarned: 3주 연속이던 사람이…" |
| 새 기록 9→10 | "newlyEarned: 이 운동의 새 기록으로 누적 9→10개면…" |
| 결과에 `workouts` 없음 | "newlyEarned: 운동 횟수는 넣지 않는다…" |
| (더함) 뺀 계산에 그 부위가 없을 때 | "newlyEarned: 이 운동에서 처음 한 부위가 한 번에 100세트를 넘으면…" |
| 잠금(판정 한 곳) `isMilestone` ⇔ `reached.tier` | `properties` "잠금(판정 한 곳)…" |
| 속성 `newlyEarned` 둘 | `properties` "newlyEarned: 결과의 모든 단계는…", "…완료가 아니면 결과는 빈 배열이다" |
| 지난 운동 공유 카드에 메달 줄 없음 | `medalText.test` "기록 탭의 지난 운동(onDone 없음)에는 메달 줄이 없다" |
| 첫 운동 → 동메달 하나, 아래 글자 없음, 진동 한 번 | "첫 운동: 운동 횟수 동메달 하나…" + "진동(celebrate)은 한 곳에서 한 번…"(소스 스캔) |
| 업적 0번 → 종류마다 잠금 하나 + 진행 0 | "운동 0번이면 각 종류에 잠금 메달 하나…" |
| 1000번 이상 → "모든 단계를 받았어요" | "1000번 이상이면 다음 메달 없이…" |
| 보이스오버 받음·잠금 | "보이스오버: 받은 메달 "10번째 운동, 동메달, 받음, {날짜}"…" |
| (더함) 메달 아래 글자 | "메달 아래: 받음 "{n}{단위} · 동/은/금"…", "새 기록이 헤드라인을 차지하면…" |

## 과거 판정 불변 확인 (PLAN 4절)

`git diff main -- src/core/achievements.ts`의 `-` 줄은 셋뿐이다: 주석 한 줄, prs 이름표(`새 기록` → `누적 새 기록`, PLAN이 바꾸라 한 글자), `progress`의 `return`(`earned`가 더해졌을 뿐 `reached`·`next`·`value` 식 그대로).

```
-  if (a.kind === 'prs') return `새 기록 ${tier}개`
+  if (a.kind === 'prs') return `누적 새 기록 ${tier}개`
-  return { ...base, value, reached, next: tiers.find((t) => t > (reached?.tier ?? 0)) ?? null }
+  return { ...base, value, reached, earned, next: tiers.find((t) => t > (reached?.tier ?? 0)) ?? null }
```

나머지는 `+`만: `earned` 필드·`const earned`·`while` 한 줄, `achievementTiers`·`medalMetal`·`newlyEarned`. 단계 상수·timeline 계산 줄은 diff에 없다. 기존 테스트 4개는 `toEqual`에 `earned`가 더해진 것뿐(PLAN이 예고한 필드 추가).

## 시간 측정 (PLAN 6절 — **200ms를 넘었다, 사람에게 알린다**)

이 맥북 node(vitest), 7종목 세션, 데우고 한 번 잼:

| 완료 세션 수 | `newlyEarned`(완료 보고) | `achievements`(분석 > 업적, 기존) |
|---|---|---|
| 100 | 20ms | 9ms |
| 300 | 157ms | 78ms |
| 1000 | **1,653ms** | 829ms |

제곱으로 는다(기존 shortcut 주석대로 새 기록 셈이 세션마다 전체를 다시 훑는다, `detectPrs` → `bestBefore`). 기기(Hermes)는 이보다 느릴 수 있다. `bestBefore`의 매번 정렬을 빼 보면 1000회 1,386ms로 15%만 줄어 넣지 않았다(되돌림, `cmp` 확인). 제대로 줄이려면 `achievements`의 새 기록 줄을 한 번 훑으며 종목별 최고값을 들고 가게 다시 써야 하는데, 판정 파일(R18)의 계산을 바꾸는 일이라 이 PR에서 하지 않았다 — 사람 결정.

## 결함 복원 표 (되살리고 → 실패 확인 → `cmp`로 원상복구, 모두 복구 확인)

| # | 되살린 결함 | 실패한 테스트 |
|---|---|---|
| 1 | `medalMetal` `i < n/3`을 `<=`로 | `achievements.test` "medalMetal: 단계 위치로…" |
| 2 | `medalMetal` 은·금을 맞바꿈 | `properties` "medalMetal: 한 종류 안에서…" |
| 3 | `earned`의 `while`을 `if`로(한 점에서 한 단계만) | "earned: 한 운동으로 새 기록이 0→12개가 되면…" |
| 4 | `newlyEarned` `?? 0`을 `?? 99` | 처음엔 **아무것도 못 잡음** → 테스트 "처음 한 부위가 한 번에 100세트…"를 더해 실패 확인 |
| 5 | `newlyEarned`에서 `workouts` 거르기를 뺌 | "newlyEarned: 운동 횟수는 넣지 않는다…" |
| 6 | `earned.slice(had)`를 `slice(0)` | "3주 연속이던 사람이…", "누적 9→10개면…" |
| 7 | `medalLabel` 남은 수를 `tier`로 | `medalText.test` "보이스오버…" |
| 8 | `shelfRest`에서 다음 단계 빼기를 뺌 | "운동 0번이면 각 종류에 잠금 메달 하나…" |
| 9 | `finishCaption`의 `!hasPr`를 뺌 | "새 기록이 헤드라인을 차지하면…" |
| 10 | `finishMedals`의 `if (!finish)`를 뺌 | "기록 탭의 지난 운동(onDone 없음)에는…" |

(`before`를 "그 운동만"으로 바꾼 결함은 속성 테스트의 fast-check 줄이기가 끝나지 않아 18분 만에 멈췄다 — 5·6번으로 대신.)

## 변이 테스트

대상 `src/core/achievements.ts`. `npm run mutation`이 제약 1과 같이 dry-run에서 죽었다(`.stryker-tmp/sandbox-*/drizzle/0001_sync_ledger.sql` 파싱 오류, `Something went wrong in the initial test run`). 점수 없음 — 위 결함 복원 1~6번(이번에 바꾼 줄 전부: 등급 경계·순서, `while`, `?? 0`, 거르기, `slice`)으로 대신했고 `.stryker-tmp/`는 지웠다.

## 수정표 밖

없음(기존 테스트 4개의 `earned` 추가는 PLAN이 적은 것).

## 실행 결과

- `npm run check` 전체 통과(흔적·경계·린트·knip·타입·테스트·번들), 끝 줄 "검사 통과".
- `npx vitest run`: **Test Files 109 passed (109) · Tests 1995 passed (1995)**(PR③ 1973 + 새 22, 새 파일 `medalText.test.ts`).
- RELIABILITY(main 판본) 방아쇠: R12(메달·리본 색은 `palette.ios.ts` 토큰만, 화면 파일에 hex 없음 — `app-scans` 통과), R18(위 판정 불변 절).

## `/code-review high` 반영

Important 1 · Nit 3.

| 지적 | 처리 |
|---|---|
| Important: 완료 보고가 `achievements`를 두 번 돌려 기록이 많으면 화면이 멈춘다 | 잰 값을 위 "시간 측정"에 적었다. 판정 파일 계산을 바꾸는 일이라 고치지 않고 사람에게 올린다(PLAN 6절 "200ms를 넘으면 사람에게 알린다") |
| Nit: 운동 횟수·주 연속·새 기록 칸에서 지금 값(예: "1,200번", 지금 "6주")이 사라짐 | 고침: 다음 메달 줄 오른쪽에 옛 줄과 같은 `{값}{단위}`(부위는 이미 줄 머리에 있다) |
| Nit: 주 연속 헤드라인일 때 "4주 연속"이 헤드라인·칩·메달 글자로 세 번 | 고치지 않음 — PLAN 10.1은 운동 횟수만 생략하고, 칩의 되풀이는 이 PR 전부터다. 리뷰어에게 묻는 것 |
| Nit: `medalCaption` 주석 "100번 · 금"이 등급 규칙과 어긋남 | 고침: "100번 · 은" |

## 하지 않은 것

- 완료 보고 계산 시간 줄이기(위, 사람 결정). 메달 획득 저장·3D 회전·공유 이미지 — PLAN 범위 제외.
- 실기기 빌드·스크린샷. push·PR 없음.

## 실기기 확인 목록 (지휘자 — `verify-device`, 라이트·다크 · 글자 크게 · 흑백 한 장)

분석 > 업적:
- **기록 없음**: 운동 횟수·주 연속·새 기록 칸마다 잠금 메달 하나(회색 면·자물쇠·리본 없음·빛 없음), 아래 "1번"/"2주"/"1개", 진행 막대 0, "+8개"(주 연속 "+5개"), 줄 "1번째 운동까지 1번"과 오른쪽 "0번". 부위 접기 없음.
- **일부 받음**(예: 운동 12번·4주 연속·새 기록 3개): 받은 메달 "1번 · 동"·"10번 · 동"(동색 면·종류 색 리본·빛), 다음 "30번" 잠금 + 진행 막대 약 40%, "+6개". 주 연속은 "2주 · 동"·"4주 · 동" + "8주" 잠금.
- **동·은·금 한 화면**: 운동 50번 이상이면 "50번 · 은", 300번 이상이면 "300번 · 금". 은과 잠금이 구분되는가(라이트·다크).
- **1000번 이상**: 메달 9개 줄바꿈, 잠금·"+n개" 없음, "모든 단계를 받았어요" + 오른쪽 "1,0xx번".
- **부위 20곳**: "부위별 누적 세트 20곳" 접힘 → 펼치면 부위마다 이름·값 줄 + 메달 줄, 끝까지 스크롤.
- **메달 상세 시트**: 받은 메달 → 큰 메달, 제목(예: "10번째 운동"), "동메달", "{날짜}에 받았어요". 잠금 → 자물쇠 메달, "아직 못 받았어요", 막대 + "30번째 운동까지 18번". 주 연속·새 기록은 뜻 설명 한 줄.
- **보이스오버**: 메달이 버튼으로 "10번째 운동, 동메달, 받음, 12월 7일 (월)" / "30번째 운동, 아직 못 받음, 18번 남음". 그림은 읽히지 않는다.

완료 보고(운동 마치기 직후):
- **첫 운동**: "첫 운동을 완료했어요!" 아래 "새 메달" + 동메달 하나(아래 글자 없음), 진동 한 번.
- **메달 1개**(예: 3주 연속이던 사람의 이번 주 첫 운동): "4주 연속 · 동메달".
- **메달 4개 이상**(예: 10번째 운동 + 새 기록 10개 + 부위 100세트 + 주 연속): 가로 3개 + "외 n개". 새 기록 헤드라인이면 운동 횟수 메달에도 "10번째 운동 · 동메달"이 보인다.
- **동작 줄이기**: 메달이 튀지 않고 바로 보인다.
- **기록 탭에서 지난 운동 공유 카드**: 메달 줄 없음. 공유 이미지에 메달 없음.
- **기록이 많을 때(수백 회)**: 완료 보고가 뜨기까지 멈칫하는 시간(위 시간 측정).
- **다크·흑백**: 금속 색이 어두운 면에서 읽히는가, 흑백에서 받음(리본·빛)·잠금(자물쇠)·등급(글자)이 구분되는가. **글자 크게**: 메달 아래 글자·"외 n개"가 잘리지 않는가.

## 리뷰어에게 묻는 것

- 완료 보고 시간(1000회 1.65초, 300회 0.16초 — 이 맥북 기준): 새 기록 셈을 한 번 훑기로 다시 쓸지(판정 파일, 속성 테스트로 옛 셈과 같음을 잠가야 한다), 별도 이슈로 미룰지.
- 주 연속 헤드라인일 때 "4주 연속"이 세 번 나오는 것: 메달 글자도 생략할지, 칩을 뺄지, 그대로 둘지(문구 결정).
