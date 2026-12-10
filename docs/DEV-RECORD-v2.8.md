# v2.8 글자 대신 그림으로 개발 기록 (PR①: GR1·GR5·GR3)

PLAN v2.8(`c2eb8f5`)의 PR①을 구현했다. 순서는 GR1 → GR5 → GR3(GR3가 GR5의 `Badge icon`을 쓴다). 저장 구조·백업 형식·판정 규칙은 그대로다.
GR2·GR6·GR4는 PR②~④에서 이 문서에 절을 더한다. **실기기 빌드·설치·조작은 하지 않았다**(지휘자가 메인 작업 트리에서 한다) — 화면 확인 목록만 아래에 있다.

## 이 환경에서 확인된 제약

1. `npm run mutation`(Stryker)이 **dry-run 단계에서 죽는다**(v2.6·v2.7 제약 1과 같다): 종료 코드 1, `Something went wrong in the initial test run`. 변이 점수는 없고 "결함 복원 표"로 대신했다. 죽으면 `.stryker-tmp/`가 남아 `npm test`를 깨므로 지웠다(2026-12-10 이 PR에서도 확인).
2. macOS `sed -i ''`는 한글 치환에서 깨질 수 있다 → 긴 치환은 파이썬으로 했다. 결함 복원은 `cp`로 백업 → 결함 → 해당 테스트만 돌려 실패 확인 → `cp`로 되돌리고 `cmp`로 원상복구를 확인했다.
3. ESLint는 안 쓰는 변수도 막고, quality-scan은 파일이 다른 같은 함수 이름을 막는다(v2.7 제약 3).
4. 이 워크트리에는 `ios/`·`.env.local`이 없다(CNG, gitignore). `npm run check`의 번들 단계는 `npx expo export`라 이것 없이 돈다. 실기기 빌드는 메인 체크아웃의 `.env.local`을 복사하고 `APPLE_TEAM_ID`를 환경변수로 줘야 한다. 실기기 빌드가 만드는 `ios/`는 vitest가 읽으므로 검사 전에 지운다.
5. **Xcode 27.2 빌드 절차(v2.7 제약 5):** `npm ci` 뒤 ExpoSQLite 명시적 모듈 빌드가 `_Builtin_stdarg` 오류로 실패한다. 빌드 때 `XCODE_XCCONFIG_FILE`로 `SWIFT_ENABLE_EXPLICIT_MODULES = NO`를 넣은 xcconfig를 준다(레포 설정은 그대로, 2026-12-10). 2026-12-10에 더 확인된 것: `npm ci` 뒤에는 `cd ios && pod install`을 **먼저** 한다 — 빠지면 `expo-sqlite/ios/sqlite3.h`가 없어 SDK sqlite3로 풀린 낡은 모듈이 공유 캐시 `~/Library/Developer/Xcode/DerivedData/ModuleCache.noindex`에 남고, 그 뒤 `exsqlite3_*` 오류가 63개 난다. 이미 났으면 그 `ModuleCache.noindex`를 지운다(프로젝트 DerivedData 삭제로는 안 고쳐진다). `expo run:ios --no-install`은 pod 설치 생략이지 앱 설치 생략이 아니다(빌드 뒤 기기에 설치된다).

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
