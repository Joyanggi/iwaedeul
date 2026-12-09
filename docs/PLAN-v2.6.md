# PLAN v2.6 — 주차형 루틴과 텍스트로 루틴 가져오기

작성 2026-12-09, Claude Opus 5.5(설계자 겸 설계 검토자). 근거: 사용자 요구(지휘자 전달 `task_1b1449b559f7`)와 지휘자 초안.
작업 ID **WK**. 다른 앱의 프로그램은 **레포·번들에 넣지 않는다**. 사용자가 자기 기기에서 글을 붙여 넣어 자기 루틴(`user-`)을 만든다.
테스트 픽스처의 종목·숫자는 지어낸다. 레포 밖 샘플 파일은 이 문서의 형식 명세와 이름 연결 측정(숫자만)에만 썼다.

## 0. 초안에서 바꾼 것

| # | 초안 | 이 설계 | 이유(코드 근거) |
|---|---|---|---|
| 1 | `RoutineDay.week`만 더한다 | `week` + **같은 자리 Day의 `recordDayId`**(1주차 Day id) + 종목 줄 `targetRir`·`openReps` | 기록 라인 키가 `종목@dayId`다(`types.ts` `makeRecordKey`, `sessionFactory.ts:72`). 42개 Day가 각자 id를 쓰면 프리필(`prefill.ts:129` `sessionsForRecord`), 기구 메모·무게 단위(`exerciseNotes`의 키가 recordKey), 분석 차트(`analysis.ts:74`), 새 기록(`pr.ts:45`)이 **매주 처음부터** 시작한다. 벤치 차트 7개에 점이 하나씩 찍힌다. 주차마다 바뀌는 RIR·"MAX"·"자율"을 담을 자리도 없다 |
| 2 | (없음) | 계획을 읽는 함수 `routineExerciseOfEntry`가 **세션의 Day**를 선택 인자로 받는다 | 1을 하면 여러 주차가 한 라인을 함께 쓴다. 라인만으로는 3주차 계획(9회)인지 1주차 계획(6회)인지 모른다(`derive.ts:172`). 운동 카드 배지, 증량 판정, 내보내기가 1주차 숫자를 말하게 된다 |
| 3 | 주간 목표 세트 = 현재 주차 Day 합 | 주간 목표 세트 = **주차 평균**(저장할 때 `resolveMuscleTargets`가 계산) | `muscleTargets`는 저장값이다(`routineEdit.ts:165`). 현재 주차는 저장 없이 바뀐다. 화면이 따로 계산하면 판정이 두 곳에 생긴다 |
| 4 | (없음) | 42개 Day가 새는 6곳을 막는다 | 주 목표 횟수가 42회가 된다(`homeModel.ts:245`). "오래 안 한 Day" 줄에 아직 안 온 주차 36개가 나온다(`dayGap.ts` `staleDaysLine`). 주 1회 부위도 2회를 기대한다(`dashboard.ts:107`). 조기 디로드 주요 종목 키를 `day.id`로 만들어 맞는 기록이 없다(`dashboard.ts:230`). 운동 중 종목 얹기 목록에 42개 Day가 다 나온다(`workout.tsx:186`). Day 고르기 시트가 42행이 되고(`WorkoutDayPicker.tsx:22`), 편집 칩에 "Day 1"이 7개 생긴다(`RoutineEditor.tsx:128`) |
| 5 | 이름에 "3주차" 표시 | 주차는 `week` 필드에만 둔다. 세션 제목은 `dayTitle(day)` 한 함수가 만든다 | 이름에 넣으면 주차를 복사할 때 이름을 고쳐야 한다. 분석 탭은 기록 라인(전 주차 공통) 이름표에 Day 이름을 쓴다(`analysis.tsx:65`). 거기에 "1주차"가 붙으면 틀린 말이 된다 |
| 6 | 진행 위치(초안은 정하지 않음) | **기록에서 계산한다(저장하지 않음).** 이 루틴에서 마지막으로 마친 Day의 다음 Day다. 마지막 Day 다음은 1주차 Day 1이다 | 파생 우선. 건너뛰기·되돌아가기·다시 시작은 Day 고르기 한 번으로 된다. 설정값이 없으니 기기 사이에서 어긋날 일도 없다. 선례로 `suggestNextDay.ts:102~108` `cardioCycle`이 이미 같은 방식이다 |
| 7 | 이름을 카탈로그에 매칭 | 이름·별칭이 **정확히 같은 종목이 하나일 때만** 자동으로 잇는다. 나머지는 후보·검색·내 종목으로 확인한다 | 실제 샘플(레포 밖)의 33개 이름을 기존 검색 순위(`exerciseSearchRank`)로 재 보니 정확 16 · 후보 8 · 없음 9였다. "벤치 프레스"는 바벨·덤벨·스미스 후보로 갈린다. 앱이 고르면 다른 부위·시작 무게·원판 계산이 붙는다 |
| 8 | (없음) | 주차형에서는 홈의 "증량 제안" 배너를 숨긴다. 증량은 프리필이 **새 주차 목표**로 판정한다 | 배너는 지난 세션의 주차 목표로 판정한다(`progression.ts:198`). 다음 주에 같은 종목은 목표 반복이 다르다. 두 곳의 판정이 갈린다 |
| 9 | gymbox 일반화 검토 | **일반화하지 않는다** | gymbox의 주차는 달력(`GYMBOX_START`부터 지난 날)이고, 같은 Day에 세트 배수를 거는 적응 기간이다. 요일 배정도 함께 있다(`gymbox.ts:178~216`). 주차형은 작성자가 주차마다 다른 내용을 정하고, 마친 순서로 나아간다. 합치면 gymbox의 과거 판정이 바뀐다(R18) |
| 10 | PR① 데이터+제안+가져오기, PR② 편집 | 같다. 다만 **WK0 골든**을 맨 앞에 두고 커밋은 작업별로 나눈다 | 판정 함수(`routineExerciseOfEntry`·`expectedExposures`·`keyARecordKeys`·`resolveMuscleTargets`)를 건드린다. 일반 루틴 판정이 그대로라는 증거가 먼저 있어야 한다 |

## 1. 범위

