# 개발·테스트 내역 (검토용) — v2.1 (VV)

> PLAN-v2.1의 구현 기록. PR 1(VV1 → VV2 → VV3 → 기록)이 만들고 PR 2가 잇는다.
> 맨 아래 "PR 1 기록"이 PR 1 몫의 모음(과거 판정 불변·변이·결함 복원·커밋 수·VV4 입력)이다. PR 2가 같은 문서에 이어 쓴다.

## 이 환경에서 확인된 제약 (누적 — v1.21 목록에서 웹 전용 항목을 빼고 잇는다)

1. `npx tsc --noEmit`을 직접 부르지 않는다 → **`npm run typecheck`**(`tsconfig.json` `include: ["src"]`, 웹 `build`는 없다). *(v1.21 제약 1을 VV2의 설정에 맞게 고침)*
2. React 렌더 테스트(RTL)가 없다 → 규칙은 **순수 함수 + 소스 스캔** 2층으로 잠근다. (v1.21 제약 5)
3. `git checkout <파일>`은 커밋되지 않은 작업을 버린다 → 되돌리기는 `cp` 백업으로 한다. (v1.21 제약 8)
4. 작업 시작 전에 `git log`와 `grep`으로 이미 구현됐는지 먼저 본다(v1.21 제약 10).
5. **환경이 바뀌었다(2026-11-26 Windows → macOS, Orca 작업 트리).** 옛 목록의 PowerShell·CP949·CRLF 항목(제약 11·12·17·21·30)은 해당하지 않는다.
6. **새로 확인 (VV2):** git은 남긴 `it`이 적은 파일의 `git mv`를 이름 바꿈으로 못 본다(`mealCalendar.test.ts` → `dietSlots.test.ts`는 삭제 + 신규로 센다). 파일 수는 이름 바꿈을 같은 파일로 세어 맞춘다.
7. **새로 확인 (VV3):** `import` 지정자를 찾는 정규식은 정규식 리터럴 안의 `from '\.\/derive'`도 import로 읽는다(`v113.test.ts:1043`). 지정자에 `\`가 들면 건너뛴다(`scripts/boundary.mjs`). 템플릿 리터럴 지정자(`` import(`react`) ``)는 못 본다 — VV4 입력 1.
8. **빠진 것(웹 전용, v1.21 목록 1·2·3·4·6·7·9·13~16·18~20·22~29·31·32):** 브라우저 `visibilityState`·`.css ?raw`·`javascript_tool`·Playwright·axe·WebKit·유리 검사·`innerText` 선택자·`node:fs`→`npm run build` 등. 웹이 없으니 해당하지 않는다. 필요하면 `git show WEB_FINAL:docs/DEV-RECORD-v1.21.md`.
9. **PR 2가 채운다(PLAN "완료 후 DEV-RECORD"의 나머지):** Expo SDK·RN·React 실제 버전 · 무료 계정 7일 만료일 · Hermes `crypto.randomUUID` 없음(확인한 방법) · `toLocaleString` 쉼표 · gist 100개 한 쪽 · `name` ASCII · 네이티브 빌드 시간 · `dist` 크기 · Astryx A/B 중 한 것. PR 1에는 앱·기기가 없어 확인할 것이 없다.

## 배포 영향

**웹(Pages)은 바뀌지 않는다. 이 PR부터 배포가 없다.** 레포에서 웹 코드를 지웠다(`WEB_FINAL`에 있다). 남은 것은 코어·시드·검사 도구.

## WEB_FINAL

`gh run list --workflow deploy.yml --status success --limit 1 --json headSha,createdAt` →
`headSha` = `d87ef6d639ddfba433442f35b5e46823b5357c13`, `createdAt` = 2026-11-27T01:06:58Z.
(PLAN 작성 때의 `aa0f0be` 뒤 PLAN 개정 PR #61 머지가 다시 배포했다. 문서만 바뀌어 웹 코드는 같다.
지휘자는 PR 1 머지 직전에 같은 명령의 첫 줄이 같은지 본다.)

## VV1. 웹 배포 끄기

| 항목 | 내용 |
|---|---|
| 바뀐 파일 | `.github/workflows/deploy.yml` 삭제 · `README.md`(머리 소개·"배포" 절) · `docs/DEV-RECORD-v2.1.md` 신규 |
| 테스트 | 새로 만든 것 없음(워크플로 삭제). 기존 테스트·코드 무변경 |

검증 출력:

- `ls .github/workflows` → `ci.yml security.yml`
- `git grep -n "deploy-pages\|upload-pages-artifact" -- .github` → 0줄
- `ci.yml`(필수 검사 `ci`)·`security.yml` 무변경

사람이 볼 것(PR 1 머지 뒤): `gh run list --workflow deploy.yml --limit 1`의 `headSha`가 `WEB_FINAL` 그대로이고(새 실행 없음), 폰의 웹앱이 평소처럼 열린다.

## VV2. 웹 지우기

배포 영향: **웹(Pages)은 바뀌지 않는다.** 지운 것은 레포의 웹 코드뿐이다(`WEB_FINAL`에 있다 — 이 레포에는 아직 그 태그가 없다. 지휘자가 PR 1 머지 직전에 만든다).

### 범위

| 항목 | 내용 |
|---|---|
| 커밋 | 이 커밋(VV2). `git rev-list --count main..HEAD` → 2 (VV1 · VV2) |
| 바뀐 파일 | 183개: 신규 4(`readModel.ts` `dietSlots.test.ts` `v21.test.ts` `test-paths.test.mjs`) · 지움 135 · 고침 44(이 기록 포함). `mealCalendar.test.ts` → `dietSlots.test.ts`는 `git mv`지만 남긴 `it`이 6개뿐이라 git은 이름 바꿈으로 보지 않고 삭제 + 신규로 센다 |
| 테스트 | 전 88파일/1921 → 후 **61파일/1318** (지운 630 + 더한 27) |
| 더한 테스트 | `v21.test.ts` describe `VV2` 20 · `properties.test.ts` 속성 2 · `test-paths.test.mjs` 5 |

### 1) 떼어 둔 것 (지우기 전, 식 그대로)

| 새 자리 | 담은 것 | 옛 자리 |
|---|---|---|
| `src/lib/readModel.ts`(새) | `RoutineBundle` `buildRoutineBundle` `dayTotalSets` `exerciseLabel` `settingValue` `pickActiveRoutine` `pickOpenSession` `DietReadModel` `buildDietData` `findPlan` `dietDayFor` | `useRoutine.ts` · `useDiet.ts` · `db/index.ts:74-133` |
| `src/lib/bannerQueue.ts` | `BANNER_DELOAD` `BANNER_BACKUP` `BANNER_PHASE` `BANNER_COMPENSATION` | `store/ui.ts:23-26` |
| `src/lib/diet.ts` 끝 | `parseTimeHint` `allSlots` `isTrainingOnlySlot` | `mealCalendar.ts` |
| 반쪽 파일 | `backup.ts` − `createBackup`·`restoreBackup`·`../db` import, `stripSecrets`에 `export`만 · `secrets.ts` − 토큰 함수 셋과 `PREFIX`·`GIST_TOKEN_KEY` · `db/seed.ts` − `SeedResult`·`ensureSeed`와 그것만 쓰던 import | |

`pickActiveRoutine`의 "기본키 순 첫 루틴"은 Dexie `toCollection().first()`(기본키 순)를 `id` 오름차순 정렬의 첫 원소로 옮겼다. `buildDietData`는 `useDiet`의 `?? fallback` 식을 그대로 쓴다(`settingValue`를 거치지 않는다 — PLAN대로).

### 2) 지운 것

화면·부품·앱 틀(`src/screens` `src/components` `src/ax` `src/store` `App.tsx` `main.tsx` `index.html` `public/`) · `src/db/index.ts` · `src/lib` 웹 전용 17(+테스트 `beep` `inputProps` `useRestTimer`) · `vite.config.ts` `tsconfig.app.json` `tsconfig.node.json` · 웹 검사 스크립트 6 + `scripts/lib/` + 웹 검사 테스트 17 · `docs/ASTRYX-INVENTORY.md` · dependencies 전부와 dev 8개(`knip.json`의 `ignoreDependencies`도). 안 지운 것: `docs/` 과거 기록·스크린샷, 뿌리 `PLAN-v1.1.md`.

설정: `tsconfig.json` 한 파일(`jsx`·PWA `types` 뺌, `types: ["vite/client"]`) · `src/vite-env.d.ts` 한 줄 · `package.json` `scripts`(`dev`·`build`·`preview` 지움, `typecheck` = `tsc --noEmit`) · `package-lock.json`(`npm install --package-lock-only`, `npm ci --dry-run` 통과) · `scripts/check.mjs`·`ci.yml`(`Astryx 뒷걸음`·`빌드`·`첫 화면 크기` 지움, `타입` 더함) · `eslint.config.js`(`jsx-a11y`만 지움) · `knip.json`(`entry`에 `src/lib/*.ts`·`src/db/*.ts`) · `eslint-suppressions.json`(`--prune-suppressions` — diff는 키 삭제·`count` 감소뿐, `+`줄 0) · `quality-allow.json`은 지울 항목이 없었다(`sourceScan`·`testFixtures` 둘 다 남는 테스트가 쓴다).

### 3) 테스트 정리 — 지운 이름 (파일 · 전 → 후 · 지운 이유)

규칙 줄은 PLAN VV2 3)의 표: 첫 줄 = 경로 배열 원소 빼기 · 기대 갱신 · 문장 지우기, R1 = 지우는 파일의 소스·CSS를 읽는다, R2 = 지우는 모듈의 함수·상수를 부른다, R3 = 브라우저·DOM·Dexie·localStorage 동작.

| 파일 | 전 → 후 | 지운 묶음 · 이유 |
|---|---|---|
| `scripts/{rr3 rr5-wrap rr7 rr8 rr9 rr10 rr11 ss0 ss2 ss3 ss4 ss5 ss6 ss7 ss8 ui-space ui-check-lib}.test.mjs` | 129 → 파일째 | 2) "웹 검사 테스트" — 지운 스크립트·화면·웹 CSS를 본다(R1) |
| `scripts/check.test.mjs` | 2 → 1 | "빌드와 첫 화면 크기만 --fast에서 빠진다" — 그 단계가 없다(첫 줄 규칙, PLAN 3)) |
| `src/components/NumberStepper.test.ts` | 9 → 파일째 | 지운 부품(R2) |
| `beep` · `useRestTimer` · `inputProps` `.test.ts` | 29 · 20 · 6 → 파일째 | 지운 웹 lib(R2). 6) 표가 v2.2로 넘기는 것(타이머 계산·소리 값)은 `git show WEB_FINAL:<경로>` |
| `mealCalendar.test.ts` → `dietSlots.test.ts` | 21 → 6 | `git mv`. 남김: 시각 파싱 3 · 슬롯 합집합 3. 지움: 기본 선택 3 · .ics 형식 9 · 텍스트 이스케이프 3(R2) |
| `audioIndependence` · `audioRecovery` · `guideFinish` | 8 · 16 · 8 → 파일째 | 소리 파일·`beep`·`components/*.tsx`(R1·R2) |
| `v117` · `v120` · `v121` · `v121ss7` · `v121ss8` | 21 · 118 · 56 · 7 · 3 → 파일째 | Astryx·화면·`ax` 소스, `chartTheme`·`sensoryDot`·`cellLabel`(R1·R2). `v120` 118개 중 하나("legacy 시트 목록이 비었다")는 통과했지만 `components/`가 비어 **헛돌며 통과**한 것이라 같이 지웠다 |
| `backupTime` | 15 → 8 | 리마인드 2·`GistPanel`·`ImportPanel`·`gistSync` 스캔 5(R1·R2). 남김: 로컬 시각 변환 6 · "UTC 날짜로 셌다면"(순수) · 시각 표시 `slice(0, 16)` 스캔(넓은 glob) |
| `bannerQueue` | 19 → 13 | 화면 배선 3 · 백업 미설정 3 — `HomeScreen` 소스(R1). 남김: 큐 순수 함수 전부·"미설정 상태는 큐에 들어가지 않는다" |
| `dayChoice` | 23 → 13 | AA1 4 · AA2 3 · EE3 3 — `/src/**/*.tsx`(R1) |
| `dietAccess` | 4 → 3 | "스캔이 실제로 참조를 찾는다" — `db.dietDays`를 쓰는 곳이 Dexie와 함께 사라졌다(R3). **표 밖 판단**(아래) |
| `dietBackup` | 12 → 5 | debounce 3(`gistSync`) · 백업 예약 지점 3(화면·`useDiet` 스캔) · 건너뛰기 1(`gistSync` 소스)(R1·R2). 남김: 백업 지문 5 |
| `gist.test` | 19 → 16 | 백업 리마인드 3(`gistSync.backupReminder` — 6) 표, v2.2) |
| `polish` | 19 → 2 | BB1 탭바·아이콘 6 · BB3 2 · BB5 3 · BB7 6 — 화면 소스·`__APP_VERSION__`·`chartTheme`(R1·R2). 남김: 정규식이 이모지·리터럴을 잡는다 2(순수) |
| `properties` | 10 → 9(+2) | `clampStep` · `sensoryDot` · `chartColor` 속성 3(3) "`properties.test.ts`" 줄, 6) 표 v2.2·v2.3) |
| `setRowState` | 15 → 11 | 화면 배선 4 — `ExerciseCard` 소스(R1) |
| `soundCancel` | 18 → 2 | CC2 8 · 경계음 5(`beep`) · 설정 미리 듣기 1 · 화면 배선 2(R1·R2). 남김: 글라이드 심볼 스캔 2(넓은 glob·순수) |
| `strengthWork` | 29 → 24 | 정규화 사본 2(`DietDayEditor` 예외 경로) · X1 식단 렌더 3(화면 소스)(R1). **표 밖 판단**(아래) |
| `tempo` | 48 → 43 | V1 종료 라벨 4(`TempoGuideSheet` 소스) · "템포 톤이 틱·차임 대역과 겹치지 않는다"(`beep.TICK`) |
| `timerOwnership` | 10 → 2 | 타이머 단일 소유 4 · 최소화 3 · 표시 두 곳 1(`App`·화면 소스)(R1) |
| `uiConsistency` | 19 → 3 | X6 2 · X8 2 · X9 2 · 캘린더 4 · AA3 식단 시트 3 · AA3 표기 1 · 기록 탭 2 — `/src/**/*.tsx`·`ax/parts.css`(R1). 남김: 주석 제거 · `NO_COMPENSATION` 값 · "표시 문구 사본이 diet.ts 하나뿐"(넓은 glob) |
| `v110` | 29 → 27 | 편집기·화면이 `pairedVariant`를 안 부른다 2(R1) |
| `v111` | 40 → 36 | GG1 `ExerciseCard` 칩 1 · GG2 `ExerciseCard`·`SessionScreen`·`HomeScreen` 스캔 3(R1) |
| `v112` | 67 → 66 | JJ3 `FinishSheet` 소스 스캔 1(R1) |
| `v113` | 105 → 101 | KK1 `HomeScreen` 1 · KK2 `ExerciseCard` 1 · KK3 `DayPickerSheet`·`HomeScreen` 2(R1) |
| `v115` | 50 → 45 | MM1 `useDiet` 1 · MM2 화면·`FoodLogSheet` 4(R1) |
| `v116` | 69 → 55 | NN1 `routineStore`·`seed` 2 · NN2 4 · NN3 3 · NN4 5(R1·R3). 표 기대 `v116:928·1157`이 여기 든다 |
| `v118` | 2 → 1 | PP2 `ax/index.tsx` Sheet(R1) |
| `v119` | 18 → 3 | QQ0 2 · QQ2 1 · QQ3 3 · QQ4 3 · QQ5 3 · QQ6 3(스크립트·`main.tsx`·`components`·`.tsx`)(R1). 남김: `useSheetDismiss` 이름 없음(넓은 glob) · `once` · 스캔 정규식 확인(순수) |
| `v18` | 85 → 66 | CC6 6(`useRestTimer` — v2.2) · 화면 배선 13(R1·R2) |
| `v19` | 60 → 54 | DD1 플랜 시트 1 · DD2 시드 이관 1(`ensureSeed`) · 편집기 훈련일 조작 2 · DD3 5-b 편집기 2(R1) |

합계: 전 1921 − 지운 630 + 더한 27 = 후 1318. 파일: 88 → 61(지운 파일 29 · 새 파일 2 · `mealCalendar` → `dietSlots`는 같은 파일로 센다).

### 4) 원소 빼기 · 기대 갱신 · 문장 지우기 (자리 표)

| 자리(후 줄) | 한 일 | 전 → 후 · 남은 경로 |
|---|---|---|
| `dietAccess.test.ts:28` | 원소 빼기 | `ALLOWED` `['/src/db/index.ts', '/src/lib/backup.ts', '/src/lib/useDiet.ts']` → `['/src/lib/backup.ts']` |
| `dietAccess.test.ts:57` | **기대 갱신** | `['/src/lib/useDiet.ts']` → `['/src/lib/readModel.ts']` |
| `strengthWork.test.ts:307-310` | **기대 갱신** | `derive`·`useDiet`·화면 셋(주석 줄 하나) → `['/src/lib/derive.ts', '/src/lib/readModel.ts']` |
| `strengthWork.test.ts:314-317` | 원소 빼기 | 근력 기준 판정 `for … of`에서 `'/src/lib/useDiet.ts'` 줄을 뺌 → `suggestNextDay.ts` · `dashboard.ts` |
| `v111.test.ts:609·710` | 원소 빼기 | glob `['/src/lib/*.ts', '/src/screens/*.tsx', '/src/components/*.tsx']` → `['/src/lib/*.ts']` |
| `v111.test.ts:618` | 원소 빼기 | `'/src/screens/SummaryScreen.tsx'` 뺌 → `prefill.ts` · `exportMarkdown.ts` |
| `v111.test.ts:626` | 원소 빼기 | `'/src/screens/SummaryScreen.tsx'` 뺌 → `exportMarkdown.ts` |
| `v1112.test.ts:222·226` | 원소 빼기 | glob·`for … of`에서 `'/src/components/DietDayEditor.tsx'` 뺌 → `exportMarkdown.ts` |
| `v113.test.ts:370` | 원소 빼기 | `HomeScreen.tsx` 뺌 → `sessionFactory.ts` · `lib/**` · `!lib/**/*.test.ts` |
| `v113.test.ts:649·654` | 원소 빼기 | `ExerciseCard.tsx`·`HomeScreen.tsx` 뺌 → `exportMarkdown.ts` · `setPlan.ts` / `for … of`는 `exportMarkdown.ts` |
| `v113.test.ts:755-760` | 원소 빼기(여러 줄 — 명령이 못 보는 자리) | `DayPickerSheet.tsx`·`HomeScreen.tsx` 줄 뺌 → `dayGap.ts` · `exportMarkdown.ts` |
| `v113.test.ts:909·915` | 원소 빼기 | `HomeScreen.tsx` 뺌 → `exportMarkdown.ts` · `progression.ts` / `for … of`는 `exportMarkdown.ts` |
| `v113.test.ts:920-922` | 문장 지우기 | `expect(count(src('/src/screens/HomeScreen.tsx'), 'dayGapNotice(')).toBe(1)` — 같은 `it`의 `sessionDayGapLine(` 문장이 남는다 |
| `v114.test.ts:357·454` | 원소 빼기 + `n` 줄임 | `SummaryScreen.tsx` 뺌 → `exportMarkdown.ts` · `history.ts` / `toHaveLength(3)` → `(2)` |
| `v114.test.ts:515` | 원소 빼기(**이름 배열**) | `['exportMarkdown.ts', 'HistoryScreen.tsx', 'SummaryScreen.tsx']` → `['exportMarkdown.ts']` — 경로가 아니라 파일 이름이라 아래 명령이 걸러 주지 못한다(그 밖의 줄 표) |
| `v115.test.ts:600` | 원소 빼기 | `'/src/components/DietDayEditor.tsx'` 뺌 → `exportMarkdown.ts` |
| `v19.test.ts:322-329` | 문장 지우기 | "스캔이 실제로 그 표현을 잡는다"의 마지막 `expect(editor()).not.toContain('diet-daytype')`(과 그 주석 줄)와 그것만 쓰던 `editor` 도우미 |
| `v116.test.ts:916-918` | 문장 지우기 | `routineStore.ts`를 읽는 `const store`·`expect` 둘 — 같은 `it`의 `진행 중인 세션을 마치거나` 스캔이 남는다 |

기대 표(`toEqual`·`toContain` 경로 18곳)의 나머지: "그대로" 7곳(`uiConsistency:207` `v112:520·524` `v113:387` `v114:512` `v116:902·921`)은 VV2 뒤 결과가 지금 기대와 같음을 실행으로 확인(통과), "지움" 9곳(`audioIndependence:47` `audioRecovery:235` `timerOwnership:39` `dietBackup:92` `strengthWork:395` `v116:928·1157` `v120:188·414`)은 위 3)의 파일째·묶음째 지움에 들어 있다. **실제 결과가 표와 달라 멈춘 곳은 없다.**

### 5) 과거 판정 불변 확인

**① 이름 집합** — `vitest --reporter=json`(전: 이 커밋 직전, 후: 이 커밋)의 `fullName` 개수 비교: **후에만 있거나 늘어난 이름 27개, 전부 VV2가 더한 것**(`VV2 …` 20 · `속성: 읽기 모델 (readModel — VV2) …` 2 · `헛도는 경로 막이 …` 5). 지운 이름은 위 3) 표.

**② 남긴 본문 불변** — PLAN의 명령(`d() { git diff -M --diff-filter=MR … }` · `comm -13`) 출력은 **49줄**(45 + 4)이고 전부 아래 분류에 든다:

| 줄 | 무엇 |
|---|---|
| 속성 줄 45 | `properties.test.ts`에 VV2가 더한 속성(`readModel — VV2` describe의 도우미·단언 — `properties.test.ts`를 빼고 돌리면 아래 4줄만 남는다) |
| `expect(Object.keys(ll3Sources)).toHaveLength(2)` | 3) 원소 빼기로 줄인 `toHaveLength(n)` |
| `expect(callers).toEqual(['/src/lib/readModel.ts'])` · `'/src/lib/readModel.ts',` | 3) 기대 표의 기대 갱신(`dietAccess:57` · `strengthWork:309`) |
| `for (const f of ['exportMarkdown.ts']) {` | **그 밖의 줄 1** — `v114.test.ts:515`. 경로가 아닌 파일 이름 배열의 원소 빼기라 명령의 `DEL` 정규식이 걸러 주지 못했다. 위 4) 표에 있다 |

빈 기대 `grep`(`toEqual([])`) → **빈 출력**(종료 코드 1).

**④ 골든 일곱** — 전후 JSON에서 `fullName`이 일곱 제목(`GG1 골든 (리팩터링 전 기준)` `JJ1 — 생성 불변 (골든)` `JJ2 — normal 불변 (골든)` `KK 골든` `LL0 골든 — v1.13 출력` `MM0 골든 — v1.14 출력 고정` `NN0 골든 — v1.15 출력 고정`)으로 시작하는 이름: 전 15 · 후 15, 차이 **빈 출력**. 골든 `it`은 어느 것도 규칙에 걸리지 않았다.

**⑥ 과거 판정 불변 표**(PLAN) — 판정·제안·내보내기·백업 형식의 로직 파일은 수정하지 않았다(`git diff --stat -- src/lib`의 코드 파일 변경: `bannerQueue.ts`(상수 4 이사) · `diet.ts`(끝에 함수 3 덧붙임) · `backup.ts`·`secrets.ts`(웹 쪽 함수 지움, `export` 한 단어) · `readModel.ts`(새)).

### 6) 결함 복원

| # | 되살린 결함 | 실패한 것 | 원상복구 |
|---|---|---|---|
| ③ | `v116.test.ts`의 남긴 `it`에 `nn1Src("src/screens/HomeScreen.tsx")` 한 줄 | 헛도는 경로 막이 "리터럴" 실패 — `src/lib/v116.test.ts: src/screens/HomeScreen.tsx` | `cmp` 같음 · `git status` 같음 |
| ④ | `pickOpenSession`이 첫 번째 끝나지 않은 세션을 돌려줌 | 속성 "pickOpenSession은 배열 순서를 바꿔도 …" + `VV2 pickOpenSession 끝나지 않은 둘 중 …` | 〃 |
| ⑤a | 남긴 단언 한 줄 변경(`v1111.test.ts:58` `toBe('30')` → `toBe('31')`) | 남긴 본문 불변 명령이 그 줄을 출력(`>     expect(formatWeight(30)).toBe('31')`) | 〃 |
| ⑤b | `v111.test.ts:618` 배열에서 남는 원소 `exportMarkdown.ts`까지 뺌 | 같은 명령이 `>     for (const p of ['/src/lib/prefill.ts']) {` 출력 | 〃 |
| ⑤c | `dietAccess.test.ts:57`을 `toEqual([])`로 | 빈 기대 `grep`이 그 줄 출력 | 〃 |
| ⑤d | glob 배열에 웹 원소 `'/src/screens/HomeScreen.tsx'`를 남김(`v111.test.ts:609`) | 헛도는 경로 막이 "glob"·"리터럴" 둘 다 실패 | 〃 |

(③의 VV3 짝 — `v1111` glob을 옛 경로로 — 은 VV3.)

### 7) 변이 테스트 — `npm run mutation src/lib/readModel.ts` (새 파일. 옮기기만 한 파일 `bannerQueue`·`diet` 덧붙임 셋은 돌리지 않는다 — PLAN)

| 파일 | 점수 | 잡음 | 살아남음 |
|---|---|---|---|
| `src/lib/readModel.ts` | **92%** | 69 | 6 |

첫 실행은 89%·8건. 살아남은 `settingValue`의 `r.key === key`(`:58`)와 `findPlan`의 기본 플랜 갈래(`:135`)는 "다른 키의 행은 읽지 않는다" · "기본 플랜이 첫 번째가 아닐 때" 테스트를 더해 잡았다. 남은 6건:

| 줄 | 변이 | 남긴 이유 |
|---|---|---|
| `:70` | `if (activeId)` → `true` | 같다 — `activeId`가 `null`·`''`이면 `routines.find(r.id === activeId)`가 `undefined`라 같은 곳으로 떨어진다 |
| `:74` ×5 | 정렬 비교식의 `<`·`>`·삼항 | 같다 — 이 함수는 정렬 결과의 **첫 원소(최솟값)** 만 쓰고, 키(`id`)가 서로 다르면(기본키) V8 정렬은 `비교 > 0`만으로 자리를 정해 `-1`/`0` 변형이 같은 최솟값을 고른다. 모든 순열 테스트 + 속성이 최솟값을 본다 |

### 8) 검증 출력

- `npm run check`: 흔적 검사 · 린트 · 안 쓰는 파일·의존성 · 타입 · 테스트 **5단계 전부 통과**(0·2·1·1·2초). 린트는 "정리되지 않은 억제"로 실패하지 않는다.
- `npm test`: `Test Files  61 passed (61)` · `Tests  1318 passed (1318)`.
- `git ls-files src | sed 's#/[^/]*$##' | sort -u` → `src` `src/data` `src/db` `src/lib`.
- 헛도는 경로 막이 고정값(VV3에서 다시 센다): 템플릿으로 건너뛴 리터럴 **0** · glob 문자로 건너뛴 리터럴 **4** · 허용 목록 **0**.
- `package.json` `version` 1.21.0 그대로. 웹 배포 없음.

### 9) 표 밖 판단 — 리뷰어가 볼 것

PLAN 표가 정하지 않은 자리를 규칙의 문구대로 처리했다. 규칙이 갈리는 곳은 지움 쪽(헛도는 통과를 만들지 않는 쪽)을 골랐다.

| 자리 | 처리 | 이유 |
|---|---|---|
| `dietAccess.test.ts` "스캔이 실제로 참조를 찾는다" | 지움 | `db.dietDays`를 쓰는 곳이 Dexie와 함께 없어져 실패한다(R3). 같은 describe의 "db.dietDays를 허용된 파일에서만"(헛돌며 통과)과 "허용 목록의 파일이 존재"는 PLAN의 `ALLOWED` 원소 빼기가 전제하므로 남겼다 |
| `strengthWork.test.ts` "훈련일 정규화 사본을 두지 않는다" · "등록된 예외가 실제로 그 형태를 갖고 있다" | 지움 | 이 둘의 검사 대상(`DietDayEditor` 예외·`useDiet` 제외 경로)이 웹 파일뿐이다(R1). `NORMALIZE_ALLOWED`와 그 주석도 같이 |
| `v19.test.ts` "시드가 그 이관을 실제로 한다" | 지움 | `seed.ts`의 `successorOf(`·`defaultDietPlanId`는 `ensureSeed`(지운 함수) 안에 있었다(R2) |
| `v116.test.ts` "NN1 seed.ts의 activeRoutineId: BUNDLED_ROUTINE.id는 …" | 지움 | 같은 이유(`ensureSeed`). `shouldResetActiveRoutine`은 `seed.ts`에 남아 있고 다른 NN1 테스트가 본다 |
| `polish`·`soundCancel`·`uiConsistency`·`v119`의 순수 자기 확인 `it`("검사가 실제로 …를 잡는다" 등) | **남김** | 문자열만 다루고 지운 것을 읽지 않는다 — "위에 안 걸리면 남긴다". 짝 `it`이 지워져 의미는 줄었지만 본문은 그대로다. 그 `it`만 쓰던 도우미(`tsx` glob·`file`·`versionLine`·`TSX` …)는 지웠다 |
| README "내보내기" 절 | `navigator.share` 문단만 지움, 제목·Markdown 예시·`다음:` 설명은 남김 | PLAN은 "절을 지운다(`navigator.share` — 네이티브 공유는 v2.3)"인데 그 절의 예시는 내보내기 **형식**이라 코어에 그대로 남는다 |
| `scripts/check.mjs`의 `slow` 단계 장치 | 남김(머리 설명만 고침) | 지금은 `slow` 단계가 없지만 VV4가 번들 단계를 더한다 |

### 10) 하지 않은 것

- `README.md` "Tech Stack"·"프로젝트 구조"·"Getting Started"의 웹 서술은 그대로(VV4 "README 반영"이 고친다. PLAN VV2 "README 반영"의 일곱 줄만 했다).
- `docs/DESIGN.md` 9절(Astryx 우선)·`CLAUDE.md`·`agents/` 문서의 웹 서술 — VV9(규칙 정비).
- `WEB_FINAL` 태그 — 이 레포에 아직 없다(지휘자의 PR 1 머지 직전 확인 항목).

## VV3. 코어 이사와 경계 검사

배포 영향: **웹(Pages)은 바뀌지 않는다.** 파일 이사와 검사 도구뿐이다.

### 범위

| 항목 | 내용 |
|---|---|
| 커밋 | 이 커밋(VV3). `git rev-list --count main..HEAD` → 3 (VV1 · VV2 · VV3) |
| 이사 (`git mv`) | `src/lib/*` 95개(테스트 포함) · `src/types.ts` · `src/db/{seed,validateRoutine,validateDietPlan}.ts` → `src/core/`. `src/lib`·`src/db`는 없어졌다. 다시-내보내기 없음. 내용 변경은 import 경로·glob·경로 리터럴뿐 |
| 새 파일 | `scripts/boundary.mjs` · `scripts/boundary.test.mjs`(31개) |
| 고친 설정·도구 | `scripts/check.mjs` `STEPS`에 `경계`(흔적 검사 다음) · `.github/workflows/ci.yml` 같은 자리 · `scripts/mutation.mjs`(`isTarget`·`git diff` 경로·안내) · `stryker.config.json` · `knip.json`(`src/core/*.ts`만 — `src/db`는 없다) · `scripts/quality-allow.json` · `eslint-suppressions.json` 키 5개 · `scripts/quality-scan.mjs`(`stripComments`에 `export`만) · `README.md` |
| 테스트 | 이사분 61 파일 / 1318 테스트 — VV3 전후 같다. 새 `boundary.test.mjs` 1 파일 / 31 테스트가 더해져 `npm test` → **62 파일 / 1349 테스트** |
| 사람 필요 경로 | `.github/workflows/ci.yml`(경계 단계) · `scripts/check.mjs`(같은 단계) · `src/db/**`(남은 셋을 코어로) · `lib/backup.ts`·`gist*`·`secrets.ts`(경로만 옮김, 동작 무변경) — PLAN이 정한 그대로 |

### 1) 경계 검사

`checkCore(files)` — 코어 파일의 import 지정자(`import … from` · `export … from` · `import()` · `require()` · 부수효과 `import 'x'`)는 상대 경로이고 풀면 `src/core/` 안, 또는 `src/data/`의 `.json`만. 테스트는 `vitest`·`fast-check` 추가. 테스트 아닌 파일은 금지 전역(`window` `document` `navigator` `localStorage` `sessionStorage` `indexedDB` `AudioContext` `webkitAudioContext` `URL.createObjectURL` `import.meta` `__APP_VERSION__`)도 막는다. 지정자는 원문, 전역은 `stripComments`한 글에서 찾는다.

표 밖 판단: 정규식 리터럴 안의 글(`v113.test.ts:1043`의 `/… from '\.\/derive'/`)이 import로 읽혀 거짓 위반이 났다. 이스케이프(`\`)가 든 지정자는 실제 import가 아니므로 건너뛴다(`boundary.mjs`에 주석). 코어 파일 내용은 고치지 않았다.

```
$ node scripts/boundary.mjs --check; echo $?
경계 검사: src/core 99개 파일, 위반 0
0
```

| PLAN 검증 항목 | 테스트 (`scripts/boundary.test.mjs`) |
|---|---|
| `react`·`../db/schema`·`../platform/secureToken`·`expo-sqlite`·`dexie`·`@astryxdesign/core` 위반 / `./derive`·`../data/exercises.json` 통과 / `../data/x.ts` 위반 | `boundary: import 허용 목록 › '%s' → 위반 %i건` (9줄) |
| 테스트의 `vitest`·`fast-check` 통과 / 테스트 아닌 파일의 `vitest` 위반 | `테스트의 'vitest'·'fast-check'는 통과, …` |
| `await import('react-native')` 위반 | `export … from · await import('…') · require('…') · 부수효과 import 전부 본다` |
| `window.addEventListener` 위반 | `window.addEventListener는 위반` |
| 주석 안 "window"·문자열 `'document'` 통과 | `주석 안 "window"와 문자열 'document'는 통과` |
| `typeof document` 위반 | `typeof document는 위반` |
| `import.meta.glob` 위반(테스트 아닌 파일) | `import.meta.glob은 테스트 아닌 파일에서 위반, 테스트에서는 통과` |
| 지금 `src/core` 위반 0 | `boundary: 지금 레포 › src/core 전체에 위반 0 — 종료 코드 0` |
| `check.test.mjs` ci.yml = STEPS | 기존 `ci.yml의 run 단계가 STEPS와 같은 명령, 같은 순서다` 통과 |
| `fetch`·`crypto`·`Intl`·`structuredClone` 안 막음 (설계) | `fetch·crypto·Intl·structuredClone은 막지 않는다` |

### 2) 과거 판정 불변 확인 — 이름 그대로

`C` 대신 스테이징한 VV3 변경(`git diff -M --cached HEAD`)으로 PLAN 명령을 돌렸다(새 `boundary.test.mjs`는 옮긴 테스트가 아니라 뺐다).

① `diff <(d - cat) <(d + cat)` 출력 — 정렬 순서만 맞춘 기대 목록 한 줄과 머리 주석 한 줄:
```
33a34  > expect(norm(hits)).toEqual(["src/~/derive.ts", "src/~/routineEdit.ts", "src/~/types.ts", "src/~/validateRoutine.ts"])
35d35  < expect(norm(hits)).toEqual(["src/~/validateRoutine.ts", "src/~/derive.ts", "src/~/routineEdit.ts", "src/~/types.ts"])
78c78  < // scripts/mutation.mjs — 변이 테스트 대상을 src/lib의 코드로만 …   > … src/core의 코드로만 …
```
② `diff <(d - srt) <(d + srt)` 출력 — 정렬만 바뀐 `v116.test.ts:902`는 사라지고 **머리 주석 한 줄(`scripts/mutation.test.mjs:1`)만 남는다.** PLAN은 ②가 비어야 한다고 했으나, 이 줄은 코드가 아니라 경로 글(`src/lib의`)이고 정규화 규칙(`src/lib/`)이 끝의 `/` 없는 글을 못 본다. 판정 코드의 변화는 아니다(리뷰어가 볼 것).

①에 나온 줄: `v116.test.ts:902` (`src/db/validateRoutine.ts`가 맨 앞 → 정렬하면 맨 뒤) · `mutation.test.mjs:1`(머리 주석).

- 전후 테스트 수: 이사분 61/1318 → 61/1318 (새 `boundary.test.mjs` 31개 더해 62/1349).
- 골든 일곱(VV2 3)): import 줄 말고 한 글자도 안 고쳤고 통과(`npm test` 통과).
- 헛도는 경로 막이 통과, 건너뛴 수 단언을 다시 센 값: `SKIPPED_TEMPLATE` 0 · `SKIPPED_GLOB_CHARS` 4 · 허용 목록 0 — **VV2 고정값과 같다**(상수를 안 고쳤고 단언이 통과).
- `test-paths.test.mjs`(수정표 밖, 기계적 결과): 막이가 실제 파일을 보는 단위 테스트 `검사가 실제로 죽은 glob·리터럴을 잡는다`의 `src/lib/x.test.ts`·`/src/lib/**` 예시가 옮긴 뒤엔 `src/core`여야 한다.
- `git ls-files src | sed 's#/[^/]*$##' | sort -u` → `src` · `src/core` · `src/data`.

### 3) 결함 복원

| # | 되살린 결함 | 실패한 것 | 원상복구 |
|---|---|---|---|
| ① | `src/core/derive.ts` 끝에 `import '../db/schema'` | `boundary --check` 종료 코드 **1**, `src/core/derive.ts:265 — 허용되지 않는 import '../db/schema'` | `cmp` 같음 |
| ② | `src/core/dates.ts` 끝에 `localStorage.getItem('x')` | `src/core/dates.ts:194 — 금지된 전역 localStorage`, 종료 코드 1 | `cmp` 같음 |
| ③a | `v1111.test.ts:134` glob을 `/src/lib/exportMarkdown.ts`로 | `test-paths` 막이(glob) 실패 — `src/core/v1111.test.ts: /src/lib/exportMarkdown.ts` (리터럴 막이도 같이) | `cmp` 같음 |
| ③b | `v21.test.ts`에 `"src/screens/HomeScreen.tsx"` 리터럴 | 막이(리터럴) 실패 — `src/core/v21.test.ts: src/screens/HomeScreen.tsx` | `cmp` 같음 |
| ④ | `mutation.mjs` `isTarget`을 `src/lib`로 되돌림 | `mutation.test.mjs` 1건 실패(`src/core/setPlan.ts → true`) | `cmp` 같음 |

복원 뒤 `git status`에 의도 밖 변경 없음.

### 4) 변이 테스트

대상 없음 — VV3은 `src/core` 파일 내용을 안 바꿨다(경로만). `readModel.ts`는 VV2에서 돌렸고(위 VV2 7절) 옮기기만 했다. `scripts/mutation.mjs`는 `isTarget` 경로만 바뀌었고 `mutation.test.mjs`가 잠근다.

### 5) 실행 결과

- `npm run check` → 흔적 검사·경계·린트·knip·타입·테스트 전부 통과
- `npm test` → `Test Files  62 passed (62)` · `Tests  1349 passed (1349)`
- `npm run lint -- --prune-suppressions` → `eslint-suppressions.json` 키 5개만 이름이 바뀜(`src/lib/` → `src/core/`), 개수 그대로, 새 항목 없음
- 빌드 단계는 PR 1에 없다(STEPS에 타입이 대신). `git rev-list --count main..HEAD` → 3

### 6) 하지 않은 것

코어 파일 내용 수정 · `knip.json` `entry`에서 `src/core/*.ts` 걷기(v2.3 끝) · 버전 상향(1.21.0 그대로) · `scripts/*.test.mjs`의 `src/lib` 가짜 경로 예시 고치기(`quality-scan.test.mjs` 등은 파일 시스템을 안 읽는 입력 문자열이다).

## PR 1 기록 (VV1 → VV2 → VV3 → 기록)

### 배포 영향 (PR 본문 맨 위에 그대로)

**웹(Pages)은 바뀌지 않는다. 이 PR부터 배포가 없다.** 레포에서 웹 코드를 지웠다(`WEB_FINAL`에 있다). 남은 것은 코어·시드·검사 도구.
`WEB_FINAL` = `d87ef6d639ddfba433442f35b5e46823b5357c13` (2026-11-27T01:06:58Z, 위 `WEB_FINAL` 절). 버전은 `package.json` **1.21.0 그대로**.

### 커밋 수 — `git log --oneline main..HEAD`

```
224afce refactor(VV3): 코어 이사 — src/lib·src/db·types를 src/core로, 경계 검사 더함
2672b37 refactor(VV2): 웹 지우기 — 순수 조각 readModel로 떼고 화면·Dexie·PWA·웹 lib·웹 검사 삭제
3575707 ci(VV1): 웹 배포 끄기 — deploy.yml 삭제, WEB_FINAL 기록
```

여기에 이 "기록" 커밋이 더해져 **PR 1 = 4**(VV1 · VV2 · VV3 · 기록 — PLAN과 같다). 커밋 직후 `git log --oneline main..HEAD`의 4줄로 확인했다(맨 위 줄이 이 커밋).

### 과거 판정 불변 확인 (PLAN "구현 순서와 검증" ①~④·⑥. ⑤는 PR 2)

| # | 확인 | 결과 |
|---|---|---|
| ① | VV2 이름 집합(후에만 있는 이름 0) | 후에만 있거나 늘어난 이름 27개, 전부 VV2가 더한 것. 지운 이름 표는 위 VV2 3). 합: 1921 − 630 + 27 = 1318, VV3에서 +31 = **1349** |
| ② | VV2 남긴 본문 불변 명령 | 49줄 = 속성 45 · `toHaveLength(2)` · 기대 갱신 2 · `v114:515` 1 — 전부 VV2 4)·5)의 표에 있다. 빈 기대 `grep` → 빈 출력. 리뷰어가 같은 49줄로 재현 |
| ③ | VV3 이름 그대로 | 전후 **61/1318 → 61/1318**(새 `boundary.test.mjs` 31 더해 62/1349). 명령 ①에 `v116.test.ts:902`(정렬만 바뀜)·`mutation.test.mjs:1` 머리 주석, ②에는 그 머리 주석 한 줄이 남는다(PLAN은 빈 출력을 말했으나 정규화 sed가 끝 `/` 없는 글을 못 본다 — 코드 변화 아님, VV3 2)) |
| ④ | 골든 일곱 | 이 커밋에서 다시 잰 값: 일곱 제목으로 시작하는 `fullName` **15개 중 실패 0**(전 15 · 후 15). import 줄 말고 한 글자도 안 고쳤다(VV2·VV3) |
| ⑥ | "과거 판정 불변" 표 | 판정·제안·내보내기·백업 형식 로직 불변. `src/core`의 코드 변경은 `bannerQueue.ts`(상수 4 이사) · `diet.ts`(끝에 함수 3) · `backup.ts`·`secrets.ts`(웹 쪽 지움, `export` 한 단어) · `readModel.ts`(새) · `seed.ts`(`ensureSeed` 지움) — 나머지는 import 경로뿐. 표의 "달라지는 것" 다섯 중 VV2·VV3 몫(웹 테스트 삭제 · 섞인 스캔 줄임 · 기대 두 곳의 `readModel.ts` 이사 · `src/core/`로)이 위 표·VV2 4)와 맞는다. `fingerprintPayload`(VV5)·백업 배너(VV8)는 PR 2 |

헛도는 경로 막이 고정값: 템플릿 건너뜀 0 · glob 문자 건너뜀 4 · 허용 목록 0 — VV2·VV3 같다.

### 변이 테스트 (PR 1: `src/core/readModel.ts`만 — VV2 7절)

| 파일 | 점수 | 잡음 | 살아남음 |
|---|---|---|---|
| `src/core/readModel.ts`(VV2 당시 `src/lib/`) | **92%** | 69 | 6 — 전부 동치(`:70` `if (activeId)` 1 · `:74` 정렬 비교식 5: 최솟값만 쓴다) |

나머지는 옮기기만 한 파일이라 돌리지 않았다(PLAN). VV3은 `src/core` 내용을 안 바꿔 대상 없음.

### 결함 복원 결과 (전부 `cp` 백업 → 되살림 → 실패 확인 → 되돌림 → `cmp`·`git status`)

| PLAN # | 작업 | 되살린 결함 | 잡은 것 |
|---|---|---|---|
| ① | VV3 | `derive.ts`에 `import '../db/schema'` | `boundary --check` 종료 1 |
| ② | VV3 | `dates.ts`에 `localStorage.getItem('x')` | 금지된 전역, 종료 1 |
| ③ | VV2 | 남긴 `it`에 `nn1Src("src/screens/HomeScreen.tsx")` | 막이(리터럴) 실패 |
| ③ | VV3 | `v1111.test.ts` glob을 옛 `/src/lib/exportMarkdown.ts`로 | 막이(glob) 실패 |
| ④ | VV2 | `pickOpenSession`이 첫 끝나지 않은 세션을 돌려줌 | 속성 "순서를 바꿔도 같다" + `VV2 pickOpenSession …` |
| ⑤ | VV2 | 단언 한 줄 변경 · 한 줄 배열의 남는 원소 뺌 · `dietAccess:57`을 `toEqual([])` · glob 배열에 웹 원소 남김 | 남긴 본문 불변 명령이 그 줄 출력 ×2 · 빈 기대 `grep` · 막이(glob) |
| — | VV3 | `mutation.mjs` `isTarget`을 `src/lib`로 되돌림 | `mutation.test.mjs` 1건 |

PLAN ①~⑤ 중 PR 1 몫 **전부 확인**(⑥~⑲는 PR 2). 상세는 VV2 6)·VV3 3).

### 검증 출력 (이 커밋 직전)

- `npm run check`: 흔적 검사 · 경계 · 린트 · 안 쓰는 파일·의존성 · 타입 · 테스트 **6단계 전부 통과**, `검사 통과`.
- `npm test`: `Test Files  62 passed (62)` · `Tests  1349 passed (1349)`.
- 이 커밋은 `docs/`·`README.md`만 바꾼다(`src`·`package.json` 무변경).

### VV4 입력 — 리뷰어 경미한 점 중 다음 PR이 볼 것 (`.reports/review-VV*.md`)

| 출처 | 내용 | 맡길 곳 |
|---|---|---|
| VV3 리뷰 1 | `boundary.mjs`가 템플릿 리터럴 지정자(`` import(`react`) ``)를 못 본다 — `SPECIFIER_SITES`가 `'`·`"`만 본다 | VV4 `checkLayers`를 더할 때 백틱도 같이 |
| VV3 리뷰 2 | `globalThis.window`·`self` 같은 우회는 금지 전역에 안 걸린다(PLAN 목록 밖) | VV4에서 넣을지 판단 |
| VV2 리뷰 3 | `strengthWork` "훈련일 정규화 사본을 두지 않는다"를 지워 코어의 "정규화 사본 없음" 감시가 사라졌다(그 `it`은 웹 파일만 본 게 아니라 앱 전체를 스캔했다 — VV2 9)의 이유 문구는 부정확). `dietAccess` "db.dietDays를 허용된 파일에서만"은 이제 헛돌며 통과 | VV3/VV8에서 코어 전용 판으로 되살릴지 |
| VV2 리뷰 4 | `ensureSeed`의 시드 주입 · `defaultDietPlanId` 후속 플랜 이관(DD2) · 기본 설정값 채우기가 지워졌는데 PLAN 6) "다음 단계가 가져올 것"에 없다. 지키던 `v19`·`v116` NN1 테스트도 같이 지움 | VV5 이후 PLAN이 `WEB_FINAL:src/db/seed.ts`에서 가져올 것 |
| VV2 리뷰 1 | README "내보내기" 절: PLAN은 "절을 지운다"인데 `navigator.share` 문단만 지웠다(예시는 코어에 남는 형식) | 지휘자 판단(PLAN 문구대로 할지) |
| VV2 리뷰 2 | `tsconfig.json`이 `types: ["vite/client"]`를 남김(PLAN: `types`를 뺀다). 해 없음 | VV4 tsconfig 손볼 때 |
| VV2 리뷰 5 | `secrets.ts` 머리 주석이 지운 `db.setSetting`·`assertNotSecret`을 가리킴 | 다음에 `secrets.ts`를 만질 때 |
| VV1 리뷰 | "레포에서 웹 코드를 지웠다"는 문장이 VV1 시점엔 앞섰다 | PR 1이 끝나 해소 |
| VV1 리뷰 | `agents/README.md:159`가 아직 `deploy.yml`을 가리킨다 | VV9(규칙 정비자) |

### 하지 않은 것

`src`·`package.json`(버전 1.21.0 그대로) · `WEB_FINAL` 태그(지휘자가 PR 1 머지 직전에 같은 `gh run list` 첫 줄을 확인하고 만든다) · 위 "PR 2가 채운다" 목록 · ⑤·⑥~⑲ 확인 · 실기기 확인(PR 1에 앱이 없다).

---

# PR 2

## VV4. Expo 앱을 레포 뿌리에

**환경 사실:** `npx expo --version` 58.1.22 · `package.json` — expo ~58.1.0 · react 19.3.0 · react-native 0.88.1 · expo-router ~58.0.33. `react-dom 19.3.0`은 expo-router의 peer라 직접 넣었다(없으면 `expo install`이 ERESOLVE). `babel-preset-expo`도 `expo` 안에 중첩돼 Babel이 못 찾아 직접 넣었다. typescript는 `^5.6.3` 그대로(템플릿은 6.0).

| 항목 | 내용 |
|---|---|
| 커밋 | (아래 커밋 해시는 최종 보고) |
| 바뀐 파일 | 뿌리 설정(`app.config.ts` `metro.config.js` `babel.config.js` `drizzle.config.ts` `vitest.config.mts` `tsconfig.json` `eslint.config.js`→`.mjs` `knip.json` `.gitignore`) · `assets/` · `src/app/{_layout,index}.tsx` · `scripts/{boundary,check,ci}` · `scripts/app-scans.test.mjs`(새) · README |
| 테스트 | 64 파일 / 1378 (VV4가 더한 것: boundary 레이어 11행+1, check `번들만 --fast에서 빠진다`, app-scans 2) |
| `npm run check` | 흔적·경계·린트·knip·타입·테스트·번들 전부 통과 (번들 8초) |
| `dist` | `_expo/static/js/ios/entry-*.hbc` 1개, `du -sh dist` 2.5M |

| PLAN 검증 | 테스트/명령 |
|---|---|
| `checkLayers` 8항 | `boundary.test.mjs` "boundary: 레이어 규칙 (VV4)" |
| `type` 없음 · 설정 읽힘 | `node -p "require('./package.json').type"` → `undefined`; `npx expo config --type public` → `iwaedeul`·`com.joyanggi.iwaedeul` |
| 번들 단언 | `check.test.mjs` "번들만 --fast에서 빠진다" |

- PLAN 4) 설치 시점을 쓰는 작업으로 옮김 — 이유: knip. `drizzle-orm`·`better-sqlite3`·`@types/better-sqlite3`는 VV5 커밋에서, `@react-native-segmented-control/segmented-control`은 처음 import하는 작업 커밋에서 설치한다(Astryx 선례). `expo-updates` 경고는 `app.config.ts`에 `updates: { enabled: false }`로 원인을 없앴다. `knip.json`의 `ignoreDependencies`는 없다.

| 결함 복원 ⑥ | 결과 |
|---|---|
| `src/app/index.tsx`에 `import … 'expo-sqlite'` | `boundary --check` 종료 1 |
| `src/home/x.ts`에 `Platform.OS` | 종료 1 |
| `src/core/dates.ts`에 안 쓰는 변수 | `npm run lint` 종료 1(`eslint.config.mjs`가 읽힌다) |
| 원상복구 | `cmp` 일치, `git status`에 없음 |

변이: 대상 없음(`src/core` 안 바뀜).
**하지 않은 것:** 실기기 확인(`npx expo run:ios --device`, 아이콘·자리표시, `boot-light.png`) — 아이폰·`APPLE_TEAM_ID` 필요, 화면 검증 단계 몫. `drizzle/` 마이그레이션 폴더(스키마가 VV5). 네이티브 빌드 시간·`APPLE_TEAM_ID`.

## VV5. SQLite 스키마와 가져오기 엔진

| 항목 | 내용 |
|---|---|
| 커밋 | (최종 보고) |
| 바뀐 파일 | `src/db/{schema,rows,readAll,importBackup}.ts`·`importBackup.test.ts`(새) · `drizzle/0000_calm_master_chief.sql`+`meta`+`migrations.js`(`npm run db:generate`) · `src/core/{recordTotals.ts(새),backup.ts,properties.test.ts}` · `scripts/mutation.mjs`·`mutation.test.mjs`·`stryker.config.json`(대상을 `src/db`·`src/home`으로) · `package.json`·lock(`drizzle-orm` · dev `better-sqlite3` `@types/better-sqlite3`) · README · 이 문서 |
| 테스트 | 65 파일 / 1403 (VV5가 더한 것: importBackup 14 · properties 4 · mutation 대상 4행) |
| `npm run check` | 흔적·경계·린트·knip·타입·테스트·번들 전부 통과. knip `ignoreDependencies` 없음 |
| `git rev-list --count main..HEAD` | 커밋 전 2(VV4 + 반려 반영) → 이 커밋 포함 3 |

설계 노트:
- `body` 열 도우미는 `jsonBody`다 — `body`로 두면 `quality-scan`이 `src/core/gist.ts`의 `body`와 중복 정의로 막는다.
- 롤백 판별은 `e instanceof TransactionRollbackError`(`drizzle-orm`)다 — 이 클래스는 `name`을 `'Error'`로 두어 이름 비교로는 못 잡는다.
- `SYNC_BOOKKEEPING_KEYS`를 export하고 `nativeImport`를 더했다. 거르는 식은 `withoutBookkeeping` 하나를 `fingerprintPayload`와 `contentDigest`가 같이 쓴다(지문 출력은 `nativeImport` 없는 입력에서 그대로 — `dietBackup.test.ts` 통과).

| PLAN 검증 | 테스트 |
|---|---|
| 가져오기 ok·before=after·`legacyEmpty` 키 없음 | `가져오면 ok: true이고 before = after, legacyEmpty …` |
| v1 백업 | `v1 백업(세 테이블 없음) → …` |
| 두 번 가져오기 | `두 번 가져와도 readAllTables가 같다` |
| 승격 열 6개 | `모든 sessions 행에서 승격 열 6개가 …` |
| gistToken | `gistToken 행이 든 파일 → 들어가지 않는다` |
| 되돌리기 | `되돌리기: A를 넣고 무게 NaN인 B를 …` |
| 예외 ①② | `예외: 같은 id 세션 둘` · `예외: startedAt 없는 세션` |
| 인덱스 | `PRAGMA index_list(sessions)에 …` |
| 차등 | `차등: 가져와 다시 읽은 표와 원래 표에서 …` |
| 속성 | `속성: 임의의 BackupTables를 …`(importBackup) · `속성: 기록 합계·내용 지문 (VV5)` 3개(properties) |
| (더함) | `전체 교체 …` · `합계: before가 … 실제 값으로 센다` · `sortTables는 일곱 테이블을 …` |

| 결함 복원 | 실패한 테스트 |
|---|---|
| ⑦ `sessionRow`의 `endedAt`을 `''` | 승격 열 6개 |
| ⑧a `settingsRow` body에 `value ?? null` | 가져오기가 `ok: false`(지문) — 7건 실패 |
| ⑧b 위 + `digestMatch` 조건 제거 | `legacyEmpty` 단언만(+속성) — 지문이 보는 것을 숫자는 못 본다 |
| ⑨ `tx.rollback()` 제거 | NaN 되돌리기 |
| ⑩ `stripSecrets` 호출 제거 | gistToken |
| ⑪ 바깥 `catch`를 다시 던지게 | 예외 ①② |
| 원상복구 | 매번 `cmp` 일치, 마지막 `git status`에 의도 밖 변경 없음 |

변이(`npm run mutation`, 이번에 바꾼 파일):

| 파일 | 점수 | 살아남음 — 이유 |
|---|---|---|
| `src/core/recordTotals.ts` | 100% | 0 (처음엔 `n - …`·`v - …` 2건 — 합이 부호까지 맞는 단언을 더해 잡음) |
| `src/db/rows.ts` | 100% | 0 (처음엔 `dietPlanRow` 2건 — 픽스처에 식단 플랜을 더해 잡음) |
| `src/db/readAll.ts` | 100% | 0 |
| `src/db/importBackup.ts` | 86% | 8: `:20 slice→rows`(100행 쪼개기 — 메모리 DB는 변수 한도가 커서 같은 결과, 기기 한도를 위한 것) · `:30` `digestMatch` 초기값(곧 덮어씀, 동등) · `:56` 지문 비교를 `true`로(숫자가 같고 지문만 다른 입력을 자연 데이터로 못 만든다 — ⑧a·⑧b가 이 줄을 본다) · `:67`·`:70` 오류 분류 보조 조건·메시지 폴백 |
| `src/core/backup.ts` | 79% | 28: 대부분 이번에 안 건드린 `repairLegacyRoutine`·`parseBackup`·`summarizeBackup`. 이번 줄: `:117` 기존 지문 정렬(출력 불변), `:145` `byKey` 비교의 동치 변이(`<`↔`<=`, 같은 키는 없다) |
| `src/db/schema.ts` | — | 문자열(테이블·열 이름)만 바뀌는 변이라 표에서 제외 |

리뷰 반영(VV5): 백업에 `nativeImport` 행(settings 키)이 이미 있으면 마지막 삽입이 `UNIQUE constraint failed: settings.key`로 error가 되던 것을 `onConflictDoUpdate`(덮어쓰기)로 고쳤다. 재현 테스트 1개 추가(importBackup 14개, 되돌리면 실패 확인). 지문·합계 판정은 삽입 앞에서 끝나므로 그대로.

하지 않은 것: 쓰기 API · `sync_ledger` · `CardioRecord` 시각 · 번들 시드 넣기(PLAN 범위 제외) · `useMigrations` 호출·`client.ts`(앱이 DB를 여는 곳 — VV7) · 실기기 확인(VV5는 화면이 없다).

## VV6. 테마 토큰 한 벌 (라이트·다크) + `ui` 부품

**Astryx: A로 했다**(dev 의존성 고정 0.7.13). `npx expo install react-dom`이 `react-dom`을 `19.3.0`으로 맞춘 뒤(`^19.3.0`이 19.3.1로 풀려 React 19.3.0과 부딪혔다) `npm i -D -E @astryxdesign/core@0.7.13 @astryxdesign/theme-neutral@0.7.13`이 ERESOLVE 없이 깔렸다. `--legacy-peer-deps`·`overrides` 안 씀. 그래서 "생성물이 생성 결과와 같다" 테스트가 있다.

| 항목 | 내용 |
|---|---|
| 커밋 | (최종 보고) |
| 바뀐 파일 | `scripts/theme-tokens.mjs`·`theme-tokens.test.mjs`(새) · `scripts/app-scans.test.mjs` · `src/ui/`(새 — `palette.generated.ts` `theme.ts` 부품 12 `index.ts` `palette.test.ts`) · `src/app/{_layout,index}.tsx` · `app.config.ts`(`expo-status-bar` 플러그인) · `package.json`·lock · README · 이 문서(+VV4 절의 낡은 "knip `ignoreDependencies`(임시)" 줄 삭제) |
| 의존성 | dev `@astryxdesign/core` `@astryxdesign/theme-neutral`(0.7.13 고정) · `@react-native-segmented-control/segmented-control` 2.5.7 · `@react-navigation/native` ^7.5.2 · `expo-status-bar` ~58.0.5 · `react-dom` 19.3.0(고정). knip `ignoreDependencies` 없음 |
| 테스트 | 67 파일 / 1433 (65/1403 → +2 파일 · +30: palette 22 · theme-tokens 4 · app-scans 4) |
| `npm run check` | 흔적·경계·린트·knip·타입·테스트·번들 전부 통과. `dist` 2.7M(VV4 2.5M), `entry-*.hbc` 1개 |

설계 노트(PLAN과 다른 곳·정한 곳):
- `neutralTheme.tokens`가 이미 `light-dark(#라이트, #다크)` hex라 팔레트를 거치지 않고 그 문자열에서 풀었다. 앱 강조색 넷과 다크 처방 셋만 `neutralPalettes` 단계로 적는다(스크립트의 `APP_ACCENT`·`DARK_FIX`).
- `@astryxdesign/core`의 `tokens.stylex.js`·`uikitTypography.js`는 패키지 `exports` 표에 없어 파일 경로(`pathToFileURL`)로 연다.
- `uikitTypography.js`에 있는 iOS 텍스트 스타일은 PLAN이 말한 11개가 아니라 **8개**(`largeTitle` `title1~3` `body` `footnote` `caption1~2`)다. 그 8개로 `type`을 만들었다. 라이트 `fillNeutral`·`border`는 Astryx 값 그대로 반투명 `#RRGGBBAA`이고 테스트가 카드에 합성해 잰다.
- `Segmented`는 라이브러리 `.d.ts`(옛 클래스 컴포넌트 모양)가 JSX로 안 읽혀(TS2786) 같은 props의 컴포넌트로 한 번만 단언한다(주석에 이유).
- 부품 12개는 `src/ui/index.ts`로 모은다 — 쓰는 화면이 VV7·VV8이라 이 커밋에서는 knip이 개별 파일을 "안 쓰는 파일"로 보지 않게 하는 길이다(`app-scans`가 "모든 부품이 index에 있다"를 잠근다). `src/app/index.tsx` 자리표시는 `Screen`·`Section`·`ListRow`·`Text`로 바꿔 새 번들에서 부품이 실제로 묶인다.
- `ProgressBar`의 `success`·`warning` 채움은 상태 `text` 색을 쓴다(상태 면 토큰에 채움용 단색이 없다).

| PLAN 검증 | 테스트 |
|---|---|
| 다크 ①②③④ | `palette.test.ts` "palette: 다크 면 구분 (VV6)" 4개 |
| 두 모드 대비(본문·보조·onAccent·textAccent·상태 `onMuted` 넷·`fillNeutral` 위 글) | `palette.test.ts` "palette: light·dark 글자 대비 (VV6)" 2×9 |
| 라이트 값 그대로 | `theme-tokens.test.mjs` "라이트 bgCard·fillNeutral·border가 neutralTheme 라이트 값 그대로다" |
| 생성물 = 생성 결과 (A) | `theme-tokens.test.mjs` "palette.generated.ts가 생성 결과와 같다 …" (+머리 주석 · 다크 처방 셋만 다름) |
| 스캔 | `app-scans.test.mjs` "src/app·src/home에 # hex 색, rgb(, 숫자 fontSize 리터럴이 없다" (+ui 부품 hex 없음 · 헛도는 스캔 막이 · 부품이 index에 모두 있음) |

| 결함 복원 | 실패한 것 |
|---|---|
| ⑫ `bgCard` 처방 줄 삭제 → 재생성 | `palette.test.ts` ① (1 실패 / 21 통과) |
| `border`를 `neutral.dark[30]`으로 → 재생성 | `palette.test.ts` ④ |
| 생성물의 `bgCard` 한 글자를 손으로 고침 | `theme-tokens.test.mjs` "생성 결과와 같다" |
| ⑬ `src/home/x.ts`에 `color: '#ffffff'` | `app-scans` "src/app·src/home에 …" |
| 원상복구 | 매번 `cmp` 일치(스크립트·생성물), `src/home` 지움, `git status`에 의도 밖 변경 없음 |

변이: 대상 없음(`src/core` 안 바뀜).
**하지 않은 것:** 실기기에서 라이트·다크 확인(홈이 아직 없다 — 화면 검증 단계) · 테마 선택 UI(v2.3) · 부품의 시각 스냅샷(RTL 없음 — 소스 스캔과 순수 팔레트 테스트까지).


## VV7. Gist에서 가져오기 (화면 · 토큰 · Gist 찾기)

| 항목 | 내용 |
|---|---|
| 커밋 | (최종 보고) — 리뷰 반려 반영은 별도 새 커밋 |
| 바뀐 파일 | `src/core/gist.ts`(`findBackupGist`·`BackupGist`) · `src/platform/secureToken.ts`(새) · `src/db/{runImport.ts,runImport.test.ts,client.ts}`(새) · `src/db/readAll.ts`(`countSessions`) · `src/app/{import.tsx(새),_layout.tsx,index.tsx}` · `src/ui/ListRow.tsx`(`valueTone`) · `src/core/v21.test.ts`(VV7) · `scripts/app-scans.test.mjs` · README(네이티브 앱 절 토큰 규칙) · 이 문서 |
| 테스트 | 68 파일 / 1456 (67/1433 → +1 파일 · +23: `runImport.test.ts` 13 · `v21.test.ts` VV7 5 · `app-scans` 5) — `npm test` 출력과 같다 |
| `npm run check` | 전부 통과 |

| PLAN 검증 | 테스트 |
|---|---|
| `findBackupGist`: 늦은 것 · `notFound` · `auth` · `rateLimit` · `network` · `per_page=100`·토큰 헤더 | `v21.test.ts` describe `VV7` |
| `auth` 실패 → 저장 안 함 / `parseBackup` 문제 → DB 그대로·저장 안 함 / 받기 성공 → 저장 | `runImport.test.ts` 앞 세 개 |
| 세션 있고 취소 → DB 그대로 / 엔진 `error` → 문구 G / 가짜가 던짐 → 같은 표시·도는 중 꺼짐 | `runImport.test.ts` "세션이 있고 취소" · "엔진 error" · "던짐 (finally)" |
| `truncated: true` → `raw_url` 전체 (R4) | `runImport.test.ts` "실제 findBackupGist·readGist·엔진을 이은 흐름" |
| `runImport.ts`에 `requestAnimationFrame` 없음 | `runImport.test.ts` 마지막 단언 |
| 스캔 넷 (`api.github.com`·`expo-secure-store` 단일 출처, JSX `token`, `console`) | `app-scans.test.mjs` "토큰 (VV7)" 5개(헛도는 스캔 막이 포함) |

| 결함 복원 | 실패한 것 |
|---|---|
| ⑭ 받기 전에 `saveToken` 호출 | `runImport.test.ts` "auth 실패 → 저장 안 함" 외 2 (3 실패) |
| ⑮ `import.tsx`에 `<Text>{secret}{token}</Text>` | `app-scans` "JSX 안에 token 식별자가 없다" (1 실패 / 10 통과) |
| ⑯ `runImport`의 `finally` 지움 | `runImport.test.ts` "던짐 (finally)" 외 4 (도는 중·단계 글 단언, 5 실패) |
| 원상복구 | 매번 `cmp` 일치, `git status`에 의도 밖 변경 없음 |

설계 노트:
- `src/db/client.ts`는 VV5가 넘긴 것이다(DB 한 개 + 열기). `useMigrations` 훅 대신 모듈 `migrate`를 써 `dbReady` 프라미스로 둔 이유: 훅은 화면 안에서만 돌아 `runImport`가 부르는 DB 경로와 분리돼 있고, 모듈 한 번 실행이면 화면 수와 무관하게 한 번만 돈다.
- `countSessions`(`readAll.ts`): "기기에 세션 1건 이상이면 확인"(PLAN 3절 4)을 위한 `count()` 한 줄.
- `src/app/index.tsx`의 머리 `가져오기` 버튼은 자리표시 홈에 임시로 단 것이다 — VV8이 홈으로 바꾸면서 바꾼다.
- 입력 상태 이름이 `token`이 아니라 `secret`인 이유: `app-scans`가 JSX 안 `token` 식별자를 막는다(토큰이 화면에 그려지는 것을 소스 수준에서 막으려는 장치).
- 리뷰 반려 반영: 결과 표 ✓/✗를 `ListRow`의 새 선택 속성 `valueTone`(기본 `secondary`)으로 색칠. `src/app/import.tsx:41`의 `valueTone={same ? 'success' : 'error'}`가 같음/다름으로 갈린다. 화면 파일에 색 값은 없다.

변이: 이 커밋에서는 돌리지 않는다 — `gist.ts` `findBackupGist`의 변이는 PLAN "구현 순서와 검증"대로 기록·버전 커밋의 변이 표에서.
**하지 않은 것:** 실기기 확인(`import-empty`·`import-done`·`import-error`, ✓ 성공 색·되돌림 ✗ 오류 색 포함) → 화면 검증 단계 · 변이 테스트(위) · Gist 올리기(v2.2).

## VV8. 홈 화면 + `docs/FEATURE-MAP.md`

| 항목 | 내용 |
|---|---|
| 커밋 | (최종 보고) |
| 바뀐 파일 | `src/home/{homeModel.ts,homeModel.test.ts,WeekDots.tsx,MuscleVolumeBars.tsx}`(새) · `src/app/index.tsx`(홈으로 교체) · `scripts/app-scans.test.mjs`(VV8) · `docs/FEATURE-MAP.md`(새) · README(네이티브 앱 절 한 줄) · 이 문서 |
| 테스트 | 69 파일 / 1492 (68/1456 → +1 파일 · +36: `homeModel.test.ts` 34 · `app-scans` 2) — `npm test` 출력과 같다 |
| `npm run check` | 전부 통과 |

| PLAN 검증 | 테스트 (`homeModel.test.ts`) |
|---|---|
| 웹과 같은 답 — 아홉 경우 | describe `웹과 같은 답`: 정상 주중 · 14일+ 공백(true/false) · 디로드 도달 · Phase 0 달성 · 보상작용 연속 · 진행 중 세션 · 대체(랫풀다운→어시스티드 풀업) · 식단 옛 플랜 · 세션 0건 |
| 손으로 적은 기대값(리터럴, 근거 `docs/DESIGN.md` 4절) | describe `손으로 적은 기대값` 셋 — 카드 Day id·이유 줄·오래된 줄·도트 배열·큐 id |
| 배너 글 다섯 | describe `배너 글` 다섯 |
| `importedAt` UTC 15:30 → `formatDateTimeLocal` | `머리 시각·큐 규칙` 첫 두 개 |
| `dismissed` · `backup` 없음 · `actions` · `{ empty: true }` | 같은 describe |
| 속성: 세션 배열 순서 | describe `속성` (fast-check 100회) |
| 소스 스캔 | `app-scans.test.mjs` "홈 (VV8)" — `homeModel.ts`는 `../core/…`만 import · 헛도는 스캔 막이 |

| 결함 복원 | 실패한 것 |
|---|---|
| ⑰ `bannerQueue`에 `backupStale: true` | `homeModel.test.ts` 12개 실패(웹 답과 큐 불일치·`backup` 없음 등) |
| ⑱ `homeModel.ts`에 `export function suggestNextDay() {}` | `quality-scan --ci` "중복 정의 suggestNextDay" 막음 |
| ⑲ `deload.due \|\| deload.earlySignal` → `deload.due` | 한 번 대조 첫 줄 `웹 1 \| 앱 0` |
| 원상복구 | 매번 `cmp` 일치 |

**한 번 대조** (`WEB_FINAL` 태그가 이 레포에 아직 없어 위 "WEB_FINAL" 절의 커밋 `d87ef6d`로 — 같은 코드):
```
deload.due || deload.earlySignal | 웹 1 | 앱 1
phase.allMet && phase.to !== null | 웹 1 | 앱 1
watches.length > 0 | 웹 1 | 앱 1
progressions.length > 0 | 웹 1 | 앱 1
card.resuming | 웹 1 | 앱 1
bannerWatches(compensationWatches( | 웹 1 | 앱 1
buildScaleMap(exerciseSettings, routine.rules.weightIncrementKg) | 웹 1 | 앱 1
hasReturnStep: Boolean(suggestion.returnStep) | 웹 1 | 앱 1
일 공백 —  | 웹 1 | 앱 1
디로드 권장 — 세트 50%, 무게 유지 | 웹 1 | 앱 1
조건을 모두 충족했어요 | 웹 1 | 앱 1
보상작용 반복 — 무게 하향 검토 | 웹 1 | 앱 1
증량 제안 | 웹 1 | 앱 1
WeekDots: 이번 주 · 유산소만 한 날도 … 근력  · 회로 셉니다. | 웹 1 | 앱 1 (셋 모두)
MuscleVolumeBars: 주간 부위별 볼륨 · 회부터 빈도 미달을 표시합니다 · 노란 뱃지 = … 1회 이하 | 웹 1 | 앱 1 (셋 모두)
```
(`grep -c`는 한 줄로 합친 본문에서 센다 — "1"은 "있다"이고 "0"은 "없다"다.)

변이 (`npm run mutation src/home/homeModel.ts`): **86%** (잡음 118 · 살아남음 17 · 테스트 없음 2). 첫 돌림 67%에서 식단 줄·종목 줄·제안 근거·배너 글·머리 글 단언을 더해 올렸다. 남은 것:

| 줄 | 변이 | 남긴 이유 |
|---|---|---|
| 85·102·103·122·155·163·171·178 | 글자·구분자 문자열 | 문구만 바뀜(PLAN 허용). 배너 글은 한 번 대조가 웹과 한 글자 단위로 묶는다 |
| 97 | `?? false`의 `false` → `true` · `?? false` → `&& false` | 세 번째 인자 전체를 `true`로 바꾼 변이(`stored?.isTrainingDay ?? false` → `true`)는 `식단 옛 플랜을 쓰는 날` 테스트가 잡는다(손으로 복원해 실패 확인). 남은 둘은 **오늘 기록이 없을 때만** 값이 달라지는데, 그때 플랜은 기본 플랜(새 플랜, 구성이 안 갈림)이고 옛 플랜이어도 휴식일·훈련일 첫 끼니(아침 07:30)가 같아 같은 답이다 |
| 145 | `phase.to !== null` 조건 | `to === null`은 마지막 Phase(3)뿐이고 그때 `allMet`이 거짓이라 같은 답 |
| 189 | `?? []` | `backup` 칸이 `null`인 줄 때문에 있는 방어 — 큐에 `backup`이 없으니 도달하지 않는다 |
| 207·209 | `slice()`·정렬 비교 | 시드의 종목은 이미 `plannedOrder` 순이라 같은 답 |
| 223·225 | 옵셔널 체이닝·`목표 충족` 갈래 | 시드 Day는 모두 코어에 있고 점수 기여가 0인 Day가 시드에 없다 |

설계 노트·판단:
- **`headline` 변형이 없다.** VV6 리뷰: 팔레트 `type`이 Astryx 출처대로 8개(`largeTitle`·`title1~3`·`body`·`footnote`·`caption1~2`)다. PLAN의 "제안 이유(headline accent)"는 **`body` + `strong` + `tone="accent"`**로 대응했다(웹의 `weight="semibold"` accent와 같은 모양). 변형을 더하지 않아 생성물(`palette.generated.ts`)은 그대로다.
- 임시 `가져오기` 버튼(VV7)은 큰 제목 오른쪽 `Button`(plain)으로 대체됐다. 빈 기기에서는 가운데 `Gist에서 가져오기`(primary)가 같은 `/import`로 간다.
- 홈 큰 제목은 `headerLargeTitle` + `title: '이왜들'`(문구 E), 화면이 포커스를 받을 때마다 `readAllTables`를 다시 읽는다(`useFocusEffect`) — 가져오기에서 돌아오면 채워진다.
- `homeModel`의 `banners`는 큐 id 순서 그대로이고 `backup` 칸은 `null`이다(백업 배너 없음). 큐 자체(`queue`)도 내보내 테스트가 직접 본다.
- 웹과 다른 점은 PLAN 그대로: `backupStale` 늘 `false` · 저장소 위험 배너 없음 · `actions`는 `dismiss`·`returnChoice` · 카드 버튼 자리는 문구 B · `pickedDayId`는 늘 `null`(Day 변경은 v2.2).
- `WEB_FINAL` 태그는 레포에 아직 없다(PLAN: 지휘자가 PR 1 머지 직전에 만든다). 한 번 대조는 `d87ef6d`로 돌렸다.

**하지 않은 것:** 실기기 확인(`home-empty`·`home`·`home-end`·`home-banners-open`·`home-largetext`, F3~F5) → 화면 검증 단계 · 시작·Day 변경·디로드 시작·Phase 전환(v2.2) · 식단 줄 탭(v2.3).

## 2026-12-03 iOS 화면 개편

- iOS 기본 하단 탭으로 오늘·식단·기록·분석·설정을 열고, 운동 상세·루틴과 Gist 가져오기는 각각 상세 화면과 시트로 연다.
- Astryx 토큰은 간격·글자 크기·상태색에 사용한다. 앱 전용 팔레트는 주황색 강조와 라이트·다크 배경, 보조 글자, 입력칸을 정의한다. 두 테마에서 본문·보조·강조 글자와 입력칸 테두리의 대비를 테스트한다.
- 유선 연결한 아이폰에서 시스템·라이트·다크 전환, 오늘 화면의 상태 막대, 기록에서 같은 날짜의 식단과 운동 상세를 여는 흐름, Gist 시트 열기와 닫기를 확인했다. 라이트·다크 촬영은 워크트리의 `.reports/ios-redesign-device/`에 있다.
- PR #66의 검사 수정 커밋을 기준으로 다시 검증했다. `TZ=UTC npm run check`의 마지막 줄은 `검사 통과`였다.
