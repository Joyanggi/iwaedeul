# CLAUDE.md

모든 Claude 세션이 자동으로 읽는 공통 규칙이다. 매 세션 비용이 드니 짧게 유지한다.

## 역할

지정받은 역할 파일을 먼저 읽고 따른다. 역할이 없으면 일반 대화다 — 코드를 고치기 전에 무엇을 바꿀지 먼저 말한다.
설계자 `agents/DESIGNER.md` · 설계 검토자 `agents/PLAN-REVIEWER.md` · 구현자 `agents/IMPLEMENTER.md` · 화면 검증자 `agents/SCREEN-CHECKER.md` ·
리뷰어 `agents/REVIEWER.md` · 지휘자 `agents/COORDINATOR.md` · 규칙 정비자 `agents/RULES-KEEPER.md` · 품질 관리자 `agents/QUALITY-KEEPER.md` (사람용 지도: `agents/README.md`)

## 이 앱

- 1인용 운동·식단 기록 앱 **이왜들**(레포 `iwaedeul`, 옛 이름 `workout-tracker`). Expo 네이티브 앱(iOS 먼저). 데이터는 기기 SQLite에 있고, 로그인하면 Supabase로 기기 간 동기화한다(선택).
- 판정·계산은 순수 TS 코어 `src/core`(경계 검사가 지킨다). 백업 형식의 `APP_ID`(`"workout-tracker"`)와 옛 Gist 파일 이름 `workout-tracker-backup.json`은 **데이터 식별자라 바꾸지 않는다.**
- `README.md` "핵심 설계 결정"(지금 동작의 명세)을 뒤집는 변경은 하지 않는다.
- 지운 옛 문서는 태그에 있다: 웹 시절(v1.x, `WEB_FINAL` 커밋) → `archive/web-era`, v2.0~v2.9의 PLAN·DEV-RECORD·시안 그림 → `archive/v2-era`. 코드 주석의 "PLAN v2.5 §4" 같은 근거는 `git show archive/v2-era:docs/PLAN-v2.5.md`로 읽는다.

## 검증 — "됐다" 대신 돌린 결과

- 커밋·PR 전에 **`verify` 스킬**(`.claude/skills/verify/`)로 바꾼 것에 맞는 검사를 돌리고 **출력(숫자·스크린샷)을 보고에 넣는다.**
- **검사 루프는 세 번까지.** 세 번째도 같은 실패면 멈추고 사람에게 간다.
- 깨진 테스트를 지우거나 `.skip`·`sleep`으로 통과시키지 않는다. 흔들리면 원인을 찾고, 끝내 못 찾으면 **지우고 왜 지웠는지 적는다.**
- **push 전에 `/code-review`를 돌린다.** (로컬 `/code-review`는 `REVIEW.md`를 읽지 않는다. 그래서 리뷰어·설계 검토자 역할 파일이 `REVIEW.md`를 따로 읽힌다.)
- 실기기 검증은 `.claude/skills/verify-device/`를 따른다. 시뮬레이터는 쓰지 않는다(USB로 연결한 아이폰 + mobile MCP).
- 바꾼 파일이 `docs/RELIABILITY.md`의 방아쇠에 걸리면 그 항목만 확인한다.
- 리뷰 기준은 `REVIEW.md`다. **`REVIEW.md`·`docs/RELIABILITY.md`는 `main` 판본을 읽는다** — 심사받는 변경이 심사 규칙을 같이 고칠 수 있으면 그 규칙은 이미 깨진 것이다.

## 명령

- 전부: **`npm run check`**(CI와 같은 목록 — 흔적·경계·린트·knip·타입·테스트). 작업 중에는 `npm run check -- --fast`. 하나씩: `npm test` · `npm run typecheck` · `npm run lint` · `npm run mutation`(바뀐 `src/core`만, CI에서는 안 돈다)

## 토큰 절약

- 긴 출력은 끝만 본다(`npm test 2>&1 | tail -15`). 작업 중에는 관련 테스트 파일만(`npx vitest run <파일>`), 전체는 마무리에 한 번.
- 큰 문서(README·PLAN·DEV-RECORD)는 `grep -n`으로 필요한 절만 읽는다. 바뀌지 않은 파일은 다시 읽지 않는다.
- 긴 출력·넓은 검색은 haiku 서브에이전트(`.claude/agents/log-reader.md`·`Explore.md`)에 맡긴다. 주 세션의 맥락은 판단에 쓴다.
- 세션 중에 모델을 바꾸지 않는다(캐시를 처음부터 다시 만든다). 모자라면 모델보다 effort를 먼저 한 칸 올린다. 그 전에 스스로 검증할 수단이 있는지 본다.

## 브랜치와 배포

- `main`에는 PR로만 반영하고 머지는 사람이 한다. 에이전트는 `main`에 push하거나 로컬에서 머지하지 않고, PR도 머지하지 않는다.
- 새 작업은 `main`에서 `git pull --ff-only`를 한 뒤 별도 브랜치에서 한다. 브랜치 이름은 Orca가 정한다 — 추측하지 말고 `git branch --show-current`로 본다.
- PR 머지·main push·강제 push·`reset --hard` 같은 명령은 훅(`scripts/agent-guard.mjs`)이 막는다. `[agent-guard] 막음`이 나오면 우회하지 말고 다른 방법을 쓰거나 멈춘다.
- `main` 작업 트리에서 브랜치를 만들어 PR을 올렸으면 끝날 때 `git checkout main`으로 돌려놓는다.
- `package.json` 버전은 PLAN이 정한 시점에만 올린다.

## 문서

- 요청: GitHub 이슈(개선·새 기능·구조 변경 양식)나 `docs/FIELD-REPORT-*.md`. 지휘자가 기획을 받으면 이슈로 만든다.
- `docs/PLAN-*.md`(설계서)는 설계자만, `docs/DEV-RECORD-*.md`(구현 기록)는 구현자가 쓴다. **레포에는 진행 중인 버전의 것만 둔다.**
  그 버전 PR이 다 머지되면 지휘자가 태그 `archive/<버전>`을 달고 두 파일을 지우는 PR을 올린다.
- `docs/ENV-CONSTRAINTS.md`: 이 환경에서 확인된 제약. `docs/INCIDENTS.md`: 문제 대장(규칙 정비자만 고친다).
- `docs/DESIGN.md`: v1.0 설계 중 지금도 맞는 판정 근거(4·7절)만 남긴 문서.
- 화면은 UI 일관성이 먼저다. 구성·조작·아이콘·문구는 [UI 규칙](docs/UI-STANDARD.md)을 따르고, `src/ui` 부품과 `src/ui/tokens.ts` 값으로 짓는다. 모양은 #162 재설계(PLAN v2.10)가 다시 정한다.

## 환경

- macOS, Orca 작업 트리(작업마다 별도 폴더). 일꾼은 전부 Claude, 셸은 zsh/bash.
- **맥북 사양이 넉넉하지 않다.** 일꾼은 한 번에 하나만 띄우고, 전체 테스트·타입 검사처럼 무거운 것도 한 번에 하나만 돌린다.
- 커밋 메시지는 `git commit -F - <<'MSG'`로 쓴다. 줄바꿈은 LF로 고정돼 있다(`.gitattributes`). 되돌리기는 `git checkout <파일>`이 아니라 `cp` 백업으로 한다. 커밋 안 된 작업을 날리지 않기 위해서다.