| 넣는다 | 넣지 않는다(이유) |
|---|---|
| 주차형 루틴 데이터·검증·순서 제안·표시(WK1) | 다른 앱 프로그램을 번들·공유(권리 문제) |
| 붙여 넣은 글 → 사용자 루틴(주차형·일반 둘 다, WK2) | .txt 파일 고르기(붙여넣기로 충분하다. 네이티브 `pickJson` 확장이 필요하다) |
| 편집 화면: 새 루틴의 [일반/주차형] 선택, 주차 칩, 주차 추가(마지막 주차 복사), 마지막 주차 삭제, 목표 RIR·횟수 자유 입력(WK3) | 일반 ↔ 주차형 변환, 중간 주차 삭제·순서 바꾸기(마지막만 지우면 번호가 안 바뀐다) |
| | 주차형의 하한 모드(`fallbackDays`), 요일 배정, %1RM·e1RM 무게 처방, 이미 있는 루틴을 같은 글로 갱신하기(항상 새 루틴), 이름 연결 기억 |

**README "핵심 설계 결정"을 뒤집지 않는다.** 일반 루틴은 §4 볼륨 예산 그대로다(WK0 골든이 증명한다). 주차형은 사용자가 요청한 별도 모드다.
선례도 있다. gymbox(요일 계획)와 `cardioCycle`(순서)이 이미 볼륨 예산 밖에 있다. **주차는 달력 주가 아니라 프로그램의 주다.** 마친 Day로만 나아가므로 "요일 개념 없음·예측하지 않음"도 그대로다.

## 2. 데이터 모델 (WK1)

```ts
interface RoutineDay {
  /** WK1. 주차형 루틴의 프로그램 주차(1부터). 정규 Day 전부에 있거나 전부에 없다 */
  week?: number
  /** 기존: 하한 모드의 기록 Day. WK1: 주차형에서 같은 자리 Day가 기록을 얹을 Day = 그 자리의 첫 주차 Day id */
  recordDayId?: string
}
interface RoutineExercise {
  /** WK1. 목표 RIR(정수 0~10, min ≤ max). RPE는 가져올 때 10−RPE로 바꾼다 */
  targetRir?: { min: number; max: number }
  /** WK1. 반복 수를 정하지 않는다(MAX·자율). repMin/repMax는 증량 판정과 프리필 기준으로만 쓴다 */
  openReps?: true
}
```

- **자리(slot):** 주차가 달라도 같은 자리의 Day("Day 1")를 말한다. 그 자리의 첫 주차 Day는 `recordDayId`가 없다(대표). 나머지 주차는 `recordDayId = 대표 id`다.
  기록 라인은 `종목@대표id`다. 그래서 1주차와 3주차 벤치가 한 라인이 된다. 기존 규칙인 "Day id를 유지한 채 고치면 라인이 이어진다"를 주차로 넓힌 것이다.
- **주차형 판별은 한 곳:** `src/core/weekly.ts`의 `isWeeklyRoutine(routine) = routine.days.some(d => d.week !== undefined)`.
- Day 배열 순서가 곧 진행 순서다(주차 오름차순, 같은 주차 안에서는 배열 순서).
- 새 테이블·스키마 버전이 없다. `SCHEMA_VERSION = 3`, `APP_ID`는 그대로다(`backup.ts:35~36`). 선택 필드 추가는 하위 호환이라는 `backup.ts` 원칙을 따른다.
  `repairLegacyRoutine`은 `fallbackDays`가 비면 손대지 않는다(`backup.ts:68`). 동기화는 `routines: 'id'`로 행 단위이고, `user-` 루틴과 `custom-` 종목은 이미 동기화 대상이다(`syncPlan.ts:87~88`). 바꿀 것이 없다.
- **옛 앱 버전이 주차형 루틴을 읽을 때:** 옛 검증은 정규 Day의 `recordDayId`·`week`를 보지 않아 통과한다. 옛 제안은 볼륨 예산으로 42개 중 하나를 고른다.
  기록 키는 `recordDayIdOf`라서 같다. 1주차에 없는 종목은 옛 `routineExerciseOfEntry`가 못 찾아 부위 볼륨에서 빠진다. **기록은 잃지 않는다.** 두 기기를 같이 업데이트하라는 안내만 하고 막지는 않는다.

검증 추가(`validateRoutine`). 필드가 있을 때만 걸리므로 기존 루틴은 영향이 없다. `routine-v2.4.json`·`gymbox.ts`·`plans.ts`의 정규 Day에는 `recordDayId`가 없다(확인함).

| # | 규칙 | 문구(개발자용, 기존 형식) |
|---|---|---|
| V1 | 정규 Day의 `week`는 전부 있거나 전부 없다. 정수 ≥ 1이고, 배열 순서에서 줄어들지 않는다 | `days/<id>: 주차 없는 운동일이 섞임` · `주차 순서가 거꾸로` |
| V2 | 주차형이면 `fallbackDays`가 비어 있다 | `주차형 루틴에는 하한 모드 없음` |
| V3 | 정규 Day의 `recordDayId`는 주차형에서만 쓴다. 가리키는 id가 `days`에 살아 있으면 그 Day는 `recordDayId`가 없고 `week`가 더 작다. 대표가 지워져 `retiredDays`에만 있거나 아예 없어도 된다(키일 뿐이다. 3절 찾기가 처리한다) | `days/<id>: recordDayId 대상이 대표 Day가 아님` |
| V4 | 같은 주차 안에서 `recordDayIdOf`가 겹치지 않는다 | `<n>주차: 같은 자리 Day 두 개` |
| V5 | `targetRir`는 정수이고 0 ≤ min ≤ max ≤ 10이다 | `…/<종목>: 목표 RIR 범위` |

## 3. WK0 — 일반 루틴 판정 골든 (WK1보다 먼저 커밋)

- **진단:** WK1은 판정 경로(`derive.findRoutineExercise`, `dashboard.expectedExposures`·`keyARecordKeys`, `routineEdit.resolveMuscleTargets`·`takenDayIds`, `analysis`·`history` 순서 맵, 내보내기)를 바꾼다. REVIEW §1.5-2와 RELIABILITY R18에 걸린다.
- **설계:** `src/core/v26.test.ts`에 `goldenRows()`를 둔다. `v112.test.ts`가 선례다. 루틴은 번들 피지크, `GYMBOX_ROUTINE`, 기본 답의 `planToRoutine` 결과 셋이다.
  `testFixtures`로 3주치 세션을 만든다(대체·얹기·하한 모드·디로드·복귀·워밍업 포함). 다음 값을 JSON 문자열로 고정한다.
  - 제안: `suggestNextDay`(rule·day.id·reason·scores)
  - 볼륨·빈도: `muscleBars`, 부위별 `expectedExposures`, `weeklyVolume`
  - 키·순서: `keyARecordKeys`, `strengthRecordKeys` 순서
  - 루틴 저장: `resolveMuscleTargets`, `takenDayIds`
  - 판정: 세션별 `progressionVerdicts`
  - 출력: `exportMarkdown` 전문, `homeModel`(card·week·scores·queue)
