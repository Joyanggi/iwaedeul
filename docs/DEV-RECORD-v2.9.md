# v2.9 개발 기록 (PR ⓪: 템포 가이드 삭제)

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