- **검증:** WK0 커밋에서 통과한다. WK1~WK3 diff가 이 파일의 기대값을 바꾸지 않는다(리뷰어가 diff로 확인).
- **README 반영:** 없음.

## 4. WK1 — 주차형 판정·표시

### 4.1 진단
0절 1·2·4·5·8과 같다.

### 4.2 설계

| 파일 | 바꿈 |
|---|---|
| `src/core/types.ts` | 2절 필드와 주석 |
| `src/core/weekly.ts`(새) | `isWeeklyRoutine`, `dayTitle(day) = week === undefined ? name : \`${week}주차 · ${name}\``, `weekNumbers(routine)`, `nextWeeklyDay(sessions, routine): { day, previous?: RoutineDay, wrapped: boolean }` |
| `src/core/derive.ts` | `routineExerciseOfEntry(routine, entry, sessionDayId?)`. 내부 `findRoutineExercise`에 순서를 둔다(아래). **주차형이 아니면 1·3단계를 건너뛰어 지금과 똑같다** |
| `routineExerciseOfEntry` 호출부(12곳) | 세션이 손에 있는 호출부는 전부 `session.dayId`를 넘긴다: `weeklyVolume`, `recovery`, `phaseReadiness`, `analysis`(2), `progressionVerdicts`·`progressionSuggestions`, `exportMarkdown.entryLine`, `setPlan`, `workout.tsx`(242·271·331행 → `workout.dayId`). `grep routineExerciseOfEntry`로 빠짐을 확인한다 |
| `src/core/suggestNextDay.ts` | 맨 앞(cardioCycle보다 먼저)에 주차형 분기. `SuggestRule`에 `'weeklyOrder'` 추가. 4.3 |
| `src/core/routineEdit.ts` | `resolveMuscleTargets`: 주차형이면 `planSum`을 주차 수로 나눠 반올림한다. `finalizeRoutine`: 주차형이면 `weeklySessions = 주차별 Day 수의 최댓값`. `takenDayIds`: 모든 Day의 `recordDayId` 값도 넣는다(대표가 지워진 뒤 그 id가 새 Day에 다시 쓰여 라인이 섞이는 것을 막는다). `RoutineEditor.makeLine`의 줄 만들기를 `lineFor(exercise, draft, bundled, catalog)`로 옮긴다(동작 그대로, WK2가 같이 쓴다) |
| `src/core/dashboard.ts` | `expectedExposures`: Day 수 대신 **자리 수** `new Set(days.filter(…).map(recordDayIdOf)).size`. `keyARecordKeys`: 키를 `recordDayIdOf(day)`로 만들고 겹치면 하나만 둔다. 일반 루틴은 정규 Day에 `recordDayId`가 없어 결과가 같다 |
| `src/core/analysis.ts:105`, `src/core/history.ts:152` | 순서 맵은 처음 나온 자리를 쓴다(`if (!order.has(key))`). 일반 루틴은 키가 겹치지 않아 같다 |
| `src/core/validateRoutine.ts` | 2절 V1~V5 |
| `src/home/homeModel.ts` | `card.dayName = dayTitle(displayed)`. 주차형이면 `staleLine = undefined`, `hasProgressions: false`. `week.target`은 그대로(`weeklySessions`를 쓴다) |
| `src/core/history.ts:57`, `src/core/exportMarkdown.ts:326` | 세션 제목을 `dayTitle(day)`로 |
| `src/core/exportMarkdown.ts:197` | 실제 RIR 줄: `gymbox ∨ 줄에 targetRir` 그리고 RIR이 적힌 세트가 있을 때 |
| `src/app/workout.tsx` | 제목 `dayTitle(day)`(131행). 배지 `openReps ? '횟수 자유' : 목표 a~b회`(407행). `targetRir` → 배지 `RIR a~b`(같으면 `RIR a`)(391행). 남은 반복수 칸은 `gymbox ∨ line.targetRir`(426행). 얹을 종목 목록은 주차형이면 그 세션 Day와 **같은 주차** Day만(186행) |
| `src/home/WorkoutDayPicker.tsx` | 주차형이면 `Section title="N주차 · 지금 차례"`(추천 Day의 주차)를 먼저 둔다. 그 아래 `Collapsible title="다른 주차"` 안에 주차별 `Section`을 둔다. 행은 지금처럼 `ListRow`(radio, 진행 중/추천 값) |
| `src/app/routines.tsx:30` | 주차형 요약: `N주 · 주 M일`. 미리보기 `Collapsible`은 그대로 |
| `src/routine/RoutineEditor.tsx` | WK3 전까지 깨지지 않게 두 줄만 고친다. 칩 윗줄을 주차형이면 `${week}주차`로(128행). `addDay`는 주차형이면 마지막 Day의 `week`를 물려받고 이름은 `Day ${그 주차 Day 수 + 1}`로 한다(52행). 이게 없으면 새 Day에 `week`가 없어 V1에서 저장이 막힌다 |

`findRoutineExercise(routine, dayId, exerciseId, sessionDayId?)` 순서:
1. (주차형) `sessionDayId`의 Day가 있고 `recordDayIdOf(그 Day) === dayId`이면 그 Day에서 찾는다. 3주차 세션은 3주차 계획을 읽는다.
2. `findDayForRecord(routine, dayId)`에서 찾는다(지금과 같다).
3. (주차형) `days`, 그다음 `retiredDays`에서 `recordDayIdOf(d) === dayId`인 Day를 배열 순서로 본다. 1주차에 없고 2주차부터 생긴 종목, 다른 자리에서 얹은 종목이 여기서 잡힌다.

대체 수행은 지금처럼 `substituteFor`의 키로 찾는다. 같은 순서를 쓴다.

### 4.3 순서 제안 `nextWeeklyDay` (판정은 여기 한 곳)

- **했다고 셀 세션:** 완료 세션 중 `routineId === routine.id`이고 `dayId`가 지금 `days`에 있으며, 작업 세트가 하나 이상이거나 유산소를 완료한 것. 디로드·복귀 세션도 센다. 진행 중 세션은 세지 않는다.
- 그런 세션이 없으면 `days[0]`(rule `weeklyOrder`, 이유 `"{dayTitle}부터 시작해요"`).
- 가장 최근 것(`completedSessions` 정렬)의 Day가 `i`번째면 `days[(i+1) % n]`이다. `i === n-1`이면 `wrapped`이고 이유는 `"프로그램을 끝까지 마쳤어요 · 처음부터 다시 시작해요"`. 아니면 `"{dayTitle(previous)} 다음 차례예요"`.
- 공백은 지금과 같은 기준이다(전체 `strengthSessions`의 최신, `suggestNextDay.ts:101·123`). 14일 이상이면 **같은 다음 Day에** `returnStep = returnStepFor(routine, gap)`를 붙이고 이유는 `"{gap}일 공백 — {dayTitle}부터 이어서 해요"`. 하체 가드·볼륨 예산·회복 감쇠는 주차형에 쓰지 않는다. `scores: []`
- 지운 Day: 그 Day의 세션은 "지금 `days`에 있는" 조건에서 빠진다. 그 앞의 세션 기준으로 다음 Day를 고른다.

### 4.4 검증 (테스트 이름으로 옮길 문장)

픽스처는 지어낸 2~3주 × 2~3일 루틴이다(종목 예: 벤치·덤벨 로우·레그 프레스).

- 주차형 W3D1 세션의 벤치 entry에 `sessionDayId`를 넘기면 W3D1 줄(목표 9회)이 나온다. 안 넘기면 대표(W1D1) 줄이 나온다.
- W2부터 생긴 종목의 entry가 `sessionDayId` 없이도 찾아진다. 부위 볼륨에 들어간다.
- 다른 자리(W1D2)에서 얹은 종목, 주차형 대체 종목도 부위 볼륨에 들어간다.
- 세션 생성: W3D1의 entry 키는 `종목@W1D1id`이다. 프리필은 W2D1 세션 기록(같은 라인)을 쓴다. 증량 판정은 W3D1 줄의 `repMax`로 한다.
- 순서 제안: 세션 없음 → W1D1. 마지막 W1D3 → W2D1. 마지막 W3D2 → W3D3. 마지막이 끝 Day → W1D1 + `wrapped`. 다른 루틴 세션은 무시한다. 진행 중 세션은 무시한다. 유산소만 있는 Day를 유산소 완료로 마치면 넘어간다. 디로드 세션도 넘어간다. 20일 공백 → 다음 Day + `returnStepFor(routine, 20)`. 마지막 세션의 Day를 지우면 그 앞 세션 기준이다.
- `resolveMuscleTargets`: 가슴이 1주차 10, 2주차 14면 auto 목표는 12다. `finalizeRoutine`: 7주 × 6일 → `weeklySessions` 6. 기록 있는 종목을 W3D1에서 빼면 W3D1의 `retiredExercises`로 남는다.
- `expectedExposures`: 7주 모두 Day 1에만 있는 부위는 1이다. `keyARecordKeys`는 `종목@대표id`만 돌려주고 겹치지 않는다.
- `takenDayIds`는 대표가 지워진 `recordDayId` 값을 포함한다. `nextDayId`가 그 id를 돌려주지 않는다.
- `validateRoutine`: V1~V5 위반마다 문제 하나씩. 일반 루틴의 정규 Day에 `recordDayId`가 있으면 문제가 된다.
- `homeModel`(주차형): `week.target` 6, `staleLine` undefined, 큐에 `progression` 없음, `card.dayName` `"3주차 · Day 2"`.
- 내보내기: 세션 제목에 `3주차 · Day 1`. `targetRir` 줄의 실제 RIR이 찍힌다.
- 백업 만들기 → 복원 왕복에서 `week`·`recordDayId`·`targetRir`·`openReps`가 남는다. `SCHEMA_VERSION`은 3 그대로다. `isSyncedKey('routines', 'user-…')`는 참이다.
- **속성**(`properties.test.ts`):
  - (P1) `week`가 없는 아무 루틴·entry·문자열 s에서 `routineExerciseOfEntry(r, e, s)`는 `routineExerciseOfEntry(r, e)`와 같다.
  - (P2) 아무 주차형 루틴·세션 목록에서 `nextWeeklyDay(...).day ∈ routine.days`이고, 셀 세션 중 최신 Day의 위치가 i면 결과는 (i+1) mod n이다.
  - (P3) 한 주차를 k번 복사한 주차형 루틴의 auto 목표는 그 한 주차 루틴의 목표와 같다(k ≥ 1).
- **과거 판정 불변:** WK0 골든이 그대로다.

### 4.5 범위 제외
주차형 하한 모드, 홈에 "프로그램 n% 진행" 막대(정보 중복, 카드 제목이 주차를 말한다), 주차형용 디로드 규칙(디로드 배너는 지금 규칙 그대로. 제안일 뿐이다), %1RM 처방.

### 4.6 README 반영
"운동학 · 루틴 로직"에 더한다.
- **주차형 루틴은 볼륨 예산 대신 정한 순서를 따른다.** 주차마다 내용이 다른 주기화 프로그램은 작성자가 순서와 강도를 정해 두었다. 이 루틴에서 마지막으로 마친 Day의 다음 Day를 제안하고, 마지막 Day 다음은 1주차 Day 1이다. 진행 위치는 저장하지 않고 기록에서 계산한다. 주차는 달력 주가 아니라 마친 운동으로 나아가는 프로그램의 주다. 일반 루틴의 제안은 그대로다.
- **주차형 루틴은 같은 자리 Day끼리 기록 라인을 잇는다.** 1주차 Day 1과 3주차 Day 1의 벤치 프레스는 한 라인(`종목@1주차 Day 1의 id`)이다. 주차마다 라인을 나누면 매주 프리필·기구 메모·차트가 처음부터 시작한다. 세트·반복·RIR 계획은 그 세션의 주차 Day에서 읽는다.

"데이터 모델"의 선택 필드 문장에 `week`, 정규 Day의 `recordDayId`, 종목 줄의 `targetRir`·`openReps`를 더한다.

## 5. WK2 — 텍스트로 루틴 가져오기

### 5.1 진단
지금은 루틴을 편집 화면에서 종목마다 시트로 넣는다. 7주 × 6일 × 7종목 ≈ 290줄을 손으로 넣는 것은 비현실적이다. 안 만들면 사용자는 주차형을 쓸 수 없다. 내보내기(LLM 분석)로는 해결되지 않는다.

### 5.2 형식 명세 (사람이 손으로 쓰는 기준)

```
# 테스트 프로그램 3주                 ← 첫 줄 `#` = 루틴 이름(선택. 없으면 "가져온 루틴")
## W1 D1 상체                        ← 운동일 머리줄
> 첫 주는 가볍게                     ← 메모(선택)
벤치 프레스 | 3 | 8 | RIR 3          ← 종목 줄: 이름 | 세트 | 반복 | (RIR·RPE·휴식·메모는 아무 칸)
덤벨 로우 | 3 | 10-12 | 1-2RIR | 90초
## W1 D2 하체
레그 프레스 | 3x10 | RPE 8
레그 컬 | 2 | MAX | 0RIR
## W2 D1 상체
벤치 프레스 | 4 | 6 | RIR 2 | 마지막 세트 끝까지
```

| 요소 | 받는 모양 | 결과 |
|---|---|---|
| 머리줄 | `##` + [주차] + [Day] + [`—`·`-`·`:`] + 제목. 주차 `W3`·`w3`·`Week 3`·`3주차`. Day `D2`·`Day 2`·`2일차` | 주차 → `week`. Day 번호가 있으면 이름 `Day n`, 제목은 `subtitle`. 없으면 제목이 이름(비면 `Day k`, k는 그 주차 안 순서) |
| 주차형 판별 | 머리줄 하나라도 주차가 있으면 주차형 | 모든 머리줄에 주차가 있어야 한다 |
| 자리 | Day 번호가 있으면 그 번호, 없으면 그 주차 안 순서 | 같은 자리 = 같은 기록 라인. 대표는 그 자리가 처음 나온 Day |
| 이름 칸 | 첫 칸. 앞의 `-`·`*`·`1.` 목록 기호를 뗀다 | 5.4 이름 연결 |
| 세트 | 정수 1~20. 또는 세트×반복 한 칸 `3x10`·`3×8-10`·`3 x MAX` | `sets` |
| 반복 | `6`, `10-12`, `10~12`. `MAX`·`최대`·`AMRAP`·`자율`·`자유`(대소문자 무시) | 숫자면 `repMin`/`repMax`. 말이면 `openReps: true`이고 범위는 같은 종목의 앞선 줄 숫자, 없으면 `lineFor` 기본값(`LINE_FALLBACK` 8~12) |
| 칸 순서 | 이름이 맨 앞. 숫자 칸은 앞에서부터 세트 → 반복 | RIR·RPE·휴식 칸은 내용으로 알아보므로 자리가 자유다 |
| RIR | `RIR 2`, `2RIR`, `1-2RIR`, `RIR 1~2` | `targetRir` |
| RPE | `RPE 8`, `RPE 7-8`, `8RPE` | `targetRir = {10−max, 10−min}` |
| 휴식 | `90초`, `90s`, `2분`, `2m` | `restSec`(없으면 `lineFor` 기본값) |
| 남는 칸 | 그 밖의 글 | 그 줄 `note`에 ` · `로 잇는다 |
| `>` 줄 | 종목 줄 바로 아래면 그 종목, 머리줄 바로 아래면 그 Day 첫 종목 | `note` 앞에 붙인다. 첫 머리줄보다 앞이면 버리고 미리보기에 "운동일 밖 메모 n줄은 넣지 않았어요"라고 알린다 |
| 빈 줄 | 어디든 | 무시 |

**오류**(줄 번호 + 문구, 처음 하나에서 멈추지 않고 모두 모은다)

| 상황 | 문구 |
|---|---|
| 머리줄보다 앞의 종목 줄 | `{n}줄: 운동일(## …) 아래에 적어 주세요` |
| 운동일 안에서 `|`가 없는 줄 | `{n}줄: 칸을 \|로 나눠 주세요` |
| 세트나 반복이 없음 | `{n}줄: 세트와 반복을 찾지 못했어요` |
| 세트가 1~20 밖, 반복 0 이하·999 초과, min > max | `{n}줄: 세트 수를 확인해 주세요` / `반복 수를 확인해 주세요` |
| RIR·RPE가 0~10 밖 | `{n}줄: RIR(또는 RPE)을 확인해 주세요` |
| 주차 있는 머리줄과 없는 머리줄이 섞임 | `{n}줄: 주차가 있는 운동일과 없는 운동일이 섞여 있어요` |
| 주차가 줄어듦 / 1부터 빠짐없지 않음 | `{n}줄: 주차를 순서대로 적어 주세요` / `{k}주차가 없어요` |
| 같은 주차에 같은 Day 번호 | `{n}줄: {w}주차 Day {d}가 두 번 있어요` |
| 종목이 없는 운동일 | `{n}줄: 이 운동일에 종목이 없어요` |
| 같은 운동일에 같은 이름 두 번 | `{n}줄: 같은 운동일에 같은 종목이 두 번 있어요` |
| 상한(글 50,000자 · 주차 52 · 운동일 200 · 운동일당 종목 30) | `너무 길어요 — …` |

### 5.3 코어 (`src/core/routineText.ts`, 순수 함수)

- `parseRoutineText(text): { program: ParsedProgram; problems: TextProblem[]; notices: string[] }`. 어떤 문자열에도 던지지 않는다.
  - `ParsedProgram = { name, weekly: boolean, days: { week?, slot, name, subtitle, lines: ParsedLine[] }[] }`
  - `ParsedLine = { line, name, sets, repMin?, repMax?, openReps?, targetRir?, restSec?, note }`
- `matchExerciseName(name, catalog): { kind: 'exact'; id } | { kind: 'choose'; ids: string[] } | { kind: 'none' }`.
  원문, 괄호를 뺀 이름, 괄호 안 이름을 각각 `exerciseSearchTerms`로 만들고 `exerciseSearchRank`로 잰다(`exerciseSearch.ts:51~70`, 시트와 같은 순위). `catalogHidden`은 뺀다. 내 종목은 넣는다.
  rank 0인 종목이 정확히 하나면 `exact`, rank 0이 여럿이거나 rank 1~2가 있으면 `choose`(최대 5개, 순위순), 없으면 `none`.
- `buildImportedRoutine(program, mapping, { id, now, taken, rules, catalog }): RoutineTemplate`. `planToRoutine`(`plans.ts:344`)과 같은 모양이다.
  - Day id는 `nextDayId(taken)`을 차례로 쓰며 `taken`에 넣는다. 주차형이면 자리별 대표 외 Day에 `recordDayId`를 둔다.
  - 줄은 `lineFor`로 부위·그룹·보조 부위를 정하고 글의 세트·반복·RIR·휴식·메모를 덮는다.
  - 이름 매핑은 `Map<글 이름, exerciseId>`로, 같은 이름은 어디서나 같은 종목이다.
  - `muscleTargets: {}`(전부 auto). `rules`는 `BUNDLED_ROUTINE.rules` + `lowerBodyDayId: days[0].id`, `lowerBodyMaxGapDays: NO_GUARD_GAP_DAYS`. `isActive: true`.

### 5.4 화면

들어가는 곳: 루틴 화면(`routines.tsx`) "새 루틴 만들기" 아래에 `Button title="텍스트로 가져오기" variant="secondary"`를 둔다. 아이콘은 `Icon` 표에 `paste`(iOS `doc.on.clipboard`)를 하나 더한다.
진행 중 세션이 있으면 지금 버튼들처럼 막는다. 경로는 `/routine-import`(`src/app/routine-import.tsx`)이고 네이티브 헤더 제목은 "텍스트로 가져오기"다.

| 단계 | 자리 | 부품 |
|---|---|---|
| 1 글 | 형식 요약 3줄(`Text` secondary) | `Text` |
| | "형식 보기"에 5.2의 지어낸 예시 | `Collapsible` |
| | 입력칸. **`maxLength` 50,000을 명시한다.** `LabeledField` 기본 상한이 500자라(`Fields.tsx:10`) 그대로 쓰면 붙여 넣은 글이 잘린다. 글이 길어도 아래 버튼이 화면 밖으로 밀리지 않게 칸 높이를 제한하고 안에서 스크롤한다 | `TextField` multiline(높이 제한 스타일이 필요해 `LabeledField` 대신. 라벨은 `Text` footnote) |
| | [읽기] — 누를 때만 파싱한다(타자마다 하지 않는다) | `Button` primary |
| 2 확인 | 오류가 있으면 맨 위에 "고칠 곳 n개"와 줄별 문구, [글 고치기] | `Banner tone="warning"` + `ListRow` |
| | 루틴 이름(`#` 값) | `LabeledField` |
| | 요약 "3주 · 주 2일 · 운동일 6개 · 종목 5가지" | `Text` |
| | **종목 연결**: 글 이름마다 한 행. `title` 글 이름, `value`는 연결된 종목 이름 또는 "확인 필요". 확인 필요가 먼저 오고 자동 연결도 눌러서 바꿀 수 있다 | `Section` + `ListRow` |
| | 운동일 미리보기: `dayTitle` · "6종목 · 18세트" | `Collapsible` + `ListRow` |
| | [루틴 만들기]. 오류 0이고 모든 이름이 연결돼야 눌린다. 막혀 있으면 이유를 버튼 위에 한 줄로 | `Button` primary |
| 이름 시트 | 후보(최대 5) 라디오 행 · 검색칸(같은 순위 함수) · "내 종목으로 만들기"(이름 미리 채움, 부위는 `MUSCLE_SUGGESTIONS` 라디오) | `PageSheet` + `ListRow` + `TextField` |

이름 시트를 직접 짓는 이유: `RoutineExerciseSheet`는 Day에 묶인 줄 편집기다(props `day`·`makeLine`·`save`·`addMany`·`remove`). "글 이름 하나 → 종목 하나"를 고르는 일과 다르다. 대신 같은 부품과 같은 검색 순위를 써서 결과 순서와 모양이 시트와 같다.

**[루틴 만들기] 순서**는 `plans.tsx:43~63`과 같다. 앞부분은 쓰지 않고, 쓰는 것은 다 검사한 뒤에 한다.
1. 새 내 종목 후보를 만들고 `validateExercise`로 검사한다. `uniqueId(CUSTOM_EXERCISE_PREFIX)`, `custom: true`, `catalog.primary = [부위]`다.
2. `buildImportedRoutine`으로 루틴을 만든다. 이름이 겹치면 "(2)"를 붙인다(`plans.tsx` 규칙).
3. `finalizeRoutine(draft, undefined, usedKeys)`
4. `validateRoutine(routine, [...latest.exercises, ...새 종목])`. 실패하면 `Alert`로 문제를 보이고 아무것도 쓰지 않는다.
5. 새 종목을 저장한다(기존 내 종목 저장 경로).
6. `saveRoutine(routine)` → `router.dismissTo('/')`. 5와 6 사이에서 실패하면 내 종목만 남는다. 해롭지 않고 종목 시트에서 지울 수 있다.

### 5.5 검증
- 5.2 예시를 파싱하면 주차형, 3개 Day, W2D1의 `recordDayId`는 W1D1 id다. 벤치 W1은 8~8·RIR 3~3, W2는 6~6·RIR 2~2·메모 "마지막 세트 끝까지"다.
- 칸 읽기: `3x10`은 3세트 10~10이다. `RPE 8`은 RIR 2~2, `RPE 7-8`은 2~3이다. `MAX`·`자율`은 `openReps`이고 범위는 앞선 같은 종목 줄 숫자, 없으면 8~12다. `90초`·`2분`은 90·120이다. 칸 순서를 바꿔도(`이름 | 3 | RIR 2 | 8`) 같다.
- `>` 메모: 머리줄 바로 아래면 첫 종목 note, 종목 아래면 그 종목 note다. 첫 머리줄 앞이면 notices 하나다.
- 5.2 오류표의 각 상황이 그 줄 번호와 문구를 낸다. 오류 둘이면 둘 다 나온다.
- 주차 없는 글은 일반 루틴(`week` 없음, `recordDayId` 없음)이 되고 `validateRoutine`을 통과한다.
- `matchExerciseName`: 이름·별칭이 정확히 같은 종목 하나면 exact, 괄호 안 별칭으로도 exact다. "프레스"처럼 여럿이면 choose다. 숨김 종목은 안 나온다. 내 종목 이름은 exact다.
- `buildImportedRoutine` → `finalizeRoutine` → `validateRoutine`이 문제 없다. Day id는 `taken`과 겹치지 않고 서로 다르다. id가 `user-`로 시작한다. 같은 이름이면 "(2)"가 붙는다.
- 같은 운동일에 두 이름이 같은 종목으로 연결되면 `validateRoutine`의 중복 문제가 나고 저장하지 않는다.
- **속성**:
  - (P4) 아무 문자열에도 `parseRoutineText`가 던지지 않는다.
  - (P5) 오류 없는 글에 빈 줄·줄 앞뒤 공백·`|` 앞뒤 공백을 더해도 결과가 같다.
- 실기기는 7절.

### 5.6 범위 제외
파일 고르기, 이미 있는 루틴 갱신(다시 가져오면 새 Day id라 기록 라인이 이어지지 않는다. 화면 형식 요약에 한 줄로 알린다: "같은 글을 다시 가져오면 기록이 새로 시작돼요. 고칠 곳은 루틴 편집에서 고쳐 주세요"), 이름 연결 기억, 그룹 B(감각 점수) 지정. 가져온 줄은 코어 부위면 `core`, 아니면 `A`다(`lineFor` 규칙).

### 5.7 README 반영
- 기능 표 "설정" 칸의 "루틴 목록(새 루틴·전환·삭제)"을 "루틴 목록(새 루틴·**텍스트로 가져오기**·전환·삭제)"로 바꾼다.
- 운동학 절에 더한다. **가져온 종목 이름은 정확히 하나가 맞을 때만 자동으로 잇는다.** 비슷한 이름(벤치 프레스 → 바벨·덤벨·스미스)을 앱이 고르면 다른 종목의 부위·시작 무게·원판 계산이 붙는다. 후보를 보여 주고 사람이 고른다.

## 6. WK3 — 편집 화면의 주차

### 6.1 진단
WK1의 편집 화면은 42개 칩을 한 줄에 늘어놓는다. 새 주차형 루틴을 처음부터 만들 수 없다.

### 6.2 설계

| 자리 | 설계 | 부품 |
|---|---|---|
| 새 루틴 | `!saved && draft.days.length === 0`일 때만 맨 위에 형태 선택. 주차형을 고르면 화면 상태 `weekly`가 켜지고, 첫 "운동일 추가"가 `week: 1` Day를 만든다. Day가 생긴 뒤에는 `isWeeklyRoutine(draft)`가 형태를 정한다 | `Segmented label="루틴 형태" values={['일반', '주차형']}` |
| 주차 줄(주차형) | "주차" 머리말 + 주차 칩(가로 스크롤) + [주차 추가] | Day 칩과 같은 `Pressable` 칩 모양(같은 화면의 기존 칩, 128행). 주차가 7개 넘게 늘어 `Segmented`에 안 들어간다. `Button icon="add" iconOnly accessibilityLabel="주차 추가 — 마지막 주차 복사"` |
| Day 칩 | 고른 주차의 Day만 보인다 | 기존 |
| 운동일 추가 | 고른 주차에 새 자리 Day를 더한다(`recordDayId` 없음, 이름 `Day n`) | 기존 버튼 |
| 주차 삭제 | 고른 주차가 **마지막이고** 주차가 2개 이상일 때만 "운동일 설정" 옆에 [이 주차 삭제]. 확인을 받는다 | `Button variant="destructive" icon="trash"` + `Alert` |
| 종목 시트 | 주차형 Day면 "목표 RIR"(최소·최대, 비우면 없음)과 반복 방식을 더한다. 일반 루틴 시트는 그대로다 | `NumberField` 두 개(`blank`), `Segmented values={['횟수 범위', '횟수 자유']}` |

코어(`src/core/weekly.ts`):
- `appendWeekCopy(draft, taken): RoutineTemplate`: 마지막 주차의 Day를 순서대로 복사해 `week + 1`로 만든다. id는 `nextDayId(taken)`을 차례로, `recordDayId = recordDayIdOf(원본)`이다. `exercises`는 깊은 복사하고 `retiredExercises`는 버린다. 이름·subtitle은 그대로다(주차는 이름에 없다).
- `dropLastWeek(draft)`: 마지막 주차 Day를 뺀다. 기록이 있으면 `finalizeRoutine`이 보관한다.

### 6.3 검증
- `appendWeekCopy`: 새 id는 `taken`에 없고 서로 다르다. 새 주차의 자리 목록은 원본 주차와 같다. `finalizeRoutine` 뒤 `validateRoutine`이 통과한다. 원본 주차 줄을 고쳐도 복사본은 바뀌지 않는다.
- `dropLastWeek` 뒤 기록이 있는 Day는 `retiredDays`에 있고, 그 Day의 세션은 여전히 `findDayForRecord`로 찾힌다.
- 종목 시트의 RIR 최소 > 최대이면 저장이 막힌다(V5 문구를 화면 말로: "목표 RIR 최소가 최대보다 커요").
- **속성**(P6): `appendWeekCopy`를 k번 해도 `validateRoutine`이 통과하고 `weeklySessions`가 그대로다.

### 6.4 범위 제외
일반 ↔ 주차형 변환, 중간 주차 삭제·주차 순서 바꾸기, 주차 단위 붙여넣기.

### 6.5 README 반영
기능 표 "설정" 칸의 "루틴 편집(Day·종목·주간 목표)"을 "루틴 편집(Day·종목·주간 목표·**주차**)"로 바꾼다.

## 7. 구현 순서와 검증

| PR | 작업(커밋은 작업별) | 완료 기준 |
|---|---|---|
| **PR①** | WK0 → WK1 → WK2 | 붙여 넣은 글로 주차형 루틴을 만들어 순서대로 운동하고, 주차가 바뀌어도 프리필·차트가 이어진다 |
| **PR②** | WK3 | 앱에서 주차형 루틴을 처음부터 만들고 주차를 복사·삭제한다 |

관례:
- 각 커밋 `npm run check`(마무리 한 번, 중간은 `-- --fast`). 커밋 개수와 실행 출력을 PR에 복사한다.
- 바뀐 `src/core`(`derive`·`dashboard`·`routineEdit`·`suggestNextDay`·`validateRoutine`·`weekly`·`routineText`)의 `npm run mutation` 표를 DEV-RECORD에 넣는다.
- **과거 판정 불변 확인:** WK0 골든 diff 없음. P1 속성.
- 완료 후 `docs/DEV-RECORD-v2.6.md`(구현자). `package.json` 버전은 올리지 않는다(v2.5와 같은 관례).

RELIABILITY 방아쇠(main 판본):
- R3: 내보내기 RIR 줄. 비밀값 없음.
- R8: `progression.ts` 호출 인자. 주차형 배너는 숨김.
- R9: 홈 카드·시트의 Day가 시작되는 Day와 같은지. `homeCardState` 그대로.
- R10: 같은 자리 키, 얹기 목록.
- R16: 가져온 루틴 `user-` id.
- R17: 새 전체 세션 조회 없음(`currentRecords` 재사용).
- R18: WK0 골든.

리뷰 단위: **작업별** — 판정 경로(WK1), 새 화면·파서(WK2), 편집 화면(WK3)은 보는 눈이 다르고, WK1은 여러 화면과 저장 구조에 걸친다.

**실기기 확인**(`verify-device`, Release 빌드). 5.2 지어낸 예시 + 모르는 이름 하나 + `MAX` 줄로 한다. 끝나면 만든 루틴·세션·내 종목을 지운다. 로그인 상태면 동기화된 테스트 행도 지운 뒤 동기화한다.
1. 가져오기: 300줄 붙여넣기에서 잘림이 없다. 오류 → 글 고치기 → 확인 → 모르는 이름 연결(후보 하나, 내 종목 하나) → 루틴 만들기 → 오늘 탭 "1주차 · Day 1".
2. 시작: 운동 제목 "1주차 · Day 1", 배지 "목표 8~8회"·"RIR 3"·"횟수 자유", 남은 반복수 칸 → 마침 → 다음 "1주차 · Day 2".
3. Day 고르기 시트: "1주차 · 지금 차례" + "다른 주차" 펼침. 2주차 Day를 골라 시작하면 그 Day가 열린다(R9).
4. W1D1을 마친 뒤 W2D1을 시작하면 벤치 프리필이 W1 무게이고, "지난 기록"에 W1 행이 있다. 분석 탭에서 벤치는 한 줄("벤치 프레스 · Day 1")이다.
5. (PR②) 새 루틴 → 주차형 → Day 2개 → 주차 추가 두 번 → 2주차 벤치 반복 수 변경 → 저장 → 마지막 주차 삭제.

**화면 검증**(`SCREEN-CHECKER`):
- 가져오기 화면: 빈 상태, 긴 글(입력칸 안 스크롤·버튼 보임), 오류 5개, 확인 필요 이름 10개, 이름 시트 끝까지 스크롤, 큰 글자(접근성).
- 주차형 홈 카드(긴 subtitle), Day 고르기 시트(7주), 운동 카드 배지 줄 바꿈, 루틴 목록 요약.
- (PR②) 주차 칩 8개 이상, 종목 시트 RIR 칸.
- 다크·라이트 모두.

## 8. 위험

| 위험 | 대응 |
|---|---|
| 주차 사이에 반복 수가 크게 바뀌면(6회 → 9회) 프리필 무게가 무겁다 | 프리필은 제안이다. 직전 기록이 옆에 보인다. %1RM 환산은 9절 5 |
| 다시 가져오면 기록 라인이 새로 시작한다 | 형식 요약에 한 줄로 알린다. 고칠 곳은 편집 화면에서 |
| 루틴 행이 커진다(7 × 6 × 7줄 ≈ 수십 KB JSON) | 백업 왕복 테스트, 실기기 동기화 1회 확인. 행 단위 업서트라 크기 제한 경로가 없다(`syncPlan.ts`) |
| 옛 앱 버전 기기 | 2절. 기록은 잃지 않는다 |
| REVIEW §3 "판정 규칙 변경" | 일반 루틴 불변은 WK0 골든이 보인다. 주차형은 사용자 요청인 새 모드다. 리뷰어는 이 절을 근거로 본다 |
| 권리 | 레포·번들·픽스처에 다른 앱 프로그램이 없다. 이 문서에는 이름 연결 측정 숫자만 있다 |

## 9. 사람이 정할 것

1. **14일 넘게 쉰 뒤 주차형의 다음 운동.** 추천: (a)
   - (a) 하던 다음 Day부터 이어서 하고 복귀 조정(세트·RIR)을 건다 — 일반 루틴의 복귀 규칙과 같은 생각이다
   - (b) 그 주차 Day 1부터
   - (c) 1주차부터
2. **프로그램을 끝까지 마친 뒤.** 초안의 "다시 시작" 버튼과 다르다. 추천: (a)
   - (a) 자동으로 1주차 Day 1을 제안하고 카드 이유에 "프로그램을 끝까지 마쳤어요 · 처음부터 다시 시작해요" — 저장 상태가 없다
   - (b) 완료 카드 + [다시 시작] 버튼 — "다시 시작했다"를 저장해야 해서 파생 원칙과 어긋난다
3. **이름 자동 연결 기준.** 추천: (a)
   - (a) 이름·별칭이 정확히 같은 종목이 하나일 때만
   - (b) 앞부분 일치(rank 1)도 자동 — 확인할 행이 줄지만 잘못 이을 위험이 있다
4. **화면 문구 원문**(추천안 그대로 확정해도 된다):
   - "텍스트로 가져오기", "횟수 자유", "{n}주차 · 지금 차례", "다른 주차"
   - 카드 제목 "3주차 · Day 2"
   - "프로그램을 끝까지 마쳤어요 · 처음부터 다시 시작해요", "{Day}부터 시작해요", "{Day} 다음 차례예요", "{n}일 공백 — {Day}부터 이어서 해요"
   - "같은 글을 다시 가져오면 기록이 새로 시작돼요. 고칠 곳은 루틴 편집에서 고쳐 주세요"
5. **주차가 바뀔 때 무게 제안.** 추천: (a)
   - (a) 지금 프리필 그대로(최근 3세션 최고 무게, 직전 기록 비교) — 이번 범위
   - (b) e1RM으로 새 반복 수에 맞춘 무게를 제안 — 후속 PLAN
